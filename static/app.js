const state = {
  games: [],
  cards: [],
  selectedGame: "PUBG: BATTLEGROUNDS",
  allMonths: [],
  startIdx: 0,
  endIdx: 20,
  beta: 0.8842,
  gamma: 0.1913,
  N: 3296181,
  h: 0.1,
  defaultParams: { beta: 0.8842, gamma: 0.1913, N: 3296181, h: 0.1 },
  simData: null,
};

const els = {
  searchInput: document.getElementById("searchInput"),
  searchClearBtn: document.getElementById("searchClearBtn"),
  cardsHeading: document.getElementById("cardsHeading"),
  cardsGrid: document.getElementById("cardsGrid"),
  toggleTuningBtn: document.getElementById("toggleTuningBtn"),
  tuningPanel: document.getElementById("tuningPanel"),
  activeGameTitle: document.getElementById("activeGameTitle"),
  activeGameSub: document.getElementById("activeGameSub"),
  gameSelect: document.getElementById("gameSelect"),
  startMonthSelect: document.getElementById("startMonthSelect"),
  endMonthSelect: document.getElementById("endMonthSelect"),
  hSelect: document.getElementById("hSelect"),
  betaSlider: document.getElementById("betaSlider"),
  gammaSlider: document.getElementById("gammaSlider"),
  nSlider: document.getElementById("nSlider"),
  nNumber: document.getElementById("nNumber"),
  betaValText: document.getElementById("betaValText"),
  gammaValText: document.getElementById("gammaValText"),
  nValText: document.getElementById("nValText"),
  optimizeBtn: document.getElementById("optimizeBtn"),
  resetBtn: document.getElementById("resetBtn"),
  exportCsvBtn: document.getElementById("exportCsvBtn"),
  kpiBeta: document.getElementById("kpiBeta"),
  kpiGamma: document.getElementById("kpiGamma"),
  kpiR0: document.getElementById("kpiR0"),
  kpiDur: document.getElementById("kpiDur"),
  kpiRmse: document.getElementById("kpiRmse"),
  kpiR2: document.getElementById("kpiR2"),
  validasiCanvas: document.getElementById("validasiCanvas"),
  validasiTooltip: document.getElementById("validasiTooltip"),
  sirCanvas: document.getElementById("sirCanvas"),
  residualCanvas: document.getElementById("residualCanvas"),
  interpBox: document.getElementById("interpBox"),
  massCheckBox: document.getElementById("massCheckBox"),
  evalTableBody: document.getElementById("evalTableBody"),
};

function fmtNum(n, dec = 0) {
  return Number(n).toLocaleString("en-US", {
    minimumFractionDigits: dec,
    maximumFractionDigits: dec,
  });
}

function fmtCompact(n) {
  if (n >= 1e6) return (n / 1e6).toFixed(2) + "M";
  if (n >= 1e3) return (n / 1e3).toFixed(1) + "K";
  return fmtNum(n, 0);
}

function buildSparklineSvg(points) {
  if (!points || points.length < 2) return "";
  const w = 240;
  const h = 24;
  const step = w / (points.length - 1);
  const coords = points.map((v, i) => `${(i * step).toFixed(1)},${(h - 2 - v * (h - 5)).toFixed(1)}`);
  const d = "M " + coords.join(" L ");
  const fillD = `${d} L ${w},${h} L 0,${h} Z`;
  return `
    <svg viewBox="0 0 ${w} ${h}" width="100%" height="24" preserveAspectRatio="none">
      <path d="${fillD}" fill="rgba(255,33,154,0.22)"></path>
      <path d="${d}" fill="none" stroke="#180828" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"></path>
    </svg>
  `;
}

function buildGameArtworkSvg(gameName, idx) {
  const theme = idx % 3;
  if (theme === 0) {
    // Bright sky & floating battle-island scene (inspired by Card 1 in reference)
    return `
      <svg class="game-card-bg" viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id="skyA${idx}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#64dcff"/>
            <stop offset="100%" stop-color="#c4f6ff"/>
          </linearGradient>
        </defs>
        <rect width="320" height="200" fill="url(#skyA${idx})"/>
        <!-- Clouds -->
        <ellipse cx="48" cy="48" rx="34" ry="15" fill="#fff"/>
        <ellipse cx="72" cy="44" rx="22" ry="13" fill="#fff"/>
        <ellipse cx="148" cy="76" rx="28" ry="11" fill="#fff" opacity="0.85"/>
        <!-- Parachute / Air Drop -->
        <path d="M84 42 C84 22, 114 22, 114 42 Z" fill="#ff219a" stroke="#180828" stroke-width="2"/>
        <line x1="88" y1="42" x2="97" y2="62" stroke="#180828" stroke-width="1.5"/>
        <line x1="110" y1="42" x2="101" y2="62" stroke="#180828" stroke-width="1.5"/>
        <rect x="92" y="61" width="14" height="12" rx="2" fill="#ffe100" stroke="#180828" stroke-width="2"/>
        <!-- Distant Hills & Island -->
        <path d="M0 150 Q65 92 140 132 T280 120 L320 140 L320 200 L0 200 Z" fill="#32b86d" stroke="#180828" stroke-width="2"/>
        <path d="M180 148 Q240 94 320 124 L320 200 L180 200 Z" fill="#238a52"/>
        <!-- Retro Tower / Landmark -->
        <rect x="44" y="98" width="22" height="36" fill="#ff6b35" stroke="#180828" stroke-width="2"/>
        <polygon points="40,98 55,82 70,98" fill="#ffe100" stroke="#180828" stroke-width="2"/>
      </svg>
    `;
  }
  if (theme === 1) {
    // Neon cosmic synthwave horizon (inspired by Card 2 in reference)
    return `
      <svg class="game-card-bg" viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id="skyB${idx}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#191668"/>
            <stop offset="55%" stop-color="#6c1dc9"/>
            <stop offset="100%" stop-color="#ff219a"/>
          </linearGradient>
        </defs>
        <rect width="320" height="200" fill="url(#skyB${idx})"/>
        <!-- Sun / Planet -->
        <circle cx="96" cy="88" r="38" fill="#ffe100" opacity="0.92"/>
        <rect x="52" y="90" width="90" height="4" fill="#a824d1"/>
        <rect x="52" y="100" width="90" height="5" fill="#d922ab"/>
        <!-- Laser streaks -->
        <line x1="20" y1="36" x2="110" y2="70" stroke="#46d6ff" stroke-width="3" stroke-linecap="round"/>
        <line x1="250" y1="62" x2="310" y2="88" stroke="#46d6ff" stroke-width="2.5" stroke-linecap="round"/>
        <!-- Neon Grid Horizon -->
        <path d="M0 116 L320 116 L320 200 L0 200 Z" fill="#21094e"/>
        <path d="M160 116 L10 200 M160 116 L80 200 M160 116 L160 200 M160 116 L240 200 M160 116 L310 200" stroke="#46d6ff" stroke-width="1.6" opacity="0.75"/>
        <line x1="0" y1="132" x2="320" y2="132" stroke="#ff219a" stroke-width="1.5" opacity="0.7"/>
        <line x1="0" y1="152" x2="320" y2="152" stroke="#ff219a" stroke-width="1.5" opacity="0.7"/>
      </svg>
    `;
  }
  // Warm golden sunset arena (inspired by Card 3 in reference)
  return `
    <svg class="game-card-bg" viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id="skyC${idx}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#ffe799"/>
          <stop offset="60%" stop-color="#ffb85c"/>
          <stop offset="100%" stop-color="#f26b3a"/>
        </linearGradient>
      </defs>
      <rect width="320" height="200" fill="url(#skyC${idx})"/>
      <circle cx="92" cy="76" r="28" fill="#fff5cc"/>
      <!-- City / Arena silhouettes -->
      <path d="M0 132 L28 132 L28 104 L52 104 L52 126 L88 126 L88 86 L122 86 L122 124 L176 124 L176 96 L216 96 L216 126 L266 126 L266 106 L320 106 L320 200 L0 200 Z" fill="#5b2d1b"/>
      <!-- Helicopter / Arcade silhouette -->
      <line x1="126" y1="62" x2="184" y2="62" stroke="#180828" stroke-width="3" stroke-linecap="round"/>
      <ellipse cx="156" cy="74" rx="18" ry="8" fill="#180828"/>
      <line x1="138" y1="74" x2="112" y2="68" stroke="#180828" stroke-width="3"/>
    </svg>
  `;
}

const GAME_IMAGES = {
  "PUBG: BATTLEGROUNDS": "/static/images/pubg.jpg",
  "HELLDIVERS™ 2": "/static/images/helldivers2.jpg",
  "Z1 Battle Royale": "/static/images/z1.jpg",
};

function renderCards() {
  const cards = state.cards.slice(0, 6);
  els.cardsGrid.innerHTML = "";

  if (cards.length === 0) {
    els.cardsGrid.innerHTML = `<div class="game-card"><div class="game-card-title">Tidak ada game cocok</div><div class="game-card-stat">Coba kata kunci lain di kotak Search.</div></div>`;
    return;
  }

  cards.forEach((c, idx) => {
    const card = document.createElement("div");
    card.className = "game-card" + (c.name === state.selectedGame ? " is-selected" : "");
    const activeBadge = c.name === state.selectedGame ? `<span class="art-active-pill">AKTIF ✓</span>` : `<span class="art-pill">${c.tag}</span>`;
    const imgUrl = c.image || GAME_IMAGES[c.name];
    const mediaHtml = imgUrl
      ? `<img class="game-card-img" src="${imgUrl}" alt="${c.name}" />`
      : buildGameArtworkSvg(c.name, idx);
    card.innerHTML = `
      <div class="game-card-frame">
        ${mediaHtml}
        <div class="game-card-notch">
          <div class="game-card-meta">
            <div class="game-card-title" title="${c.name}">${c.name}</div>
            <div class="game-card-stat">${fmtCompact(c.peak_avg)} Avg</div>
          </div>
          <div class="circle-badge">RK4</div>
        </div>
        <div class="game-card-hud">
          <div class="art-header-row">
            <span class="art-pill">${c.period}</span>
            ${activeBadge}
          </div>
          ${buildSparklineSvg(c.sparkline)}
        </div>
      </div>
    `;
    card.addEventListener("click", () => selectGame(c.name));
    els.cardsGrid.appendChild(card);
  });
}

async function fetchGames(query = "") {
  const res = await fetch(`/api/games?q=${encodeURIComponent(query)}`);
  const data = await res.json();
  state.cards = data.cards;
  state.games = data.games;

  els.cardsHeading.textContent = query ? `Hasil pencarian: "${query}"` : "Most popular";

  const currentVal = state.selectedGame;
  els.gameSelect.innerHTML = "";
  const list = [...new Set([currentVal, ...data.cards.map((c) => c.name), ...data.games])];
  list.forEach((g) => {
    const opt = document.createElement("option");
    opt.value = g;
    opt.textContent = g;
    if (g === currentVal) opt.selected = true;
    els.gameSelect.appendChild(opt);
  });

  renderCards();
}

async function selectGame(gameName) {
  state.selectedGame = gameName;
  els.gameSelect.value = gameName;
  renderCards();

  const res = await fetch(`/api/game-meta?name=${encodeURIComponent(gameName)}`);
  const meta = await res.json();
  if (meta.error) return;

  state.allMonths = meta.all_months;
  state.startIdx = meta.start_idx;
  state.endIdx = meta.end_idx;
  state.defaultParams = { ...meta.default_params };

  state.beta = meta.default_params.beta;
  state.gamma = meta.default_params.gamma;
  state.N = meta.default_params.N;
  state.h = meta.default_params.h;

  // Populate month selects
  els.startMonthSelect.innerHTML = "";
  els.endMonthSelect.innerHTML = "";
  meta.all_months.forEach((m, i) => {
    const o1 = document.createElement("option");
    o1.value = i;
    o1.textContent = m;
    if (i === state.startIdx) o1.selected = true;
    els.startMonthSelect.appendChild(o1);

    const o2 = document.createElement("option");
    o2.value = i;
    o2.textContent = m;
    if (i === state.endIdx) o2.selected = true;
    els.endMonthSelect.appendChild(o2);
  });

  syncInputsFromState(meta.bounds);
  await runSimulation();
}

function syncInputsFromState(bounds) {
  if (bounds) {
    els.nSlider.min = Math.round(bounds.min_N);
    els.nSlider.max = Math.round(bounds.max_N);
    els.nNumber.min = Math.round(bounds.min_N);
    els.nNumber.max = Math.round(bounds.max_N);
  }
  els.betaSlider.value = state.beta;
  els.gammaSlider.value = state.gamma;
  els.nSlider.value = Math.round(state.N);
  els.nNumber.value = Math.round(state.N);
  els.hSelect.value = String(state.h);

  els.betaValText.textContent = Number(state.beta).toFixed(4);
  els.gammaValText.textContent = Number(state.gamma).toFixed(4);
  els.nValText.textContent = fmtNum(state.N, 0);
}

let simTimer = null;
function scheduleSimulation() {
  clearTimeout(simTimer);
  simTimer = setTimeout(runSimulation, 80);
}

async function runSimulation() {
  const res = await fetch("/api/simulate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: state.selectedGame,
      start_idx: state.startIdx,
      end_idx: state.endIdx,
      beta: state.beta,
      gamma: state.gamma,
      N: state.N,
      h: state.h,
    }),
  });
  const data = await res.json();
  if (data.error) return;
  state.simData = data;

  syncInputsFromState(data.bounds);
  updateUI(data);
}

function updateUI(d) {
  const p = d.params;
  const m = d.metrics;
  els.activeGameTitle.textContent = d.name;
  els.activeGameSub.textContent = `Periode: ${d.months[0]} s.d. ${d.months[d.months.length - 1]} (${d.months.length} bulan) • I₀ = ${fmtNum(d.I_obs[0], 0)} pemain rata-rata • RK4 Manual (h = ${p.h})`;

  els.kpiBeta.textContent = `${p.beta.toFixed(4)}/bln`;
  els.kpiGamma.textContent = `${p.gamma.toFixed(4)}/bln`;
  els.kpiR0.textContent = p.R0.toFixed(2);
  els.kpiDur.textContent = `${p.active_duration.toFixed(2)} bln`;
  els.kpiRmse.textContent = fmtNum(m.rmse, 0);
  els.kpiR2.textContent = m.r2.toFixed(4);

  const r0Desc =
    p.R0 > 1
      ? `Nilai <strong>R₀ = ${p.R0.toFixed(2)} &gt; 1</strong> menunjukkan <em>hype</em> mampu menyebar secara eksponensial menuju puncak viralitas sebelum berangsur menurun.`
      : `Nilai <strong>R₀ = ${p.R0.toFixed(2)} &le; 1</strong> menunjukkan penyebaran viral tidak cukup kuat sehingga jumlah pemain aktif cenderung meluruh sejak awal.`;

  els.interpBox.innerHTML = `
    <strong>💡 Interpretasi Parameter (${d.name}):</strong><br>
    • <strong>Laju Viralitas (β = ${p.beta.toFixed(4)}/bln):</strong> Setiap pemain aktif menarik rata-rata ${p.beta.toFixed(2)} calon pemain baru per bulan saat pasar potensial masih penuh.<br>
    • <strong>Laju Kebosanan / Churn (γ = ${p.gamma.toFixed(4)}/bln):</strong> Sekitar ${(p.gamma * 100).toFixed(2)}% pemain aktif berhenti per bulan (durasi keterlibatan rata-rata <strong>${p.active_duration.toFixed(2)} bulan</strong>).<br>
    • ${r0Desc}<br>
    • <strong>Akurasi Validasi:</strong> RMSE = <strong>${fmtNum(m.rmse, 2)}</strong> | MAE = <strong>${fmtNum(m.mae, 2)}</strong> | MAPE = <strong>${m.mape.toFixed(2)}%</strong> | R² = <strong>${m.r2.toFixed(4)}</strong>.
  `;

  els.massCheckBox.innerHTML = `
    <strong>✅ Verifikasi Hukum Kekekalan Populasi SIR:</strong> <code>max |S(t) + I(t) + R(t) - N| = ${m.mass_conservation_err.toExponential(3)}</code>
    (Kapasitas Populasi Potensial N = <strong>${fmtNum(p.N, 0)}</strong>).
  `;

  // Table
  els.evalTableBody.innerHTML = d.table
    .map(
      (r) => `
      <tr>
        <td>${r.t}</td>
        <td><strong>${r.month}</strong></td>
        <td>${fmtNum(r.actual, 2)}</td>
        <td>${fmtNum(r.predicted, 2)}</td>
        <td style="color:${r.residual >= 0 ? "#2e8b12" : "#d62728"}">${r.residual >= 0 ? "+" : ""}${fmtNum(r.residual, 2)}</td>
        <td>${r.error_pct.toFixed(2)}%</td>
      </tr>`
    )
    .join("");

  drawValidasiChart(d);
  drawSirChart(d);
  drawResidualChart(d);
}

/* ================= CANVAS CHART RENDERERS ================= */
function drawAxesAndGrid(ctx, W, H, pad, xLabels, yMax, yMin = 0, title = "") {
  ctx.clearRect(0, 0, W, H);
  const plotW = W - pad.l - pad.r;
  const plotH = H - pad.t - pad.b;

  // Grid horizontal
  ctx.strokeStyle = "rgba(17,17,17,0.12)";
  ctx.lineWidth = 1;
  ctx.font = "700 11px Plus Jakarta Sans, sans-serif";
  ctx.fillStyle = "#111";

  const yTicks = 5;
  for (let i = 0; i <= yTicks; i++) {
    const val = yMin + ((yMax - yMin) * i) / yTicks;
    const py = pad.t + plotH - (i / yTicks) * plotH;
    ctx.beginPath();
    ctx.moveTo(pad.l, py);
    ctx.lineTo(W - pad.r, py);
    ctx.stroke();
    ctx.textAlign = "right";
    ctx.fillText(fmtCompact(val), pad.l - 8, py + 4);
  }

  // Axes frame
  ctx.strokeStyle = "#111";
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(pad.l, pad.t);
  ctx.lineTo(pad.l, H - pad.b);
  ctx.lineTo(W - pad.r, H - pad.b);
  ctx.stroke();

  // X ticks
  const step = Math.max(1, Math.floor(xLabels.length / 10));
  ctx.textAlign = "center";
  xLabels.forEach((lbl, idx) => {
    if (idx % step === 0 || idx === xLabels.length - 1) {
      const px = pad.l + (idx / Math.max(1, xLabels.length - 1)) * plotW;
      ctx.fillText(lbl, px, H - pad.b + 18);
    }
  });

  if (title) {
    ctx.textAlign = "left";
    ctx.font = "800 14px Plus Jakarta Sans, sans-serif";
    ctx.fillText(title, pad.l, 22);
  }
}

function drawValidasiChart(d) {
  const canvas = els.validasiCanvas;
  const ctx = canvas.getContext("2d");
  const W = canvas.width;
  const H = canvas.height;
  const pad = { t: 40, r: 24, b: 36, l: 64 };
  const plotW = W - pad.l - pad.r;
  const plotH = H - pad.t - pad.b;

  const yMax = Math.max(...d.I_obs, ...d.I_sim) * 1.12 || 100;
  const xMax = Math.max(1, d.t_data[d.t_data.length - 1]);

  drawAxesAndGrid(ctx, W, H, pad, d.months, yMax, 0, `Overlay Simulasi RK4 (Garis) vs Data Aktual (Titik) — ${d.name}`);

  const toX = (t) => pad.l + (t / xMax) * plotW;
  const toY = (v) => pad.t + plotH - (v / yMax) * plotH;

  // RK4 smooth line
  ctx.strokeStyle = "#ff1e9c";
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  d.t_sim.forEach((t, i) => {
    const x = toX(t);
    const y = toY(d.I_sim[i]);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();

  // Scatter actual
  d.t_data.forEach((t, i) => {
    const x = toX(t);
    const y = toY(d.I_obs[i]);
    ctx.fillStyle = "#5b00b8";
    ctx.strokeStyle = "#111";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  });

  // Legend
  ctx.fillStyle = "#fff";
  ctx.strokeStyle = "#111";
  ctx.lineWidth = 2;
  ctx.fillRect(W - 260, 12, 236, 48);
  ctx.strokeRect(W - 260, 12, 236, 48);
  ctx.fillStyle = "#5b00b8";
  ctx.beginPath();
  ctx.arc(W - 242, 27, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#111";
  ctx.font = "700 12px Plus Jakarta Sans, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("Data Aktual (Steamcharts)", W - 228, 31);

  ctx.strokeStyle = "#ff1e9c";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(W - 248, 47);
  ctx.lineTo(W - 234, 47);
  ctx.stroke();
  ctx.fillText("Simulasi RK4 Manual", W - 228, 51);
}

function drawSirChart(d) {
  const canvas = els.sirCanvas;
  const ctx = canvas.getContext("2d");
  const W = canvas.width;
  const H = canvas.height;
  const pad = { t: 40, r: 24, b: 36, l: 64 };
  const plotW = W - pad.l - pad.r;
  const plotH = H - pad.t - pad.b;

  const yMax = d.params.N * 1.05 || 100;
  const xMax = Math.max(1, d.t_data[d.t_data.length - 1]);
  drawAxesAndGrid(ctx, W, H, pad, d.months, yMax, 0, "Dinamika 3 Kompartemen SIR: S(t), I(t), R(t)");

  const toX = (t) => pad.l + (t / xMax) * plotW;
  const toY = (v) => pad.t + plotH - (v / yMax) * plotH;

  const series = [
    { arr: d.S_sim, color: "#74c71f", label: "S(t) Potensial" },
    { arr: d.I_sim, color: "#ff1e9c", label: "I(t) Aktif (RK4)" },
    { arr: d.R_sim, color: "#5b00b8", label: "R(t) Churned" },
  ];

  series.forEach((s) => {
    ctx.strokeStyle = s.color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    d.t_sim.forEach((t, i) => {
      const x = toX(t);
      const y = toY(s.arr[i]);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
  });

  // Legend
  ctx.fillStyle = "#fff";
  ctx.strokeStyle = "#111";
  ctx.lineWidth = 2;
  ctx.fillRect(W - 210, 12, 186, 68);
  ctx.strokeRect(W - 210, 12, 186, 68);
  ctx.font = "700 12px Plus Jakarta Sans, sans-serif";
  ctx.textAlign = "left";
  series.forEach((s, i) => {
    const yy = 28 + i * 19;
    ctx.strokeStyle = s.color;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(W - 198, yy);
    ctx.lineTo(W - 178, yy);
    ctx.stroke();
    ctx.fillStyle = "#111";
    ctx.fillText(s.label, W - 170, yy + 4);
  });
}

function drawResidualChart(d) {
  const canvas = els.residualCanvas;
  const ctx = canvas.getContext("2d");
  const W = canvas.width;
  const H = canvas.height;
  const pad = { t: 38, r: 24, b: 36, l: 64 };
  const plotW = W - pad.l - pad.r;
  const plotH = H - pad.t - pad.b;

  const residuals = d.table.map((r) => r.residual);
  const absMax = Math.max(...residuals.map((r) => Math.abs(r))) * 1.15 || 100;
  drawAxesAndGrid(ctx, W, H, pad, d.months, absMax, -absMax, "Residual Bulanan (Aktual − Simulasi RK4)");

  const zeroY = pad.t + plotH / 2;
  ctx.strokeStyle = "#111";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(pad.l, zeroY);
  ctx.lineTo(W - pad.r, zeroY);
  ctx.stroke();

  const barW = Math.max(8, (plotW / residuals.length) * 0.62);
  residuals.forEach((res, idx) => {
    const cx = pad.l + (idx / Math.max(1, residuals.length - 1)) * plotW;
    const barH = (Math.abs(res) / absMax) * (plotH / 2);
    const y = res >= 0 ? zeroY - barH : zeroY;
    ctx.fillStyle = res >= 0 ? "#74c71f" : "#ff1e9c";
    ctx.strokeStyle = "#111";
    ctx.lineWidth = 1.6;
    ctx.fillRect(cx - barW / 2, y, barW, barH);
    ctx.strokeRect(cx - barW / 2, y, barW, barH);
  });
}

/* ================= HOVER TOOLTIP FOR VALIDASI CANVAS ================= */
els.validasiCanvas.addEventListener("mousemove", (e) => {
  const d = state.simData;
  if (!d) return;
  const rect = els.validasiCanvas.getBoundingClientRect();
  const scaleX = els.validasiCanvas.width / rect.width;
  const mx = (e.clientX - rect.left) * scaleX;
  const padL = 64;
  const plotW = els.validasiCanvas.width - 64 - 24;
  const xMax = Math.max(1, d.t_data[d.t_data.length - 1]);

  let bestIdx = 0;
  let bestDist = Infinity;
  d.t_data.forEach((t, i) => {
    const px = padL + (t / xMax) * plotW;
    const dist = Math.abs(mx - px);
    if (dist < bestDist) {
      bestDist = dist;
      bestIdx = i;
    }
  });

  if (bestDist < 26) {
    const row = d.table[bestIdx];
    els.validasiTooltip.style.display = "block";
    els.validasiTooltip.style.left = `${Math.min(e.offsetX + 14, rect.width - 210)}px`;
    els.validasiTooltip.style.top = `${Math.max(e.offsetY - 60, 10)}px`;
    els.validasiTooltip.innerHTML = `
      <div>${row.month} (t = ${row.t})</div>
      <div>Aktual: ${fmtNum(row.actual, 0)}</div>
      <div>RK4: ${fmtNum(row.predicted, 0)}</div>
      <div>Error: ${row.error_pct.toFixed(2)}%</div>
    `;
  } else {
    els.validasiTooltip.style.display = "none";
  }
});

els.validasiCanvas.addEventListener("mouseleave", () => {
  els.validasiTooltip.style.display = "none";
});

/* ================= EVENT LISTENERS ================= */
let searchTimer = null;
els.searchInput.addEventListener("input", () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => fetchGames(els.searchInput.value.trim()), 180);
});

els.searchClearBtn.addEventListener("click", () => {
  if (els.searchInput.value) {
    els.searchInput.value = "";
    fetchGames("");
  }
});

els.toggleTuningBtn.addEventListener("click", () => {
  els.tuningPanel.classList.toggle("is-collapsed");
});

els.gameSelect.addEventListener("change", (e) => selectGame(e.target.value));

els.startMonthSelect.addEventListener("change", () => {
  const s = Number(els.startMonthSelect.value);
  const e = Number(els.endMonthSelect.value);
  state.startIdx = s;
  if (e <= s) {
    state.endIdx = Math.min(state.allMonths.length - 1, s + 1);
    els.endMonthSelect.value = state.endIdx;
  }
  runSimulation();
});

els.endMonthSelect.addEventListener("change", () => {
  const s = Number(els.startMonthSelect.value);
  const e = Number(els.endMonthSelect.value);
  if (e <= s) {
    state.endIdx = Math.min(state.allMonths.length - 1, s + 1);
    els.endMonthSelect.value = state.endIdx;
  } else {
    state.endIdx = e;
  }
  runSimulation();
});

els.hSelect.addEventListener("change", () => {
  state.h = Number(els.hSelect.value);
  runSimulation();
});

els.betaSlider.addEventListener("input", () => {
  state.beta = Number(els.betaSlider.value);
  els.betaValText.textContent = state.beta.toFixed(4);
  scheduleSimulation();
});

els.gammaSlider.addEventListener("input", () => {
  state.gamma = Number(els.gammaSlider.value);
  els.gammaValText.textContent = state.gamma.toFixed(4);
  scheduleSimulation();
});

els.nSlider.addEventListener("input", () => {
  state.N = Number(els.nSlider.value);
  els.nNumber.value = state.N;
  els.nValText.textContent = fmtNum(state.N, 0);
  scheduleSimulation();
});

els.nNumber.addEventListener("change", () => {
  state.N = Number(els.nNumber.value);
  els.nSlider.value = state.N;
  els.nValText.textContent = fmtNum(state.N, 0);
  runSimulation();
});

els.optimizeBtn.addEventListener("click", async () => {
  els.optimizeBtn.disabled = true;
  els.optimizeBtn.textContent = "⏳ Mengoptimasi RK4...";
  try {
    const res = await fetch("/api/optimize", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: state.selectedGame,
        start_idx: state.startIdx,
        end_idx: state.endIdx,
      }),
    });
    const opt = await res.json();
    if (!opt.error) {
      state.beta = opt.beta;
      state.gamma = opt.gamma;
      state.N = opt.N;
      await runSimulation();
    }
  } finally {
    els.optimizeBtn.disabled = false;
    els.optimizeBtn.textContent = "✨ Optimasi Otomatis";
  }
});

els.resetBtn.addEventListener("click", async () => {
  state.beta = state.defaultParams.beta;
  state.gamma = state.defaultParams.gamma;
  state.N = state.defaultParams.N;
  state.h = state.defaultParams.h;
  await runSimulation();
});

els.exportCsvBtn.addEventListener("click", () => {
  const qs = new URLSearchParams({
    name: state.selectedGame,
    start_idx: state.startIdx,
    end_idx: state.endIdx,
    beta: state.beta,
    gamma: state.gamma,
    N: state.N,
    h: state.h,
  });
  window.location.href = `/api/export-csv?${qs.toString()}`;
});

// Tabs switching + nav links
document.querySelectorAll(".tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
    document.querySelectorAll(".tab-pane").forEach((p) => p.classList.remove("active"));
    btn.classList.add("active");
    document.getElementById(btn.dataset.tab).classList.add("active");
  });
});

document.querySelectorAll(".nav-link").forEach((lnk) => {
  lnk.addEventListener("click", () => {
    const target = lnk.dataset.nav;
    if (target === "sir") {
      document.querySelector('[data-tab="tab-sir"]').click();
    } else if (target === "error") {
      document.querySelector('[data-tab="tab-error"]').click();
    }
  });
});

// Boot
(async function init() {
  await fetchGames("");
  await selectGame("PUBG: BATTLEGROUNDS");
})();
