import csv
import gzip
import io
import json
import os
from datetime import datetime

import numpy as np
from flask import Flask, Response, jsonify, render_template, request

BASE_DIR = os.path.dirname(os.path.abspath(__file__))

app = Flask(
    __name__,
    template_folder=os.path.join(BASE_DIR, "templates"),
    static_folder=os.path.join(BASE_DIR, "static"),
)


# ==============================================================================
# 1. MODEL PDB SIR & SOLVER RK4 MANUAL (TANPA scipy.integrate)
# ==============================================================================
def model_sir(t, y, beta, gamma):
    """Persamaan Diferensial Biasa (PDB) Model Kompartemen SIR."""
    S, I, R = y
    N = S + I + R
    dS_dt = -beta * S * I / N
    dI_dt = beta * S * I / N - gamma * I
    dR_dt = gamma * I
    return np.array([dS_dt, dI_dt, dR_dt], dtype=float)


def rk4_solver(f, y0, t_span, h, *args):
    """
    Implementasi manual (from scratch) metode Runge-Kutta Orde 4 (RK4).
    DILARANG menggunakan scipy.integrate.
    """
    t0, tf = t_span
    n_steps = int(round((tf - t0) / h))
    t_vals = np.linspace(t0, tf, n_steps + 1)
    y_vals = np.zeros((n_steps + 1, len(y0)), dtype=float)

    y = np.array(y0, dtype=float)
    y_vals[0] = y

    for idx in range(n_steps):
        t = t_vals[idx]
        k1 = h * f(t, y, *args)
        k2 = h * f(t + 0.5 * h, y + 0.5 * k1, *args)
        k3 = h * f(t + 0.5 * h, y + 0.5 * k2, *args)
        k4 = h * f(t + h, y + k3, *args)
        y = y + (k1 + 2.0 * k2 + 2.0 * k3 + k4) / 6.0
        y_vals[idx + 1] = y

    return t_vals, y_vals


def simulate_sir_rk4(t_max, I0, beta, gamma, N, h=0.1):
    """Menjalankan simulasi SIR ternormalisasi [0, 1] lalu dikalikan N."""
    if N <= I0:
        N = I0 * 1.05
    y0_norm = np.array([(N - I0) / N, I0 / N, 0.0], dtype=float)
    t_sim, y_norm = rk4_solver(
        model_sir,
        y0_norm,
        (0.0, float(t_max)),
        float(h),
        float(beta),
        float(gamma),
    )
    return t_sim, y_norm * N


def compute_metrics(y_true, y_pred):
    rmse = float(np.sqrt(np.mean((y_pred - y_true) ** 2)))
    mae = float(np.mean(np.abs(y_pred - y_true)))
    safe_true = np.where(y_true > 0, y_true, np.nan)
    mape = float(np.nanmean(np.abs((y_true - y_pred) / safe_true)) * 100.0)
    ss_res = np.sum((y_true - y_pred) ** 2)
    ss_tot = np.sum((y_true - np.mean(y_true)) ** 2)
    r2 = float(1.0 - ss_res / ss_tot) if ss_tot > 0 else 0.0
    return {"rmse": rmse, "mae": mae, "mape": mape, "r2": r2}


def optimize_sir_parameters(t_data, I_obs):
    """Optimasi otomatis menggunakan Grid Search + Nelder-Mead Simplex (pure NumPy)."""
    I0 = float(I_obs[0])
    peak_obs = float(np.max(I_obs))
    t_max = float(t_data[-1])

    lower_N = max(peak_obs * 1.05, I0 * 1.1)
    upper_N = max(peak_obs * 25.0, lower_N * 2.0)

    def loss(params):
        b, g, N_val = params
        if not (0.05 <= b <= 5.0 and 0.01 <= g <= 3.0 and lower_N <= N_val <= upper_N):
            return 1e18
        _, y_cand = simulate_sir_rk4(t_max, I0, b, g, N_val, h=0.2)
        I_cand = y_cand[::5, 1][: len(I_obs)]
        return float(np.sqrt(np.mean((I_cand - I_obs) ** 2)))

    best_rmse = np.inf
    best_p0 = [0.85, 0.20, min(upper_N, max(peak_obs * 2.2, I0 * 1.5))]

    for b in np.linspace(0.35, 2.0, 6):
        for g in np.linspace(0.1, 0.7, 5):
            if b <= g:
                continue
            for mult in [1.4, 2.2, 3.5]:
                N_cand = min(upper_N, max(lower_N, peak_obs * mult))
                err = loss((b, g, N_cand))
                if err < best_rmse:
                    best_rmse = err
                    best_p0 = [float(b), float(g), float(N_cand)]

    # Nelder-Mead refinement
    p0 = np.array(best_p0, dtype=float)
    step = np.array([0.12, 0.05, max(p0[2] * 0.15, 100.0)], dtype=float)
    simplex = [p0] + [p0 + np.eye(3)[i] * step[i] for i in range(3)]
    vals = [loss(s) for s in simplex]

    for _ in range(120):
        order = np.argsort(vals)
        simplex = [simplex[i] for i in order]
        vals = [vals[i] for i in order]
        centroid = np.mean(simplex[:-1], axis=0)
        xr = centroid + (centroid - simplex[-1])
        vr = loss(xr)
        if vals[0] <= vr < vals[-2]:
            simplex[-1], vals[-1] = xr, vr
        elif vr < vals[0]:
            xe = centroid + 2.0 * (xr - centroid)
            ve = loss(xe)
            simplex[-1], vals[-1] = (xe, ve) if ve < vr else (xr, vr)
        else:
            xc = centroid + 0.5 * (simplex[-1] - centroid)
            vc = loss(xc)
            if vc < vals[-1]:
                simplex[-1], vals[-1] = xc, vc
            else:
                for i in range(1, 4):
                    simplex[i] = simplex[0] + 0.5 * (simplex[i] - simplex[0])
                    vals[i] = loss(simplex[i])

    best = simplex[0]
    return float(best[0]), float(best[1]), float(best[2])


# ==============================================================================
# 2. PEMUATAN DATASET & PRESET STUDI KASUS
# ==============================================================================
def load_dataset():
    gz_path = os.path.join(BASE_DIR, "data", "steam_games.json.gz")
    if os.path.exists(gz_path):
        with gzip.open(gz_path, "rt", encoding="utf-8") as f:
            raw = json.load(f)
        games_dict = {}
        stats = []
        for name, pair in raw.items():
            months, vals = pair
            arr = np.array(vals, dtype=float)
            games_dict[name] = (months, arr)
            stats.append((name, float(np.max(arr))))
        stats.sort(key=lambda item: item[1], reverse=True)
        sorted_names = [item[0] for item in stats]
        return games_dict, sorted_names

    # Fallback jika hanya ada steamcharts.csv mentah
    csv_path = os.path.join(BASE_DIR, "steamcharts.csv")
    if not os.path.exists(csv_path):
        raise FileNotFoundError("Dataset steam_games.json.gz maupun steamcharts.csv tidak ditemukan.")

    grouped = {}
    with open(csv_path, "r", encoding="utf-8", errors="replace") as f:
        reader = csv.DictReader(f)
        for row in reader:
            name = (row.get("name") or "").strip()
            month_str = (row.get("month") or "").strip()
            avg_str = row.get("avg_players")
            if not name or not month_str or not avg_str:
                continue
            try:
                dt = datetime.strptime(month_str, "%b-%y")
                val = float(avg_str)
            except ValueError:
                continue
            grouped.setdefault(name, []).append((dt, month_str, val))

    games_dict = {}
    stats = []
    for name, entries in grouped.items():
        if len(entries) < 6:
            continue
        entries.sort(key=lambda x: x[0])
        months = [e[1] for e in entries]
        arr = np.array([e[2] for e in entries], dtype=float)
        games_dict[name] = (months, arr)
        stats.append((name, float(np.max(arr))))

    stats.sort(key=lambda item: item[1], reverse=True)
    sorted_names = [item[0] for item in stats]
    return games_dict, sorted_names


GAMES_DATA, SORTED_GAME_NAMES = load_dataset()

PRESETS = {
    "PUBG: BATTLEGROUNDS": {
        "tag": "Studi Kasus Utama",
        "start": "2017-03-01",
        "end": "2018-11-01",
        "beta": 0.8842,
        "gamma": 0.1913,
        "N": 3296181.0,
        "accent": "pink",
        "image": "/static/images/pubg.jpg",
    },
    "HELLDIVERS™ 2": {
        "tag": "Hype Cepat 2024",
        "start": "2024-02-01",
        "end": "2024-08-01",
        "beta": 1.9059,
        "gamma": 0.6477,
        "N": 438451.0,
        "accent": "cyan",
        "image": "/static/images/helldivers2.jpg",
    },
    "Z1 Battle Royale": {
        "tag": "Battle Royale Klasik",
        "start": "2016-07-01",
        "end": "2018-02-01",
        "beta": 0.7200,
        "gamma": 0.3000,
        "N": 350000.0,
        "accent": "green",
        "image": "/static/images/z1.jpg",
    },
}


def get_game_series(game_name, start_idx=None, end_idx=None):
    entry = GAMES_DATA.get(game_name)
    if entry is None:
        return None, None, None, 0, 0
    all_months, all_vals = entry

    if start_idx is None or end_idx is None:
        if game_name in PRESETS:
            cfg = PRESETS[game_name]
            dt_start = datetime.strptime(cfg["start"], "%Y-%m-%d")
            dt_end = datetime.strptime(cfg["end"], "%Y-%m-%d")
            indices = [
                i
                for i, m in enumerate(all_months)
                if dt_start <= datetime.strptime(m, "%b-%y") <= dt_end
            ]
            start_idx = indices[0] if indices else 0
            end_idx = indices[-1] if indices else len(all_months) - 1
        else:
            start_idx = 0
            end_idx = min(len(all_months) - 1, 20)

    start_idx = max(0, min(int(start_idx), len(all_months) - 2))
    end_idx = max(start_idx + 1, min(int(end_idx), len(all_months) - 1))
    wave_months = all_months[start_idx : end_idx + 1]
    wave_vals = all_vals[start_idx : end_idx + 1]
    return wave_months, wave_vals, all_months, start_idx, end_idx


def build_card_summary(game_name):
    wave_months, wave_vals, _, _, _ = get_game_series(game_name)
    if wave_months is None:
        return None
    preset = PRESETS.get(game_name)
    peak_val = float(np.max(wave_vals))
    vals = wave_vals
    if len(vals) > 24:
        idx = np.linspace(0, len(vals) - 1, 24).astype(int)
        vals = vals[idx]
    vmax = float(np.max(vals)) if np.max(vals) > 0 else 1.0
    spark = [round(float(v / vmax), 4) for v in vals]
    return {
        "name": game_name,
        "tag": preset["tag"] if preset else "Steam Game",
        "period": f"{wave_months[0]} – {wave_months[-1]}",
        "peak_avg": peak_val,
        "months_count": len(wave_months),
        "sparkline": spark,
        "is_preset": game_name in PRESETS,
        "image": preset.get("image") if preset else None,
    }


# ==============================================================================
# 3. ROUTES HALAMAN & API
# ==============================================================================
@app.route("/")
@app.route("/api/index")
def index():
    return render_template("index.html")


@app.route("/api/games")
def api_games():
    query = request.args.get("q", "").strip().lower()
    preset_cards = [build_card_summary(name) for name in PRESETS.keys()]
    preset_cards = [c for c in preset_cards if c is not None]

    if query:
        matches = [g for g in SORTED_GAME_NAMES if query in g.lower()][:12]
        cards = [build_card_summary(g) for g in matches]
        cards = [c for c in cards if c is not None]
    else:
        cards = preset_cards

    top_list = list(SORTED_GAME_NAMES[:150])
    for p_name in PRESETS.keys():
        if p_name not in top_list:
            top_list.insert(0, p_name)

    return jsonify({
        "cards": cards,
        "presets": list(PRESETS.keys()),
        "games": top_list,
        "total_games": len(SORTED_GAME_NAMES),
    })


@app.route("/api/game-meta")
def api_game_meta():
    game_name = request.args.get("name", "PUBG: BATTLEGROUNDS")
    _, I_obs, all_months, start_idx, end_idx = get_game_series(game_name)
    if I_obs is None:
        return jsonify({"error": "Game tidak ditemukan"}), 404

    preset = PRESETS.get(game_name)
    if preset:
        beta = preset["beta"]
        gamma = preset["gamma"]
        N = preset["N"]
    else:
        beta = 0.85
        gamma = 0.25
        N = float(max(I_obs.max() * 2.2, I_obs[0] * 1.5))

    return jsonify({
        "name": game_name,
        "all_months": all_months,
        "start_idx": start_idx,
        "end_idx": end_idx,
        "default_params": {
            "beta": beta,
            "gamma": gamma,
            "N": N,
            "h": 0.1,
        },
        "bounds": {
            "min_N": float(max(I_obs.max() * 1.05, I_obs[0] * 1.10, 1000.0)),
            "max_N": float(max(I_obs.max() * 12.0, 10000.0)),
        },
    })


@app.route("/api/simulate", methods=["POST"])
def api_simulate():
    payload = request.get_json(silent=True) or {}
    game_name = payload.get("name", "PUBG: BATTLEGROUNDS")
    start_idx = payload.get("start_idx")
    end_idx = payload.get("end_idx")
    months_label, I_obs, _, s_idx, e_idx = get_game_series(game_name, start_idx, end_idx)
    if I_obs is None:
        return jsonify({"error": "Game tidak ditemukan"}), 404

    t_data = np.arange(len(I_obs), dtype=float)

    beta = float(payload.get("beta", 0.8842))
    gamma = float(payload.get("gamma", 0.1913))
    N = float(payload.get("N", max(I_obs.max() * 2.2, I_obs[0] * 1.5)))
    h = float(payload.get("h", 0.1))
    if h not in [0.05, 0.1, 0.2, 0.25, 0.5, 1.0]:
        h = 0.1

    t_sim, y_sim = simulate_sir_rk4(t_data[-1], float(I_obs[0]), beta, gamma, N, h=h)
    stride = int(round(1.0 / h))
    I_pred_monthly = y_sim[::stride, 1][: len(I_obs)]

    metrics = compute_metrics(I_obs, I_pred_monthly)
    mass_err = float(np.max(np.abs(y_sim.sum(axis=1) - N)))

    table_rows = []
    for idx in range(len(I_obs)):
        obs_v = float(I_obs[idx])
        pred_v = float(I_pred_monthly[idx])
        res_v = obs_v - pred_v
        err_pct = abs(res_v / obs_v) * 100.0 if obs_v > 0 else 0.0
        table_rows.append({
            "t": int(t_data[idx]),
            "month": months_label[idx],
            "actual": round(obs_v, 2),
            "predicted": round(pred_v, 2),
            "residual": round(res_v, 2),
            "error_pct": round(err_pct, 2),
        })

    return jsonify({
        "name": game_name,
        "start_idx": s_idx,
        "end_idx": e_idx,
        "months": months_label,
        "t_data": t_data.tolist(),
        "I_obs": [round(float(x), 2) for x in I_obs],
        "t_sim": [round(float(x), 4) for x in t_sim],
        "S_sim": [round(float(x), 2) for x in y_sim[:, 0]],
        "I_sim": [round(float(x), 2) for x in y_sim[:, 1]],
        "R_sim": [round(float(x), 2) for x in y_sim[:, 2]],
        "I_pred_monthly": [round(float(x), 2) for x in I_pred_monthly],
        "params": {
            "beta": round(beta, 4),
            "gamma": round(gamma, 4),
            "N": round(N, 0),
            "h": h,
            "R0": round(beta / gamma, 4) if gamma > 0 else 0.0,
            "active_duration": round(1.0 / gamma, 2) if gamma > 0 else 0.0,
        },
        "metrics": {
            "rmse": round(metrics["rmse"], 2),
            "mae": round(metrics["mae"], 2),
            "mape": round(metrics["mape"], 2),
            "r2": round(metrics["r2"], 4),
            "mass_conservation_err": mass_err,
        },
        "bounds": {
            "min_N": float(max(I_obs.max() * 1.05, I_obs[0] * 1.10, 1000.0)),
            "max_N": float(max(I_obs.max() * 12.0, 10000.0)),
        },
        "table": table_rows,
    })


@app.route("/api/optimize", methods=["POST"])
def api_optimize():
    payload = request.get_json(silent=True) or {}
    game_name = payload.get("name", "PUBG: BATTLEGROUNDS")
    start_idx = payload.get("start_idx")
    end_idx = payload.get("end_idx")
    _, I_obs, _, _, _ = get_game_series(game_name, start_idx, end_idx)
    if I_obs is None:
        return jsonify({"error": "Game tidak ditemukan"}), 404

    t_data = np.arange(len(I_obs), dtype=float)
    beta_opt, gamma_opt, N_opt = optimize_sir_parameters(t_data, I_obs)

    return jsonify({
        "beta": round(beta_opt, 4),
        "gamma": round(gamma_opt, 4),
        "N": round(N_opt, 0),
    })


@app.route("/api/export-csv")
def api_export_csv():
    game_name = request.args.get("name", "PUBG: BATTLEGROUNDS")
    start_idx = request.args.get("start_idx", type=int)
    end_idx = request.args.get("end_idx", type=int)
    beta = request.args.get("beta", 0.8842, type=float)
    gamma = request.args.get("gamma", 0.1913, type=float)
    N = request.args.get("N", 3296181.0, type=float)
    h = request.args.get("h", 0.1, type=float)

    months_label, I_obs, _, _, _ = get_game_series(game_name, start_idx, end_idx)
    if I_obs is None:
        return jsonify({"error": "Game tidak ditemukan"}), 404

    t_data = np.arange(len(I_obs), dtype=float)
    _, y_sim = simulate_sir_rk4(t_data[-1], float(I_obs[0]), beta, gamma, N, h=h)
    stride = int(round(1.0 / h))
    I_pred = y_sim[::stride, 1][: len(I_obs)]

    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(["t_bulan", "bulan", "aktual_avg_players", "simulasi_rk4", "residual", "abs_error_pct"])
    for idx in range(len(I_obs)):
        obs_v = float(I_obs[idx])
        pred_v = float(I_pred[idx])
        res_v = obs_v - pred_v
        err_pct = abs(res_v / obs_v) * 100.0 if obs_v > 0 else ""
        writer.writerow([
            int(t_data[idx]),
            months_label[idx],
            obs_v,
            round(pred_v, 2),
            round(res_v, 2),
            round(err_pct, 2) if err_pct != "" else "",
        ])

    return Response(
        buf.getvalue(),
        mimetype="text/csv",
        headers={"Content-Disposition": "attachment; filename=hasil_simulasi_sir_rk4.csv"},
    )


if __name__ == "__main__":
    app.run(debug=True, use_reloader=False, host="127.0.0.1", port=5000)
