# HimVigil v2 — Himalayan Avalanche & Snowmelt Forecasting Platform

A local-first alpine hazard forecasting and decision-support platform combining **live Open-Meteo meteorological rolling histories**, **Horn 3×3 DEM terrain analysis (Copernicus DEM GLO-90)**, a **calibrated XGBoost v2 classifier trained on HiAVALDB + ERA5-Land**, **real signed TreeSHAP explanations**, and a **SWE-bounded snowmelt / flash-flood runoff engine**.

> **Disclaimer:** HimVigil is a research and decision-support prototype — **not** an official warning from DGRE, NDMA, SDMA, or SLF. Do not rely on it as the sole source for backcountry travel or evacuation decisions.

---

## Key Capabilities

1. **EAWS 5-Level Forecast Map**: Interactive Leaflet map with Topo / Satellite / Light basemaps, EAWS-numbered sector markers (`1 Low` → `5 Very High`), and click-anywhere coordinate evaluation using **Horn's 3×3 central-difference slope/aspect/curvature** sampling on Copernicus DEM GLO-90.
2. **Calibrated Avalanche ML Engine (`ml-service/`)**:
   - Trained on **exact-date, weather-triggered snow avalanches** from `HiAVALDB.csv` (excluding missing dates, glacier detachments, rock avalanches, and earthquake triggers).
   - Joined to **Open-Meteo ERA5-Land Archive** in **exact SI unit parity** with live inference (`wind` in `m/s`, `snowfall` & `snow_depth` in `cm`, `rain` in `mm`, `temp`/`dewpoint` in `°C`, `pressure` in `hPa`).
   - Uses **hard negatives from the exact same mountain coordinates & winter seasons** (only on snow-covered days `snow_depth >= 5 cm`, excluding ±3 days around events).
   - **25 rolling antecedent features** (24h/48h/72h/7d snowfall, 24h/72h rain, 72h temp trend, diurnal swing, wind-slab loading index, rain-on-snow, freeze-thaw, seasonal sin/cos).
   - Benchmarked via **Leave-Season-Out Group CV** across Logistic Regression, Random Forest, HistGradientBoosting, and XGBoost, with **OOF Isotonic probability calibration** exported as pure JSON (`artifacts/calibrator.json`).
   - **Real signed TreeSHAP** log-odds contributions (`pred_contribs=True`), unmodified.
3. **Active Avalanche Problem Detection**: Rule-based diagnostic tags (*New Snow*, *Wind Slab*, *Wet Snow*, *Rain-on-Snow*, *Persistent Weak Layer*) paired with wind-aspect leeward/windward alignment.
4. **Physically Grounded Snowmelt & Flash Flood / GLOF Engine**: Degree-day melt **bounded by available snowpack SWE**, rainfall saturation, rain-on-snow acceleration, and mapped glacial-basin sensitivity. Dry warm days with zero snowpack and zero rain properly score near `0`.
5. **72-Hour Rolling Meteorogram**: Dual-axis Chart.js hourly chart plotting temperature, snowfall, and wind speed directly from Open-Meteo `past_days=7` history.
6. **Sector Matrix, What-If Lab & Live Model Card**: Purely dynamic EAWS filtering, full SI-unit scenario sandbox, and live transparency tab reading `/api/model-card`.

---

## Architecture

```text
React 19 + Vite + Leaflet + Chart.js  (http://localhost:5173)
              │
              ▼  /api/*
Express Backend Orchestrator           (http://127.0.0.1:5000)
  ├── weatherService.js  — Open-Meteo Forecast (past_days=7, wind m/s),
  │                        lapse-rate + hypsometric pressure correction,
  │                        Horn 3×3 DEM (Copernicus GLO-90)
  ├── floodService.js    — SWE-bounded degree-day melt & rainfall runoff
  ├── mlClient.js        — FastAPI client + transparent physics fallback
  └── historyService.js  — File-backed audit log (backend/data/history.json)
              │
              ▼  /predict, /health, /model-card
FastAPI ML Microservice                (http://127.0.0.1:8000)
  ├── artifacts/model.json          — Native XGBoost v2 booster
  ├── artifacts/calibrator.json     — Pure-JSON isotonic calibration curve
  ├── artifacts/feature_schema.json — Exact 25-feature contract & medians
  └── artifacts/model_card.json     — Verified CV/test metrics & limitations
```

---

## Local Setup & Commands

### Prerequisites
- **Node.js** 18+
- **Python** 3.10+ with virtual environment at `.venv/`

### Install Dependencies
```bash
npm install
npm --prefix backend install
npm --prefix frontend install
.venv\Scripts\python.exe -m pip install -r ml-service/requirements.txt
```

### Rebuild Dataset & Retrain Model (Local)
```bash
# Fetches & caches ERA5-Land archives locally under ml-service/data/cache/
npm run train
# or step by step:
.venv\Scripts\python.exe ml-service/training/build_dataset.py
.venv\Scripts\python.exe ml-service/training/train.py
```

### Run All Services Locally
```bash
npm run dev:all
```
- Frontend: `http://localhost:5173`
- Backend API: `http://127.0.0.1:5000`
- ML Service & Swagger docs: `http://127.0.0.1:8000/docs`

### Build & Lint Frontend
```bash
npm run lint
npm run build
```

---

## API Endpoints (`backend/routes/api.js`)
- `GET /health` — Backend health check
- `GET /api/villages?refresh=true` — Live evaluations for all 10 verified Himalayan sectors
- `GET /api/risk/:villageId` — Detailed evaluation (`404` on unknown ID)
- `POST /api/predict-coordinate` — `{ lat, lng, slope_angle? }` (`400` on invalid bounds)
- `POST /api/simulate` — Full SI-unit What-If scenario inference
- `GET /api/alerts` — Sectors at `EAWS >= 3` or `High` flood risk
- `GET /api/dispatch/:villageId` — Structured advisory (`404` on unknown ID)
- `GET /api/history` / `GET /api/history/:villageId` — Persistent evaluation log
- `GET /api/model-status` / `GET /api/model-card` — Live ML health & verified model card
- `GET /api/weather?lat=...&lng=...` — Direct normalized Open-Meteo telemetry
