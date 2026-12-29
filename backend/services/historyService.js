/**
 * HimVigil v2 — Persistent File-Backed Prediction Audit Logger
 * Stores timestamped evaluations in backend/data/history.json (gitignored)
 * so recent hazard trends survive server restarts.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');

// Vercel serverless filesystems are read-only outside /tmp
const HISTORY_FILE = process.env.VERCEL
  ? path.join(os.tmpdir(), 'himvigil-history.json')
  : path.join(__dirname, '..', 'data', 'history.json');
const MAX_HISTORY_ENTRIES = 500;

let historyStore = [];
let flushTimer = null;

function loadHistory() {
  try {
    if (fs.existsSync(HISTORY_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(HISTORY_FILE, 'utf-8'));
      if (Array.isArray(parsed)) historyStore = parsed.slice(0, MAX_HISTORY_ENTRIES);
    }
  } catch (err) {
    console.warn('[History] Could not load history.json:', err.message);
    historyStore = [];
  }
}

function scheduleFlush() {
  if (flushTimer) return;
  flushTimer = setTimeout(() => {
    flushTimer = null;
    try {
      fs.writeFileSync(HISTORY_FILE, JSON.stringify(historyStore, null, 2), 'utf-8');
    } catch (err) {
      console.warn('[History] Could not persist history.json:', err.message);
    }
  }, 1500);
  if (flushTimer.unref) flushTimer.unref();
}

loadHistory();

function recordEvaluation({ villageId, villageName, coordinates, weather, avalancheRisk, floodRisk, source }) {
  const entry = {
    id: `eval-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
    villageId: villageId || 'custom-coord',
    villageName: villageName || `(${coordinates?.lat?.toFixed(3)}, ${coordinates?.lng?.toFixed(3)})`,
    coordinates: coordinates || null,
    weather: {
      tempMeanC: weather?.temp_mean_c ?? weather?.temperature ?? 0,
      windMaxMs: weather?.wind_max_ms ?? 0,
      snowfall24hCm: weather?.snowfall_24h_cm ?? 0,
      snowDepthCm: weather?.snow_depth_cm ?? 0,
      rain24hMm: weather?.rain_24h_mm ?? 0
    },
    avalancheRisk: {
      score: avalancheRisk?.score ?? 0,
      eawsLevel: avalancheRisk?.eawsLevel ?? 1,
      level: avalancheRisk?.level ?? 'Low'
    },
    floodRisk: {
      score: floodRisk?.score ?? 0,
      level: floodRisk?.level ?? 'Low'
    },
    source: source || 'unknown'
  };

  historyStore.unshift(entry);
  if (historyStore.length > MAX_HISTORY_ENTRIES) {
    historyStore.length = MAX_HISTORY_ENTRIES;
  }
  scheduleFlush();
  return entry;
}

function getHistory(villageId = null, limit = 25) {
  const safeLimit = Math.min(200, Math.max(1, Number(limit) || 25));
  if (villageId) {
    return historyStore.filter(h => h.villageId === villageId).slice(0, safeLimit);
  }
  return historyStore.slice(0, safeLimit);
}

module.exports = { recordEvaluation, getHistory };
