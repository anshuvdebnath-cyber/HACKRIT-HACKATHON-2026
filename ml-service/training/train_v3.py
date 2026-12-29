"""
HimVigil v3 — Multi-Source Operational Avalanche Danger Model (EAWS 1–4+)

Trained on TWO peer-reviewed, quality-controlled high-alpine datasets:
  1. SLF Davos (Switzerland, Pérez-Guillén et al. 2022, NHESS, doi:10.16904/envidat.330)
     — 29,296 station-day rows (2001–2020), verified EAWS Danger Levels 1–5.
  2. NORA3 / seNorge (Northern Norway, Eiselt et al. 2025, doi:10.5281/zenodo.14528579)
     — 7,365 regional-day rows (2016–2024), verified 4-level Danger Ratings.

Strict physical & unit harmonization (EXACT parity with live Open-Meteo ECMWF IFS):
  - temp_mean_c (°C): SLF TA | NORA3 t_mean - 273.15
  - temp_swing_c (°C): diurnal range (NORA3 t_range; SLF median imputed per train fold)
  - rh_pct (%): SLF RH | NORA3 RH * 100
  - wind_mean_ms (m/s): SLF VW | NORA3 ws_mean
  - wind_max_ms (m/s): SLF VW_drift | NORA3 ws_max
  - snowfall_24h_cm (cm): SLF HN24 | NORA3 s1
  - snowfall_72h_cm (cm): SLF HN72_24 | NORA3 s3
  - snowfall_7d_cm (cm): SLF HN24_7d | NORA3 s7
  - snow_depth_cm (cm): SLF HS_mod | NORA3 SnowDepth / 10
  - swe_mm (mm): SLF SWE | NORA3 SWE
  - rain_24h_mm (mm): SLF MS_Rain * 24 | NORA3 r1
  - shortwave_wm2 (W/m²): SLF ISWR | NORA3 NSW
  - wind_slab_idx: snowfall_24h_cm * max(0, wind_max_ms - 5) / 10
  - rain_on_snow_idx: rain_24h_mm if snow_depth_cm >= 5 else 0
  - month_sin, month_cos: cyclical season encoding

Validation protocol (zero leakage):
  - Temporal holdout: SLF years >= 2018 + NORA3 years >= 2022 NEVER seen in training.
  - External cross-domain check: core Himalayan subset (India/Nepal/Bhutan/Pakistan)
    from HiAVALDB / ERA5-Land (binary snow avalanche vs snow-covered hard negatives).
  - Exports pure native XGBoost JSON (`model.json`, zero .pkl!) + schema + model_card.
"""

from __future__ import annotations

import json
import math
import pathlib
from datetime import datetime, timezone

import numpy as np
import pandas as pd
import xgboost as xgb
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    average_precision_score,
    balanced_accuracy_score,
    cohen_kappa_score,
    confusion_matrix,
    f1_score,
    roc_auc_score,
)
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

ROOT = pathlib.Path(__file__).resolve().parents[1]
RAW_DIR = ROOT / "data" / "raw"
DATA_DIR = ROOT / "data"
ARTIFACTS_DIR = ROOT / "artifacts"
ARTIFACTS_DIR.mkdir(parents=True, exist_ok=True)

SLF_PATH = RAW_DIR / "slf_rf2_tidy.csv"
NORWAY_PATH = RAW_DIR / "norway_4level.csv"
HIAVAL_CSV = DATA_DIR / "avalanche_dataset_v2.csv"

FEATURE_COLS = [
    "temp_mean_c",
    "temp_swing_c",
    "rh_pct",
    "wind_mean_ms",
    "wind_max_ms",
    "snowfall_24h_cm",
    "snowfall_72h_cm",
    "snowfall_7d_cm",
    "snow_depth_cm",
    "swe_mm",
    "rain_24h_mm",
    "shortwave_wm2",
    "wind_slab_idx",
    "rain_on_snow_idx",
    "month_sin",
    "month_cos",
]

FEATURE_LABELS = {
    "temp_mean_c": "Mean Air Temperature",
    "temp_swing_c": "Diurnal Temp Swing",
    "rh_pct": "Relative Humidity",
    "wind_mean_ms": "Mean 10m Wind Speed",
    "wind_max_ms": "Peak / Drift Wind",
    "snowfall_24h_cm": "24h New Snowfall",
    "snowfall_72h_cm": "72h Storm Loading",
    "snowfall_7d_cm": "7-Day Snow Load",
    "snow_depth_cm": "Total Snowpack Depth",
    "swe_mm": "Snow Water Equivalent",
    "rain_24h_mm": "24h Liquid Rainfall",
    "shortwave_wm2": "Solar Radiation",
    "wind_slab_idx": "Wind-Slab Loading Index",
    "rain_on_snow_idx": "Rain-on-Snow Loading",
    "month_sin": "Seasonal Phase (sin)",
    "month_cos": "Seasonal Phase (cos)",
}

FEATURE_UNITS = {
    "temp_mean_c": "°C",
    "temp_swing_c": "°C",
    "rh_pct": "%",
    "wind_mean_ms": "m/s",
    "wind_max_ms": "m/s",
    "snowfall_24h_cm": "cm",
    "snowfall_72h_cm": "cm",
    "snowfall_7d_cm": "cm",
    "snow_depth_cm": "cm",
    "swe_mm": "mm",
    "rain_24h_mm": "mm",
    "shortwave_wm2": "W/m²",
    "wind_slab_idx": "idx",
    "rain_on_snow_idx": "mm",
    "month_sin": "",
    "month_cos": "",
}


def _add_derived(df: pd.DataFrame) -> pd.DataFrame:
    df = df.copy()
    sf24 = np.clip(df["snowfall_24h_cm"].fillna(0.0).to_numpy(float), 0.0, 200.0)
    wmax = np.clip(df["wind_max_ms"].fillna(0.0).to_numpy(float), 0.0, 60.0)
    sd = np.clip(df["snow_depth_cm"].fillna(0.0).to_numpy(float), 0.0, 800.0)
    r24 = np.clip(df["rain_24h_mm"].fillna(0.0).to_numpy(float), 0.0, 200.0)
    df["wind_slab_idx"] = sf24 * np.maximum(0.0, wmax - 5.0) / 10.0
    df["rain_on_snow_idx"] = np.where(sd >= 5.0, r24, 0.0)
    month = df["month"].fillna(1).clip(1, 12).to_numpy(float)
    df["month_sin"] = np.sin(2.0 * math.pi * month / 12.0)
    df["month_cos"] = np.cos(2.0 * math.pi * month / 12.0)
    return df


def load_slf() -> pd.DataFrame:
    raw = pd.read_csv(SLF_PATH, low_memory=False)
    dt = pd.to_datetime(raw["datum"], errors="coerce")
    out = pd.DataFrame({
        "date": dt,
        "year": dt.dt.year,
        "month": dt.dt.month,
        "source_ds": "SLF_Switzerland",
        "temp_mean_c": pd.to_numeric(raw["TA"], errors="coerce"),
        "temp_swing_c": np.nan,  # 24h mean station table lacks daily max-min
        "rh_pct": pd.to_numeric(raw["RH"], errors="coerce").clip(0, 100),
        "wind_mean_ms": pd.to_numeric(raw["VW"], errors="coerce").clip(0, 60),
        "wind_max_ms": pd.to_numeric(raw["VW_drift"], errors="coerce").clip(0, 60),
        "snowfall_24h_cm": pd.to_numeric(raw["HN24"], errors="coerce").clip(0, 200),
        "snowfall_72h_cm": pd.to_numeric(raw["HN72_24"], errors="coerce").clip(0, 400),
        "snowfall_7d_cm": pd.to_numeric(raw["HN24_7d"], errors="coerce").clip(0, 600),
        "snow_depth_cm": pd.to_numeric(raw["HS_mod"], errors="coerce").clip(0, 800),
        "swe_mm": pd.to_numeric(raw["SWE"], errors="coerce").clip(0, 4000),
        "rain_24h_mm": (pd.to_numeric(raw["MS_Rain"], errors="coerce") * 24.0).clip(0, 200),
        "shortwave_wm2": pd.to_numeric(raw["ISWR"], errors="coerce").clip(0, 1400),
        # Official EAWS 1..5 -> 4 classes (0=L1 Low, 1=L2 Mod, 2=L3 Cons, 3=L4+ High/Very High)
        "y_class": (pd.to_numeric(raw["dangerLevel"], errors="coerce").clip(1, 4) - 1),
    })
    out = out.dropna(subset=["date", "y_class", "snow_depth_cm"]).copy()
    out = out[out["snow_depth_cm"] >= 3.0].copy()
    out["y_class"] = out["y_class"].astype(int)
    out["is_test"] = out["year"] >= 2018
    return _add_derived(out)


def load_norway() -> pd.DataFrame:
    raw = pd.read_csv(NORWAY_PATH, low_memory=False)
    dt = pd.to_datetime(raw["date"], errors="coerce")
    out = pd.DataFrame({
        "date": dt,
        "year": dt.dt.year,
        "month": dt.dt.month,
        "source_ds": "NORA3_Norway",
        "temp_mean_c": pd.to_numeric(raw["t_mean"], errors="coerce") - 273.15,
        "temp_swing_c": pd.to_numeric(raw["t_range"], errors="coerce").clip(0, 40),
        "rh_pct": (pd.to_numeric(raw["RH"], errors="coerce") * 100.0).clip(0, 100),
        "wind_mean_ms": pd.to_numeric(raw["ws_mean"], errors="coerce").clip(0, 60),
        "wind_max_ms": pd.to_numeric(raw["ws_max"], errors="coerce").clip(0, 60),
        "snowfall_24h_cm": pd.to_numeric(raw["s1"], errors="coerce").clip(0, 200),
        "snowfall_72h_cm": pd.to_numeric(raw["s3"], errors="coerce").clip(0, 400),
        "snowfall_7d_cm": pd.to_numeric(raw["s7"], errors="coerce").clip(0, 600),
        "snow_depth_cm": (pd.to_numeric(raw["SnowDepth"], errors="coerce") / 10.0).clip(0, 800),
        "swe_mm": pd.to_numeric(raw["SWE"], errors="coerce").clip(0, 4000),
        "rain_24h_mm": pd.to_numeric(raw["r1"], errors="coerce").clip(0, 200),
        "shortwave_wm2": pd.to_numeric(raw["NSW"], errors="coerce").clip(0, 1400),
        "y_class": pd.to_numeric(raw["y"], errors="coerce").clip(0, 3),
    })
    out = out.dropna(subset=["date", "y_class", "snow_depth_cm"]).copy()
    out = out[out["snow_depth_cm"] >= 3.0].copy()
    out["y_class"] = out["y_class"].astype(int)
    out["is_test"] = out["year"] >= 2022
    return _add_derived(out)


def evaluate_external_himalaya(model: xgb.XGBClassifier, medians: dict[str, float]) -> dict | None:
    if not HIAVAL_CSV.exists():
        return None
    df = pd.read_csv(HIAVAL_CSV)
    hima = df[df["Country" if "Country" in df.columns else "country"].isin(["India", "Nepal", "Bhutan", "Pakistan"])].copy()
    if len(hima) < 20 or hima["target"].nunique() < 2:
        return None

    # Approximate SWE from snow depth (~0.25 bulk snow density => 2.5 mm SWE per cm snow depth)
    # and daily average shortwave W/m2 from MJ/m2/day (multiply by 11.574)
    feats = pd.DataFrame({
        "temp_mean_c": hima["temp_mean_c"],
        "temp_swing_c": hima["temp_swing_c"],
        "rh_pct": hima["rh_pct"],
        "wind_mean_ms": hima["wind_mean_ms"],
        "wind_max_ms": hima["wind_max_ms"],
        "snowfall_24h_cm": hima["snowfall_24h_cm"],
        "snowfall_72h_cm": hima["snowfall_72h_cm"],
        "snowfall_7d_cm": hima["snowfall_7d_cm"],
        "snow_depth_cm": hima["snow_depth_cm"],
        "swe_mm": hima["snow_depth_cm"].fillna(0) * 2.5,
        "rain_24h_mm": hima["rain_24h_mm"],
        "shortwave_wm2": hima.get("radiation_mj", pd.Series(np.nan, index=hima.index)).fillna(medians["shortwave_wm2"] / 11.574) * 11.574,
        "wind_slab_idx": hima["snowfall_24h_cm"].fillna(0) * np.maximum(0.0, hima["wind_max_ms"].fillna(0) - 5.0) / 10.0,
        "rain_on_snow_idx": np.where(hima["snow_depth_cm"].fillna(0) >= 5.0, hima["rain_24h_mm"].fillna(0), 0.0),
        "month_sin": hima["month_sin"],
        "month_cos": hima["month_cos"],
    })
    for c in FEATURE_COLS:
        feats[c] = feats[c].fillna(medians[c])

    probs = model.predict_proba(feats[FEATURE_COLS].to_numpy(float))
    # Expected continuous danger level in [1..4] -> risk score proxy
    exp_lvl = probs @ np.array([1.0, 2.0, 3.0, 4.0])
    # Binary probability of Considerable+ (L3 or L4+)
    p_cons_plus = probs[:, 2] + probs[:, 3]
    y_true = hima["target"].to_numpy(int)

    return {
        "n_rows": int(len(hima)),
        "positives": int(y_true.sum()),
        "countries": sorted(hima["country"].unique().tolist()) if "country" in hima.columns else [],
        "zero_shot_roc_auc_expected_level": round(float(roc_auc_score(y_true, exp_lvl)), 4),
        "zero_shot_roc_auc_p_l3plus": round(float(roc_auc_score(y_true, p_cons_plus)), 4),
        "zero_shot_pr_auc": round(float(average_precision_score(y_true, exp_lvl)), 4),
        "mean_expected_level_positive": round(float(exp_lvl[y_true == 1].mean()), 2),
        "mean_expected_level_negative": round(float(exp_lvl[y_true == 0].mean()), 2),
    }


def main() -> None:
    print("[1/5] Loading SLF Davos (2001–2020) & NORA3 Norway (2016–2024) datasets...")
    slf = load_slf()
    nw = load_norway()
    full = pd.concat([slf, nw], ignore_index=True)

    print(f"  SLF rows:    {len(slf):,} (train={(~slf['is_test']).sum():,}, test={slf['is_test'].sum():,})")
    print(f"  NORA3 rows:  {len(nw):,} (train={(~nw['is_test']).sum():,}, test={nw['is_test'].sum():,})")
    print(f"  Total rows:  {len(full):,}")
    print("  Class dist (0=L1, 1=L2, 2=L3, 3=L4+):", full["y_class"].value_counts().sort_index().to_dict())

    train_df = full[~full["is_test"]].copy()
    test_df = full[full["is_test"]].copy()

    # Compute medians strictly on training split (zero leakage!)
    medians: dict[str, float] = {}
    for c in FEATURE_COLS:
        val = float(np.nanmedian(train_df[c].to_numpy(float)))
        medians[c] = round(val if math.isfinite(val) else 0.0, 4)

    X_train = train_df[FEATURE_COLS].fillna(medians).to_numpy(float)
    y_train = train_df["y_class"].to_numpy(int)
    X_test = test_df[FEATURE_COLS].fillna(medians).to_numpy(float)
    y_test = test_df["y_class"].to_numpy(int)

    # Mild balanced sample weights so rare L4+ High danger receives strong recall signal
    cls_counts = np.bincount(y_train, minlength=4).astype(float)
    cls_weights = np.power(cls_counts.sum() / (4.0 * np.maximum(1.0, cls_counts)), 0.45)
    sample_w = cls_weights[y_train]
    print("  Class weights:", [round(float(w), 3) for w in cls_weights])

    print("[2/5] Benchmarking Logistic Regression baseline vs XGBoost v3 (4-class EAWS)...")
    lr = make_pipeline(StandardScaler(), LogisticRegression(max_iter=600, C=0.5))
    lr.fit(X_train, y_train)
    lr_pred = lr.predict(X_test)
    lr_probs = lr.predict_proba(X_test)
    lr_acc = accuracy_score(y_test, lr_pred)
    lr_bal = balanced_accuracy_score(y_test, lr_pred)
    lr_qwk = cohen_kappa_score(y_test, lr_pred, weights="quadratic")
    lr_bin_auc = roc_auc_score((y_test >= 2).astype(int), lr_probs[:, 2] + lr_probs[:, 3])
    print(f"  LogisticBaseline | Acc={lr_acc:.4f} BalAcc={lr_bal:.4f} QWK={lr_qwk:.4f} L3+AUC={lr_bin_auc:.4f}")

    # Train regularized XGBoost v3 multi:softprob classifier
    xgb_model = xgb.XGBClassifier(
        objective="multi:softprob",
        num_class=4,
        n_estimators=420,
        max_depth=5,
        learning_rate=0.05,
        subsample=0.82,
        colsample_bytree=0.82,
        min_child_weight=12,
        reg_alpha=0.5,
        reg_lambda=3.0,
        tree_method="hist",
        random_state=42,
        n_jobs=4,
        eval_metric="mlogloss",
    )
    xgb_model.fit(X_train, y_train, sample_weight=sample_w)

    probs = xgb_model.predict_proba(X_test)
    preds = np.argmax(probs, axis=1)
    acc = accuracy_score(y_test, preds)
    bal_acc = balanced_accuracy_score(y_test, preds)
    macro_f1 = f1_score(y_test, preds, average="macro")
    qwk = cohen_kappa_score(y_test, preds, weights="quadratic")
    within_1 = float(np.mean(np.abs(preds - y_test) <= 1))
    l3_auc = roc_auc_score((y_test >= 2).astype(int), probs[:, 2] + probs[:, 3])
    l4_auc = roc_auc_score((y_test >= 3).astype(int), probs[:, 3])
    cm = confusion_matrix(y_test, preds).tolist()
    print(f"  XGBoost v3       | Acc={acc:.4f} BalAcc={bal_acc:.4f} QWK={qwk:.4f} ±1Lvl={within_1:.4f} L3+AUC={l3_auc:.4f} L4+AUC={l4_auc:.4f}")

    # Separate SLF vs NORA3 test breakdown
    slf_mask = (test_df["source_ds"] == "SLF_Switzerland").to_numpy()
    nw_mask = (test_df["source_ds"] == "NORA3_Norway").to_numpy()
    slf_acc = float(accuracy_score(y_test[slf_mask], preds[slf_mask]))
    slf_within1 = float(np.mean(np.abs(preds[slf_mask] - y_test[slf_mask]) <= 1))
    slf_qwk = float(cohen_kappa_score(y_test[slf_mask], preds[slf_mask], weights="quadratic"))
    nw_acc = float(accuracy_score(y_test[nw_mask], preds[nw_mask]))
    nw_within1 = float(np.mean(np.abs(preds[nw_mask] - y_test[nw_mask]) <= 1))
    nw_qwk = float(cohen_kappa_score(y_test[nw_mask], preds[nw_mask], weights="quadratic"))
    print(f"    SLF holdout    | n={slf_mask.sum():,} Acc={slf_acc:.4f} ±1Lvl={slf_within1:.4f} QWK={slf_qwk:.4f}")
    print(f"    NORA3 holdout  | n={nw_mask.sum():,} Acc={nw_acc:.4f} ±1Lvl={nw_within1:.4f} QWK={nw_qwk:.4f}")

    print("[3/5] Zero-shot external validation on core Himalaya subset (India/Nepal/Bhutan/Pakistan)...")
    hima_val = evaluate_external_himalaya(xgb_model, medians)
    if hima_val:
        print(f"  Himalaya zero-shot | n={hima_val['n_rows']} pos={hima_val['positives']} "
              f"ROC-AUC(expLvl)={hima_val['zero_shot_roc_auc_expected_level']} "
              f"ROC-AUC(L3+)={hima_val['zero_shot_roc_auc_p_l3plus']} "
              f"meanLvl(pos/neg)={hima_val['mean_expected_level_positive']}/{hima_val['mean_expected_level_negative']}")

    print("[4/5] Computing real global TreeSHAP importances...")
    booster = xgb_model.get_booster()
    sample_idx = np.random.RandomState(42).choice(len(X_test), size=min(1200, len(X_test)), replace=False)
    dmat = xgb.DMatrix(X_test[sample_idx], feature_names=FEATURE_COLS)
    # Multi-class pred_contribs shape: (n_samples, num_class, n_features + 1)
    contribs = booster.predict(dmat, pred_contribs=True)
    # Mean absolute contribution across L3+ (classes 2 & 3) and overall
    mean_abs = np.mean(np.abs(contribs[:, :, :-1]), axis=(0, 1))
    top_features = sorted(
        [
            {"feature": f, "label": FEATURE_LABELS[f], "mean_abs_shap": round(float(val), 4)}
            for f, val in zip(FEATURE_COLS, mean_abs)
        ],
        key=lambda x: -x["mean_abs_shap"],
    )
    print("  Top 6 drivers:", [(t["feature"], t["mean_abs_shap"]) for t in top_features[:6]])

    print("[5/5] Exporting pure JSON artifacts (zero .pkl!)...")
    model_path = ARTIFACTS_DIR / "model.json"
    schema_path = ARTIFACTS_DIR / "feature_schema.json"
    card_path = ARTIFACTS_DIR / "model_card.json"

    booster.save_model(str(model_path))

    schema = {
        "model_version": "3.0.0",
        "objective": "multi:softprob",
        "num_class": 4,
        "classes": ["Low (L1)", "Moderate (L2)", "Considerable (L3)", "High / Very High (L4+)"],
        "features": FEATURE_COLS,
        "labels": FEATURE_LABELS,
        "units": FEATURE_UNITS,
        "medians": medians,
        "optimal_threshold": 0.45,
        "source_datasets": [
            "SLF Davos (Switzerland, doi:10.16904/envidat.330, 29,296 rows)",
            "NORA3/seNorge (Norway, doi:10.5281/zenodo.14528579, 7,365 rows)",
        ],
    }
    schema_path.write_text(json.dumps(schema, indent=2), encoding="utf-8")

    # Remove obsolete calibrator.json from v2 binary model
    old_cal = ARTIFACTS_DIR / "calibrator.json"
    if old_cal.exists():
        old_cal.unlink()

    card = {
        "name": "HimVigil Avalanche Classifier v3",
        "version": "3.0.0",
        "trained_at": datetime.now(timezone.utc).isoformat(),
        "model_family": "Multi-Class XGBoost (EAWS 1–4+, native JSON booster)",
        "data_source": "SLF Davos (2001–2020, 29k alpine station-days) + NORA3 Norway (2016–2024, 7.4k regional-days)",
        "split_strategy": "Strict temporal holdout: SLF >= 2018 & NORA3 >= 2022 unseen during training",
        "dataset_summary": {
            "total_rows": int(len(full)),
            "train_rows": int(len(train_df)),
            "test_rows": int(len(test_df)),
            "slf_rows": int(len(slf)),
            "norway_rows": int(len(nw)),
            "class_distribution": {
                "L1_Low": int((full["y_class"] == 0).sum()),
                "L2_Moderate": int((full["y_class"] == 1).sum()),
                "L3_Considerable": int((full["y_class"] == 2).sum()),
                "L4plus_High": int((full["y_class"] == 3).sum()),
            },
        },
        "test_metrics_multiclass": {
            "accuracy": round(float(acc), 4),
            "balanced_accuracy": round(float(bal_acc), 4),
            "macro_f1": round(float(macro_f1), 4),
            "quadratic_weighted_kappa": round(float(qwk), 4),
            "within_one_eaws_level": round(float(within_1), 4),
            "roc_auc_l3_plus": round(float(l3_auc), 4),
            "roc_auc_l4_plus": round(float(l4_auc), 4),
            "confusion_matrix": cm,
        },
        "benchmark_comparison": {
            "logistic_regression": {
                "accuracy": round(float(lr_acc), 4),
                "balanced_accuracy": round(float(lr_bal), 4),
                "qwk": round(float(lr_qwk), 4),
                "roc_auc_l3_plus": round(float(lr_bin_auc), 4),
            },
            "xgboost_v3": {
                "accuracy": round(float(acc), 4),
                "balanced_accuracy": round(float(bal_acc), 4),
                "qwk": round(float(qwk), 4),
                "within_one_level": round(float(within_1), 4),
                "roc_auc_l3_plus": round(float(l3_auc), 4),
            },
        },
        "holdout_by_region": {
            "slf_alps_2018_2020": {"n": int(slf_mask.sum()), "accuracy": round(slf_acc, 4), "within_one_level": round(slf_within1, 4), "qwk": round(slf_qwk, 4)},
            "nora3_norway_2022_2024": {"n": int(nw_mask.sum()), "accuracy": round(nw_acc, 4), "within_one_level": round(nw_within1, 4), "qwk": round(nw_qwk, 4)},
        },
        "external_himalaya_validation": hima_val,
        "top_features_mean_abs_shap": top_features,
        "known_limitations": [
            "Pre-trained on peer-reviewed Swiss Alpine (SLF) & Norwegian (NORA3) EAWS ratings; regional Himalayan calibration will improve further as official local DGRE/ICIMOD station logs become open-access.",
            "Global weather models (~9 km ECMWF IFS) smooth sharp Himalayan ridges; Horn 3×3 DEM slope & aspect physics adjust danger locally.",
            "Prototype decision-support index only — not an official DGRE/NDMA/SLF warning.",
        ],
    }
    card_path.write_text(json.dumps(card, indent=2), encoding="utf-8")
    print(f"[DONE] Saved model.json ({model_path.stat().st_size / 1024:.1f} KB), feature_schema.json, model_card.json")


if __name__ == "__main__":
    main()
