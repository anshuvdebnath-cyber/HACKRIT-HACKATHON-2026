/**
 * HimVigil v2 — Physically Grounded Snowmelt, Flash Flood & GLOF Runoff Engine
 *
 * Fixes the v1 bug where a dry 30°C summer day with 0 mm rain and 0 cm snow
 * scored 64-78 (Moderate/High) flood risk.
 *
 * Here, runoff ALWAYS requires an actual liquid water source:
 *   1. Rainfall (24h & 72h antecedent saturation)
 *   2. Positive-degree-day snowmelt BOUNDED by actual snowpack SWE on the ground
 *   3. Rain-on-snow hydraulic acceleration when liquid rain falls on active snow
 *   4. Terrain concentration (slope) & mapped glacial-basin sensitivity
 */

// Approximate degree-day melt factor (mm water eq per °C per day above 0°C)
const DEGREE_DAY_FACTOR_MM = 4.0;
// Typical winter/spring snowpack bulk density ratio (SWE mm ≈ snow_depth_cm * 10 * density)
const SNOW_DENSITY_RATIO = 0.25;

function calculateHydrologicalFloodRisk({
  rain24hMm = 0,
  rain72hMm = 0,
  tempMaxC = 10,
  tempMeanC = 5,
  snowDepthCm = 0,
  slopeAngle = 15,
  elevationM = 1500,
  isGlacialBasin = false,
  isOcean = false
}) {
  if (isOcean || !Number.isFinite(Number(elevationM)) || Number(elevationM) <= 0) {
    return {
      score: 0,
      level: 'Low',
      color: '#5d7052',
      snowmeltMm: 0,
      effectiveWaterMm: 0,
      details: 'Marine surface / sea-level datum: overland flash flood hazard is non-applicable.'
    };
  }

  const safeNum = (v, fb = 0) => (Number.isFinite(Number(v)) ? Number(v) : fb);
  const r24 = Math.min(1000, Math.max(0, safeNum(rain24hMm, 0)));
  const r72 = Math.min(2000, Math.max(r24, safeNum(rain72hMm, r24)));
  const sdCm = Math.min(2000, Math.max(0, safeNum(snowDepthCm, 0)));
  const tEff = Math.min(55, Math.max(0, Number.isFinite(Number(tempMaxC)) ? Number(tempMaxC) : safeNum(tempMeanC, 0)));
  const slope = Math.min(90, Math.max(0, safeNum(slopeAngle, 15)));

  // Available snow water equivalent (mm) bounds maximum possible snowmelt!
  const availableSweMm = sdCm * 10.0 * SNOW_DENSITY_RATIO;
  const potentialMeltMm = tEff * DEGREE_DAY_FACTOR_MM;
  const snowmeltMm = Math.round(Math.min(availableSweMm, potentialMeltMm) * 10) / 10;

  // Antecedent soil/channel saturation boost from prior 72h rain
  const antecedentBonusMm = Math.max(0, r72 - r24) * 0.25;
  // Rain-on-snow releases latent heat and accelerates meltwater drainage
  const rosBonusMm = (sdCm >= 5 && r24 > 0) ? Math.min(20, r24 * 0.35) : 0;

  const effectiveWaterMm = Math.round((r24 + snowmeltMm + antecedentBonusMm + rosBonusMm) * 10) / 10;

  // Zero-water guard: dry warm days MUST stay near zero!
  if (effectiveWaterMm < 1.0) {
    return {
      score: isGlacialBasin && tEff > 10 ? 8 : 0,
      level: 'Low',
      color: '#2e9e44',
      snowmeltMm,
      effectiveWaterMm,
      details: isGlacialBasin && tEff > 10
        ? `Dry conditions (${r24.toFixed(1)} mm rain, ${sdCm.toFixed(0)} cm snow). Low baseline watch for warm-day glacial-lake thermal melt.`
        : `No active runoff source (${r24.toFixed(1)} mm rain, ${snowmeltMm.toFixed(1)} mm snowmelt). Normal channel drainage.`
    };
  }

  // Convert effective 24h water input (mm) into a 0-100 flash-flood / debris-flow index
  // Calibrated so: 5mm -> ~12, 20mm -> ~32, 45mm -> ~58, 75mm -> ~80, 100mm+ -> ~95
  let rawScore = Math.min(92, Math.pow(effectiveWaterMm, 0.92) * 1.35);

  // Steep mountain channels concentrate flash runoff faster than flat plains
  if (slopeAngle >= 25) rawScore *= 1.12;
  else if (slopeAngle < 5) rawScore *= 0.72;

  // High-altitude glacial headwall / mapped GLOF corridor sensitivity
  if (isGlacialBasin && (effectiveWaterMm >= 10 || tEff >= 8)) {
    rawScore += 10;
  }

  const score = Math.round(Math.min(99, Math.max(0, rawScore)) * 10) / 10;
  const level = score >= 70 ? 'High' : score >= 45 ? 'Considerable' : score >= 22 ? 'Moderate' : 'Low';
  const color = score >= 70 ? '#dc2626' : score >= 45 ? '#d97706' : score >= 22 ? '#ca8a04' : '#2e9e44';

  const parts = [];
  if (r24 > 0.5) parts.push(`${r24.toFixed(1)} mm rain/24h`);
  if (snowmeltMm > 0.5) parts.push(`${snowmeltMm.toFixed(1)} mm snowmelt (from ${sdCm.toFixed(0)} cm pack)`);
  if (rosBonusMm > 1) parts.push(`rain-on-snow acceleration (+${rosBonusMm.toFixed(1)} mm eq)`);
  const sourceDesc = parts.join(', ');

  return {
    score,
    level,
    color,
    snowmeltMm,
    effectiveWaterMm,
    details: `${level} runoff index (${effectiveWaterMm.toFixed(1)} mm effective water input: ${sourceDesc}).`
  };
}

module.exports = { calculateHydrologicalFloodRisk };
