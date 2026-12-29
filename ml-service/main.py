"""
HimVigil v2 — FastAPI Avalanche Risk & Explainability Microservice

Serves:
- POST /predict      : Calibrated release probability, EAWS 5-level danger scale,
                       active avalanche problem types, and REAL signed TreeSHAP drivers.
- GET  /health       : Service & model readiness telemetry.
- GET  /model-card   : Full verified training metadata, CV benchmarks, limitations.
- POST /reload       : Hot-reload artifacts from ml-service/artifacts/.
"""

from __future__ import annotations

import json
import math
import os
import pathlib
from typing import Any, Optional

import numpy as np
import uvicorn
import xgboost as xgb
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

BASE_DIR = pathlib.Path(__file__).resolve().parent
ARTIFACTS_DIR = BASE_DIR / "artifacts"

app = FastAPI(
    title="HimVigil ML Inference Service",
    description="Multi-class XGBoost v3 EAWS avalanche hazard scoring with real TreeSHAP explainability",
    version="3.0.0",
)

# Strict local CORS (no wildcard origin paired with allow_credentials=True)
ALLOWED_ORIGINS = [
    origin.strip()
    for origin in os.getenv(
        "ALLOWED_ORIGINS",
        "http://localhost:5173,http://127.0.0.1:5173,http://localhost:5000,http://127.0.0.1:5000",
    ).split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type"],
)


class PredictRequest(BaseModel):
    # Core live meteorological inputs (EXACT Open-Meteo / ERA5-Land units)
    temp_mean_c: float = Field(default=-4.0, ge=-80, le=60)
    temp_max_c: Optional[float] = Field(default=None, ge=-80, le=65)
    temp_min_c: Optional[float] = Field(default=None, ge=-90, le=55)
    temp_trend_72h_c: Optional[float] = Field(default=0.0, ge=-40, le=40)
    dewpoint_c: Optional[float] = Field(default=None, ge=-90, le=55)
    rh_pct: Optional[float] = Field(default=70.0, ge=0, le=100)
    pressure_hpa: Optional[float] = Field(default=680.0, ge=250, le=1100)

    snowfall_24h_cm: float = Field(default=0.0, ge=0, le=300)
    snowfall_48h_cm: Optional[float] = Field(default=None, ge=0, le=600)
    snowfall_72h_cm: Optional[float] = Field(default=None, ge=0, le=900)
    snowfall_7d_cm: Optional[float] = Field(default=None, ge=0, le=1500)

    rain_24h_mm: float = Field(default=0.0, ge=0, le=1000)
    rain_72h_mm: Optional[float] = Field(default=None, ge=0, le=2000)

    snow_depth_cm: float = Field(default=0.0, ge=0, le=2000)
    snow_depth_chg_72h_cm: Optional[float] = Field(default=0.0, ge=-500, le=500)
    swe_mm: Optional[float] = Field(default=None, ge=0, le=5000)
    shortwave_wm2: Optional[float] = Field(default=None, ge=0, le=1500)
    freezing_level_m: Optional[float] = Field(default=None, ge=-500, le=9000)
    soil_temp_c: Optional[float] = Field(default=None, ge=-50, le=60)

    wind_mean_ms: float = Field(default=3.0, ge=0, le=100)
    wind_max_ms: Optional[float] = Field(default=None, ge=0, le=120)
    wind_gust_ms: Optional[float] = Field(default=None, ge=0, le=150)
    wind_72h_max_ms: Optional[float] = Field(default=None, ge=0, le=120)
    wind_direction_deg: Optional[float] = Field(default=None, ge=0, le=360)

    # Terrain parameters (applied physically post-ML, NOT falsely claimed as ML features)
    slope_angle: float = Field(default=32.0, ge=0, le=90)
    aspect_deg: Optional[float] = Field(default=None, ge=0, le=360)
    elevation_m: Optional[float] = Field(default=None, ge=-500, le=9000)
    forest_fraction: Optional[float] = Field(default=None, ge=0, le=1)
    is_ocean: bool = Field(default=False)

    month: int = Field(default=2, ge=1, le=12)


# Global artifact state
booster: Optional[xgb.Booster] = None
schema: dict[str, Any] = {}
calibrator: dict[str, Any] = {}
model_card: dict[str, Any] = {}


def load_artifacts() -> bool:
    global booster, schema, calibrator, model_card
    model_path = ARTIFACTS_DIR / "model.json"
    schema_path = ARTIFACTS_DIR / "feature_schema.json"
    cal_path = ARTIFACTS_DIR / "calibrator.json"
    card_path = ARTIFACTS_DIR / "model_card.json"

    if not (model_path.exists() and schema_path.exists()):
        booster = None
        return False

    try:
        b = xgb.Booster()
        b.load_model(str(model_path))
        booster = b
        schema = json.loads(schema_path.read_text(encoding="utf-8"))
        calibrator = json.loads(cal_path.read_text(encoding="utf-8")) if cal_path.exists() else {}
        model_card = json.loads(card_path.read_text(encoding="utf-8")) if card_path.exists() else {}
        print(f"[OK] Loaded HimVigil model artifacts from {ARTIFACTS_DIR} (v{schema.get('model_version', schema.get('version', '?'))})")
        return True
    except Exception as exc:
        print(f"[ERR] Failed to load model artifacts: {exc}")
        booster = None
        return False


load_artifacts()


def apply_calibration(raw_prob: float) -> float:
    """Apply pure-JSON isotonic knot curve via linear interpolation."""
    x_pts = calibrator.get("x_thresholds")
    y_pts = calibrator.get("y_thresholds")
    if not x_pts or not y_pts or len(x_pts) != len(y_pts):
        return float(np.clip(raw_prob, 0.0, 1.0))
    return float(np.clip(np.interp(raw_prob, x_pts, y_pts), 0.005, 0.99))


def compute_leeward_alignment(aspect_deg: Optional[float], wind_dir_deg: Optional[float]) -> Optional[float]:
    """
    Returns cosine alignment in [-1, 1] measuring whether slope faces LEEWARD of wind.
    +1.0 = exact leeward deposition trap (wind coming from opposite direction).
    -1.0 = exact windward scoured face.
    """
    if aspect_deg is None or wind_dir_deg is None:
        return None
    # Wind direction is meteorological "coming FROM". Leeward aspect = (wind_dir + 180) mod 360.
    leeward_deg = (wind_dir_deg + 180.0) % 360.0
    diff_rad = math.radians(aspect_deg - leeward_deg)
    return float(math.cos(diff_rad))


def terrain_multiplier(
    slope_angle: float,
    aspect_deg: Optional[float],
    wind_dir_deg: Optional[float],
    wind_max_ms: float,
    forest_fraction: Optional[float] = None,
) -> tuple[float, str, Optional[float]]:
    """
    Physically grounded terrain weighting derived from classical avalanche mechanics
    (McClung & Schaerer / SLF starting-zone thresholds):
      - < 20 deg: negligible slab shear potential
      - 20-27 deg: rare release except extreme wet/slush
      - 28-30 deg: lower transition threshold
      - 30-45 deg: prime slab avalanche release band (peak ~38 deg)
      - > 48 deg: frequent loose sluffs prevent thick cohesive slab buildup
    """
    lee_align = compute_leeward_alignment(aspect_deg, wind_dir_deg)

    if slope_angle <= 1.0:
        return 0.0, "Flat / horizontal terrain — insufficient gravitational shear stress for avalanche release.", lee_align
    if slope_angle < 20.0:
        mult = 0.22
        note = f"Gentle slope ({slope_angle:.1f}°): below primary slab shear threshold (~28°–30°)."
    elif slope_angle < 28.0:
        mult = 0.45 + (slope_angle - 20.0) * 0.045
        note = f"Moderate incline ({slope_angle:.1f}°): isolated wet or triggered releases possible."
    elif slope_angle <= 45.0:
        # Smooth bell centered at 38 deg peaking at ~1.22
        dist = abs(slope_angle - 38.0)
        mult = 1.22 - (dist / 10.0) * 0.18
        note = f"Prime starting-zone incline ({slope_angle:.1f}°): inside critical 30°–45° slab band."
    elif slope_angle <= 55.0:
        mult = max(0.62, 1.04 - (slope_angle - 45.0) * 0.04)
        note = f"Very steep face ({slope_angle:.1f}°): frequent sluffing limits deep slab retention."
    elif slope_angle <= 70.0:
        mult = max(0.32, 0.62 - (slope_angle - 55.0) * 0.02)
        note = f"Extreme wall ({slope_angle:.1f}°): snow sluffs continuously; deep cohesive slabs rare."
    else:
        mult = 0.20
        note = f"Near-vertical cliff ({slope_angle:.1f}°): slab accumulation physically minimal."

    # Wind-aspect leeward deposition modifier (only when strong transport wind >= 6 m/s)
    if lee_align is not None and wind_max_ms >= 6.0:
        if lee_align >= 0.4:
            mult *= 1.12
            note += " Leeward aspect favors active wind-slab loading."
        elif lee_align <= -0.4:
            mult *= 0.90
            note += " Windward aspect tends to be wind-scoured."

    # Forest anchor damping when forest canopy fraction is known
    if forest_fraction is not None and forest_fraction > 0.2:
        mult *= max(0.55, 1.0 - 0.45 * forest_fraction)

    return float(mult), note, lee_align


def is_extreme_eaws5_storm(f: dict[str, float]) -> bool:
    """
    SLF / EAWS Level 5 ('Very High') extraordinary hazard gate.
    Prevents routine Level 4 winter snowpacks on steep slopes from saturating
    to Level 5 without extreme storm loading, wind transport, or rain-on-snow.
    """
    return bool(
        f["snowfall_72h_cm"] >= 75.0
        or f["snowfall_24h_cm"] >= 45.0
        or f["rain_on_snow_idx"] >= 30.0
        or (f["snowfall_24h_cm"] >= 30.0 and f["wind_72h_max_ms"] >= 14.0)
    )


def classify_eaws(
    score_0_100: float,
    snow_depth_cm: float,
    slope_angle: float,
    allow_l5: bool = True,
) -> dict[str, Any]:
    """
    Map 0-100 calibrated hazard index onto the internationally recognized
    EAWS 5-Level Avalanche Danger Scale (also aligned with DGRE advisory tiers).
    """
    if snow_depth_cm < 3.0 or slope_angle <= 1.0:
        return {"eawsLevel": 1, "level": "Low", "color": "#3B82F6"}
    if allow_l5 and score_0_100 >= 82.0:
        return {"eawsLevel": 5, "level": "Very High", "color": "#DC2626"}
    if score_0_100 >= 62.0:
        return {"eawsLevel": 4, "level": "High", "color": "#EF4444"}
    if score_0_100 >= 42.0:
        return {"eawsLevel": 3, "level": "Considerable", "color": "#F4F7FB"}
    if score_0_100 >= 22.0:
        return {"eawsLevel": 2, "level": "Moderate", "color": "#60A5FA"}
    return {"eawsLevel": 1, "level": "Low", "color": "#3B82F6"}


def detect_avalanche_problems(f: dict[str, float], slope_angle: float) -> list[dict[str, str]]:
    """Rule-based diagnostic tags mirroring EAWS standard avalanche problem categories."""
    if f["snow_depth_cm"] < 5.0 or slope_angle < 20.0:
        return []
    problems: list[dict[str, str]] = []
    if f["snowfall_24h_cm"] >= 15.0 or f["snowfall_72h_cm"] >= 30.0:
        problems.append({
            "type": "New Snow",
            "severity": "elevated" if f["snowfall_72h_cm"] >= 45.0 else "watch",
            "summary": f"{f['snowfall_24h_cm']:.1f} cm / 24h ({f['snowfall_72h_cm']:.1f} cm / 72h) storm loading on snowpack.",
        })
    if f["wind_72h_max_ms"] >= 7.0 and (f["snowfall_72h_cm"] >= 5.0 or f["snow_depth_cm"] >= 20.0):
        problems.append({
            "type": "Wind Slab",
            "severity": "elevated" if f["wind_72h_max_ms"] >= 12.0 else "watch",
            "summary": f"72h peak wind {f['wind_72h_max_ms']:.1f} m/s ({f['wind_72h_max_ms']*3.6:.0f} km/h) drives snow transport onto lee slopes.",
        })
    if f["rain_on_snow_idx"] >= 5.0:
        problems.append({
            "type": "Rain-on-Snow",
            "severity": "elevated" if f["rain_on_snow_idx"] >= 15.0 else "watch",
            "summary": f"{f['rain_on_snow_idx']:.1f} mm liquid rain infiltrating active snowpack weakens shear bonds.",
        })
    elif f["temp_max_c"] >= 2.0 and f["snow_depth_cm"] >= 15.0:
        problems.append({
            "type": "Wet Snow",
            "severity": "elevated" if f["temp_max_c"] >= 6.0 else "watch",
            "summary": f"Peak temperature {f['temp_max_c']:.1f}°C promotes surface melting and loss of slab cohesion.",
        })
    if f["temp_min_c"] <= -12.0 and f["snowfall_7d_cm"] <= 10.0 and f["snow_depth_cm"] >= 20.0:
        problems.append({
            "type": "Persistent Weak Layer",
            "severity": "watch",
            "summary": "Cold, shallow/dry period favors faceting and depth-hoar formation beneath future storm slabs.",
        })
    return problems


def build_feature_dict(req: PredictRequest) -> dict[str, float]:
    t_mean = float(req.temp_mean_c)
    t_max = float(req.temp_max_c if req.temp_max_c is not None else t_mean + 3.0)
    t_min = float(req.temp_min_c if req.temp_min_c is not None else t_mean - 3.5)
    t_max = max(t_max, t_mean)
    t_min = min(t_min, t_mean)
    t_swing = max(0.0, t_max - t_min)

    medians = schema.get("medians") or {}
    dew = float(req.dewpoint_c if req.dewpoint_c is not None else medians.get("dewpoint_c", t_mean - 3.0))
    dew = min(dew, t_mean)  # physical clamp: dewpoint cannot exceed air temperature

    sf24 = float(max(0.0, req.snowfall_24h_cm))
    sf48 = float(req.snowfall_48h_cm if req.snowfall_48h_cm is not None else sf24 * 1.45)
    sf72 = float(req.snowfall_72h_cm if req.snowfall_72h_cm is not None else sf48 * 1.25)
    sf7d = float(req.snowfall_7d_cm if req.snowfall_7d_cm is not None else sf72 * 1.4)
    # Enforce monotonic cumulative snowfall
    sf48 = max(sf48, sf24)
    sf72 = max(sf72, sf48)
    sf7d = max(sf7d, sf72)

    r24 = float(max(0.0, req.rain_24h_mm))
    r72 = float(max(r24, req.rain_72h_mm if req.rain_72h_mm is not None else r24))

    sd = float(max(0.0, req.snow_depth_cm))
    w_mean = float(max(0.0, req.wind_mean_ms))
    w_max = float(max(w_mean, req.wind_max_ms if req.wind_max_ms is not None else w_mean * 1.45))
    w_gust = float(max(w_max, req.wind_gust_ms if req.wind_gust_ms is not None else w_max * 1.35))
    w_72_max = float(max(w_max, req.wind_72h_max_ms if req.wind_72h_max_ms is not None else w_max))

    excess_wind = max(0.0, w_72_max - 4.0)
    wind_slab_idx = min(500.0, (excess_wind ** 2) * sf72 / 10.0)
    freeze_thaw = 1.0 if (t_max > 0.0 and t_min < -1.0) else 0.0
    rain_on_snow = r24 if sd >= 5.0 else 0.0

    # Physical bulk density estimate for SWE (mm) when live API omits SWE:
    # cold fresh snow ~180 kg/m3 -> dense spring pack ~320 kg/m3
    est_density = float(np.clip(0.24 + max(-0.08, min(0.12, (t_mean + 4.0) * 0.012)), 0.14, 0.40))
    swe_mm = float(req.swe_mm if req.swe_mm is not None else sd * est_density * 10.0)
    sw_wm2 = float(
        req.shortwave_wm2
        if req.shortwave_wm2 is not None
        else medians.get("shortwave_wm2", 120.0)
    )

    m = int(np.clip(req.month, 1, 12))
    return {
        "temp_mean_c": t_mean,
        "temp_max_c": t_max,
        "temp_min_c": t_min,
        "temp_swing_c": t_swing,
        "temp_trend_72h_c": float(req.temp_trend_72h_c or 0.0),
        "dewpoint_c": dew,
        "rh_pct": float(np.clip(req.rh_pct if req.rh_pct is not None else medians.get("rh_pct", 70.0), 0.0, 100.0)),
        "pressure_hpa": float(np.clip(req.pressure_hpa if req.pressure_hpa is not None else medians.get("pressure_hpa", 680.0), 250.0, 1100.0)),
        "snowfall_24h_cm": sf24,
        "snowfall_48h_cm": sf48,
        "snowfall_72h_cm": sf72,
        "snowfall_7d_cm": sf7d,
        "rain_24h_mm": r24,
        "rain_72h_mm": r72,
        "snow_depth_cm": sd,
        "snow_depth_chg_72h_cm": float(req.snow_depth_chg_72h_cm or 0.0),
        "swe_mm": swe_mm,
        "shortwave_wm2": sw_wm2,
        "wind_mean_ms": w_mean,
        "wind_max_ms": w_max,
        "wind_gust_ms": w_gust,
        "wind_72h_max_ms": w_72_max,
        "freeze_thaw_flag": freeze_thaw,
        "rain_on_snow_idx": rain_on_snow,
        "wind_slab_idx": min(500.0, sf24 * max(0.0, w_max - 5.0) / 10.0),
        "month_sin": math.sin(2.0 * math.pi * m / 12.0),
        "month_cos": math.cos(2.0 * math.pi * m / 12.0),
    }


def physics_fallback_prob(f: dict[str, float]) -> float:
    """Transparent physics-based baseline used ONLY if model artifacts are missing."""
    if f["snow_depth_cm"] < 3.0:
        return 0.01
    new_snow = min(1.0, f["snowfall_72h_cm"] / 55.0)
    wind_load = min(1.0, f["wind_slab_idx"] / 180.0)
    depth_f = min(1.0, f["snow_depth_cm"] / 120.0)
    ros = min(1.0, f["rain_on_snow_idx"] / 25.0)
    warm = min(1.0, max(0.0, (f["temp_max_c"] + 1.0) / 8.0))
    return float(np.clip(0.04 + 0.34 * new_snow + 0.24 * wind_load + 0.14 * depth_f + 0.16 * ros + 0.08 * warm, 0.01, 0.92))


@app.get("/health")
def health() -> dict[str, Any]:
    if booster is None:
        load_artifacts()
    return {
        "status": "online",
        "service": "HimVigil ML Inference Service",
        "version": schema.get("model_version", schema.get("version", "3.0.0")),
        "model_loaded": booster is not None,
        "model_family": model_card.get("model_family", "none"),
        "features_count": len(schema.get("features", [])),
        "features_expected": schema.get("features", []),
        "optimal_threshold": schema.get("optimal_threshold"),
    }


@app.get("/model-card")
def get_model_card() -> dict[str, Any]:
    if not model_card:
        raise HTTPException(status_code=404, detail="Model card not found; run training pipeline first.")
    return model_card


@app.post("/reload")
def reload_model() -> dict[str, Any]:
    if os.getenv("ENABLE_RELOAD_ENDPOINT", "false").lower() != "true":
        raise HTTPException(status_code=403, detail="Reload endpoint disabled in production.")
    ok = load_artifacts()
    return {"reloaded": ok, "model_loaded": booster is not None, "version": schema.get("model_version", schema.get("version"))}


@app.post("/predict")
def predict(req: PredictRequest) -> dict[str, Any]:
    if req.is_ocean:
        return {
            "score": 0.0,
            "rawProbability": 0.0,
            "calibratedProbability": 0.0,
            "terrainMultiplier": 0.0,
            "eawsLevel": 1,
            "level": "Low",
            "color": "#3B82F6",
            "problems": [],
            "shapDrivers": [],
            "topFactors": [],
            "leewardAlignment": None,
            "terrainNote": "Open ocean / marine surface: avalanche release is physically impossible.",
            "explanation": "Non-applicable hazard: marine surface (elevation ≤ 0 m).",
            "source": "marine-physics-guard",
            "modelVersion": schema.get("model_version", schema.get("version", "3.0.0")),
        }

    f = build_feature_dict(req)
    t_mult, terrain_note, lee_align = terrain_multiplier(
        req.slope_angle, req.aspect_deg, req.wind_direction_deg, f["wind_max_ms"], req.forest_fraction
    )
    problems = detect_avalanche_problems(f, req.slope_angle)

    shap_drivers: list[dict[str, Any]] = []
    base_value = 0.0
    source = "physics-fallback"

    if booster is not None and schema.get("features"):
        feat_names: list[str] = schema["features"]
        labels: dict[str, str] = schema.get("labels", {})
        units: dict[str, str] = schema.get("units", {})
        vec = np.array([[f.get(name, 0.0) for name in feat_names]], dtype=np.float32)
        dmat = xgb.DMatrix(vec, feature_names=feat_names)

        is_multiclass = schema.get("objective") == "multi:softprob" or int(schema.get("num_class", 1)) > 2
        if is_multiclass:
            pred_arr = np.asarray(booster.predict(dmat))[0]
            # Expected EAWS danger level in [1..4] from 4-class softprob (L1, L2, L3, L4+)
            exp_level = float(np.dot(pred_arr, np.array([1.0, 2.0, 3.0, 4.0], dtype=float)))
            raw_prob = float(np.clip((exp_level - 1.0) / 3.0, 0.0, 1.0))
            cal_prob = float(np.clip(float(pred_arr[2] + pred_arr[3]) if len(pred_arr) >= 4 else raw_prob, 0.0, 1.0))
            # Extreme Level 5 escalation rule (SLF/EAWS storm criterion)
            if len(pred_arr) >= 4 and pred_arr[3] >= 0.72 and (f["snowfall_72h_cm"] >= 75.0 or f["snowfall_24h_cm"] >= 45.0 or f["rain_on_snow_idx"] >= 30.0):
                raw_prob = max(raw_prob, 0.90)
            source = "xgboost-v3-eaws"

            # Signed multi-class TreeSHAP combined for Considerable+ (classes 2 & 3) log-odds
            contribs = np.asarray(booster.predict(dmat, pred_contribs=True))[0]
            if contribs.ndim == 2 and contribs.shape[0] >= 4:
                # Contrast elevated danger (L3+L4+) vs low/moderate (L1+L2)
                signed = (contribs[2, : len(feat_names)] + contribs[3, : len(feat_names)]) - 0.5 * (
                    contribs[0, : len(feat_names)] + contribs[1, : len(feat_names)]
                )
                feat_contribs = signed
                base_value = float((contribs[2, len(feat_names)] + contribs[3, len(feat_names)]))
            else:
                feat_contribs = contribs[: len(feat_names)]
                base_value = float(contribs[len(feat_names)])
        else:
            raw_prob = float(np.clip(booster.predict(dmat)[0], 0.0, 1.0))
            cal_prob = apply_calibration(raw_prob)
            source = "xgboost-v2-calibrated"
            contribs = booster.predict(dmat, pred_contribs=True)[0]
            feat_contribs = contribs[: len(feat_names)]
            base_value = float(contribs[len(feat_names)])

        total_abs = float(np.sum(np.abs(feat_contribs))) or 1.0
        for idx, name in enumerate(feat_names):
            sv = float(feat_contribs[idx])
            shap_drivers.append({
                "feature": name,
                "name": labels.get(name, name),
                "value": round(float(f.get(name, 0.0)), 2),
                "unit": units.get(name, ""),
                "shap": round(sv, 4),
                "importance": round(abs(sv) / total_abs, 4),
                "direction": "increases_risk" if sv >= 0 else "decreases_risk",
            })
        shap_drivers.sort(key=lambda d: abs(d["shap"]), reverse=True)
    else:
        raw_prob = physics_fallback_prob(f)
        cal_prob = raw_prob

    # Hard physical snowpack & climate boundary guards (zero false alarms on dry/hot/flat/sea locations!):
    has_no_snow = f["snow_depth_cm"] < 2.0 and f["snowfall_24h_cm"] < 2.0 and f["snowfall_72h_cm"] < 3.0
    is_hot_snowfree = f["temp_mean_c"] >= 15.0 and f["snow_depth_cm"] < 5.0 and f["snowfall_24h_cm"] < 1.0

    allow_l5 = is_extreme_eaws5_storm(f)
    l5_gated = False

    if req.elevation_m is not None and req.elevation_m <= 0.0:
        final_prob = 0.0
        score = 0.0
        problems = []
        shap_drivers = []
        explanation = "Sea-level or below-datum surface (elevation ≤ 0 m): avalanche hazard is non-applicable."
        source = "sea-level-physics-guard"
    elif req.slope_angle <= 1.0:
        final_prob = 0.0
        score = 0.0
        problems = []
        shap_drivers = []
        explanation = f"Flat terrain ({req.slope_angle:.1f}°): gravitational shear stress is insufficient for avalanche release."
    elif has_no_snow or is_hot_snowfree:
        final_prob = 0.0
        score = 0.0
        problems = []
        shap_drivers = []
        if is_hot_snowfree:
            explanation = (
                f"No active snowpack in warm conditions ({f['temp_mean_c']:.1f}°C, {f['snow_depth_cm']:.1f} cm snow). "
                f"Avalanche release is physically impossible."
            )
        else:
            explanation = (
                f"Bare ground / negligible snow cover ({f['snow_depth_cm']:.1f} cm pack, {f['snowfall_24h_cm']:.1f} cm/24h): "
                f"no avalanche fuel present. {terrain_note}"
            )
    else:
        # Combine expected-danger index (raw_prob for v3 multi-class) with physical terrain factor
        base_index = raw_prob if source == "xgboost-v3-eaws" else cal_prob
        final_prob = float(np.clip(base_index * t_mult, 0.005, 0.99))
        # Guard against NaN/Inf in edge cases
        if not math.isfinite(final_prob):
            final_prob = 0.0
        score = round(float(np.clip(final_prob * 100.0, 0.5, 99.0)), 1)
        # SLF/EAWS Level 5 gate: cap at top of High (L4, 81.0) without extreme storm loading
        if score >= 82.0 and not allow_l5:
            score = 81.0
            final_prob = min(final_prob, 0.81)
            l5_gated = True
        danger_preview = classify_eaws(
            score, max(f["snow_depth_cm"], f["snowfall_24h_cm"]), req.slope_angle, allow_l5=allow_l5
        )
        prob_str = ", ".join(p["type"] for p in problems) if problems else "no acute storm problem flagged"
        top_drv = shap_drivers[0] if shap_drivers else None
        drv_txt = (
            f" Primary TreeSHAP driver: {top_drv['name']} ({top_drv['value']} {top_drv['unit']}, "
            f"SHAP {top_drv['shap']:+.2f})."
            if top_drv
            else ""
        )
        gate_note = " Capped at EAWS 4 (High): extraordinary Level 5 storm criteria not met." if l5_gated else ""
        explanation = (
            f"EAWS {danger_preview['eawsLevel']} ({danger_preview['level']}): calibrated weather-snowpack Considerable+ probability "
            f"{cal_prob*100:.0f}% adjusted by {t_mult:.2f}× terrain factor ({req.slope_angle:.1f}° slope). "
            f"Active problems: {prob_str}.{gate_note}{drv_txt}"
        )

    danger = classify_eaws(
        score, max(f["snow_depth_cm"], f["snowfall_24h_cm"]), req.slope_angle, allow_l5=allow_l5
    )
    if has_no_snow or is_hot_snowfree or req.slope_angle <= 1.0:
        danger = {"eawsLevel": 1, "level": "Low", "color": "#3B82F6"}

    return {
        "score": score,
        "rawProbability": round(raw_prob, 4),
        "calibratedProbability": round(cal_prob, 4),
        "terrainAdjustedProbability": round(final_prob, 4),
        "terrainMultiplier": round(t_mult, 3),
        "leewardAlignment": round(lee_align, 3) if lee_align is not None else None,
        "eawsLevel": danger["eawsLevel"],
        "level": danger["level"],
        "color": danger["color"],
        "l5Gated": l5_gated,
        "problems": problems,
        "shapBaseValue": round(base_value, 4),
        "shapDrivers": shap_drivers[:10],
        # Backward-compatible normalized topFactors slice
        "topFactors": [
            {
                "name": d["name"],
                "feature": d["feature"],
                "importance": d["importance"],
                "shap": d["shap"],
                "value": d["value"],
                "unit": d["unit"],
                "direction": d["direction"],
            }
            for d in shap_drivers[:10]
        ],
        "terrainNote": terrain_note,
        "explanation": explanation,
        "source": source,
        "modelVersion": schema.get("model_version", schema.get("version", "3.0.0")),
        "optimalThreshold": schema.get("optimal_threshold"),
    }


if __name__ == "__main__":
    uvicorn.run(app, host="127.0.0.1", port=8000)
