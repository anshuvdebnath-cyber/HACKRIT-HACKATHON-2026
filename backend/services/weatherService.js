/**
 * HimVigil v2 — Live Meteorological & DEM Terrain Service
 *
 * Scientific fixes over v1:
 * 1. Requests Open-Meteo with `wind_speed_unit=ms` for EXACT unit parity with ERA5-Land training data.
 * 2. Requests `past_days=7&forecast_days=2` hourly series to compute TRUE rolling past-24h,
 *    past-48h, past-72h, and past-7d accumulations ending at current observation time
 *    (instead of full calendar-day forecast totals that included future hours!).
 * 3. Returns compact `series72h` hourly arrays for professional meteorogram visualization.
 * 4. Physically consistent elevation correction: adjusts `temp`, clamps `dewpoint <= temp`,
 *    and computes hypsometric `pressure_hpa`!
 * 5. Includes target elevation in `weatherCache` key (prevents wrong-altitude collisions!).
 * 6. Uses Horn's 3x3 central-difference grid (9 DEM points) over Open-Meteo `/v1/elevation`
 *    to compute true slope angle, aspect (degrees + compass), and curvature proxy.
 * 7. Zero fake DEM labels (`Copernicus DEM GLO-90 (Open-Meteo)`) and ZERO fake sine-hash slopes!
 *    Flat terrain honestly reports 0.0°–1.5°.
 */

const https = require('https');
const axios = require('axios');
const { addLog } = require('./logService');

const weatherCache = new Map();
// 15-minute upstream freshness window matching Open-Meteo's ~15m observation cadence.
const WEATHER_CACHE_TTL = 15 * 60 * 1000;

// Prefer IPv4 keep-alive sockets to avoid transient Windows IPv6 DNS ENOTFOUND hiccups.
const openMeteoClient = axios.create({
  timeout: 12000,
  httpsAgent: new https.Agent({ keepAlive: true, family: 4 }),
});

async function fetchWithRetry(url, timeoutMs = 12000, retries = 1) {
  let lastErr = null;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await openMeteoClient.get(url, { timeout: timeoutMs });
    } catch (err) {
      lastErr = err;
      const code = err?.code || '';
      const transient =
        code === 'ENOTFOUND' ||
        code === 'EAI_AGAIN' ||
        code === 'ETIMEDOUT' ||
        code === 'ECONNRESET' ||
        err?.message?.includes('timeout');
      if (!transient || attempt >= retries) throw err;
      await new Promise((r) => setTimeout(r, 450 * (attempt + 1)));
    }
  }
  throw lastErr;
}

const HOURLY_VARS = [
  'temperature_2m',
  'dew_point_2m',
  'relative_humidity_2m',
  'precipitation',
  'rain',
  'snowfall',
  'snow_depth',
  'wind_speed_10m',
  'wind_gusts_10m',
  'wind_direction_10m',
  'surface_pressure',
  'shortwave_radiation',
  'freezing_level_height',
  'soil_temperature_0_to_7cm'
].join(',');

const CURRENT_VARS = [
  'temperature_2m',
  'dew_point_2m',
  'relative_humidity_2m',
  'wind_speed_10m',
  'wind_gusts_10m',
  'wind_direction_10m',
  'snowfall',
  'rain',
  'precipitation',
  'surface_pressure',
  'weather_code'
].join(',');

const ENSEMBLE_MODELS = ['ecmwf_ifs', 'gfs_seamless', 'icon_global'];

function buildForecastUrl(lats, lngs, model = ENSEMBLE_MODELS.join(',')) {
  const modelParam = model ? `&models=${model}` : '';
  return (
    `https://api.open-meteo.com/v1/forecast?latitude=${lats}&longitude=${lngs}` +
    `&current=${CURRENT_VARS}&hourly=${HOURLY_VARS}` +
    `&wind_speed_unit=ms&timezone=auto&past_days=7&forecast_days=2${modelParam}`
  );
}

function median(arr, fallback = 0) {
  if (!arr.length) return fallback;
  const s = [...arr].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

/**
 * Resolve hourly arrays across one or multiple Open-Meteo models.
 * Single-model responses use plain keys (e.g. `temperature_2m`).
 * Multi-model responses suffix each model (e.g. `temperature_2m_ecmwf_ifs`).
 */
function blendHourlySeries(hourly, varName, models, mode = 'mean') {
  if (!hourly || typeof hourly !== 'object') return [];
  if (Array.isArray(hourly[varName])) return hourly[varName];
  const seriesList = models
    .map((m) => hourly[`${varName}_${m}`])
    .filter((a) => Array.isArray(a) && a.length > 0);
  if (seriesList.length === 0) return [];
  if (seriesList.length === 1) return seriesList[0];

  const len = Math.max(...seriesList.map((a) => a.length));
  const out = new Array(len);
  for (let i = 0; i < len; i++) {
    const vals = [];
    for (const s of seriesList) {
      const v = s[i];
      if (typeof v === 'number' && Number.isFinite(v)) vals.push(v);
    }
    if (vals.length === 0) {
      out[i] = null;
    } else if (mode === 'median') {
      out[i] = median(vals);
    } else if (mode === 'max') {
      out[i] = Math.max(...vals);
    } else {
      out[i] = mean(vals);
    }
  }
  return out;
}

function computeEnsembleMeta(hourly, hi, requestedModels) {
  if (!hourly || typeof hourly !== 'object') return null;
  const activeModels = requestedModels.filter(
    (m) => Array.isArray(hourly[`temperature_2m_${m}`]) && hourly[`temperature_2m_${m}`].some((v) => typeof v === 'number')
  );
  if (activeModels.length <= 1) {
    return {
      models: activeModels.length ? activeModels : requestedModels.slice(0, 1),
      modelCount: activeModels.length || 1,
      tempSpreadC: 0,
      snowDepthSpreadCm: 0,
      snowfall24hSpreadCm: 0,
      agreementPct: 100,
      confidence: 'single-model',
      perModel: []
    };
  }

  const perModel = activeModels.map((m) => {
    const tArr = hourly[`temperature_2m_${m}`];
    const sdArr = hourly[`snow_depth_${m}`];
    const sfArr = sliceWindow(hourly[`snowfall_${m}`], hi, 24);
    const wArr = hourly[`wind_speed_10m_${m}`];
    return {
      model: m,
      tempC: typeof tArr?.[hi] === 'number' ? round1(tArr[hi]) : null,
      snowDepthCm: typeof sdArr?.[hi] === 'number' ? round1(sdArr[hi] * 100) : null,
      snowfall24hCm: sfArr.length ? round1(sum(sfArr)) : 0,
      windMs: typeof wArr?.[hi] === 'number' ? round1(wArr[hi]) : null
    };
  });

  const temps = perModel.map((p) => p.tempC).filter((v) => typeof v === 'number');
  const depths = perModel.map((p) => p.snowDepthCm).filter((v) => typeof v === 'number');
  const sfs = perModel.map((p) => p.snowfall24hCm).filter((v) => typeof v === 'number');

  const tempSpreadC = temps.length >= 2 ? round1(Math.max(...temps) - Math.min(...temps)) : 0;
  const snowDepthSpreadCm = depths.length >= 2 ? round1(Math.max(...depths) - Math.min(...depths)) : 0;
  const snowfall24hSpreadCm = sfs.length >= 2 ? round1(Math.max(...sfs) - Math.min(...sfs)) : 0;

  // Penalize wide inter-model spread across steep mountain grids
  const tPenalty = Math.min(35, tempSpreadC * 2.2);
  const dPenalty = Math.min(35, snowDepthSpreadCm * 0.18);
  const sPenalty = Math.min(30, snowfall24hSpreadCm * 1.4);
  const agreementPct = Math.round(Math.max(15, Math.min(100, 100 - (tPenalty + dPenalty + sPenalty) * 0.85)));
  const confidence = agreementPct >= 75 ? 'high' : agreementPct >= 50 ? 'moderate' : 'low';

  return {
    models: activeModels,
    modelCount: activeModels.length,
    tempSpreadC,
    snowDepthSpreadCm,
    snowfall24hSpreadCm,
    agreementPct,
    confidence,
    perModel
  };
}

function degToCompass(deg) {
  if (deg === null || deg === undefined || !Number.isFinite(deg)) return '—';
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return dirs[Math.round(((deg % 360) + 360) % 360 / 45) % 8];
}

function findCurrentHourIndex(hourlyTimes, currentTime) {
  if (!Array.isArray(hourlyTimes) || hourlyTimes.length === 0) return -1;
  if (!currentTime) return Math.max(0, hourlyTimes.length - 48);
  let idx = hourlyTimes.indexOf(currentTime);
  if (idx !== -1) return idx;
  const hourPrefix = currentTime.slice(0, 13);
  idx = hourlyTimes.findIndex((t) => String(t).slice(0, 13) === hourPrefix);
  return idx !== -1 ? idx : Math.max(0, hourlyTimes.length - 48);
}

function sliceWindow(arr, endIdx, hours) {
  if (!Array.isArray(arr) || endIdx < 0) return [];
  const start = Math.max(0, endIdx - hours + 1);
  return arr.slice(start, endIdx + 1).filter((v) => typeof v === 'number' && Number.isFinite(v));
}

function sum(arr) {
  return arr.reduce((a, b) => a + b, 0);
}

function mean(arr, fallback = 0) {
  return arr.length ? sum(arr) / arr.length : fallback;
}

function max(arr, fallback = 0) {
  return arr.length ? Math.max(...arr) : fallback;
}

function min(arr, fallback = 0) {
  return arr.length ? Math.min(...arr) : fallback;
}

function round1(v) {
  return Math.round(v * 10) / 10;
}

function round2(v) {
  return Math.round(v * 100) / 100;
}

/**
 * Physically consistent lapse-rate + hypsometric pressure adjustment.
 */
function applyElevationCorrection(tempRawC, dewRawC, pressRawHpa, modelElev, targetElev) {
  if (
    tempRawC == null ||
    modelElev == null ||
    targetElev == null ||
    !Number.isFinite(modelElev) ||
    !Number.isFinite(targetElev)
  ) {
    const t = tempRawC ?? 0;
    const d = dewRawC != null ? Math.min(dewRawC, t) : null;
    return { tempC: t, dewC: d, pressHpa: pressRawHpa ?? null, corrected: false };
  }

  const dz = Number(targetElev) - Number(modelElev); // positive if target is higher than grid
  if (Math.abs(dz) <= 50) {
    const d = dewRawC != null ? Math.min(dewRawC, tempRawC) : null;
    return { tempC: tempRawC, dewC: d, pressHpa: pressRawHpa ?? null, corrected: false };
  }

  // Standard environmental lapse rate: -6.5°C per 1000m ascent
  const tempAdj = tempRawC - dz * 0.0065;
  // Dewpoint lapse rate: ~-2.0°C per 1000m, strictly clamped <= air temp
  const dewBase = dewRawC != null ? dewRawC - dz * 0.002 : null;
  const dewAdj = dewBase != null ? Math.min(dewBase, tempAdj) : null;

  // Hypsometric pressure adjustment using mean layer temperature
  let pressAdj = pressRawHpa ?? null;
  if (pressRawHpa != null && pressRawHpa > 100) {
    const meanTempK = Math.max(200, ((tempRawC + tempAdj) / 2) + 273.15);
    pressAdj = pressRawHpa * Math.exp((-9.80665 * 0.0289644 * dz) / (8.3144598 * meanTempK));
  }

  return { tempC: tempAdj, dewC: dewAdj, pressHpa: pressAdj, corrected: true };
}

function getOfflineWeatherFallback(lat) {
  return {
    available: false,
    temperature: null,
    temp_mean_c: 0,
    temp_max_c: 0,
    temp_min_c: 0,
    temp_trend_72h_c: 0,
    temperature_raw: null,
    temperature_corrected: false,
    modelElevation: null,
    dewpoint_c: null,
    rh_pct: null,
    humidity: null,
    pressure_hpa: null,
    wind_speed_ms: 0,
    wind_mean_ms: 0,
    wind_max_ms: 0,
    wind_gust_ms: 0,
    wind_72h_max_ms: 0,
    wind_speed_kmh: 0,
    windSpeed: 0,
    wind_direction_deg: null,
    wind_direction_compass: '—',
    snow_depth_cm: 0,
    snowDepth: 0,
    snow_depth_chg_72h_cm: 0,
    snowfall_24h_cm: 0,
    snowfall_48h_cm: 0,
    snowfall_72h_cm: 0,
    snowfall_7d_cm: 0,
    snowfall24h: 0,
    rain_24h_mm: 0,
    rain_72h_mm: 0,
    rainfall24h: 0,
    weather_code: null,
    series72h: [],
    observationTime: null,
    source: 'offline-unavailable',
    fetchedAt: new Date().toISOString(),
    lat
  };
}

function normalizeWeatherData(apiData, targetElevation = null) {
  const current = apiData.current || {};
  const hourly = apiData.hourly || {};
  const times = Array.isArray(hourly.time) ? hourly.time : [];
  const modelElevation = apiData.elevation ?? null;
  const hi = findCurrentHourIndex(times, current.time);

  const requestedModels = Array.isArray(apiData._models) && apiData._models.length
    ? apiData._models
    : ENSEMBLE_MODELS;

  // Blend multi-model hourly series: median for topography-sensitive snow_depth/freezing_level,
  // mean across available global models for continuous meteorological fields.
  const hTemp = blendHourlySeries(hourly, 'temperature_2m', requestedModels, 'mean');
  const hDew = blendHourlySeries(hourly, 'dew_point_2m', requestedModels, 'mean');
  const hRh = blendHourlySeries(hourly, 'relative_humidity_2m', requestedModels, 'mean');
  const hSnowfall = blendHourlySeries(hourly, 'snowfall', requestedModels, 'mean');
  const hRain = blendHourlySeries(hourly, 'rain', requestedModels, 'mean');
  const hSnowDepth = blendHourlySeries(hourly, 'snow_depth', requestedModels, 'median');
  const hWind = blendHourlySeries(hourly, 'wind_speed_10m', requestedModels, 'mean');
  const hGust = blendHourlySeries(hourly, 'wind_gusts_10m', requestedModels, 'mean');
  const hPress = blendHourlySeries(hourly, 'surface_pressure', requestedModels, 'mean');
  const hSw = blendHourlySeries(hourly, 'shortwave_radiation', requestedModels, 'mean');
  const hFrz = blendHourlySeries(hourly, 'freezing_level_height', requestedModels, 'median');
  const hSoil = blendHourlySeries(hourly, 'soil_temperature_0_to_7cm', requestedModels, 'mean');

  const ensemble = computeEnsembleMeta(hourly, hi, requestedModels);
  const isEnsemble = Boolean(ensemble && ensemble.modelCount > 1);

  // Rolling antecedent windows ending strictly at current observation hour
  const t24 = sliceWindow(hTemp, hi, 24);
  const tPrev = sliceWindow(hTemp, Math.max(0, hi - 72), 24);
  const sf24 = sliceWindow(hSnowfall, hi, 24);
  const sf48 = sliceWindow(hSnowfall, hi, 48);
  const sf72 = sliceWindow(hSnowfall, hi, 72);
  const sf7d = sliceWindow(hSnowfall, hi, 168);
  const r24 = sliceWindow(hRain, hi, 24);
  const r72 = sliceWindow(hRain, hi, 72);
  const w24 = sliceWindow(hWind, hi, 24);
  const w72 = sliceWindow(hWind, hi, 72);
  const g24 = sliceWindow(hGust, hi, 24);
  const rh24 = sliceWindow(hRh, hi, 24);
  const sd72 = sliceWindow(hSnowDepth, hi, 72); // meters
  const sw24 = sliceWindow(hSw, hi, 24);
  const frz24 = sliceWindow(hFrz, hi, 24);
  const soil24 = sliceWindow(hSoil, hi, 24);

  const pickAtHi = (arr, fallback) =>
    (hi >= 0 && typeof arr?.[hi] === 'number' && Number.isFinite(arr[hi]) ? arr[hi] : fallback);

  const tempRaw = isEnsemble
    ? pickAtHi(hTemp, current.temperature_2m ?? (t24.length ? t24[t24.length - 1] : null))
    : (current.temperature_2m ?? (t24.length ? t24[t24.length - 1] : null));
  const dewRaw = isEnsemble
    ? pickAtHi(hDew, current.dew_point_2m ?? null)
    : (current.dew_point_2m ?? null);
  const pressRaw = isEnsemble
    ? pickAtHi(hPress, current.surface_pressure ?? null)
    : (current.surface_pressure ?? null);
  const rhNow = isEnsemble
    ? pickAtHi(hRh, current.relative_humidity_2m ?? (rh24.length ? mean(rh24) : null))
    : (current.relative_humidity_2m ?? (rh24.length ? mean(rh24) : null));

  const elevAdj = applyElevationCorrection(tempRaw, dewRaw, pressRaw, modelElevation, targetElevation);
  const dzShift = (elevAdj.corrected && modelElevation != null && targetElevation != null)
    ? -(Number(targetElevation) - Number(modelElevation)) * 0.0065
    : 0;

  const tempMean24 = t24.length ? mean(t24) + dzShift : elevAdj.tempC;
  const tempMax24 = t24.length ? max(t24) + dzShift : elevAdj.tempC;
  const tempMin24 = t24.length ? min(t24) + dzShift : elevAdj.tempC;
  const tempPrevMean = tPrev.length ? mean(tPrev) + dzShift : tempMean24;
  const tempTrend72 = tempMean24 - tempPrevMean;

  // Snowpack depth in cm (Open-Meteo hourly.snow_depth is meters)
  const sdNowM = (hi >= 0 && typeof hSnowDepth[hi] === 'number')
    ? hSnowDepth[hi]
    : (sd72.length ? sd72[sd72.length - 1] : 0);
  const sd72AgoM = sd72.length ? sd72[0] : sdNowM;
  const snowDepthCm = Math.max(0, sdNowM * 100);
  const snowDepthChg72Cm = (sdNowM - sd72AgoM) * 100;

  const windNowMs = isEnsemble
    ? pickAtHi(hWind, current.wind_speed_10m ?? mean(w24, 0))
    : (current.wind_speed_10m ?? mean(w24, 0));
  const windMeanMs = mean(w24, windNowMs);
  const windMaxMs = Math.max(windNowMs, max(w24, windNowMs));
  const windGustMs = Math.max(windMaxMs, isEnsemble ? pickAtHi(hGust, 0) : (current.wind_gusts_10m ?? 0), max(g24, windMaxMs));
  const wind72MaxMs = Math.max(windMaxMs, max(w72, windMaxMs));
  const windDirDeg = current.wind_direction_10m ?? null;

  // Build compact past-72h meteorogram series (sampled every 3h = 25 points for crisp charts)
  const series72h = [];
  if (hi >= 0 && times.length > 0) {
    const startIdx = Math.max(0, hi - 72);
    for (let i = startIdx; i <= hi; i += 3) {
      const rawT = hTemp[i];
      const rawSf = hSnowfall[i];
      const rawR = hRain[i];
      const rawW = hWind[i];
      const rawSd = hSnowDepth[i];
      series72h.push({
        time: times[i],
        tempC: typeof rawT === 'number' ? round1(rawT + dzShift) : null,
        snowfallCm: typeof rawSf === 'number' ? round2(rawSf) : 0,
        rainMm: typeof rawR === 'number' ? round2(rawR) : 0,
        windMs: typeof rawW === 'number' ? round1(rawW) : 0,
        snowDepthCm: typeof rawSd === 'number' ? round1(rawSd * 100) : 0
      });
    }
  }

  const weatherModelLabel = isEnsemble
    ? `ensemble(${ensemble.models.join('+')})`
    : (apiData._model || 'ecmwf_ifs');

  return {
    available: true,
    // Primary current & rolling metrics (exact SI units)
    temperature: round1(elevAdj.tempC),
    temperature_raw: tempRaw != null ? round1(tempRaw) : null,
    temperature_corrected: elevAdj.corrected,
    modelElevation: modelElevation != null ? Math.round(modelElevation) : null,
    temp_mean_c: round1(tempMean24),
    temp_max_c: round1(tempMax24),
    temp_min_c: round1(tempMin24),
    temp_trend_72h_c: round1(tempTrend72),
    dewpoint_c: elevAdj.dewC != null ? round1(elevAdj.dewC) : null,
    rh_pct: rhNow != null ? round1(rhNow) : null,
    humidity: rhNow != null ? Math.round(rhNow) : null,
    pressure_hpa: elevAdj.pressHpa != null ? round1(elevAdj.pressHpa) : null,

    wind_speed_ms: round1(windNowMs),
    wind_mean_ms: round1(windMeanMs),
    wind_max_ms: round1(windMaxMs),
    wind_gust_ms: round1(windGustMs),
    wind_72h_max_ms: round1(wind72MaxMs),
    wind_speed_kmh: round1(windNowMs * 3.6),
    windSpeed: round1(windNowMs * 3.6), // convenience display value (km/h)
    wind_direction_deg: windDirDeg != null ? Math.round(windDirDeg) : null,
    wind_direction_compass: degToCompass(windDirDeg),

    snow_depth_cm: round1(snowDepthCm),
    snowDepth: round1(snowDepthCm),
    snow_depth_chg_72h_cm: round1(snowDepthChg72Cm),

    snowfall_24h_cm: round1(sum(sf24)),
    snowfall_48h_cm: round1(sum(sf48)),
    snowfall_72h_cm: round1(sum(sf72)),
    snowfall_7d_cm: round1(sum(sf7d)),
    snowfall24h: round1(sum(sf24)),

    rain_24h_mm: round1(sum(r24)),
    rain_72h_mm: round1(sum(r72)),
    rainfall24h: round1(sum(r24)),

    shortwave_wm2: sw24.length ? round1(mean(sw24)) : null,
    freezing_level_m: frz24.length ? Math.round(frz24[frz24.length - 1]) : null,
    soil_temp_c: soil24.length ? round1(soil24[soil24.length - 1]) : null,

    weather_code: current.weather_code ?? null,
    series72h,
    observationTime: current.time || null,
    source: 'open-meteo-live',
    weatherModel: weatherModelLabel,
    ensemble,
    fetchedAt: new Date().toISOString()
  };
}

function makeCacheKey(lat, lng, targetElevation) {
  const elevBucket = targetElevation != null && Number.isFinite(targetElevation)
    ? Math.round(Number(targetElevation) / 50) * 50
    : 'raw';
  return `${Number(lat).toFixed(3)},${Number(lng).toFixed(3)},${elevBucket}`;
}

async function getLiveWeather(lat, lng, forceRefresh = false, targetElevation = null) {
  const cacheKey = makeCacheKey(lat, lng, targetElevation);
  const now = Date.now();
  const cached = weatherCache.get(cacheKey);
  if (!forceRefresh && cached && (now - cached.timestamp < WEATHER_CACHE_TTL)) {
    const ageSec = Math.round((now - cached.timestamp) / 1000);
    return { ...cached.data, cacheAgeSec: ageSec };
  }

  const t0 = Date.now();
  try {
    let response;
    let usedModels = ENSEMBLE_MODELS;
    let usedModelLabel = 'ensemble';
    try {
      response = await fetchWithRetry(buildForecastUrl(lat, lng, ENSEMBLE_MODELS.join(',')), 12000, 1);
    } catch {
      try {
        usedModels = ['ecmwf_ifs'];
        usedModelLabel = 'ecmwf_ifs';
        response = await fetchWithRetry(buildForecastUrl(lat, lng, 'ecmwf_ifs'), 12000, 1);
      } catch {
        usedModels = [];
        usedModelLabel = 'open-meteo-default';
        response = await fetchWithRetry(buildForecastUrl(lat, lng, ''), 12000, 1);
      }
    }
    const payload = { ...(response.data || {}), _model: usedModelLabel, _models: usedModels };
    const weather = normalizeWeatherData(payload, targetElevation);
    weatherCache.set(cacheKey, { timestamp: now, data: weather });
    addLog(
      'OPEN-METEO',
      `Single fetch OK (${lat}, ${lng}, ${weather.weatherModel}) · obs=${weather.observationTime || 'n/a'} · ${Date.now() - t0}ms`
    );
    return { ...weather, cacheAgeSec: 0 };
  } catch (err) {
    addLog('OPEN-METEO', `Fetch failed (${lat}, ${lng}): ${err.message}`, 'warn');
    if (cached) {
      const ageSec = Math.round((now - cached.timestamp) / 1000);
      return { ...cached.data, source: 'open-meteo-stale-cache', cacheAgeSec: ageSec };
    }
    return { ...getOfflineWeatherFallback(lat), cacheAgeSec: null };
  }
}

async function fetchBatchWeather(villages, forceRefresh = false) {
  const map = new Map();
  if (!Array.isArray(villages) || villages.length === 0) return map;

  const now = Date.now();
  const missing = [];
  for (const v of villages) {
    const key = makeCacheKey(v.lat, v.lng, v.elevation ?? null);
    const cached = weatherCache.get(key);
    if (!forceRefresh && cached && (now - cached.timestamp < WEATHER_CACHE_TTL)) {
      const ageSec = Math.round((now - cached.timestamp) / 1000);
      map.set(v.id, { ...cached.data, cacheAgeSec: ageSec });
    } else {
      missing.push(v);
    }
  }
  if (missing.length === 0) return map;

  const t0 = Date.now();
  try {
    const lats = missing.map(v => v.lat).join(',');
    const lngs = missing.map(v => v.lng).join(',');
    let response;
    let usedModels = ENSEMBLE_MODELS;
    let usedModelLabel = 'ensemble';
    try {
      response = await fetchWithRetry(buildForecastUrl(lats, lngs, ENSEMBLE_MODELS.join(',')), 15000, 1);
    } catch {
      usedModels = ['ecmwf_ifs'];
      usedModelLabel = 'ecmwf_ifs';
      response = await fetchWithRetry(buildForecastUrl(lats, lngs, 'ecmwf_ifs'), 14000, 1);
    }
    const items = Array.isArray(response.data) ? response.data : [response.data];

    let sampleObs = 'n/a';
    let sampleModel = usedModelLabel;
    for (let i = 0; i < missing.length; i++) {
      const v = missing[i];
      const w = normalizeWeatherData(
        { ...(items[i] || {}), _model: usedModelLabel, _models: usedModels },
        v.elevation ?? null
      );
      if (i === 0) {
        if (w.observationTime) sampleObs = w.observationTime;
        sampleModel = w.weatherModel;
      }
      weatherCache.set(makeCacheKey(v.lat, v.lng, v.elevation ?? null), { timestamp: now, data: w });
      map.set(v.id, { ...w, cacheAgeSec: 0 });
    }
    addLog(
      'OPEN-METEO',
      `Batch fetch OK (${missing.length} sectors, ${sampleModel}) · HTTP ${response.status} · obs=${sampleObs} · ${Date.now() - t0}ms`
    );
  } catch (err) {
    addLog('OPEN-METEO', `Batch fetch failed (${missing.length} sectors): ${err.message}`, 'warn');
    for (const v of missing) {
      const cached = weatherCache.get(makeCacheKey(v.lat, v.lng, v.elevation ?? null));
      if (cached) {
        const ageSec = Math.round((now - cached.timestamp) / 1000);
        map.set(v.id, { ...cached.data, source: 'open-meteo-stale-cache', cacheAgeSec: ageSec });
      } else {
        map.set(v.id, { ...getOfflineWeatherFallback(v.lat), cacheAgeSec: null });
      }
    }
  }

  return map;
}

/**
 * Horn's 3x3 central-difference slope, aspect & relief calculator using Open-Meteo Elevation API.
 * Open-Meteo `/v1/elevation` is backed by Copernicus DEM GLO-90 (~90m resolution).
 * ZERO fabricated DEM names and ZERO random sine-hash fallback slopes!
 */
async function getTerrainMetrics(lat, lng) {
  const latNum = Number(lat);
  const lngNum = Number(lng);
  const d = 0.0012; // ~133m spacing (just above GLO-90 native cell size so Horn's kernel samples distinct pixels)

  // 3x3 row-major grid: NW, N, NE, W, C, E, SW, S, SE
  const lats = [
    latNum + d, latNum + d, latNum + d,
    latNum,     latNum,     latNum,
    latNum - d, latNum - d, latNum - d
  ];
  const lngs = [
    lngNum - d, lngNum, lngNum + d,
    lngNum - d, lngNum, lngNum + d,
    lngNum - d, lngNum, lngNum + d
  ];

  const tileLat = Math.floor(Math.abs(latNum));
  const tileLng = Math.floor(Math.abs(lngNum));
  const ns = latNum >= 0 ? 'N' : 'S';
  const ew = lngNum >= 0 ? 'E' : 'W';
  const demTile = `${ns}${String(tileLat).padStart(2, '0')}${ew}${String(tileLng).padStart(3, '0')}`;

  try {
    const url = `https://api.open-meteo.com/v1/elevation?latitude=${lats.map(x => x.toFixed(5)).join(',')}&longitude=${lngs.map(x => x.toFixed(5)).join(',')}`;
    const res = await fetchWithRetry(url, 8000, 1);
    const elev = res.data?.elevation;
    if (!Array.isArray(elev) || elev.length !== 9 || elev.some(e => e == null || !Number.isFinite(e))) {
      throw new Error('Incomplete 3x3 DEM grid returned');
    }

    const [z1, z2, z3, z4, z5, z6, z7, z8, z9] = elev;
    const centerElev = round1(z5);
    const reliefDelta = Math.round(Math.max(...elev) - Math.min(...elev));

    // Sea-level detection: elevation <= 0m everywhere in the 3x3 kernel
    const allSeaLevel = elev.every(z => z <= 0.5);
    if (allSeaLevel) {
      return {
        elevation: 0,
        slopeAngle: 0,
        aspectDeg: null,
        aspectCompass: 'Flat',
        reliefDelta: 0,
        curvature: 0,
        demTile,
        demGridSource: 'Copernicus DEM GLO-90 (Open-Meteo)',
        isOcean: true,
        source: 'open-meteo-elevation-horn3x3'
      };
    }

    const latRad = (latNum * Math.PI) / 180;
    const dx = d * 111320 * Math.max(0.15, Math.cos(latRad));
    const dy = d * 111320;

    // Horn's weighted central differences
    const dzdx = ((z3 + 2 * z6 + z9) - (z1 + 2 * z4 + z7)) / (8 * dx);
    const dzdy = ((z1 + 2 * z2 + z3) - (z7 + 2 * z8 + z9)) / (8 * dy);

    const slopeRad = Math.atan(Math.sqrt(dzdx * dzdx + dzdy * dzdy));
    const slopeAngle = Math.min(75, round1((slopeRad * 180) / Math.PI));

    // Aspect (downslope compass bearing: 0=N, 90=E, 180=S, 270=W)
    let aspectDeg = null;
    if (slopeAngle > 1.0) {
      aspectDeg = Math.round((Math.atan2(-dzdx, -dzdy) * 180) / Math.PI);
      aspectDeg = (aspectDeg + 360) % 360;
    }

    // Laplacian curvature proxy (negative = convex ridge / fracture zone, positive = concave bowl)
    const laplacian = ((z2 + z4 + z6 + z8) - 4 * z5) / Math.max(1, (dx + dy) / 2);

    return {
      elevation: Math.max(0, centerElev),
      slopeAngle,
      aspectDeg,
      aspectCompass: aspectDeg !== null ? degToCompass(aspectDeg) : 'Flat',
      reliefDelta,
      curvature: round2(laplacian),
      demTile,
      demGridSource: 'Copernicus DEM GLO-90 (Open-Meteo)',
      isOcean: false,
      source: 'open-meteo-elevation-horn3x3'
    };
  } catch (err) {
    console.warn(`[DEM] Elevation lookup failed (${latNum}, ${lngNum}):`, err.message);
    return {
      elevation: null,
      slopeAngle: 0,
      aspectDeg: null,
      aspectCompass: 'Unknown',
      reliefDelta: null,
      curvature: null,
      demTile,
      demGridSource: 'DEM Unavailable',
      isOcean: false,
      source: 'dem-unavailable'
    };
  }
}

module.exports = {
  getLiveWeather,
  fetchBatchWeather,
  getTerrainMetrics,
  degToCompass
};
