/**
 * HimVigil v2 — Frontend API Client & Client-Side Physics Baseline
 *
 * All units match backend / ML service exactly:
 *   wind in m/s (with km/h helper for display), snowfall & snow_depth in cm,
 *   rain in mm, temperature & dewpoint in °C, pressure in hPa.
 *
 * Fixes the v1 ReferenceError crash (`slopeScore is not defined` when snow_depth < 5).
 */

// Unified palette: Obsidian (#05070B), Glacier Blue (#3B82F6), Snow White (#F4F7FB), Danger Red (#EF4444)
export const EAWS_SCALE = [
  {
    level: 1,
    label: 'Low',
    color: '#3B82F6',
    bg: 'rgba(59, 130, 246, 0.14)',
    text: '#F4F7FB',
    border: 'rgba(59, 130, 246, 0.35)',
    scoreRange: '0 – 21',
    trigger: 'Very unlikely — generally bonded pack',
    terrain: 'Most slopes accessible with standard caution',
    action: 'Normal backcountry travel; monitor afternoon warming.',
    brief: 'Generally favorable snowpack stability.',
  },
  {
    level: 2,
    label: 'Moderate',
    color: '#60A5FA',
    bg: 'rgba(59, 130, 246, 0.22)',
    text: '#F4F7FB',
    border: 'rgba(96, 165, 250, 0.42)',
    scoreRange: '22 – 41',
    trigger: 'Possible on isolated steep slopes under high load',
    terrain: 'Steep leeward or sun-warmed pockets (30°+)',
    action: 'Choose conservative lines; assess wind-loaded slopes.',
    brief: 'Heightened avalanche danger on specific steep terrain.',
  },
  {
    level: 3,
    label: 'Considerable',
    color: '#F4F7FB',
    bg: 'rgba(244, 247, 251, 0.16)',
    text: '#05070B',
    border: 'rgba(244, 247, 251, 0.50)',
    scoreRange: '42 – 61',
    trigger: 'Likely on steep wind-loaded or wet terrain',
    terrain: 'Avoid starting zones & gullies 28°–45°',
    action: 'Carry full rescue kit; limit exposure on steep slopes.',
    brief: 'Dangerous conditions on steep wind-loaded or wet slopes.',
  },
  {
    level: 4,
    label: 'High',
    color: '#EF4444',
    bg: 'rgba(239, 68, 68, 0.20)',
    text: '#F4F7FB',
    border: 'rgba(239, 68, 68, 0.50)',
    scoreRange: '62 – 81',
    trigger: 'Likely naturally; very easy to trigger by load',
    terrain: 'Most steep slopes & connected runout zones',
    action: 'Close exposed corridors; stay off avalanche paths.',
    brief: 'Very dangerous conditions; natural avalanches likely.',
  },
  {
    level: 5,
    label: 'Very High',
    color: '#DC2626',
    bg: 'rgba(239, 68, 68, 0.30)',
    text: '#F4F7FB',
    border: 'rgba(239, 68, 68, 0.78)',
    scoreRange: '82 – 100',
    trigger: 'Widespread natural destructive releases expected',
    terrain: 'All avalanche terrain including long runout valleys',
    action: 'Full travel & highway closure; emergency posture.',
    brief: 'Extraordinary situation; large destructive avalanches expected.',
  },
];

export function getEawsMeta(eawsLevel = 1) {
  const n = Math.min(5, Math.max(1, Math.round(Number(eawsLevel) || 1)));
  return EAWS_SCALE[n - 1];
}

export function getRiskColor(levelOrEaws) {
  if (typeof levelOrEaws === 'number') return getEawsMeta(levelOrEaws).color;
  const s = String(levelOrEaws || '').toLowerCase();
  if (s.includes('very')) return '#DC2626';
  if (s.includes('high')) return '#EF4444';
  if (s.includes('considerable')) return '#F4F7FB';
  if (s.includes('moderate')) return '#60A5FA';
  return '#3B82F6';
}

export function classifyEawsLocal(score, snowDepthCm, slopeAngle) {
  if (snowDepthCm < 3 || slopeAngle <= 1) return getEawsMeta(1);
  if (score >= 82) return getEawsMeta(5);
  if (score >= 62) return getEawsMeta(4);
  if (score >= 42) return getEawsMeta(3);
  if (score >= 22) return getEawsMeta(2);
  return getEawsMeta(1);
}

function makeTimeout(ms = 8000) {
  try {
    if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function') {
      return AbortSignal.timeout(ms);
    }
  } catch {
    // ignore
  }
  return undefined;
}

const PRODUCTION_API_FALLBACK = 'https://him-vigil.vercel.app/api';
let cachedWorkingBase = null;

function getApiBases() {
  if (typeof window === 'undefined') return ['/api'];
  const configured = import.meta.env?.VITE_API_URL
    ? String(import.meta.env.VITE_API_URL).replace(/\/$/, '')
    : null;
  const host = window.location.hostname;
  const isLocal = host === 'localhost' || host === '127.0.0.1';
  const candidates = [];
  if (cachedWorkingBase) candidates.push(cachedWorkingBase);
  if (configured) candidates.push(configured.endsWith('/api') ? configured : `${configured}/api`);
  candidates.push('/api');
  if (isLocal) {
    candidates.push('http://127.0.0.1:5000/api');
  } else if (window.location.origin !== 'https://him-vigil.vercel.app') {
    candidates.push(PRODUCTION_API_FALLBACK);
  }
  return Array.from(new Set(candidates));
}

async function apiRequest(endpoint, { method = 'GET', body = null, timeoutMs = 15000 } = {}) {
  let lastApiError = null;
  for (const base of getApiBases()) {
    const signal = makeTimeout(timeoutMs);
    const opts = {
      method,
      ...(body !== null
        ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
        : {}),
      ...(signal ? { signal } : {}),
    };
    try {
      const res = await fetch(`${base}${endpoint}`, opts);
      if (res.ok) {
        cachedWorkingBase = base;
        return await res.json();
      }
      const ct = res.headers.get('content-type') || '';
      if (ct.includes('application/json') && (res.status === 400 || res.status === 404)) {
        const errBody = await res.json().catch(() => ({}));
        lastApiError = new Error(errBody.error || `HTTP ${res.status}`);
        throw lastApiError;
      }
      // Plain-text 404 (e.g. frontend-only static Vercel host) -> try next API base
    } catch (err) {
      if (err === lastApiError) throw err;
      // Network/timeout/CORS error -> try next API base
    }
  }
  return null;
}

async function apiGet(endpoint, timeoutMs = 15000) {
  return apiRequest(endpoint, { method: 'GET', timeoutMs });
}

async function apiPost(endpoint, body, timeoutMs = 20000) {
  return apiRequest(endpoint, { method: 'POST', body, timeoutMs });
}

/**
 * Pure, crash-free local physics baseline mirroring backend/services/mlClient.js
 * and backend/services/floodService.js (used instantly in What-If Lab while debouncing API).
 */
export function calculateLocalPhysics({
  snow_depth_cm = 0,
  snowfall_24h_cm = 0,
  snowfall_72h_cm = 0,
  wind_max_ms = 5,
  wind_72h_max_ms = 5,
  temp_mean_c = -3,
  temp_max_c = 0,
  rain_24h_mm = 0,
  slope_angle = 35,
  aspect_deg = 45,
  wind_direction_deg = 225,
}) {
  const sd = Math.max(0, Number(snow_depth_cm) || 0);
  const sf24 = Math.max(0, Number(snowfall_24h_cm) || 0);
  const sf72 = Math.max(sf24, Number(snowfall_72h_cm) || sf24);
  const wMax = Math.max(0, Number(wind_max_ms) || 0);
  const w72 = Math.max(wMax, Number(wind_72h_max_ms) || wMax);
  const tMean = Number(temp_mean_c) || 0;
  const tMax = Math.max(tMean, Number(temp_max_c) || tMean + 2);
  const r24 = Math.max(0, Number(rain_24h_mm) || 0);
  const slope = Math.min(90, Math.max(0, Number(slope_angle) || 0));

  // Physically grounded runoff / snowmelt flood index (bounded by actual SWE!)
  const availableSweMm = sd * 10 * 0.25;
  const snowmeltMm = Math.min(availableSweMm, Math.max(0, tMax) * 4.0);
  const rosBonusMm = (sd >= 5 && r24 > 0) ? Math.min(20, r24 * 0.35) : 0;
  const effectiveWaterMm = r24 + snowmeltMm + rosBonusMm;
  let floodScore = 0;
  if (effectiveWaterMm >= 1) {
    floodScore = Math.min(92, Math.pow(effectiveWaterMm, 0.92) * 1.35);
    if (slope >= 25) floodScore *= 1.12;
    else if (slope < 5) floodScore *= 0.72;
    floodScore = Math.round(Math.min(99, floodScore) * 10) / 10;
  }
  const floodLevel = floodScore >= 70 ? 'High' : floodScore >= 45 ? 'Considerable' : floodScore >= 22 ? 'Moderate' : 'Low';
  const floodColor = floodScore >= 70 ? '#a85448' : floodScore >= 45 ? '#c18c5d' : floodScore >= 22 ? '#b58d3d' : '#5d7052';

  // Terrain multiplier
  let tMult = 0;
  if (slope > 1) {
    if (slope < 20) tMult = 0.22;
    else if (slope < 28) tMult = 0.45 + (slope - 20) * 0.045;
    else if (slope <= 45) tMult = 1.22 - (Math.abs(slope - 38) / 10) * 0.18;
    else if (slope <= 55) tMult = Math.max(0.62, 1.04 - (slope - 45) * 0.04);
    else if (slope <= 70) tMult = Math.max(0.32, 0.62 - (slope - 55) * 0.02);
    else tMult = 0.2;
  }
  const leeRad = ((aspect_deg - ((wind_direction_deg + 180) % 360)) * Math.PI) / 180;
  const leeAlign = Math.cos(leeRad);
  if (wMax >= 6 && slope > 1) {
    if (leeAlign >= 0.4) tMult *= 1.12;
    else if (leeAlign <= -0.4) tMult *= 0.9;
  }

  let score = 0;
  let calProb = 0;
  let drivers = [];
  const problems = [];

  const hasNoSnow = sd < 2 && sf24 < 2 && sf72 < 3;
  const isHotSnowFree = tMean >= 15 && sd < 5 && sf24 < 1;

  if (slope <= 1 || hasNoSnow || isHotSnowFree) {
    score = 0;
    calProb = 0;
  } else {
    const newSnowC = Math.min(1, sf72 / 55) * 0.34;
    const windSlabIdx = Math.min(500, Math.pow(Math.max(0, w72 - 4), 2) * sf72 / 10);
    const windC = Math.min(1, windSlabIdx / 180) * 0.24;
    const depthC = Math.min(1, sd / 120) * 0.14;
    const rosC = sd >= 5 ? Math.min(1, r24 / 25) * 0.16 : 0;
    const warmC = Math.min(1, Math.max(0, (tMax + 1) / 8)) * 0.08;
    calProb = Math.min(0.92, 0.04 + newSnowC + windC + depthC + rosC + warmC);
    score = Math.round(Math.min(99, Math.max(0.5, calProb * tMult * 100)) * 10) / 10;

    const rawItems = [
      { feature: 'snowfall_72h_cm', name: '72h Storm Loading', value: Math.round(sf72 * 10) / 10, unit: 'cm', shap: Math.round(newSnowC * 4 * 100) / 100 },
      { feature: 'wind_slab_idx', name: 'Wind-Slab Loading Index', value: Math.round(windSlabIdx * 10) / 10, unit: 'idx', shap: Math.round(windC * 4 * 100) / 100 },
      { feature: 'snow_depth_cm', name: 'Total Snowpack Depth', value: Math.round(sd * 10) / 10, unit: 'cm', shap: Math.round(depthC * 4 * 100) / 100 },
      { feature: 'rain_on_snow_idx', name: 'Rain-on-Snow Loading', value: Math.round(r24 * 10) / 10, unit: 'mm', shap: Math.round(rosC * 4 * 100) / 100 },
      { feature: 'temp_max_c', name: 'Daily Max Temperature', value: Math.round(tMax * 10) / 10, unit: '°C', shap: Math.round(warmC * 4 * 100) / 100 },
    ].sort((a, b) => b.shap - a.shap);
    const totalS = rawItems.reduce((acc, it) => acc + Math.abs(it.shap), 0) || 1;
    drivers = rawItems.map((it) => ({
      ...it,
      importance: Math.round((Math.abs(it.shap) / totalS) * 1000) / 1000,
      direction: 'increases_risk',
    }));

    if (sf24 >= 15 || sf72 >= 30) problems.push({ type: 'New Snow', severity: sf72 >= 45 ? 'elevated' : 'watch', summary: `${sf24.toFixed(0)} cm/24h (${sf72.toFixed(0)} cm/72h)` });
    if (w72 >= 7 && (sf72 >= 5 || sd >= 20)) problems.push({ type: 'Wind Slab', severity: w72 >= 12 ? 'elevated' : 'watch', summary: `Peak 72h wind ${w72.toFixed(1)} m/s` });
    if (sd >= 5 && r24 >= 5) problems.push({ type: 'Rain-on-Snow', severity: r24 >= 15 ? 'elevated' : 'watch', summary: `${r24.toFixed(1)} mm rain on snow` });
    else if (tMax >= 2 && sd >= 15) problems.push({ type: 'Wet Snow', severity: tMax >= 6 ? 'elevated' : 'watch', summary: `Max temp ${tMax.toFixed(1)}°C` });
  }

  const meta = classifyEawsLocal(score, Math.max(sd, sf24), slope);
  return {
    avalancheRisk: {
      score,
      eawsLevel: meta.level,
      level: meta.label,
      color: meta.color,
      calibratedProbability: Math.round(calProb * 1000) / 1000,
      terrainMultiplier: Math.round(tMult * 100) / 100,
      leewardAlignment: Math.round(leeAlign * 100) / 100,
      problems,
    },
    floodRisk: {
      score: floodScore,
      level: floodLevel,
      color: floodColor,
      snowmeltMm: Math.round(snowmeltMm * 10) / 10,
      effectiveWaterMm: Math.round(effectiveWaterMm * 10) / 10,
      details: effectiveWaterMm < 1
        ? `No active runoff source (${r24.toFixed(1)} mm rain, ${snowmeltMm.toFixed(1)} mm snowmelt).`
        : `${effectiveWaterMm.toFixed(1)} mm effective water input (${r24.toFixed(1)} mm rain + ${snowmeltMm.toFixed(1)} mm snowmelt).`,
    },
    shapDrivers: drivers,
    topFactors: drivers,
    explanation: slope <= 1
      ? 'Flat terrain: insufficient shear stress for release.'
      : sd < 3 && sf24 < 3
        ? `Minimal snow cover (${sd.toFixed(0)} cm): negligible avalanche fuel.`
        : `EAWS ${meta.level} (${meta.label}) — local physics estimate (syncing with XGBoost v2...).`,
    source: 'client-physics-preview',
  };
}

export async function fetchVillages(forceRefresh = false) {
  const data = await apiGet(forceRefresh ? '/villages?refresh=true' : '/villages', 14000);
  if (Array.isArray(data) && data.length > 0) return { data, connected: true };
  return { data: [], connected: false };
}

export async function fetchVillageRisk(villageId, forceRefresh = false) {
  return apiGet(forceRefresh ? `/risk/${villageId}?refresh=true` : `/risk/${villageId}`, 12000);
}

export async function predictCustomCoordinate(lat, lng, slopeAngle = null) {
  const body = { lat: Number(lat), lng: Number(lng) };
  if (slopeAngle !== null && slopeAngle !== undefined && slopeAngle !== '') {
    body.slope_angle = Number(slopeAngle);
  }
  const data = await apiPost('/predict-coordinate', body, 15000);
  if (!data) throw new Error('Live telemetry service is temporarily unreachable. Please retry.');
  return data;
}

export async function simulateScenarioApi(payload) {
  const data = await apiPost('/simulate', payload, 10000);
  if (data) return data;
  return calculateLocalPhysics(payload);
}

export async function fetchModelStatus() {
  const backend = await apiGet('/model-status', 6000);
  if (backend) return backend;
  return {
    connected: false,
    modelLoaded: false,
    service: 'Backend Offline',
    version: '—',
  };
}

export async function fetchModelCard() {
  return apiGet('/model-card', 10000);
}

export async function fetchHistory(villageId = null, limit = 30) {
  const qs = villageId ? `/history/${encodeURIComponent(villageId)}?limit=${limit}` : `/history?limit=${limit}`;
  const data = await apiGet(qs, 10000);
  return Array.isArray(data) ? data : [];
}

export async function fetchDispatchAdvisory(villageId) {
  return apiGet(`/dispatch/${encodeURIComponent(villageId)}`, 10000);
}

export async function fetchLiveFeed(sectorId = null, forceRefresh = false) {
  const params = new URLSearchParams();
  if (sectorId) params.set('sector', sectorId);
  if (forceRefresh) params.set('refresh', 'true');
  const qs = params.toString();
  return apiGet(`/live-feed${qs ? `?${qs}` : ''}`, 8000);
}
