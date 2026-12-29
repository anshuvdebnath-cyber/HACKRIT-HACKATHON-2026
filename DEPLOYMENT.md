# Deploying HimVigil v2

HimVigil is structured so you can deploy **immediately on Vercel with zero extra configuration**, and optionally connect the **Python FastAPI XGBoost v2 microservice** on Render/Railway/Fly.io for full ML + TreeSHAP inference.

---

## Option A — One-Click Vercel Deployment (Frontend + Serverless API)

Everything is preconfigured via [`vercel.json`](vercel.json) and [`api/index.js`](api/index.js):

1. Push your repo to GitHub (already set up on `main`).
2. Go to [vercel.com/new](https://vercel.com/new) and import `anshuvdebnath-cyber/HACKRIT-HACKATHON-2026`.
3. Keep the defaults — Vercel automatically reads `vercel.json`:
   - **Build Command:** `npm --prefix frontend install && npm --prefix frontend run build`
   - **Output Directory:** `frontend/dist`
   - **Serverless API:** `/api/*` and `/health` → `api/index.js` (wrapping `backend/server.js`)
4. Click **Deploy**.
   - Live Open-Meteo weather (7-day rolling SI units), Horn 3×3 DEM slope/aspect, SWE-bounded snowmelt/GLOF engine, Sector Matrix, What-If Lab, Safety Guide, and Dispatch Advisories **work immediately** using the built-in physics baseline!

---

## Option B — Connect Live Python XGBoost v2 ML Service (Optional, Free Tier)

To enable **calibrated XGBoost v2 probabilities + signed TreeSHAP** on Vercel:

1. Deploy `ml-service/` using the included [`render.yaml`](render.yaml) or [`ml-service/Dockerfile`](ml-service/Dockerfile) on **Render** (New → Blueprint → pick this repo) or **Railway**.
2. Copy the deployed service URL (e.g. `https://himvigil-ml-service.onrender.com`).
3. In **Vercel Project Settings → Environment Variables**, add:
   ```text
   ML_SERVICE_URL=https://himvigil-ml-service.onrender.com
   ```
4. Redeploy Vercel — the navbar badge automatically switches from **Physics Fallback** to **XGBoost v2.0.0**, and the **Model Card** & **Signed TreeSHAP** chart go live!

---

## Environment Variables Reference

| Variable | Service | Default | Purpose |
| :--- | :--- | :--- | :--- |
| `ML_SERVICE_URL` | Backend / Vercel | `http://127.0.0.1:8000` | URL of FastAPI ML service |
| `CORS_ORIGINS` | Backend / Vercel | `http://localhost:5173,http://127.0.0.1:5173` | Allowed frontend origins |
| `ALLOWED_ORIGINS` | ML Service | localhost origins | Allowed CORS origins for FastAPI |
| `PORT` | Backend / ML | `5000` / `8000` | Local server port |
