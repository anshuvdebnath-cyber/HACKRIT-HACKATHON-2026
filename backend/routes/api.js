const express = require('express');
const router = express.Router();
const VILLAGES = require('../data/villages.json');
const { getLiveWeather, fetchBatchWeather, getTerrainMetrics } = require('../services/weatherService');
const { predictRisk, getModelStatus, getModelCard } = require('../services/mlClient');
const { calculateHydrologicalFloodRisk } = require('../services/floodService');
const { recordEvaluation, getHistory } = require('../services/historyService');
const { addLog } = require('../services/logService');

const predictionCache = new Map();
const CACHE_TTL_MS = 15 * 60 * 1000;

const COMPASS_TO_DEG = { N: 0, NE: 45, E: 90, SE: 135, S: 180, SW: 225, W: 270, NW: 315 };

function buildMlPayload(weather, terrain, monthOverride = null) {
  const obsMonth = monthOverride
    || (weather.observationTime ? new Date(weather.observationTime).getMonth() + 1 : new Date().getUTCMonth() + 1);
  return {
    temp_mean_c: weather.temp_mean_c ?? weather.temperature ?? 0,
    temp_max_c: weather.temp_max_c ?? weather.temperature ?? 0,
    temp_min_c: weather.temp_min_c ?? weather.temperature ?? 0,
    temp_trend_72h_c: weather.temp_trend_72h_c ?? 0,
    dewpoint_c: weather.dewpoint_c ?? undefined,
    rh_pct: weather.rh_pct ?? undefined,
    pressure_hpa: weather.pressure_hpa ?? undefined,
    snowfall_24h_cm: weather.snowfall_24h_cm ?? 0,
    snowfall_48h_cm: weather.snowfall_48h_cm ?? 0,
    snowfall_72h_cm: weather.snowfall_72h_cm ?? 0,
    snowfall_7d_cm: weather.snowfall_7d_cm ?? 0,
    rain_24h_mm: weather.rain_24h_mm ?? 0,
    rain_72h_mm: weather.rain_72h_mm ?? 0,
    snow_depth_cm: weather.snow_depth_cm ?? 0,
    snow_depth_chg_72h_cm: weather.snow_depth_chg_72h_cm ?? 0,
    shortwave_wm2: weather.shortwave_wm2 ?? undefined,
    freezing_level_m: weather.freezing_level_m ?? undefined,
    soil_temp_c: weather.soil_temp_c ?? undefined,
    wind_mean_ms: weather.wind_mean_ms ?? 0,
    wind_max_ms: weather.wind_max_ms ?? 0,
    wind_gust_ms: weather.wind_gust_ms ?? 0,
    wind_72h_max_ms: weather.wind_72h_max_ms ?? 0,
    wind_direction_deg: weather.wind_direction_deg ?? undefined,
    slope_angle: terrain.slopeAngle ?? 0,
    aspect_deg: terrain.aspectDeg ?? undefined,
    elevation_m: terrain.elevation ?? undefined,
    forest_fraction: terrain.forestFraction ?? undefined,
    is_ocean: Boolean(terrain.isOcean),
    month: obsMonth
  };
}

async function computeVillageTelemetry(village, weatherOverride = null, forceRefresh = false) {
  const cached = predictionCache.get(village.id);
  const now = Date.now();
  if (!forceRefresh && !weatherOverride && cached && (now - cached.timestamp < CACHE_TTL_MS)) {
    return cached.data;
  }

  const weather = weatherOverride || await getLiveWeather(village.lat, village.lng, forceRefresh, village.elevation);
  const terrain = {
    slopeAngle: village.slopeAngle,
    aspectDeg: village.aspectDeg ?? COMPASS_TO_DEG[village.aspect] ?? null,
    elevation: village.elevation,
    forestFraction: village.forestFraction ?? 0,
    isOcean: false
  };

  const mlOutput = await predictRisk(buildMlPayload(weather, terrain));
  const floodCalc = calculateHydrologicalFloodRisk({
    rain24hMm: weather.rain_24h_mm,
    rain72hMm: weather.rain_72h_mm,
    tempMaxC: weather.temp_max_c,
    tempMeanC: weather.temp_mean_c,
    snowDepthCm: weather.snow_depth_cm,
    slopeAngle: village.slopeAngle,
    elevationM: village.elevation,
    isGlacialBasin: Boolean(village.isGlacialBasin),
    isOcean: false
  });

  const data = {
    id: village.id,
    villageId: village.id,
    name: village.name,
    fullName: village.fullName,
    region: village.region,
    district: village.district,
    dgreZone: village.dgreZone,
    isGlacialBasin: Boolean(village.isGlacialBasin),
    lat: village.lat,
    lng: village.lng,
    slopeAngle: village.slopeAngle,
    elevation: village.elevation,
    aspect: village.aspect,
    aspectDeg: terrain.aspectDeg,
    landCover: village.landCover,
    forestFraction: village.forestFraction ?? 0,
    hiAvalEvents50km: village.hiAvalEvents50km,
    hiAvalEvents25km: village.hiAvalEvents25km,
    hiAvalEvents10km: village.hiAvalEvents10km,
    demGridSource: 'Sector Metadata (Verified Pass/Basin)',
    statusSummary: village.statusSummary,
    avalancheRisk: {
      score: mlOutput.score,
      eawsLevel: mlOutput.eawsLevel,
      level: mlOutput.level,
      color: mlOutput.color,
      rawProbability: mlOutput.rawProbability,
      calibratedProbability: mlOutput.calibratedProbability,
      terrainAdjustedProbability: mlOutput.terrainAdjustedProbability,
      terrainMultiplier: mlOutput.terrainMultiplier,
      leewardAlignment: mlOutput.leewardAlignment,
      l5Gated: Boolean(mlOutput.l5Gated),
      problems: mlOutput.problems || []
    },
    floodRisk: floodCalc,
    weather,
    shapBaseValue: mlOutput.shapBaseValue ?? 0,
    shapDrivers: mlOutput.shapDrivers || [],
    topFactors: mlOutput.topFactors || [],
    terrainNote: mlOutput.terrainNote || '',
    explanation: mlOutput.explanation,
    source: mlOutput.source,
    modelVersion: mlOutput.modelVersion,
    evaluatedAt: new Date().toISOString()
  };

  recordEvaluation({
    villageId: village.id,
    villageName: village.name,
    coordinates: { lat: village.lat, lng: village.lng },
    weather,
    avalancheRisk: data.avalancheRisk,
    floodRisk: data.floodRisk,
    source: data.source
  });

  predictionCache.set(village.id, { timestamp: now, data });
  return data;
}

// 1. GET /api/villages
router.get('/villages', async (req, res) => {
  try {
    const forceRefresh = req.query.refresh === 'true';
    const weatherMap = await fetchBatchWeather(VILLAGES, forceRefresh);
    const results = await Promise.all(
      VILLAGES.map(v => computeVillageTelemetry(v, weatherMap.get(v.id), forceRefresh))
    );
    res.json(results);
  } catch (err) {
    console.error('[API] /villages error:', err);
    res.status(500).json({ error: 'Failed to retrieve sector telemetry' });
  }
});

// 1.5 GET /api/live-feed — 15-minute telemetry snapshot (logs print to terminal only)
router.get('/live-feed', async (req, res) => {
  const startedAt = Date.now();
  try {
    const requestedId = String(req.query.sector || '');
    const force = req.query.refresh === 'true';
    const weatherMap = await fetchBatchWeather(VILLAGES, force);
    const all = await Promise.all(
      VILLAGES.map(v => computeVillageTelemetry(v, weatherMap.get(v.id), force))
    );
    const target = all.find(v => v.id === requestedId) || all[0] || null;
    const peak = [...all].sort((a, b) => (b.avalancheRisk?.score ?? 0) - (a.avalancheRisk?.score ?? 0))[0] || null;
    const avgScore = all.length
      ? Math.round((all.reduce((acc, v) => acc + (Number(v.avalancheRisk?.score) || 0), 0) / all.length) * 10) / 10
      : 0;
    const alertsCount = all.filter(
      v => (v.avalancheRisk?.eawsLevel ?? 1) >= 3 || v.floodRisk?.level === 'High'
    ).length;

    const latencyMs = Date.now() - startedAt;
    const mlStatus = await getModelStatus().catch(() => ({ connected: false, modelLoaded: false }));
    const cacheAge = target?.weather?.cacheAgeSec ?? null;
    addLog(
      'LIVE-FEED',
      `${target?.name || 'n/a'} · score=${Number(target?.avalancheRisk?.score ?? 0).toFixed(1)} · wind=${target?.weather?.wind_speed_ms ?? 0}m/s · temp=${target?.weather?.temperature ?? '—'}°C · obs=${target?.weather?.observationTime || 'n/a'} · ${cacheAge === 0 ? 'FRESH' : `CACHE(${cacheAge ?? '?'}s)`} · ${latencyMs}ms`
    );

    res.json({
      timestamp: new Date().toISOString(),
      sector: target
        ? {
            id: target.id,
            name: target.name,
            score: Number(target.avalancheRisk?.score ?? 0),
            eawsLevel: target.avalancheRisk?.eawsLevel ?? 1,
            level: target.avalancheRisk?.level || 'Low',
            calibratedProbability: target.avalancheRisk?.calibratedProbability ?? null,
            floodScore: Number(target.floodRisk?.score ?? 0),
            tempC: target.weather?.temperature ?? null,
            windMs: target.weather?.wind_speed_ms ?? 0,
            snowDepthCm: target.weather?.snow_depth_cm ?? 0,
            snowfall24hCm: target.weather?.snowfall_24h_cm ?? 0,
            observationTime: target.weather?.observationTime || null,
            weatherSource: target.weather?.source || 'unavailable',
            weatherModel: target.weather?.weatherModel || null,
            ensembleConfidence: target.weather?.ensemble?.confidence || null,
            ensembleAgreementPct: target.weather?.ensemble?.agreementPct ?? null
          }
        : null,
      network: {
        totalSectors: all.length,
        alertsCount,
        avgScore,
        peakScore: peak ? Number(peak.avalancheRisk?.score ?? 0) : 0,
        peakSector: peak ? peak.name : null,
        mlOnline: Boolean(mlStatus?.connected && mlStatus?.modelLoaded),
        weatherLive: all.some(v => v.weather?.source === 'open-meteo-live')
      }
    });
  } catch (err) {
    addLog('LIVE-FEED', `Error: ${err.message}`, 'error');
    res.status(500).json({ error: 'Live feed snapshot unavailable' });
  }
});

// 2. GET /api/risk/:villageId  (strict 404 for unknown sector!)
router.get('/risk/:villageId', async (req, res) => {
  const village = VILLAGES.find(v => v.id === req.params.villageId);
  if (!village) {
    return res.status(404).json({
      error: `Unknown sector ID '${req.params.villageId}'.`,
      validIds: VILLAGES.map(v => v.id)
    });
  }
  try {
    const forceRefresh = req.query.refresh === 'true';
    const telemetry = await computeVillageTelemetry(village, null, forceRefresh);
    res.json(telemetry);
  } catch (err) {
    console.error(`[API] /risk/${req.params.villageId} error:`, err);
    res.status(500).json({ error: 'Failed to evaluate sector risk' });
  }
});

// 3. GET /api/model-status & /api/model-card
router.get('/model-status', async (_req, res) => {
  const status = await getModelStatus();
  res.json(status);
});

router.get('/model-card', async (_req, res) => {
  try {
    const card = await getModelCard();
    res.json(card);
  } catch (_err) {
    res.status(503).json({ error: 'ML service model card unavailable' });
  }
});

// 4. POST /api/predict-coordinate (strict coordinate validation + Horn 3x3 DEM)
router.post('/predict-coordinate', async (req, res) => {
  try {
    const lat = Number(req.body?.lat);
    const lng = Number(req.body?.lng);
    if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
      return res.status(400).json({ error: 'lat must be a finite number between -90 and 90.' });
    }
    if (!Number.isFinite(lng) || lng < -180 || lng > 180) {
      return res.status(400).json({ error: 'lng must be a finite number between -180 and 180.' });
    }

    const terrain = await getTerrainMetrics(lat, lng);
    // Optional user slope override (validated 0..90)
    if (req.body?.slope_angle !== undefined && req.body?.slope_angle !== null && req.body?.slope_angle !== '') {
      const s = Number(req.body.slope_angle);
      if (!Number.isFinite(s) || s < 0 || s > 90) {
        return res.status(400).json({ error: 'slope_angle must be between 0 and 90 degrees.' });
      }
      terrain.slopeAngle = Math.round(s * 10) / 10;
      terrain.source = 'user-override';
    }

    const weather = await getLiveWeather(lat, lng, true, terrain.elevation);
    const mlOutput = await predictRisk(buildMlPayload(weather, terrain));
    const floodCalc = calculateHydrologicalFloodRisk({
      rain24hMm: weather.rain_24h_mm,
      rain72hMm: weather.rain_72h_mm,
      tempMaxC: weather.temp_max_c,
      tempMeanC: weather.temp_mean_c,
      snowDepthCm: weather.snow_depth_cm,
      slopeAngle: terrain.slopeAngle,
      elevationM: terrain.elevation ?? weather.modelElevation ?? 0,
      isGlacialBasin: false,
      isOcean: terrain.isOcean
    });

    const result = {
      coordinates: { lat, lng },
      elevation: terrain.elevation ?? weather.modelElevation ?? 0,
      slopeAngle: terrain.slopeAngle,
      aspectDeg: terrain.aspectDeg,
      aspect: terrain.aspectCompass,
      reliefDelta: terrain.reliefDelta,
      curvature: terrain.curvature,
      demTile: terrain.demTile,
      demGridSource: terrain.demGridSource,
      slopeSource: terrain.source,
      isOcean: terrain.isOcean,
      avalancheRisk: {
        score: mlOutput.score,
        eawsLevel: mlOutput.eawsLevel,
        level: mlOutput.level,
        color: mlOutput.color,
        rawProbability: mlOutput.rawProbability,
        calibratedProbability: mlOutput.calibratedProbability,
        terrainAdjustedProbability: mlOutput.terrainAdjustedProbability,
        terrainMultiplier: mlOutput.terrainMultiplier,
        leewardAlignment: mlOutput.leewardAlignment,
        l5Gated: Boolean(mlOutput.l5Gated),
        problems: mlOutput.problems || []
      },
      floodRisk: floodCalc,
      weather,
      shapBaseValue: mlOutput.shapBaseValue ?? 0,
      shapDrivers: mlOutput.shapDrivers || [],
      topFactors: mlOutput.topFactors || [],
      terrainNote: mlOutput.terrainNote || '',
      explanation: mlOutput.explanation,
      source: mlOutput.source,
      modelVersion: mlOutput.modelVersion,
      evaluatedAt: new Date().toISOString()
    };

    recordEvaluation({
      coordinates: result.coordinates,
      weather,
      avalancheRisk: result.avalancheRisk,
      floodRisk: result.floodRisk,
      source: result.source
    });

    res.json(result);
  } catch (err) {
    console.error('[API] /predict-coordinate error:', err);
    res.status(500).json({ error: 'Failed to evaluate coordinates' });
  }
});

// 5. POST /api/simulate (full physical parameter support in exact SI units)
router.post('/simulate', async (req, res) => {
  try {
    const b = req.body || {};
    const tempMean = Number.isFinite(Number(b.temp_mean_c)) ? Number(b.temp_mean_c) : -3.0;
    const payload = {
      temp_mean_c: tempMean,
      temp_max_c: Number.isFinite(Number(b.temp_max_c)) ? Number(b.temp_max_c) : tempMean + 3.0,
      temp_min_c: Number.isFinite(Number(b.temp_min_c)) ? Number(b.temp_min_c) : tempMean - 3.5,
      temp_trend_72h_c: Number.isFinite(Number(b.temp_trend_72h_c)) ? Number(b.temp_trend_72h_c) : 0,
      dewpoint_c: Number.isFinite(Number(b.dewpoint_c)) ? Number(b.dewpoint_c) : tempMean - 2.5,
      rh_pct: Number.isFinite(Number(b.rh_pct)) ? Number(b.rh_pct) : 75,
      pressure_hpa: Number.isFinite(Number(b.pressure_hpa)) ? Number(b.pressure_hpa) : 650,
      snowfall_24h_cm: Math.max(0, Number(b.snowfall_24h_cm) || 0),
      snowfall_48h_cm: Number.isFinite(Number(b.snowfall_48h_cm)) ? Math.max(0, Number(b.snowfall_48h_cm)) : undefined,
      snowfall_72h_cm: Math.max(0, Number(b.snowfall_72h_cm ?? (Number(b.snowfall_24h_cm) || 0) * 1.8)),
      snowfall_7d_cm: Number.isFinite(Number(b.snowfall_7d_cm)) ? Math.max(0, Number(b.snowfall_7d_cm)) : undefined,
      rain_24h_mm: Math.max(0, Number(b.rain_24h_mm) || 0),
      rain_72h_mm: Number.isFinite(Number(b.rain_72h_mm)) ? Math.max(0, Number(b.rain_72h_mm)) : undefined,
      snow_depth_cm: Math.max(0, Number(b.snow_depth_cm) || 0),
      wind_mean_ms: Math.max(0, Number(b.wind_mean_ms ?? (Number(b.wind_max_ms) || 6) * 0.65)),
      wind_max_ms: Math.max(0, Number(b.wind_max_ms) || 6),
      wind_gust_ms: Number.isFinite(Number(b.wind_gust_ms)) ? Math.max(0, Number(b.wind_gust_ms)) : undefined,
      wind_72h_max_ms: Math.max(0, Number(b.wind_72h_max_ms ?? b.wind_max_ms) || 6),
      wind_direction_deg: Number.isFinite(Number(b.wind_direction_deg)) ? Number(b.wind_direction_deg) : undefined,
      slope_angle: Math.min(90, Math.max(0, Number(b.slope_angle ?? 38))),
      aspect_deg: Number.isFinite(Number(b.aspect_deg)) ? Number(b.aspect_deg) : undefined,
      is_ocean: false,
      month: Math.min(12, Math.max(1, Math.round(Number(b.month) || 2)))
    };

    const mlOutput = await predictRisk(payload);
    const floodCalc = calculateHydrologicalFloodRisk({
      rain24hMm: payload.rain_24h_mm,
      rain72hMm: payload.rain_72h_mm ?? payload.rain_24h_mm,
      tempMaxC: payload.temp_max_c,
      tempMeanC: payload.temp_mean_c,
      snowDepthCm: payload.snow_depth_cm,
      slopeAngle: payload.slope_angle,
      elevationM: Number(b.elevation_m) || 3500,
      isGlacialBasin: Boolean(b.is_glacial_basin),
      isOcean: false
    });

    res.json({
      avalancheRisk: {
        score: mlOutput.score,
        eawsLevel: mlOutput.eawsLevel,
        level: mlOutput.level,
        color: mlOutput.color,
        rawProbability: mlOutput.rawProbability,
        calibratedProbability: mlOutput.calibratedProbability,
        terrainAdjustedProbability: mlOutput.terrainAdjustedProbability,
        terrainMultiplier: mlOutput.terrainMultiplier,
        leewardAlignment: mlOutput.leewardAlignment,
        l5Gated: Boolean(mlOutput.l5Gated),
        problems: mlOutput.problems || []
      },
      floodRisk: floodCalc,
      shapBaseValue: mlOutput.shapBaseValue ?? 0,
      shapDrivers: mlOutput.shapDrivers || [],
      topFactors: mlOutput.topFactors || [],
      terrainNote: mlOutput.terrainNote || '',
      explanation: mlOutput.explanation,
      source: mlOutput.source,
      modelVersion: mlOutput.modelVersion
    });
  } catch (err) {
    console.error('[API] /simulate error:', err);
    res.status(500).json({ error: 'Simulation failed' });
  }
});

// 6. GET /api/alerts (EAWS >= 3 Considerable / High / Very High or Flood >= High)
router.get('/alerts', async (_req, res) => {
  try {
    const weatherMap = await fetchBatchWeather(VILLAGES, false);
    const all = await Promise.all(VILLAGES.map(v => computeVillageTelemetry(v, weatherMap.get(v.id))));
    const alerts = all.filter(v => v.avalancheRisk.eawsLevel >= 3 || v.floodRisk.level === 'High');
    res.json({ count: alerts.length, timestamp: new Date().toISOString(), alerts });
  } catch (_err) {
    res.status(500).json({ error: 'Failed to retrieve alerts' });
  }
});

// 7. GET /api/history
router.get('/history', (req, res) => {
  const { villageId, limit } = req.query;
  res.json(getHistory(villageId || null, limit));
});

router.get('/history/:villageId', (req, res) => {
  res.json(getHistory(req.params.villageId, req.query.limit || 25));
});

// 8. GET /api/dispatch/:villageId (strict 404 on unknown sector)
router.get('/dispatch/:villageId', async (req, res) => {
  const village = VILLAGES.find(v => v.id === req.params.villageId);
  if (!village) {
    return res.status(404).json({ error: `Unknown sector ID '${req.params.villageId}'.` });
  }
  try {
    const t = await computeVillageTelemetry(village);
    const lvl = t.avalancheRisk.eawsLevel;
    res.json({
      dispatchId: `HMV-${Date.now()}`,
      issuedAt: new Date().toISOString(),
      targetSector: t.fullName,
      district: t.district,
      state: t.region,
      dgreZone: t.dgreZone,
      eawsLevel: lvl,
      threatLevel: t.avalancheRisk.level.toUpperCase(),
      avalancheScore: t.avalancheRisk.score,
      calibratedReleaseProbPct: Math.round((t.avalancheRisk.calibratedProbability || 0) * 100),
      activeProblems: (t.avalancheRisk.problems || []).map(p => p.type),
      primaryDriver: t.shapDrivers[0]?.name || 'Terrain predisposition',
      weatherSummary: `${t.weather.temperature}°C, ${t.weather.wind_speed_kmh} km/h (${t.weather.wind_direction_compass}), pack ${t.weather.snow_depth_cm} cm, 24h snow ${t.weather.snowfall_24h_cm} cm`,
      recommendedAction: lvl >= 4
        ? 'HIGH / VERY HIGH DANGER: Close exposed avalanche corridors and gullies; restrict travel to safe valley routes.'
        : lvl === 3
          ? 'CONSIDERABLE DANGER: Avoid steep slopes (30°–45°) and wind-loaded leeward terrain; mandatory beacon/probe/shovel.'
          : lvl === 2
            ? 'MODERATE DANGER: Heightened vigilance on steep wind-loaded or sun-warmed terrain.'
            : 'LOW DANGER: Generally favorable snowpack stability; continue routine monitoring.'
    });
  } catch (_err) {
    res.status(500).json({ error: 'Failed to generate advisory' });
  }
});

// 9. GET /api/weather
router.get('/weather', async (req, res) => {
  const lat = Number(req.query.lat);
  const lng = Number(req.query.lng);
  if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
    return res.status(400).json({ error: 'Valid lat (-90..90) and lng (-180..180) query params required.' });
  }
  const weather = await getLiveWeather(lat, lng);
  res.json({ coordinates: { lat, lng }, weather, queriedAt: new Date().toISOString() });
});

module.exports = router;
