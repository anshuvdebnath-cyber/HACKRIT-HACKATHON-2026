# HimVigil ML Service (FastAPI + XGBoost v3)

Serves multi-class **EAWS 1–4+** avalanche danger probabilities (with Level 5 extreme storm escalation), active avalanche problem tags, physical terrain weighting, and **signed TreeSHAP** feature attributions.

## Structure
- `main.py` — Production FastAPI inference service (`http://127.0.0.1:8000`).
- `training/train_v3.py` — Trains and benchmarks HimVigil v3 on **SLF Davos** (`29,102` rows) + **NORA3 Norway** (`7,365` rows) = **36,467** snowpack-present alpine observations, with zero-shot external Himalayan validation.
- `notebooks/himvigil_v3_training.ipynb` — Interactive Jupyter notebook reproducing EDA, training, holdout metrics, and TreeSHAP analysis.
- `tests/verify_system.py` — End-to-end automated verification suite (`26/26` checks).
- `artifacts/` — Pure JSON artifacts (`model.json`, `feature_schema.json`, `model_card.json`). Zero `.pkl` files.

## Commands (from repo root)
```bash
# Retrain model & regenerate artifacts (requires raw CSVs under ml-service/data/raw/)
npm run train

# Run end-to-end verification suite
npm run verify

# Start inference service
npm run dev:ml
```

## Endpoints
- `GET /health` — Model readiness & loaded feature count.
- `GET /model-card` — Verified temporal holdout metrics, zero-shot Himalaya AUC, and limitations.
- `POST /predict` — Accepts exact SI/Open-Meteo meteorological units (`wind` in `m/s`, `snowfall` & `snow_depth` in `cm`, `rain` in `mm`, `temp` in `°C`, `shortwave_wm2` in `W/m²`, `swe_mm` in `mm`).
- `POST /reload` — Disabled publicly by default (`403`); set `ENABLE_RELOAD_ENDPOINT=true` to enable.
