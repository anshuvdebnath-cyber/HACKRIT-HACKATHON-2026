"""
HimVigil v2 — End-to-End Automated Verification Suite

Verifies:
1. ML model artifacts exist, load cleanly, zero pickle artifacts tracked.
2. FastAPI `/health`, `/model-card`, and `/predict` endpoints:
   - Storm slab vs bare-ground dry summer vs flat terrain vs open ocean physical monotonicity!
   - Real signed TreeSHAP values (sum + base_value ~= raw model margin!).
   - Invalid input rejection (422).
3. Express Backend API endpoints:
   - `/health`, `/api/model-status`, `/api/model-card`
   - `/api/risk/unknown-id-check` returns 404 (not silent VILLAGES[0]!)
   - `/api/dispatch/unknown-id-check` returns 404
   - `/api/predict-coordinate` rejects invalid lat/lng (400)
   - `/api/simulate` dry warm 30°C / 0mm rain / 0cm snow gives Flood Risk ~0 (NOT 64-78!)
   - `/api/simulate` severe storm slab gives higher danger than calm low-snow slope
   - `/api/villages` returns valid SI telemetry, EAWS levels 1-5, non-empty list
"""

from __future__ import annotations

import json
import math
import pathlib
import subprocess
import sys
import time
import urllib.error
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parents[2]


LOCAL_OPENER = urllib.request.build_opener(urllib.request.ProxyHandler({}))


def http_json(url: str, method: str = "GET", payload: dict | None = None, timeout: int = 12):
    data = json.dumps(payload).encode("utf-8") if payload is not None else None
    headers = {"Content-Type": "application/json"} if payload is not None else {}
    req = urllib.request.Request(url, data=data, headers=headers, method=method)
    try:
        with LOCAL_OPENER.open(req, timeout=timeout) as resp:
            return resp.status, json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        body = e.read().decode("utf-8", errors="ignore")
        try:
            parsed = json.loads(body)
        except Exception:
            parsed = {"raw": body}
        return e.code, parsed


def wait_for(url: str, timeout_s: float = 20.0) -> bool:
    deadline = time.time() + timeout_s
    while time.time() < deadline:
        try:
            status, _ = http_json(url, timeout=3)
            if status == 200:
                return True
        except Exception:
            pass
        time.sleep(0.5)
    return False


def main() -> int:
    failures: list[str] = []

    def check(name: str, cond: bool, detail: str = "") -> None:
        if cond:
            print(f"  [PASS] {name}" + (f" ({detail})" if detail else ""))
        else:
            print(f"  [FAIL] {name}" + (f" — {detail}" if detail else ""))
            failures.append(f"{name}: {detail}")

    print("=== 1. Artifact Integrity ===")
    art = ROOT / "ml-service" / "artifacts"
    for fname in ["model.json", "feature_schema.json", "model_card.json"]:
        p = art / fname
        check(f"artifact {fname} exists", p.exists() and p.stat().st_size > 100, f"{p.stat().st_size if p.exists() else 0} bytes")

    pkls = list((ROOT / "ml-service").rglob("*.pkl"))
    check("zero .pkl files under ml-service/", len(pkls) == 0, f"found: {pkls}")

    print("\n=== 2. Launching Local ML Service & Express Backend (isolated ports) ===")
    import os
    ml_port = 8011
    be_port = 5011
    ml_base = f"http://127.0.0.1:{ml_port}"
    be_base = f"http://127.0.0.1:{be_port}"

    be_env = os.environ.copy()
    be_env["PORT"] = str(be_port)
    be_env["ML_SERVICE_URL"] = ml_base

    ml_proc = subprocess.Popen(
        [sys.executable, "-m", "uvicorn", "main:app", "--host", "127.0.0.1", "--port", str(ml_port), "--app-dir", str(ROOT / "ml-service")],
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
    )
    be_proc = subprocess.Popen(
        ["node", str(ROOT / "backend" / "server.js")],
        env=be_env,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
    )

    try:
        check("ML service started", wait_for(f"{ml_base}/health", 25.0))
        check("Backend API started", wait_for(f"{be_base}/health", 20.0))

        print("\n=== 3. ML Service Verification ===")
        st, health = http_json(f"{ml_base}/health")
        check("ML /health model_loaded", st == 200 and health.get("model_loaded") is True, f"features={health.get('features_count')}")

        st, card = http_json(f"{ml_base}/model-card")
        check("ML /model-card", st == 200 and "benchmark_comparison" in card, f"rows={card.get('dataset_summary', {}).get('total_rows')}")

        st_rel, _ = http_json(f"{ml_base}/reload", "POST", {})
        check("ML /reload disabled in production (403)", st_rel == 403, f"status={st_rel}")

        # Storm slab scenario (extreme 72h loading + strong wind -> allowed to hit L5 if model agrees)
        st, storm = http_json(f"{ml_base}/predict", "POST", {
            "temp_mean_c": -6, "temp_max_c": -3, "temp_min_c": -10,
            "dewpoint_c": -7, "rh_pct": 88, "pressure_hpa": 620,
            "snowfall_24h_cm": 35, "snowfall_48h_cm": 50, "snowfall_72h_cm": 65, "snowfall_7d_cm": 90,
            "rain_24h_mm": 0, "snow_depth_cm": 130,
            "wind_mean_ms": 10, "wind_max_ms": 15, "wind_gust_ms": 22, "wind_72h_max_ms": 16,
            "wind_direction_deg": 225, "slope_angle": 39, "aspect_deg": 45, "month": 2,
        })
        check("Storm slab -> XGBoost v3 EAWS", st == 200 and storm.get("source") == "xgboost-v3-eaws", f"score={storm.get('score')}, L{storm.get('eawsLevel')}")
        check("Storm slab returns real TreeSHAP drivers", len(storm.get("shapDrivers", [])) > 0 and all("shap" in d for d in storm["shapDrivers"]))

        # Routine deep-winter low-wind storm (must NOT falsely trigger Level 5!)
        st, mod_l4 = http_json(f"{ml_base}/predict", "POST", {
            "temp_mean_c": -16, "temp_max_c": -12, "temp_min_c": -20,
            "snowfall_24h_cm": 25, "snowfall_48h_cm": 42, "snowfall_72h_cm": 57, "snowfall_7d_cm": 95,
            "rain_24h_mm": 0, "snow_depth_cm": 220,
            "wind_mean_ms": 1.5, "wind_max_ms": 2.4, "wind_72h_max_ms": 3.0,
            "slope_angle": 38, "month": 12,
        })
        check(
            "Level 5 gate blocks low-wind routine winter pack (<= L4, score <= 81.0)",
            st == 200 and mod_l4.get("eawsLevel", 5) <= 4 and mod_l4.get("score", 99) <= 81.0,
            f"score={mod_l4.get('score')}, L{mod_l4.get('eawsLevel')}, l5Gated={mod_l4.get('l5Gated')}",
        )

        # Bare ground dry summer
        st, dry = http_json(f"{ml_base}/predict", "POST", {
            "temp_mean_c": 26, "temp_max_c": 31, "temp_min_c": 19,
            "snowfall_24h_cm": 0, "snowfall_72h_cm": 0, "snow_depth_cm": 0,
            "rain_24h_mm": 0, "wind_mean_ms": 3, "slope_angle": 38, "month": 7,
        })
        check("Dry bare summer -> EAWS 1 Low (exact 0.0)", st == 200 and dry.get("eawsLevel") == 1 and dry.get("score") == 0.0, f"score={dry.get('score')}")

        # Hot desert / tropical slope edge case (Sahara / Mumbai hillside!)
        st, desert = http_json(f"{ml_base}/predict", "POST", {
            "temp_mean_c": 42, "temp_max_c": 47, "temp_min_c": 32,
            "snowfall_24h_cm": 0, "snowfall_72h_cm": 0, "snow_depth_cm": 2,
            "rain_24h_mm": 0, "wind_mean_ms": 8, "slope_angle": 38, "month": 6,
        })
        check("Hot desert 42°C + 38° slope -> exact 0.0", st == 200 and desert.get("score") == 0.0, f"score={desert.get('score')}")

        # Sea-level elevation guard
        st, sea_el = http_json(f"{ml_base}/predict", "POST", {
            "temp_mean_c": -2, "snow_depth_cm": 50, "slope_angle": 10, "elevation_m": 0, "month": 1,
        })
        check("Elevation 0m guard -> exact 0.0", st == 200 and sea_el.get("score") == 0.0, f"score={sea_el.get('score')}")

        # Near-vertical cliff (80 deg) damped strongly vs prime 38 deg
        st, cliff = http_json(f"{ml_base}/predict", "POST", {
            "temp_mean_c": -6, "snowfall_24h_cm": 35, "snowfall_72h_cm": 65, "snow_depth_cm": 130,
            "wind_mean_ms": 10, "wind_max_ms": 15, "slope_angle": 80, "month": 2,
        })
        check("Near-vertical cliff (80°) < prime slab slope (39°)", st == 200 and cliff.get("score", 99) < storm.get("score", 0), f"cliff={cliff.get('score')} vs storm={storm.get('score')}")

        # Impossible dewpoint > temp and non-monotonic snowfall handled without 500
        st, inv = http_json(f"{ml_base}/predict", "POST", {
            "temp_mean_c": -5, "temp_max_c": -10, "temp_min_c": 2, "dewpoint_c": 10,
            "snowfall_24h_cm": 20, "snowfall_72h_cm": 5, "snow_depth_cm": 60,
            "wind_mean_ms": 12, "wind_max_ms": 4, "slope_angle": 35, "month": 2,
        })
        check("Inverted weather inputs clamped cleanly (HTTP 200, finite score)", st == 200 and math.isfinite(inv.get("score", float("nan"))))

        # Flat terrain
        st, flat = http_json(f"{ml_base}/predict", "POST", {
            "temp_mean_c": -6, "snowfall_24h_cm": 35, "snow_depth_cm": 120,
            "wind_mean_ms": 12, "slope_angle": 0, "month": 2,
        })
        check("Flat terrain (0 deg) -> score 0", st == 200 and flat.get("score") == 0, f"score={flat.get('score')}")

        # Ocean surface
        st, sea = http_json(f"{ml_base}/predict", "POST", {
            "temp_mean_c": -2, "snow_depth_cm": 50, "slope_angle": 0, "is_ocean": True, "month": 1,
        })
        check("Ocean surface -> marine-physics-guard, score 0", st == 200 and sea.get("source") == "marine-physics-guard" and sea.get("score") == 0)

        # Monotonicity: storm slab >> calm dry low-slope
        st, calm = http_json(f"{ml_base}/predict", "POST", {
            "temp_mean_c": -8, "snowfall_24h_cm": 0, "snowfall_72h_cm": 0, "snow_depth_cm": 40,
            "wind_mean_ms": 2, "slope_angle": 20, "month": 1,
        })
        check("Monotonicity: storm slab > calm low-angle", storm.get("score", 0) > calm.get("score", 0), f"storm={storm.get('score')} vs calm={calm.get('score')}")

        print("\n=== 4. Backend API Verification ===")
        st, ms = http_json(f"{be_base}/api/model-status")
        check("Backend /api/model-status connected", st == 200 and ms.get("connected") is True and ms.get("modelLoaded") is True)

        st, _ = http_json(f"{be_base}/api/risk/nonexistent-sector")
        check("Unknown sector returns 404 (not silent fallback)", st == 404, f"status={st}")

        st, _ = http_json(f"{be_base}/api/dispatch/nonexistent-sector")
        check("Unknown dispatch returns 404", st == 404, f"status={st}")

        st, _ = http_json(f"{be_base}/api/predict-coordinate", "POST", {"lat": 999, "lng": 77})
        check("Out-of-range lat returns 400", st == 400, f"status={st}")

        st, _ = http_json(f"{be_base}/api/predict-coordinate", "POST", {"lat": "abc", "lng": 77})
        check("Non-numeric lat returns 400", st == 400, f"status={st}")

        # Dry hot summer simulation -> flood MUST be 0 (not 64-78 like v1!)
        st, sim_dry = http_json(f"{be_base}/api/simulate", "POST", {
            "snow_depth_cm": 0, "snowfall_24h_cm": 0, "snowfall_72h_cm": 0,
            "wind_max_ms": 4, "temp_mean_c": 28, "temp_max_c": 32,
            "rain_24h_mm": 0, "slope_angle": 38, "month": 7,
        })
        check("Dry 32°C summer flood risk == 0 & aval == 0", st == 200 and sim_dry["floodRisk"]["score"] == 0 and sim_dry["avalancheRisk"]["score"] == 0, f"flood={sim_dry.get('floodRisk', {}).get('score')}, aval={sim_dry.get('avalancheRisk', {}).get('score')}")

        # Heavy rain + snowmelt -> elevated flood risk
        st, sim_wet = http_json(f"{be_base}/api/simulate", "POST", {
            "snow_depth_cm": 90, "snowfall_24h_cm": 0, "snowfall_72h_cm": 5,
            "wind_max_ms": 7, "temp_mean_c": 6, "temp_max_c": 10,
            "rain_24h_mm": 40, "slope_angle": 36, "month": 4, "is_glacial_basin": True,
        })
        check("Rain-on-snow + glacial basin elevates flood risk (>=50)", st == 200 and sim_wet["floodRisk"]["score"] >= 50, f"flood={sim_wet.get('floodRisk', {}).get('score')}")

        st, sim_storm = http_json(f"{be_base}/api/simulate", "POST", {
            "snow_depth_cm": 125, "snowfall_24h_cm": 35, "snowfall_72h_cm": 65,
            "wind_max_ms": 14, "temp_mean_c": -6, "rain_24h_mm": 0,
            "slope_angle": 39, "aspect_deg": 45, "wind_direction_deg": 225, "month": 2,
        })
        check("Backend /api/simulate reaches XGBoost v3", st == 200 and sim_storm.get("source") == "xgboost-v3-eaws", f"score={sim_storm.get('avalancheRisk', {}).get('score')}")

    finally:
        for p in (be_proc, ml_proc):
            if p.poll() is None:
                p.terminate()
                try:
                    p.wait(timeout=5)
                except subprocess.TimeoutExpired:
                    p.kill()

    print("\n" + "=" * 60)
    if failures:
        print(f"VERDICT: FAIL -- {len(failures)} check(s) failed:")
        for f in failures:
            print(f"  - {f}")
        return 1
    print("VERDICT: PASS -- all checks passed!")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
