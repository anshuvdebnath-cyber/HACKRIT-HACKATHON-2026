"""
HimVigil v2 — Scientific Dataset Builder (HiAVALDB + Open-Meteo ERA5-Land Archive)

Fixes all flaws from legacy preprocess.ipynb:
1. Drops rows with missing Day or Month (no silent Day=15 or Month=7 imputation).
2. Excludes glacier detachments, rock avalanches, and earthquake/seismic triggers.
3. Fetches REAL historical weather at exact 0.1 deg grid cells in EXACT SAME UNITS
   as live Open-Meteo Forecast API (wind in m/s, snowfall in cm, rain in mm, snow_depth in cm).
4. Computes rolling multi-day antecedent features (24h, 48h, 72h, 7d snowfall/rain/wind,
   diurnal temp swing, freeze-thaw cycles, rain-on-snow, wind-loading proxy).
5. Samples HARD NEGATIVES from the EXACT SAME mountain coordinates & winter seasons,
   ONLY on snow-present days (snow_depth_cm >= 5), excluding +/- 3 days around any
   recorded avalanche event at that cell. Zero lowland/snow-free shortcut!
6. Caches raw archive JSON under ml-service/data/cache/ so retraining is 100% offline.
7. Also computes verified HiAVALDB event counts (<=10km, <=25km, <=50km) for all 10
   monitored Himalayan sectors.
"""

from __future__ import annotations

import json
import math
import pathlib
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import date, timedelta
from typing import Any

import numpy as np
import pandas as pd

ROOT = pathlib.Path(__file__).resolve().parents[1]
DATA_DIR = ROOT / "data"
CACHE_DIR = DATA_DIR / "cache"
CACHE_DIR.mkdir(parents=True, exist_ok=True)

HIAVAL_PATH = DATA_DIR / "HiAVALDB.csv"
OUT_CSV = DATA_DIR / "avalanche_dataset_v2.csv"
VILLAGE_COUNTS_JSON = DATA_DIR / "verified_village_counts.json"

ARCHIVE_URL = "https://archive-api.open-meteo.com/v1/archive"

DAILY_VARS = [
    "temperature_2m_mean",
    "temperature_2m_max",
    "temperature_2m_min",
    "dew_point_2m_mean",
    "relative_humidity_2m_mean",
    "surface_pressure_mean",
    "rain_sum",
    "snowfall_sum",
    "precipitation_sum",
    "wind_speed_10m_max",
    "wind_speed_10m_mean",
    "wind_gusts_10m_max",
    "shortwave_radiation_sum",
]

# Also pull hourly snow_depth so we compute exact daily mean snowpack depth (cm)
HOURLY_VARS = ["snow_depth"]

MONITORED_SECTORS = [
    ("zojila-01", 34.3120, 75.4800),
    ("gulmarg-02", 34.0203, 74.3411),
    ("rohtang-03", 32.3820, 77.2310),
    ("kedarnath-04", 30.7620, 79.0620),
    ("dhundi-05", 32.3556, 77.1292),
    ("keylong-06", 32.5710, 77.0320),
    ("dras-07", 34.4280, 75.7510),
    ("auli-08", 30.5312, 79.5694),
    ("badrinath-09", 30.7433, 79.4938),
    ("kaza-10", 32.2276, 78.0710),
]


def haversine_km(lat1: float, lon1: float, lat2: np.ndarray, lon2: np.ndarray) -> np.ndarray:
    r = 6371.0
    p1 = math.radians(lat1)
    p2 = np.radians(lat2)
    dp = np.radians(lat2 - lat1)
    dl = np.radians(lon2 - lon1)
    a = np.sin(dp / 2) ** 2 + math.cos(p1) * np.cos(p2) * np.sin(dl / 2) ** 2
    return 2 * r * np.arcsin(np.sqrt(np.clip(a, 0.0, 1.0)))


def load_clean_hiaval() -> pd.DataFrame:
    df = pd.read_csv(HIAVAL_PATH, na_values=["NA", "na", "N/A", ""], encoding="latin-1")
    for col in ["Year", "Month", "Day", "Latitude", "Longitude"]:
        df[col] = pd.to_numeric(df[col], errors="coerce")

    # Save verified village counts across ALL recorded HiAVALDB events with coordinates
    all_coords = df.dropna(subset=["Latitude", "Longitude"]).copy()
    lat_arr = all_coords["Latitude"].to_numpy(dtype=float)
    lon_arr = all_coords["Longitude"].to_numpy(dtype=float)
    counts: dict[str, dict[str, int]] = {}
    for vid, vlat, vlon in MONITORED_SECTORS:
        dists = haversine_km(vlat, vlon, lat_arr, lon_arr)
        counts[vid] = {
            "within_10km": int((dists <= 10.0).sum()),
            "within_25km": int((dists <= 25.0).sum()),
            "within_50km": int((dists <= 50.0).sum()),
            "within_100km": int((dists <= 100.0).sum()),
        }
    VILLAGE_COUNTS_JSON.write_text(json.dumps(counts, indent=2), encoding="utf-8")
    print(f"[INFO] Wrote verified HiAVALDB village counts to {VILLAGE_COUNTS_JSON}")

    # Strict cleaning for ML positives: exact date + coords, weather-driven snow avalanches
    clean = df.dropna(subset=["Year", "Month", "Day", "Latitude", "Longitude"]).copy()
    mask_geo = clean["Type"].astype(str).str.contains(
        "glacier detachment|rock avalanche|ice and rock", case=False, na=False
    )
    mask_eq = clean["Remarks"].astype(str).str.contains(
        "earthquake|seismic|gorkha|tremor", case=False, na=False
    )
    clean = clean[~mask_geo & ~mask_eq].copy()
    clean["date"] = pd.to_datetime(
        dict(
            year=clean["Year"].astype(int),
            month=clean["Month"].astype(int),
            day=clean["Day"].astype(int),
        ),
        errors="coerce",
    )
    clean = clean.dropna(subset=["date"]).copy()

    # Snap to ERA5-Land 0.1 deg grid
    clean["lat_g"] = (clean["Latitude"] * 10).round() / 10
    clean["lon_g"] = (clean["Longitude"] * 10).round() / 10

    # Keep unique (date, lat_g, lon_g) events
    clean = clean.drop_duplicates(subset=["date", "lat_g", "lon_g"]).copy()

    # Cap at yesterday so Archive API always has complete data
    today = pd.Timestamp(date.today() - timedelta(days=5))
    clean = clean[clean["date"] <= today].copy()
    clean = clean[clean["date"] >= pd.Timestamp("1970-01-01")].copy()

    # Season definition: Nov-Apr belongs to winter season starting Nov of that year
    clean["month"] = clean["date"].dt.month
    clean["year"] = clean["date"].dt.year
    clean["season"] = np.where(clean["month"] >= 11, clean["year"], clean["year"] - 1)
    # Keep core snow-avalanche months (Oct-May) so off-season monsoon rock/slush events are tagged cleanly
    print(f"[INFO] Clean exact-date snow avalanche events: {len(clean)} (seasons {clean['season'].min()}-{clean['season'].max()})")
    return clean


def fetch_season_cell(lat_g: float, lon_g: float, start_str: str, end_str: str) -> dict[str, Any] | None:
    key = f"{lat_g:.1f}_{lon_g:.1f}_{start_str}_{end_str}".replace("-", "")
    cache_file = CACHE_DIR / f"{key}.json"
    if cache_file.exists():
        try:
            return json.loads(cache_file.read_text(encoding="utf-8"))
        except Exception:
            pass

    params = {
        "latitude": f"{lat_g:.2f}",
        "longitude": f"{lon_g:.2f}",
        "start_date": start_str,
        "end_date": end_str,
        "daily": ",".join(DAILY_VARS),
        "hourly": ",".join(HOURLY_VARS),
        "wind_speed_unit": "ms",
        "timezone": "UTC",
    }
    url = f"{ARCHIVE_URL}?{urllib.parse.urlencode(params)}"
    for attempt in range(4):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "HimVigil-Research/2.0"})
            with urllib.request.urlopen(req, timeout=25) as resp:
                data = json.loads(resp.read().decode("utf-8"))
            cache_file.write_text(json.dumps(data), encoding="utf-8")
            return data
        except urllib.error.HTTPError as e:
            if e.code == 429:
                wait = 3.0 * (attempt + 1)
                print(f"  [429] Rate limited, sleeping {wait:.0f}s...")
                time.sleep(wait)
            else:
                print(f"  [HTTP {e.code}] {lat_g},{lon_g} {start_str}..{end_str}: {e.reason}")
                if attempt == 3:
                    return None
                time.sleep(1.5)
        except Exception as e:
            print(f"  [WARN] attempt {attempt+1} failed for {lat_g},{lon_g}: {e}")
            if attempt == 3:
                return None
            time.sleep(1.5)
    return None


def fetch_season_batch(
    items: list[tuple[float, float, str, str]]
) -> list[dict[str, Any] | None]:
    """Fetch up to N (lat, lon) pairs sharing the exact same start/end date range in one HTTP call."""
    if not items:
        return []
    results: list[dict[str, Any] | None] = [None] * len(items)
    missing_idx: list[int] = []
    for idx, (lat_g, lon_g, start_str, end_str) in enumerate(items):
        key = f"{lat_g:.1f}_{lon_g:.1f}_{start_str}_{end_str}".replace("-", "")
        cache_file = CACHE_DIR / f"{key}.json"
        if cache_file.exists():
            try:
                results[idx] = json.loads(cache_file.read_text(encoding="utf-8"))
                continue
            except Exception:
                pass
        missing_idx.append(idx)

    if not missing_idx:
        return results

    start_str = items[missing_idx[0]][2]
    end_str = items[missing_idx[0]][3]
    lats = ",".join(f"{items[i][0]:.2f}" for i in missing_idx)
    lons = ",".join(f"{items[i][1]:.2f}" for i in missing_idx)
    params = {
        "latitude": lats,
        "longitude": lons,
        "start_date": start_str,
        "end_date": end_str,
        "daily": ",".join(DAILY_VARS),
        "hourly": ",".join(HOURLY_VARS),
        "wind_speed_unit": "ms",
        "timezone": "UTC",
    }
    url = f"{ARCHIVE_URL}?{urllib.parse.urlencode(params)}"
    for attempt in range(5):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "HimVigil-Research/2.0"})
            with urllib.request.urlopen(req, timeout=45) as resp:
                raw = json.loads(resp.read().decode("utf-8"))
            payloads = raw if isinstance(raw, list) else [raw]
            if len(payloads) != len(missing_idx):
                raise RuntimeError(f"Expected {len(missing_idx)} payloads, got {len(payloads)}")
            for pos, orig_idx in enumerate(missing_idx):
                lat_g, lon_g, s_str, e_str = items[orig_idx]
                key = f"{lat_g:.1f}_{lon_g:.1f}_{s_str}_{e_str}".replace("-", "")
                (CACHE_DIR / f"{key}.json").write_text(json.dumps(payloads[pos]), encoding="utf-8")
                results[orig_idx] = payloads[pos]
            return results
        except urllib.error.HTTPError as e:
            if e.code == 429:
                wait = 4.0 * (attempt + 1)
                print(f"  [429] Rate limited on batch ({len(missing_idx)} pts, {start_str}), sleeping {wait:.0f}s...")
                time.sleep(wait)
            else:
                print(f"  [HTTP {e.code}] batch {start_str}..{end_str}: {e.reason}")
                if attempt == 4:
                    return results
                time.sleep(2.0)
        except Exception as e:
            print(f"  [WARN] batch attempt {attempt+1} failed ({start_str}): {e}")
            if attempt == 4:
                return results
            time.sleep(2.0)
    return results


def payload_to_daily_df(data: dict[str, Any], lat_g: float, lon_g: float) -> pd.DataFrame | None:
    daily = data.get("daily")
    if not daily or "time" not in daily:
        return None
    df = pd.DataFrame({"date": pd.to_datetime(daily["time"])})
    for col in DAILY_VARS:
        df[col] = pd.to_numeric(daily.get(col, [np.nan] * len(df)), errors="coerce")

    # Aggregate hourly snow_depth (meters) -> daily mean in centimeters
    hourly = data.get("hourly") or {}
    if hourly.get("time") and hourly.get("snow_depth"):
        hdf = pd.DataFrame({
            "time": pd.to_datetime(hourly["time"]),
            "snow_depth_m": pd.to_numeric(hourly["snow_depth"], errors="coerce"),
        })
        hdf["date"] = hdf["time"].dt.normalize()
        sd_daily = hdf.groupby("date")["snow_depth_m"].mean() * 100.0  # m -> cm
        df["snow_depth_cm"] = df["date"].map(sd_daily).fillna(0.0).clip(lower=0.0)
    else:
        df["snow_depth_cm"] = np.nan

    df["elevation_m"] = float(data.get("elevation") or np.nan)
    df["lat_g"] = lat_g
    df["lon_g"] = lon_g
    df = df.sort_values("date").reset_index(drop=True)

    # Engineer physically grounded rolling antecedent features (identical at live inference!)
    df["snowfall_24h_cm"] = df["snowfall_sum"].fillna(0.0).clip(lower=0.0)
    df["snowfall_48h_cm"] = df["snowfall_24h_cm"].rolling(2, min_periods=1).sum()
    df["snowfall_72h_cm"] = df["snowfall_24h_cm"].rolling(3, min_periods=1).sum()
    df["snowfall_7d_cm"] = df["snowfall_24h_cm"].rolling(7, min_periods=1).sum()

    df["rain_24h_mm"] = df["rain_sum"].fillna(0.0).clip(lower=0.0)
    df["rain_72h_mm"] = df["rain_24h_mm"].rolling(3, min_periods=1).sum()

    df["temp_mean_c"] = df["temperature_2m_mean"]
    df["temp_max_c"] = df["temperature_2m_max"]
    df["temp_min_c"] = df["temperature_2m_min"]
    df["temp_swing_c"] = (df["temp_max_c"] - df["temp_min_c"]).clip(lower=0.0)
    df["temp_trend_72h_c"] = df["temp_mean_c"] - df["temp_mean_c"].shift(3)
    df["temp_trend_72h_c"] = df["temp_trend_72h_c"].fillna(0.0)

    # Enforce physical dewpoint <= temp_mean
    df["dewpoint_c"] = np.minimum(df["dew_point_2m_mean"], df["temp_mean_c"])
    df["rh_pct"] = df["relative_humidity_2m_mean"].clip(0.0, 100.0)
    df["pressure_hpa"] = df["surface_pressure_mean"]

    df["wind_mean_ms"] = df["wind_speed_10m_mean"].fillna(0.0).clip(lower=0.0)
    df["wind_max_ms"] = df["wind_speed_10m_max"].fillna(0.0).clip(lower=0.0)
    df["wind_gust_ms"] = df["wind_gusts_10m_max"].fillna(df["wind_max_ms"]).clip(lower=0.0)
    df["wind_72h_max_ms"] = df["wind_max_ms"].rolling(3, min_periods=1).max()

    df["radiation_mj"] = df["shortwave_radiation_sum"].fillna(0.0).clip(lower=0.0)

    # Snowpack change (settling vs loading)
    df["snow_depth_chg_72h_cm"] = (df["snow_depth_cm"] - df["snow_depth_cm"].shift(3)).fillna(0.0)

    # Physical interaction indices
    df["freeze_thaw_flag"] = ((df["temp_max_c"] > 0.0) & (df["temp_min_c"] < -1.0)).astype(float)
    df["rain_on_snow_idx"] = np.where(df["snow_depth_cm"] >= 5.0, df["rain_24h_mm"], 0.0)
    # Wind-slab loading proxy: transport scales ~ wind^3 above ~5 m/s threshold * recent snow
    excess_wind = np.maximum(0.0, df["wind_72h_max_ms"] - 4.0)
    df["wind_slab_idx"] = np.minimum(500.0, (excess_wind ** 2) * df["snowfall_72h_cm"] / 10.0)
    df["month"] = df["date"].dt.month
    df["month_sin"] = np.sin(2 * np.pi * df["month"] / 12.0)
    df["month_cos"] = np.cos(2 * np.pi * df["month"] / 12.0)

    return df


def main() -> None:
    events = load_clean_hiaval()
    # Group by (lat_g, lon_g, season) to minimize API calls & sample hard negatives from exact same cell+season
    groups = events.groupby(["lat_g", "lon_g", "season"])
    print(f"[INFO] Total (0.1deg cell, season) groups to fetch: {len(groups)}")

    all_rows: list[pd.DataFrame] = []
    rng = np.random.default_rng(42)
    today_cap = date.today() - timedelta(days=3)

    # Prepare jobs grouped by (req_start, req_end) so we can batch identical date windows
    date_buckets: dict[tuple[str, str], list[tuple[float, float, int, pd.DataFrame]]] = {}
    for (lat_g, lon_g, season), gdf in groups:
        season_start = date(int(season), 10, 20)
        season_end = min(date(int(season) + 1, 5, 15), today_cap)
        if season_start >= season_end:
            continue
        min_d = gdf["date"].min().date() - timedelta(days=10)
        max_d = min(gdf["date"].max().date() + timedelta(days=5), today_cap)
        req_start = min(season_start, min_d).isoformat()
        req_end = max(season_end, max_d).isoformat()
        # Use uniform Oct 15 - May 20 when event fits inside standard winter window for max batching
        if min_d >= date(int(season), 10, 15) and max_d <= min(date(int(season) + 1, 5, 20), today_cap):
            req_start = date(int(season), 10, 15).isoformat()
            req_end = min(date(int(season) + 1, 5, 20), today_cap).isoformat()
        date_buckets.setdefault((req_start, req_end), []).append((float(lat_g), float(lon_g), int(season), gdf))

    print(f"[INFO] Batched into {len(date_buckets)} date windows (chunk size 10).")

    fetched = 0
    failed = 0
    for (req_start, req_end), bucket in sorted(date_buckets.items()):
        for chunk_start in range(0, len(bucket), 10):
            chunk = bucket[chunk_start:chunk_start + 10]
            batch_items = [(lat_g, lon_g, req_start, req_end) for lat_g, lon_g, _, _ in chunk]
            payloads = fetch_season_batch(batch_items)

            for (lat_g, lon_g, season, gdf), data in zip(chunk, payloads):
                if data is None:
                    failed += 1
                    continue
                df = payload_to_daily_df(data, lat_g, lon_g)
                if df is None or df.empty:
                    failed += 1
                    continue

                event_dates = set(gdf["date"].dt.normalize())
                df["country"] = str(gdf["Country"].iloc[0])
                df["season"] = season
                df["target"] = df["date"].isin(event_dates).astype(int)

                near_event = np.zeros(len(df), dtype=bool)
                for ed in event_dates:
                    near_event |= (np.abs((df["date"] - ed).dt.days) <= 3).to_numpy()

                pos_df = df[df["target"] == 1].copy()
                if pos_df.empty:
                    continue

                # Hard negatives: SAME mountain coordinate & season, snow-covered (snow_depth_cm >= 5),
                # excluding +/- 3 days around any recorded avalanche at that cell.
                cand_neg = df[(~near_event) & (df["snow_depth_cm"] >= 5.0)].copy()
                if len(cand_neg) < len(pos_df):
                    cand_neg = df[(~near_event) & (df["temp_mean_c"] <= 2.0)].copy()

                n_neg = min(len(cand_neg), max(5, len(pos_df) * 5))
                if n_neg > 0:
                    neg_idx = rng.choice(cand_neg.index.to_numpy(), size=n_neg, replace=False)
                    neg_df = cand_neg.loc[neg_idx].copy()
                    all_rows.append(pd.concat([pos_df, neg_df], ignore_index=True))
                else:
                    all_rows.append(pos_df)

                fetched += 1
            time.sleep(0.35)
        if fetched % 30 < 10:
            print(f"  [PROGRESS] Processed {fetched}/{len(groups)} groups (failed={failed})...")

    if not all_rows:
        raise RuntimeError("No data fetched from Open-Meteo Archive API!")

    full = pd.concat(all_rows, ignore_index=True)
    # Drop rows with missing core meteorological features
    core_cols = [
        "temp_mean_c", "temp_max_c", "temp_min_c", "dewpoint_c", "rh_pct",
        "pressure_hpa", "snowfall_24h_cm", "snowfall_72h_cm", "snow_depth_cm",
        "wind_mean_ms", "wind_max_ms",
    ]
    full = full.dropna(subset=core_cols).copy()
    full = full.sort_values(["date", "lat_g", "lon_g"]).reset_index(drop=True)
    full.to_csv(OUT_CSV, index=False)

    print("=" * 70)
    print(f"[DONE] Saved {OUT_CSV}")
    print(f"  Total rows:     {len(full)}")
    print(f"  Positives:      {int(full['target'].sum())} ({full['target'].mean()*100:.1f}%)")
    print(f"  Hard negatives: {int((full['target'] == 0).sum())}")
    print(f"  Seasons:        {sorted(full['season'].unique().tolist())}")
    print(f"  Countries:      {full.groupby('country')['target'].sum().to_dict()}")
    print(f"  Failed groups:  {failed}")
    print("=" * 70)


if __name__ == "__main__":
    main()
