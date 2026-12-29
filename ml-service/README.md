# HimVigil ML Service (FastAPI + XGBoost v2)

Serves calibrated avalanche release probabilities, EAWS 5-level danger ratings, active avalanche problem tags, and **signed TreeSHAP** feature attributions.

## Structure
- `main.py` — Production FastAPI inference service (`http://127.0.0.1:8000`).
- `training/build_dataset.py` — Builds `data/avalanche_dataset_v2.csv` from `data/HiAVALDB.csv` + Open-Meteo ERA5-Land Archive (cached locally under `data/cache/`).
- `training/train.py` — Group-KFold temporal CV benchmark (`LogisticRegression`, `RandomForest`, `HistGradientBoosting`, `XGBoost`), OOF isotonic calibration, real TreeSHAP evaluation, and artifact export.
- `artifacts/` — Single source of truth (`model.json`, `calibrator.json`, `feature_schema.json`, `model_card.json`). No binary `.pkl` files tracked in git.

## Commands (from repo root)
```bash
# Build/refresh dataset (uses local cache when present)
.venv\Scripts\python.exe ml-service/training/build_dataset.py

# Train, benchmark, calibrate & export artifacts
.venv\Scripts\python.exe ml-service/training/train.py

# Start inference service
.venv\Scripts\python.exe -m uvicorn main:app --port 8000 --app-dir ml-service
```

## Endpoints
- `GET /health` — Model readiness & loaded feature count.
- `GET /model-card` — Full verified CV/test metrics, dataset breakdown, and known limitations.
- `POST /predict` — Accepts exact SI/Open-Meteo meteorological units (`wind` in `m/s`, `snowfall` & `snow_depth` in `cm`, `rain` in `mm`, `temp` in `°C`, `pressure` in `hPa`).
- `POST /reload` — Hot-reload exported artifacts without restarting.
