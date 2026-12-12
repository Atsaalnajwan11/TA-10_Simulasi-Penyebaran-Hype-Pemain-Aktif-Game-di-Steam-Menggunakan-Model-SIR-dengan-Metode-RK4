# TA-10 — Simulasi Penyebaran Hype Pemain Aktif Game di Steam (Model SIR + RK4)

Proyek ini berisi implementasi **Tugas Akhir 10 (TA-10)** Mata Praktikum **Pemodelan dan Simulasi**:
- **Mahasiswa:** Atsaal Najwan (NIM: `301240012`, Kelas `5A / Semester 5`)
- **Dosen Pengampu:** Mohammad Bayu Anggara, S.Kom., M.Kom.

## Isi Folder
1. `TA-10_sir_hype_game_steam_rk4.ipynb` — Notebook Jupyter lengkap sesuai instruksi TA-10:
   - Load & cleaning dataset `steamcharts.csv` (Kaggle *Steam Monthly Average Players*)
   - Definisi fungsi PDB `model_sir`
   - Implementasi manual `rk4_solver` (*from scratch*, tanpa `scipy.integrate`)
   - Parameter tuning manual (*Trial & Error*) dan otomatis (`Grid Search` + `scipy.optimize.curve_fit`)
   - Plot overlay (Scatter data aktual vs Line simulasi RK4), dinamika kompartemen $S, I, R$, analisis error (RMSE, MAE, MAPE, $R^2$), serta interpretasi parameter.
2. `app.py` & `pyproject.toml` — Aplikasi web **Flask** interaktif (siap lokal maupun *zero-config deploy* di **Vercel**).
3. `data/steam_games.json.gz` — Dataset ringkas terkompresi (6.566 game Steam) untuk runtime serverless Vercel yang cepat dan ringan.
4. `steamcharts.csv` — Dataset historis mentah untuk kebutuhan notebook lokal.
5. `.vercelignore` & `requirements.txt` — Konfigurasi dependensi ringan untuk Vercel.

## Cara Menjalankan di Lokal
```bash
pip install -r requirements.txt
python app.py
```
Buka `http://127.0.0.1:5000`.

Untuk menjalankan notebook Jupyter secara lokal:
```bash
pip install -r requirements-notebook.txt
```

## Cara Deploy ke Vercel
### Opsi 1: Via Vercel CLI
```bash
npm i -g vercel
vercel login
vercel --prod
```

### Opsi 2: Via GitHub + Dashboard Vercel
1. Push seluruh perubahan ke GitHub (pastikan `app.py`, `pyproject.toml`, `requirements.txt`, `.vercelignore`, `data/steam_games.json.gz`, `templates/`, dan `static/` ikut ter-commit, serta `vercel.json` dan `api/` sudah terhapus).
2. Buka **vercel.com → Add New Project → Import Repository** (atau klik **Redeploy** jika project sudah ada).
3. Vercel akan otomatis mendeteksi **Flask** (`app.py`) tanpa perlu *rewrite* manual.
