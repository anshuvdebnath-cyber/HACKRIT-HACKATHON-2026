# HimVigil

**Real-time Himalayan avalanche forecasting and snowmelt hazard command platform.**

HimVigil combines **high-resolution ECMWF IFS (~9 km) live weather forcing**, **Horn 3×3 Copernicus DEM GLO-90 terrain analysis**, a **multi-class XGBoost v3 EAWS danger classifier** trained on **36,467 peer-reviewed high-alpine snowpack observations**, **signed TreeSHAP explainability**, and a **SWE-bounded snowmelt / GLOF runoff engine** inside a dark, GPU-accelerated web interface.

> **Disclaimer:** HimVigil is a research and decision-support prototype — **not** an official warning from DGRE, NDMA, SDMA, or SLF. Always consult official bulletins before backcountry travel or evacuation decisions.

---

## Architecture

```mermaid
flowchart LR
    UI["React 19 + Vite + Leaflet + GSAP<br/>(Vercel Frontend)"] -->|"/api/*"| API["Express API v3<br/>(Vercel Serverless / Node)"]
    API -->|"ECMWF IFS ~9 km + GLO-90 DEM"| OM["Open-Meteo API"]
    API -->|"/predict, /health, /model-card"| ML["FastAPI + XGBoost v3<br/>(Render Docker / Python)"]
    ML --> ART["Pure JSON Artifacts<br/>(model.json, feature_schema.json, model_card.json)"]
    API --> FLOOD["SWE-Bounded Runoff<br/>& GLOF Engine"]
```

---

## Model & Scientific Performance (HimVigil v3)

Trained in [`ml-service/training/train_v3.py`](ml-service/training/train_v3.py) (reproducible notebook: [`ml-service/notebooks/himvigil_v3_training.ipynb`](ml-service/notebooks/himvigil_v3_training.ipynb)) on **two peer-reviewed operational avalanche datasets**:

1. **SLF Davos (Switzerland)** — Pérez-Guillén et al. (2022), *NHESS*, `doi:10.16904/envidat.330` (**29,102** station-days, 2001–2020, official EAWS 1–5 ratings).
2. **NORA3 / seNorge (Northern Norway)** — Eiselt et al. (2025), `doi:10.5281/zenodo.14528579` (**7,365** regional-days, 2016–2024, 4-level danger ratings).

| Metric | Old v2 (HiAVALDB only) | **HimVigil v3 (SLF + NORA3)** |
|---|---|---|
| Training Records | 2,148 | **36,467** *(17× larger)* |
| Future-Season `L3+` (Considerable+) ROC-AUC | 0.7932 | **0.9120** |
| Future-Season `L4+` (High/Very High) ROC-AUC | — | **0.9535** |
| Within **±1 EAWS Danger Level** | — | **99.16%** *(SLF holdout QWK 0.8103)* |
| **Zero-Shot Unseen Himalaya AUC** *(India/Nepal/Bhutan/Pakistan)* | 0.7058 | **0.7248** |

**Strongest Global TreeSHAP Drivers:** `7-Day Snow Load`, `24h New Snowfall`, `72h Storm Loading`, `Snow Water Equivalent (SWE)`, `Solar Radiation`, and `Total Snowpack Depth`.

All artifacts are exported as **pure JSON** (`model.json`, `feature_schema.json`, `model_card.json`) — zero binary `.pkl` files.

---

## Key Features

- **Minimal Editorial Landing Page:** Live non-interactive grainy WebGL ambient-orb shader, GSAP-animated scroll choreography, interactive 4-stage pipeline flow diagram, and an interactive **EAWS 1–5 Danger Rating** spectrum explorer.
- **Topographical Himalayan Command Map:** Defaults to **Topo** (`OpenTopoMap`, plus `Satellite` and `Dark` switchers). Click any Himalayan peak or slope for live **ECMWF IFS (~9 km)** weather, **Horn 3×3 DEM** slope/aspect/curvature, freezing level (0°C), soil base temperature, and real-time EAWS 1–5 scoring.
- **12 Himalayan Snow-Belt Regions:** Curated high-altitude corridors across **India** (Kashmir, Ladakh & Zanskar, Lahaul & Kullu, Kinnaur, Garhwal, Kumaon, Sikkim, Arunachal), **Nepal** (Annapurna/Langtang, Khumbu/Everest), **Bhutan**, and the **Karakoram**.
- **Explainable Hazard Breakdown:** Signed TreeSHAP log-odds chart (Red raises release risk, Blue stabilizes), active avalanche problem tags (*New Snow*, *Wind Slab*, *Wet Snow*, *Rain-on-Snow*, *Persistent Weak Layer*), 72-hour rolling meteorogram, and 15-minute telemetry trend chart.
- **What-If Scenario Simulator:** Full SI-unit sandbox with instant storm/wind/rain-on-snow/dry presets, smooth GSAP number/word/color transitions, and live ML scoring.
- **Field Safety & Model Card:** Avalanche safety checklist, Indian Himalayan emergency helplines, evaluation audit trail, and live holdout accuracy metrics.

---

## Project Structure

```text
├── api/index.js                           # Vercel serverless entry wrapping Express app
├── backend/
│   ├── server.js                          # Hardened Express v3 API + security headers + rate limiting
│   ├── routes/api.js                      # All REST endpoints (15-min cache, strict validation)
│   ├── services/weatherService.js         # Open-Meteo ECMWF IFS (~9 km) + Horn 3×3 DEM
│   ├── services/floodService.js           # SWE-bounded snowmelt & GLOF runoff engine
│   ├── services/mlClient.js               # FastAPI client + transparent physics fallback
│   ├── services/historyService.js         # Audit ring buffer (/tmp on Vercel)
│   └── services/logService.js             # Terminal-only live data-fetch logger
├── frontend/
│   ├── public/favicon.svg                 # Custom HimVigil alpine peak + beacon favicon
│   └── src/
│       ├── components/                    # Shader, Header, Landing, Map, Gauges, Charts, Simulator
│       ├── data/himalayanRegions.json     # 12 high-altitude Himalayan snow-belt corridors
│       └── services/riskService.js        # API client + EAWS scale + local preview
├── ml-service/
│   ├── main.py                            # Hardened FastAPI inference service (v3.0.0)
│   ├── Dockerfile                         # python:3.11-slim + libgomp1 + non-root appuser
│   ├── requirements.txt                   # Minimal production inference dependencies
│   ├── artifacts/                         # Pure JSON model, schema & model card
│   ├── training/train_v3.py               # Headless HimVigil v3 training script
│   ├── notebooks/himvigil_v3_training.ipynb # Full reproducible ML notebook
│   └── tests/verify_system.py             # 26-check isolated end-to-end test suite
├── vercel.json                            # Vercel build, rewrites & HTTP security headers
├── render.yaml                            # One-click Render Docker blueprint for ML service
└── package.json                           # Root orchestration scripts
```

---

## Local Setup

### Prerequisites
- **Node.js** 18+
- **Python** 3.10+ with virtual environment at `.venv/`

### 1. Install Dependencies
```bash
npm install
npm --prefix backend install
npm --prefix frontend install
.venv\Scripts\python.exe -m pip install -r ml-service/requirements.txt
```

### 2. Run Everything Locally
```bash
npm run dev:all
```
- **Frontend:** `http://localhost:5173`
- **Backend API:** `http://127.0.0.1:5000`
- **ML Service & Docs:** `http://127.0.0.1:8000/docs`

### 3. Verify, Lint, Build & Retrain
```bash
npm run verify    # Runs 26-check isolated ML + backend verification suite
npm run lint      # Runs oxlint across frontend
npm run build     # Builds production bundle to frontend/dist
npm run train     # Retrains HimVigil v3 (requires raw CSVs in ml-service/data/raw/)
```

---

## Deployment (Vercel + Render)

### 1. Deploy Frontend & Express API on **Vercel**
1. Import this GitHub repository in Vercel.
2. Leave the default settings — [`vercel.json`](vercel.json) automatically builds `frontend/dist`, routes `/api/*` and `/health` to `api/index.js`, and sets production security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`).
3. Optional environment variables:
   - `ML_SERVICE_URL` — URL of your deployed FastAPI ML service (e.g. from Render). If unset, the backend transparently uses its physics baseline.
   - `CORS_ORIGINS` — Additional custom domain(s), comma-separated (`*.vercel.app` is auto-allowed on Vercel).

### 2. Deploy Python ML Service on **Render**
1. Create a **Blueprint** or **Web Service** pointing to `ml-service/` using [`render.yaml`](render.yaml) and [`ml-service/Dockerfile`](ml-service/Dockerfile) (includes `libgomp1` and non-root `appuser`).
2. Copy the public Render URL into Vercel's `ML_SERVICE_URL` and redeploy.

---

## Security Highlights
- `x-powered-by` disabled, strict HTTP security headers set on both Express and Vercel.
- Per-IP in-memory rate limiting (**60 req/min**) on `/api/predict-coordinate` and `/api/simulate`.
- Strict input validation (`400` on out-of-range coordinates, `404` on unknown sectors, `422` on invalid ML payloads).
- `POST /reload` disabled publicly (`403`) unless `ENABLE_RELOAD_ENDPOINT=true`.
- Non-root Docker runtime, zero secrets committed, and terminal-only backend logging.
