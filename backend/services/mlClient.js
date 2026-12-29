/**
 * HimVigil v2 — ML Microservice Client
 * Sends exact SI/Open-Meteo units to FastAPI XGBoost v2 (http://127.0.0.1:8000).
 * Falls back transparently to a physics-based baseline (clearly labeled
 * `source: "offline-physics-fallback"`) when the Python service is offline.
 */

const axios = require('axios');

function getMlBaseUrl() {
  const raw = (process.env.ML_SERVICE_URL || 'http://127.0.0.1:8000').replace(/\/$/, '');
  // Avoid Windows IPv6 localhost (::1) 2-second fallback stall when connecting to local uvicorn
  return raw.replace(/^http:\/\/localhost(?=:|\/|$)/i, 'http://127.0.0.1');
}

function isExtremeEaws5Storm(sf24, sf72, r24, sd, w72) {
  const ros = sd >= 5 ? r24 : 0;
  return sf72 >= 75 || sf24 >= 45 || ros >= 30 || (sf24 >= 30 && w72 >= 14);
}

function classifyEaws(score, snowDepthCm, slopeAngle, allowL5 = true) {
  if (snowDepthCm < 3 || slopeAngle <= 1) {
    return { eawsLevel: 1, level: 'Low', color: '#3B82F6' };
  }
  if (allowL5 && score >= 82) return { eawsLevel: 5, level: 'Very High', color: '#DC2626' };
  if (score >= 62) return { eawsLevel: 4, level: 'High', color: '#EF4444' };
  if (score >= 42) return { eawsLevel: 3, level: 'Considerable', color: '#F4F7FB' };
  if (score >= 22) return { eawsLevel: 2, level: 'Moderate', color: '#60A5FA' };
  return { eawsLevel: 1, level: 'Low', color: '#3B82F6' };
}

function offlinePhysicsFallback(p) {
  const safe = (v, fb = 0) => (Number.isFinite(Number(v)) ? Number(v) : fb);
  const slope = Math.min(90, Math.max(0, safe(p.slope_angle, 0)));
  const elev = p.elevation_m != null && Number.isFinite(Number(p.elevation_m)) ? Number(p.elevation_m) : null;
  const sd = Math.min(2000, Math.max(0, safe(p.snow_depth_cm, 0)));
  const sf24 = Math.min(300, Math.max(0, safe(p.snowfall_24h_cm, 0)));
  const sf72 = Math.min(900, Math.max(sf24, safe(p.snowfall_72h_cm, sf24 * 1.5)));
  const w72 = Math.min(120, Math.max(0, safe(p.wind_72h_max_ms ?? p.wind_max_ms ?? p.wind_mean_ms, 0)));
  const r24 = Math.min(1000, Math.max(0, safe(p.rain_24h_mm, 0)));
  const tMean = Math.min(60, Math.max(-80, safe(p.temp_mean_c, 0)));
  const tMax = Math.min(65, Math.max(tMean, safe(p.temp_max_c, tMean + 2)));

  if (p.is_ocean || (elev !== null && elev <= 0) || slope <= 1) {
    return {
      score: 0,
      rawProbability: 0,
      calibratedProbability: 0,
      terrainAdjustedProbability: 0,
      terrainMultiplier: 0,
      eawsLevel: 1,
      level: 'Low',
      color: '#5d7052',
      problems: [],
      shapDrivers: [],
      topFactors: [],
      terrainNote: p.is_ocean || (elev !== null && elev <= 0)
        ? 'Marine / sea-level surface — avalanche physically impossible.'
        : 'Flat terrain (≤ 1°) — insufficient shear stress.',
      explanation: p.is_ocean || (elev !== null && elev <= 0)
        ? 'Marine / sea-level surface: avalanche release is physically impossible.'
        : `Flat terrain (${slope.toFixed(1)}°): insufficient gravitational shear for release.`,
      source: 'offline-physics-fallback',
      modelVersion: 'physics-baseline'
    };
  }

  let tMult = 0.22;
  if (slope >= 28 && slope <= 45) {
    tMult = 1.22 - (Math.abs(slope - 38) / 10) * 0.18;
  } else if (slope > 70) {
    tMult = 0.20;
  } else if (slope > 55) {
    tMult = Math.max(0.32, 0.62 - (slope - 55) * 0.02);
  } else if (slope > 45) {
    tMult = Math.max(0.62, 1.04 - (slope - 45) * 0.04);
  } else if (slope >= 20) {
    tMult = 0.45 + (slope - 20) * 0.045;
  }

  const hasNoSnow = sd < 2 && sf24 < 2 && sf72 < 3;
  const isHotSnowFree = tMean >= 15 && sd < 5 && sf24 < 1;
  if (hasNoSnow || isHotSnowFree) {
    return {
      score: 0,
      rawProbability: 0,
      calibratedProbability: 0,
      terrainAdjustedProbability: 0,
      terrainMultiplier: Math.round(tMult * 100) / 100,
      eawsLevel: 1,
      level: 'Low',
      color: '#5d7052',
      problems: [],
      shapDrivers: [],
      topFactors: [],
      terrainNote: `Slope ${slope.toFixed(1)}° (no active snowpack fuel).`,
      explanation: isHotSnowFree
        ? `Warm snow-free conditions (${tMean.toFixed(1)}°C, ${sd.toFixed(1)} cm snow): avalanche release is physically impossible.`
        : `Bare ground / negligible snow cover (${sd.toFixed(1)} cm pack, ${sf24.toFixed(1)} cm/24h): no avalanche fuel present.`,
      source: 'offline-physics-fallback',
      modelVersion: 'physics-baseline'
    };
  }

  const newSnowC = Math.min(1, sf72 / 55) * 0.34;
  const windSlabIdx = Math.min(500, Math.pow(Math.max(0, w72 - 4), 2) * sf72 / 10);
  const windC = Math.min(1, windSlabIdx / 180) * 0.24;
  const depthC = Math.min(1, sd / 120) * 0.14;
  const rosC = sd >= 5 ? Math.min(1, r24 / 25) * 0.16 : 0;
  const warmC = Math.min(1, Math.max(0, (tMax + 1) / 8)) * 0.08;
  const baseProb = Math.min(0.92, 0.04 + newSnowC + windC + depthC + rosC + warmC);
  const finalProb = Math.min(0.99, Math.max(0.005, baseProb * tMult));
  const allowL5 = isExtremeEaws5Storm(sf24, sf72, r24, sd, w72);
  let score = Math.round(finalProb * 1000) / 10;
  let l5Gated = false;
  if (score >= 82 && !allowL5) {
    score = 81;
    l5Gated = true;
  }
  const danger = classifyEaws(score, Math.max(sd, sf24), slope, allowL5);

  const items = [
    { feature: 'snowfall_72h_cm', name: '72h Storm Loading', value: Math.round(sf72 * 10) / 10, unit: 'cm', contrib: newSnowC },
    { feature: 'wind_slab_idx', name: 'Wind-Slab Loading Index', value: Math.round(windSlabIdx * 10) / 10, unit: 'idx', contrib: windC },
    { feature: 'snow_depth_cm', name: 'Total Snowpack Depth', value: Math.round(sd * 10) / 10, unit: 'cm', contrib: depthC },
    { feature: 'rain_on_snow_idx', name: 'Rain-on-Snow Loading', value: Math.round(r24 * 10) / 10, unit: 'mm', contrib: rosC },
    { feature: 'temp_max_c', name: 'Daily Max Temperature', value: Math.round(tMax * 10) / 10, unit: '°C', contrib: warmC }
  ].sort((a, b) => b.contrib - a.contrib);
  const sumC = items.reduce((s, x) => s + x.contrib, 0) || 1;
  const drivers = items.map(x => ({
    feature: x.feature,
    name: x.name,
    value: x.value,
    unit: x.unit,
    shap: Math.round(x.contrib * 4 * 1000) / 1000,
    importance: Math.round((x.contrib / sumC) * 1000) / 1000,
    direction: 'increases_risk'
  }));

  const problems = [];
  if (sf24 >= 15 || sf72 >= 30) problems.push({ type: 'New Snow', severity: sf72 >= 45 ? 'elevated' : 'watch', summary: `${sf24.toFixed(1)} cm/24h (${sf72.toFixed(1)} cm/72h)` });
  if (w72 >= 7 && (sf72 >= 5 || sd >= 20)) problems.push({ type: 'Wind Slab', severity: w72 >= 12 ? 'elevated' : 'watch', summary: `Peak 72h wind ${w72.toFixed(1)} m/s` });
  if (sd >= 5 && r24 >= 5) problems.push({ type: 'Rain-on-Snow', severity: r24 >= 15 ? 'elevated' : 'watch', summary: `${r24.toFixed(1)} mm rain on snowpack` });
  else if (tMax >= 2 && sd >= 15) problems.push({ type: 'Wet Snow', severity: tMax >= 6 ? 'elevated' : 'watch', summary: `Max temp ${tMax.toFixed(1)}°C` });

  return {
    score,
    rawProbability: Math.round(baseProb * 1000) / 1000,
    calibratedProbability: Math.round(baseProb * 1000) / 1000,
    terrainAdjustedProbability: Math.round(finalProb * 1000) / 1000,
    terrainMultiplier: Math.round(tMult * 100) / 100,
    ...danger,
    l5Gated,
    problems,
    shapDrivers: drivers,
    topFactors: drivers,
    terrainNote: `Slope ${slope.toFixed(1)}° (physics baseline; FastAPI ML service offline).`,
    explanation: `EAWS ${danger.eawsLevel} (${danger.level}) — physics baseline active because Python ML microservice is unreachable.`,
    source: 'offline-physics-fallback',
    modelVersion: 'physics-baseline'
  };
}

async function predictRisk(payload) {
  try {
    const baseUrl = getMlBaseUrl();
    const isLocal = /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?/i.test(baseUrl);
    const res = await axios.post(`${baseUrl}/predict`, payload, {
      timeout: isLocal ? 3500 : 10000,
      ...(isLocal ? { proxy: false } : {})
    });
    return res.data;
  } catch (_err) {
    return offlinePhysicsFallback(payload);
  }
}

async function getModelStatus() {
  const baseUrl = getMlBaseUrl();
  try {
    const isLocal = /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?/i.test(baseUrl);
    const res = await axios.get(`${baseUrl}/health`, {
      timeout: isLocal ? 2500 : 6000,
      ...(isLocal ? { proxy: false } : {})
    });
    return {
      connected: true,
      service: res.data.service,
      version: res.data.version,
      modelLoaded: res.data.model_loaded === true,
      modelFamily: res.data.model_family,
      featuresCount: res.data.features_count,
      optimalThreshold: res.data.optimal_threshold,
      url: baseUrl
    };
  } catch (_err) {
    return {
      connected: false,
      service: 'Physics Fallback Active (Set ML_SERVICE_URL to connect FastAPI)',
      version: 'physics-baseline',
      modelLoaded: false,
      modelFamily: 'physics-baseline',
      featuresCount: 0,
      url: baseUrl
    };
  }
}

async function getModelCard() {
  const baseUrl = getMlBaseUrl();
  const isLocal = /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?/i.test(baseUrl);
  const res = await axios.get(`${baseUrl}/model-card`, {
    timeout: isLocal ? 3000 : 8000,
    ...(isLocal ? { proxy: false } : {})
  });
  return res.data;
}

module.exports = { predictRisk, getModelStatus, getModelCard, classifyEaws };
