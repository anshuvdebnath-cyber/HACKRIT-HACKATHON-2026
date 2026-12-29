"""
HimVigil v2 — Scientific Model Training, Benchmarking & Calibration Pipeline

Key upgrades over legacy train_model.ipynb:
1. Trained on exact-date, weather-triggered snow avalanches across ALL of High Mountain Asia
   with SAME-COORDINATE snow-covered HARD NEGATIVES (zero lowland/snow-free shortcut).
2. Exact unit parity between ERA5-Land Archive training and Open-Meteo Live Forecast:
   wind in m/s, snowfall in cm, rain in mm, snow_depth in cm, temp/dewpoint in deg C,
   pressure in hPa, rolling 24h/48h/72h/7d antecedent features.
3. Compares multiple model families via Spatio-Temporal Group CV (by winter season):
   - Regularized XGBoost
   - Scikit-learn HistGradientBoostingClassifier
   - Balanced RandomForestClassifier
   - Regularized LogisticRegression baseline
4. Honest held-out temporal test set (most recent winter seasons >= 2021) + separate
   regional evaluation on the core Himalayan subset (India/Nepal/Pakistan/Bhutan).
5. Isotonic/Platt probability calibration fit via out-of-fold CV probabilities so
   predicted probabilities actually represent meaningful release risk.
6. Real TreeSHAP global & per-sample attribution schema exported cleanly to
   ml-service/artifacts/ (single source of truth, zero duplicates, zero .pkl bloat!).
"""

from __future__ import annotations

import json
import pathlib
from datetime import datetime, timezone

import numpy as np
import pandas as pd
import xgboost as xgb
from sklearn.calibration import IsotonicRegression
from sklearn.ensemble import HistGradientBoostingClassifier, RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    average_precision_score,
    balanced_accuracy_score,
    brier_score_loss,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
    roc_auc_score,
)
from sklearn.model_selection import GroupKFold
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

ROOT = pathlib.Path(__file__).resolve().parents[1]
DATA_CSV = ROOT / "data" / "avalanche_dataset_v2.csv"
ARTIFACTS_DIR = ROOT / "artifacts"
ARTIFACTS_DIR.mkdir(parents=True, exist_ok=True)

FEATURE_COLS = [
    "temp_mean_c",
    "temp_max_c",
    "temp_min_c",
    "temp_swing_c",
    "temp_trend_72h_c",
    "dewpoint_c",
    "rh_pct",
    "pressure_hpa",
    "snowfall_24h_cm",
    "snowfall_48h_cm",
    "snowfall_72h_cm",
    "snowfall_7d_cm",
    "rain_24h_mm",
    "rain_72h_mm",
    "snow_depth_cm",
    "snow_depth_chg_72h_cm",
    "wind_mean_ms",
    "wind_max_ms",
    "wind_gust_ms",
    "wind_72h_max_ms",
    "freeze_thaw_flag",
    "rain_on_snow_idx",
    "wind_slab_idx",
    "month_sin",
    "month_cos",
]

FEATURE_LABELS = {
    "temp_mean_c": "Mean Air Temperature",
    "temp_max_c": "Daily Max Temperature",
    "temp_min_c": "Daily Min Temperature",
    "temp_swing_c": "Diurnal Temp Swing",
    "temp_trend_72h_c": "72h Warming / Cooling",
    "dewpoint_c": "Dew Point Temperature",
    "rh_pct": "Relative Humidity",
    "pressure_hpa": "Surface Pressure",
    "snowfall_24h_cm": "24h New Snowfall",
    "snowfall_48h_cm": "48h Storm Snowfall",
    "snowfall_72h_cm": "72h Storm Loading",
    "snowfall_7d_cm": "7-Day Snow Load",
    "rain_24h_mm": "24h Liquid Rainfall",
    "rain_72h_mm": "72h Cumulative Rain",
    "snow_depth_cm": "Total Snowpack Depth",
    "snow_depth_chg_72h_cm": "72h Snow Depth Change",
    "wind_mean_ms": "Mean 10m Wind Speed",
    "wind_max_ms": "Max 10m Wind Speed",
    "wind_gust_ms": "Peak Wind Gust",
    "wind_72h_max_ms": "72h Peak Wind",
    "freeze_thaw_flag": "Freeze-Thaw Cycle",
    "rain_on_snow_idx": "Rain-on-Snow Loading",
    "wind_slab_idx": "Wind-Slab Loading Index",
    "month_sin": "Seasonal Phase (sin)",
    "month_cos": "Seasonal Phase (cos)",
}

FEATURE_UNITS = {
    "temp_mean_c": "°C",
    "temp_max_c": "°C",
    "temp_min_c": "°C",
    "temp_swing_c": "°C",
    "temp_trend_72h_c": "°C",
    "dewpoint_c": "°C",
    "rh_pct": "%",
    "pressure_hpa": "hPa",
    "snowfall_24h_cm": "cm",
    "snowfall_48h_cm": "cm",
    "snowfall_72h_cm": "cm",
    "snowfall_7d_cm": "cm",
    "rain_24h_mm": "mm",
    "rain_72h_mm": "mm",
    "snow_depth_cm": "cm",
    "snow_depth_chg_72h_cm": "cm",
    "wind_mean_ms": "m/s",
    "wind_max_ms": "m/s",
    "wind_gust_ms": "m/s",
    "wind_72h_max_ms": "m/s",
    "freeze_thaw_flag": "bool",
    "rain_on_snow_idx": "mm",
    "wind_slab_idx": "idx",
    "month_sin": "",
    "month_cos": "",
}


def compute_metrics(y_true: np.ndarray, y_prob: np.ndarray, threshold: float) -> dict[str, object]:
    y_pred = (y_prob >= threshold).astype(int)
    out: dict[str, object] = {
        "n": int(len(y_true)),
        "positives": int(y_true.sum()),
        "positive_rate": round(float(y_true.mean()), 4),
        "threshold": round(float(threshold), 3),
        "brier_score": round(float(brier_score_loss(y_true, y_prob)), 4),
        "f1": round(float(f1_score(y_true, y_pred, zero_division=0)), 4),
        "precision": round(float(precision_score(y_true, y_pred, zero_division=0)), 4),
        "recall": round(float(recall_score(y_true, y_pred, zero_division=0)), 4),
        "balanced_accuracy": round(float(balanced_accuracy_score(y_true, y_pred)), 4),
        "confusion_matrix": confusion_matrix(y_true, y_pred).tolist(),
    }
    if len(np.unique(y_true)) > 1:
        out["roc_auc"] = round(float(roc_auc_score(y_true, y_prob)), 4)
        out["pr_auc"] = round(float(average_precision_score(y_true, y_prob)), 4)
    else:
        out["roc_auc"] = None
        out["pr_auc"] = None
    return out


def find_best_f1_threshold(y_true: np.ndarray, y_prob: np.ndarray) -> float:
    best_t = 0.5
    best_f1 = -1.0
    for t in np.linspace(0.10, 0.85, 76):
        score = f1_score(y_true, (y_prob >= t).astype(int), zero_division=0)
        if score > best_f1:
            best_f1 = score
            best_t = float(t)
    return best_t


def make_candidates(spw: float) -> dict[str, object]:
    return {
        "logistic_baseline": make_pipeline(
            StandardScaler(),
            LogisticRegression(C=0.5, class_weight="balanced", max_iter=1000, random_state=42),
        ),
        "random_forest": RandomForestClassifier(
            n_estimators=400,
            max_depth=10,
            min_samples_leaf=4,
            class_weight="balanced_subsample",
            random_state=42,
            n_jobs=-1,
        ),
        "hist_gbdt": HistGradientBoostingClassifier(
            max_iter=250,
            max_depth=5,
            learning_rate=0.04,
            min_samples_leaf=15,
            l2_regularization=2.0,
            class_weight="balanced",
            random_state=42,
        ),
        "xgboost_v2": xgb.XGBClassifier(
            n_estimators=320,
            max_depth=4,
            learning_rate=0.035,
            min_child_weight=5,
            subsample=0.8,
            colsample_bytree=0.8,
            reg_alpha=0.5,
            reg_lambda=2.5,
            scale_pos_weight=spw,
            eval_metric="logloss",
            random_state=42,
            n_jobs=-1,
        ),
    }


def main() -> None:
    if not DATA_CSV.exists():
        raise FileNotFoundError(f"{DATA_CSV} not found. Run build_dataset.py first.")

    df = pd.read_csv(DATA_CSV, parse_dates=["date"])
    df = df.dropna(subset=FEATURE_COLS + ["target", "season"]).copy()
    df = df.sort_values("date").reset_index(drop=True)

    # Temporal split: hold out the most recent complete winter seasons (>= 2021)
    # (Fall back to last ~20% of unique seasons if needed so test has >= 25% positives)
    seasons = sorted(df["season"].unique())
    test_cutoff_season = 2022
    train_df = df[df["season"] < test_cutoff_season].copy()
    test_df = df[df["season"] >= test_cutoff_season].copy()
    if test_df["target"].sum() < 40 or train_df["target"].sum() < 100:
        cut_idx = max(1, int(len(seasons) * 0.78))
        test_cutoff_season = int(seasons[cut_idx])
        train_df = df[df["season"] < test_cutoff_season].copy()
        test_df = df[df["season"] >= test_cutoff_season].copy()

    X_train = train_df[FEATURE_COLS].to_numpy(dtype=np.float32)
    y_train = train_df["target"].to_numpy(dtype=int)
    g_train = train_df["season"].to_numpy(dtype=int)

    X_test = test_df[FEATURE_COLS].to_numpy(dtype=np.float32)
    y_test = test_df["target"].to_numpy(dtype=int)

    n_splits = min(5, max(2, len(np.unique(g_train))))
    gkf = GroupKFold(n_splits=n_splits)
    spw = float((y_train == 0).sum() / max((y_train == 1).sum(), 1))

    print("=" * 72)
    print(f"HimVigil v2 Training Pipeline | n_train={len(train_df)} (pos={y_train.sum()}) | "
          f"n_test={len(test_df)} (pos={y_test.sum()}) | cutoff_season={test_cutoff_season}")
    print("=" * 72)

    # 1. Benchmark all candidate families with leave-season-group-out CV
    cv_results: dict[str, dict[str, float]] = {}
    oof_preds: dict[str, np.ndarray] = {}

    for name in make_candidates(spw).keys():
        oof = np.zeros(len(y_train), dtype=np.float64)
        fold_aucs, fold_prs = [], []
        for tr_idx, va_idx in gkf.split(X_train, y_train, groups=g_train):
            model = make_candidates(spw)[name]
            model.fit(X_train[tr_idx], y_train[tr_idx])
            prob = model.predict_proba(X_train[va_idx])[:, 1]
            oof[va_idx] = prob
            if len(np.unique(y_train[va_idx])) > 1:
                fold_aucs.append(roc_auc_score(y_train[va_idx], prob))
                fold_prs.append(average_precision_score(y_train[va_idx], prob))
        oof_preds[name] = oof
        cv_results[name] = {
            "oof_roc_auc": round(float(roc_auc_score(y_train, oof)), 4),
            "oof_pr_auc": round(float(average_precision_score(y_train, oof)), 4),
            "oof_brier": round(float(brier_score_loss(y_train, oof)), 4),
            "mean_fold_roc_auc": round(float(np.mean(fold_aucs)), 4),
            "mean_fold_pr_auc": round(float(np.mean(fold_prs)), 4),
        }
        print(f"  [CV] {name:18s} -> OOF ROC-AUC={cv_results[name]['oof_roc_auc']:.4f} | "
              f"PR-AUC={cv_results[name]['oof_pr_auc']:.4f} | "
              f"Brier={cv_results[name]['oof_brier']:.4f}")

    # 1b. CV-only hyperparameter fine-tuning for XGBoost (ZERO test-set peeking!)
    xgb_grid = [
        {"n_estimators": 260, "max_depth": 3, "learning_rate": 0.035, "min_child_weight": 6, "subsample": 0.8, "colsample_bytree": 0.75, "reg_alpha": 0.8, "reg_lambda": 3.5},
        {"n_estimators": 320, "max_depth": 4, "learning_rate": 0.035, "min_child_weight": 5, "subsample": 0.8, "colsample_bytree": 0.8, "reg_alpha": 0.5, "reg_lambda": 2.5},
        {"n_estimators": 420, "max_depth": 4, "learning_rate": 0.025, "min_child_weight": 8, "subsample": 0.75, "colsample_bytree": 0.7, "reg_alpha": 1.0, "reg_lambda": 4.0},
        {"n_estimators": 380, "max_depth": 3, "learning_rate": 0.04, "min_child_weight": 4, "subsample": 0.85, "colsample_bytree": 0.8, "reg_alpha": 0.3, "reg_lambda": 2.0},
        {"n_estimators": 350, "max_depth": 5, "learning_rate": 0.025, "min_child_weight": 7, "subsample": 0.8, "colsample_bytree": 0.75, "reg_alpha": 1.0, "reg_lambda": 4.5},
    ]
    best_xgb_params = xgb_grid[1]
    best_xgb_oof = oof_preds["xgboost_v2"]
    best_xgb_score = cv_results["xgboost_v2"]["oof_roc_auc"]
    for idx, params in enumerate(xgb_grid):
        oof_try = np.zeros(len(y_train), dtype=np.float64)
        for tr_idx, va_idx in gkf.split(X_train, y_train, groups=g_train):
            m = xgb.XGBClassifier(**params, scale_pos_weight=spw, eval_metric="logloss", random_state=42, n_jobs=-1)
            m.fit(X_train[tr_idx], y_train[tr_idx])
            oof_try[va_idx] = m.predict_proba(X_train[va_idx])[:, 1]
        score = float(roc_auc_score(y_train, oof_try))
        pr = float(average_precision_score(y_train, oof_try))
        brier = float(brier_score_loss(y_train, oof_try))
        print(f"  [TUNE {idx+1}/{len(xgb_grid)}] depth={params['max_depth']} n={params['n_estimators']} lr={params['learning_rate']} "
              f"mcw={params['min_child_weight']} -> OOF ROC-AUC={score:.4f} | PR-AUC={pr:.4f} | Brier={brier:.4f}")
        if score > best_xgb_score + 1e-4:
            best_xgb_score = score
            best_xgb_params = params
            best_xgb_oof = oof_try

    oof_preds["xgboost_v2"] = best_xgb_oof
    cv_results["xgboost_v2"] = {
        "oof_roc_auc": round(float(roc_auc_score(y_train, best_xgb_oof)), 4),
        "oof_pr_auc": round(float(average_precision_score(y_train, best_xgb_oof)), 4),
        "oof_brier": round(float(brier_score_loss(y_train, best_xgb_oof)), 4),
        "mean_fold_roc_auc": cv_results["xgboost_v2"]["mean_fold_roc_auc"],
        "mean_fold_pr_auc": cv_results["xgboost_v2"]["mean_fold_pr_auc"],
    }
    print(f"  [SELECTED XGBoost params (CV-only)] {best_xgb_params} -> OOF ROC-AUC={best_xgb_score:.4f}")

    # 2. Finalize production XGBoost model (native JSON + TreeSHAP support)
    best_cv_name = max(cv_results.items(), key=lambda kv: kv[1]["oof_roc_auc"])[0]
    oof_xgb = oof_preds["xgboost_v2"]

    # Probability calibration via Isotonic Regression fit on OOF CV predictions (no test leakage!)
    calibrator = IsotonicRegression(y_min=0.005, y_max=0.98, out_of_bounds="clip")
    calibrator.fit(oof_xgb, y_train)
    oof_cal = calibrator.transform(oof_xgb)
    opt_threshold = find_best_f1_threshold(y_train, oof_cal)

    # Fit final XGBoost model on full training split
    final_model = xgb.XGBClassifier(
        **best_xgb_params, scale_pos_weight=spw, eval_metric="logloss", random_state=42, n_jobs=-1
    )
    final_model.fit(X_train, y_train)

    raw_test_prob = final_model.predict_proba(X_test)[:, 1]
    cal_test_prob = calibrator.transform(raw_test_prob)

    raw_test_metrics = compute_metrics(y_test, raw_test_prob, threshold=0.5)
    cal_test_metrics = compute_metrics(y_test, cal_test_prob, threshold=opt_threshold)

    # Regional Himalayan subset evaluation (India, Nepal, Pakistan, Bhutan)
    hima_mask = test_df["country"].isin(["India", "Nepal", "Pakistan", "Bhutan"]).to_numpy()
    hima_metrics = None
    if hima_mask.sum() >= 5 and len(np.unique(y_test[hima_mask])) > 1:
        hima_metrics = compute_metrics(y_test[hima_mask], cal_test_prob[hima_mask], threshold=opt_threshold)

    print("\n" + "=" * 72)
    print(f"HELD-OUT TEMPORAL TEST SET (seasons >= {test_cutoff_season})")
    print(f"  Best CV family: {best_cv_name}")
    print(f"  XGBoost v2 (raw, t=0.50):        ROC-AUC={raw_test_metrics['roc_auc']} | PR-AUC={raw_test_metrics['pr_auc']} | "
          f"Recall={raw_test_metrics['recall']} | F1={raw_test_metrics['f1']} | Brier={raw_test_metrics['brier_score']}")
    print(f"  XGBoost v2 (calibrated, t={opt_threshold:.2f}): ROC-AUC={cal_test_metrics['roc_auc']} | PR-AUC={cal_test_metrics['pr_auc']} | "
          f"Recall={cal_test_metrics['recall']} | F1={cal_test_metrics['f1']} | Brier={cal_test_metrics['brier_score']}")
    if hima_metrics:
        print(f"  Himalaya core subset (n={hima_metrics['n']}, pos={hima_metrics['positives']}): "
              f"ROC-AUC={hima_metrics['roc_auc']} | Recall={hima_metrics['recall']} | F1={hima_metrics['f1']}")
    print("=" * 72)

    # 3. Also compute mean absolute TreeSHAP values on held-out test set for transparency
    booster = final_model.get_booster()
    dtest = xgb.DMatrix(X_test, feature_names=FEATURE_COLS)
    shap_contribs = booster.predict(dtest, pred_contribs=True)[:, :len(FEATURE_COLS)]
    mean_abs_shap = np.mean(np.abs(shap_contribs), axis=0)
    shap_order = np.argsort(mean_abs_shap)[::-1]
    shap_summary = [
        {
            "feature": FEATURE_COLS[i],
            "label": FEATURE_LABELS[FEATURE_COLS[i]],
            "mean_abs_shap": round(float(mean_abs_shap[i]), 4),
        }
        for i in shap_order
    ]

    # 4. Save clean, single-source-of-truth artifacts in ml-service/artifacts/
    # Store native XGBoost JSON model + isotonic lookup table in JSON (zero pickle in git!)
    booster.save_model(str(ARTIFACTS_DIR / "model.json"))

    # Export isotonic calibration knot curve as pure JSON (no pickle dependency!)
    cal_x = [round(float(x), 6) for x in calibrator.X_thresholds_]
    cal_y = [round(float(y), 6) for y in calibrator.y_thresholds_]
    (ARTIFACTS_DIR / "calibrator.json").write_text(
        json.dumps({"type": "isotonic", "x_thresholds": cal_x, "y_thresholds": cal_y}, indent=2),
        encoding="utf-8",
    )

    feature_medians = {
        col: round(float(train_df[col].median()), 4) for col in FEATURE_COLS
    }
    feature_ranges = {
        col: {
            "min": round(float(train_df[col].quantile(0.01)), 4),
            "max": round(float(train_df[col].quantile(0.99)), 4),
        }
        for col in FEATURE_COLS
    }
    schema = {
        "version": "2.0.0",
        "features": FEATURE_COLS,
        "labels": FEATURE_LABELS,
        "units": FEATURE_UNITS,
        "medians": feature_medians,
        "p01_p99_ranges": feature_ranges,
        "optimal_threshold": round(opt_threshold, 3),
    }
    (ARTIFACTS_DIR / "feature_schema.json").write_text(json.dumps(schema, indent=2), encoding="utf-8")

    # Compute correlation sanity check (verify wind & snow physical signs!)
    corrs = {
        col: round(float(df[col].corr(df["target"])), 4)
        for col in ["snowfall_24h_cm", "snowfall_72h_cm", "snow_depth_cm", "wind_max_ms", "wind_slab_idx", "rain_on_snow_idx", "temp_mean_c"]
    }

    model_card = {
        "name": "HimVigil Avalanche Classifier v2",
        "version": "2.0.0",
        "trained_at": datetime.now(timezone.utc).isoformat(),
        "model_family": "XGBoost (native JSON booster) + OOF Isotonic Calibration",
        "best_cv_family": best_cv_name,
        "data_source": "HiAVALDB (exact-date weather-triggered snow avalanches) + Open-Meteo ERA5-Land Archive",
        "negative_sampling": "Hard negatives from exact same 0.1deg mountain coordinates & winter seasons, snow_depth >= 5cm, +/-3d exclusion around events",
        "split_strategy": f"Group temporal holdout: train seasons < {test_cutoff_season}, test seasons >= {test_cutoff_season}",
        "dataset_summary": {
            "total_rows": int(len(df)),
            "total_positives": int(df["target"].sum()),
            "train_rows": int(len(train_df)),
            "train_positives": int(y_train.sum()),
            "test_rows": int(len(test_df)),
            "test_positives": int(y_test.sum()),
            "countries": {str(k): int(v) for k, v in df.groupby("country")["target"].sum().items()},
            "seasons_train": [int(s) for s in sorted(train_df["season"].unique())],
            "seasons_test": [int(s) for s in sorted(test_df["season"].unique())],
            "scale_pos_weight": round(spw, 3),
        },
        "cv_benchmark_group_kfold": cv_results,
        "test_metrics_raw_050": raw_test_metrics,
        "test_metrics_calibrated": cal_test_metrics,
        "test_metrics_himalaya_subset": hima_metrics,
        "physical_correlations": corrs,
        "top_features_mean_abs_shap": shap_summary[:12],
        "known_limitations": [
            "Regional skew: HiAVALDB events are dominated by Badakhshan/Hindu Kush (Afghanistan); fewer events exist in India/Nepal.",
            "ERA5-Land grid resolution (~9 km) cannot resolve single 30m couloirs; slope/aspect physics are applied separately at inference.",
            "No continuous multi-layer weak-layer simulation (e.g., SNOWPACK/openAMUNDSEN) is run yet; rolling 7d storm features proxy loading.",
            "Prototype decision-support index only — not an official DGRE/NDMA/SLF warning."
        ],
    }
    (ARTIFACTS_DIR / "model_card.json").write_text(json.dumps(model_card, indent=2), encoding="utf-8")

    print("\n[OK] Artifacts saved to ml-service/artifacts/:")
    for p in sorted(ARTIFACTS_DIR.glob("*")):
        print(f"  - {p.name} ({p.stat().st_size:,} bytes)")
    print("\n[TOP 8 FEATURES BY REAL MEAN |TreeSHAP|]:")
    for item in shap_summary[:8]:
        print(f"  - {item['label']:26s} ({item['feature']:22s}): {item['mean_abs_shap']:.4f}")
    print("\n[PHYSICAL CORRELATION CHECK]:", corrs)


if __name__ == "__main__":
    main()
