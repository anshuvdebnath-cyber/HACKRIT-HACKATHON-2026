import React, { useState } from 'react';
import {
  MapPin,
  Mountain,
  Droplets,
  ShieldAlert,
  AlertTriangle,
  CheckCircle,
  Wind,
  CloudSnow,
  CloudRain,
  Layers,
  FileText,
  Copy,
  Check,
  Loader2,
} from 'lucide-react';
import { EAWS_SCALE, getEawsMeta, fetchDispatchAdvisory } from '../services/riskService';

function ProblemIcon({ type }) {
  const t = String(type || '').toLowerCase();
  if (t.includes('wind')) return <Wind className="w-3 h-3" />;
  if (t.includes('rain')) return <CloudRain className="w-3 h-3" />;
  if (t.includes('wet')) return <Droplets className="w-3 h-3" />;
  if (t.includes('persistent')) return <Layers className="w-3 h-3" />;
  return <CloudSnow className="w-3 h-3" />;
}

export default function DangerBulletin({ village }) {
  const [advisory, setAdvisory] = useState(null);
  const [loadingAdv, setLoadingAdv] = useState(false);
  const [copied, setCopied] = useState(false);

  if (!village) return null;

  const aval = village.avalancheRisk || {};
  const flood = village.floodRisk || {};
  const eaws = getEawsMeta(aval.eawsLevel ?? 1);
  const avalScore = Number(aval.score ?? 0);
  const floodScore = Number(flood.score ?? 0);
  const calProbPct = aval.calibratedProbability != null ? Math.round(aval.calibratedProbability * 100) : null;
  const problems = Array.isArray(aval.problems) ? aval.problems : [];

  const isMl = village.source === 'xgboost-v2-calibrated';
  const sourceLabel =
    isMl
      ? `XGBoost v${village.modelVersion || '2'} · Calibrated`
      : village.source === 'marine-physics-guard' || village.source === 'sea-level-physics-guard'
        ? 'Marine Physics Guard'
        : 'Physics Baseline (ML Offline)';

  // Circular SVG gauge metrics
  const radius = 42;
  const circ = 2 * Math.PI * radius;
  const avalOffset = circ - (Math.min(100, Math.max(0, avalScore)) / 100) * circ;
  const floodOffset = circ - (Math.min(100, Math.max(0, floodScore)) / 100) * circ;

  const bannerStyle =
    eaws.level >= 4
      ? 'bg-clay-100/90 text-clay-900 border-clay-300'
      : eaws.level === 3
        ? 'bg-terracotta-100/90 text-terracotta-900 border-terracotta-300'
        : 'bg-moss-100/90 text-moss-900 border-moss-300';

  const handleGenerateDispatch = async () => {
    if (village.isCustom) return;
    setLoadingAdv(true);
    try {
      const data = await fetchDispatchAdvisory(village.id);
      setAdvisory(data);
    } catch {
      setAdvisory(null);
    } finally {
      setLoadingAdv(false);
    }
  };

  const handleCopyDispatch = async () => {
    if (!advisory) return;
    const text = [
      `HIMVIGIL HAZARD ADVISORY (${advisory.dispatchId})`,
      `Sector: ${advisory.targetSector} (${advisory.district}, ${advisory.state})`,
      `EAWS Level: ${advisory.eawsLevel} — ${advisory.threatLevel} (Score: ${advisory.avalancheScore}/100, Release Prob: ${advisory.calibratedReleaseProbPct}%)`,
      `DGRE Historical Zone: ${advisory.dgreZone}`,
      `Active Problems: ${(advisory.activeProblems || []).join(', ') || 'None flagged'}`,
      `Weather: ${advisory.weatherSummary}`,
      `Primary Driver: ${advisory.primaryDriver}`,
      `Action: ${advisory.recommendedAction}`,
      `Issued: ${advisory.issuedAt}`,
      `Note: Prototype decision-support advisory; verify with official DGRE/NDMA bulletins.`,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="bg-earth-50 rounded-2xl p-5 border border-earth-200 shadow-sm space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between pb-3 border-b border-earth-200 gap-2">
        <div>
          <div className="flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-terracotta-600" />
            <span className="text-xs font-bold text-terracotta-700 tracking-wider uppercase font-heading">
              {village.isCustom
                ? `Custom GPS · ${village.lat?.toFixed(4)}°N, ${village.lng?.toFixed(4)}°E`
                : `${village.region} · ${village.district} District`}
            </span>
            {village.dgreZone && (
              <span
                className={`ml-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                  village.dgreZone.includes('Red')
                    ? 'bg-clay-100 text-clay-800 border-clay-300'
                    : 'bg-terracotta-100 text-terracotta-800 border-terracotta-300'
                }`}
              >
                {village.dgreZone}
              </span>
            )}
          </div>
          <h2 className="font-heading text-xl sm:text-2xl font-bold text-earth-900 tracking-tight mt-0.5">
            {village.fullName || village.name}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2 flex-shrink-0">
          <span
            className={`px-2.5 py-1 rounded-full text-[11px] font-mono font-semibold border ${
              isMl
                ? 'bg-moss-100 text-moss-800 border-moss-300'
                : 'bg-terracotta-100 text-terracotta-800 border-terracotta-300'
            }`}
          >
            {sourceLabel}
          </span>
          <span className="px-2.5 py-1 rounded-full text-xs bg-earth-200/90 text-earth-900 font-bold border border-earth-300 font-mono">
            Alt: {village.elevation ?? '—'}m
          </span>
        </div>
      </div>

      {/* Circular Radial Gauges (restored HimVigil signature look!) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {/* Avalanche Radial Gauge */}
        <div className="bg-white rounded-xl p-4 border border-earth-200/90 shadow-sm flex items-center gap-4">
          <div className="relative w-24 h-24 flex-shrink-0 flex items-center justify-center">
            <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
              <circle cx="50" cy="50" r={radius} stroke="#e7e0d3" strokeWidth="9" fill="transparent" />
              <circle
                cx="50"
                cy="50"
                r={radius}
                stroke={eaws.color}
                strokeWidth="9"
                strokeDasharray={circ}
                strokeDashoffset={avalOffset}
                strokeLinecap="round"
                fill="transparent"
                style={{ transition: 'stroke-dashoffset 0.7s ease-in-out' }}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center select-none">
              <span className="text-xl font-extrabold font-mono text-earth-900 leading-none tabular-nums">
                {avalScore.toFixed(1)}
              </span>
              <span className="text-[9px] font-bold uppercase tracking-wider text-earth-600 mt-0.5">
                EAWS {eaws.level}/5
              </span>
            </div>
          </div>

          <div className="flex-1 min-w-0 space-y-1">
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-earth-700 font-heading">
              <Mountain className="w-3.5 h-3.5 text-terracotta-600" />
              Avalanche Danger
            </div>
            <div className="flex items-baseline gap-2 flex-wrap">
              <span className="text-lg font-heading font-extrabold" style={{ color: eaws.color }}>
                {eaws.label}
              </span>
              {calProbPct != null && (
                <span className="text-[11px] font-mono text-earth-600 bg-earth-100 px-1.5 py-0.5 rounded">
                  Prob {calProbPct}% · {Number(aval.terrainMultiplier ?? 0).toFixed(2)}× terrain
                </span>
              )}
            </div>
            {problems.length > 0 && (
              <div className="flex flex-wrap gap-1 pt-0.5">
                {problems.map((p) => (
                  <span
                    key={p.type}
                    title={p.summary}
                    className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold border ${
                      p.severity === 'elevated'
                        ? 'bg-clay-50 text-clay-800 border-clay-200'
                        : 'bg-terracotta-50 text-terracotta-800 border-terracotta-200'
                    }`}
                  >
                    <ProblemIcon type={p.type} />
                    {p.type}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Snowmelt / Flash Flood / GLOF Radial Gauge */}
        <div className="bg-white rounded-xl p-4 border border-earth-200/90 shadow-sm flex items-center gap-4">
          <div className="relative w-24 h-24 flex-shrink-0 flex items-center justify-center">
            <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
              <circle cx="50" cy="50" r={radius} stroke="#e7e0d3" strokeWidth="9" fill="transparent" />
              <circle
                cx="50"
                cy="50"
                r={radius}
                stroke={flood.color || '#5d7052'}
                strokeWidth="9"
                strokeDasharray={circ}
                strokeDashoffset={floodOffset}
                strokeLinecap="round"
                fill="transparent"
                style={{ transition: 'stroke-dashoffset 0.7s ease-in-out' }}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center select-none">
              <span className="text-xl font-extrabold font-mono text-earth-900 leading-none tabular-nums">
                {floodScore.toFixed(0)}
              </span>
              <span className="text-[9px] font-bold uppercase tracking-wider text-earth-600 mt-0.5">
                / 100
              </span>
            </div>
          </div>

          <div className="flex-1 min-w-0 space-y-1">
            <div className="flex items-center justify-between gap-1">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-earth-700 font-heading">
                <Droplets className="w-3.5 h-3.5 text-terracotta-600" />
                Snowmelt / GLOF Runoff
              </div>
              {village.isGlacialBasin && (
                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-earth-100 text-earth-800 border border-earth-300">
                  Glacial Basin
                </span>
              )}
            </div>
            <div className="flex items-baseline gap-2 flex-wrap">
              <span className="text-lg font-heading font-extrabold" style={{ color: flood.color || '#5d7052' }}>
                {flood.level || 'Low'}
              </span>
              <span className="text-[11px] font-mono text-earth-600">
                {Number(flood.effectiveWaterMm ?? 0).toFixed(1)} mm eff. ({Number(flood.snowmeltMm ?? 0).toFixed(1)} mm melt)
              </span>
            </div>
            <p className="text-[11px] text-earth-700 leading-snug line-clamp-2">
              {flood.details || 'Degree-day snowmelt bounded by actual snowpack water equivalent.'}
            </p>
          </div>
        </div>
      </div>

      {/* EAWS 1–5 Danger Bar */}
      <div className="grid grid-cols-5 gap-1.5">
        {EAWS_SCALE.map((tier) => {
          const active = tier.level === eaws.level;
          return (
            <div key={tier.level} className="space-y-1">
              <div
                className={`h-2 rounded-full transition-all ${active ? 'opacity-100 ring-2 ring-offset-1 ring-earth-400' : 'opacity-30'}`}
                style={{ backgroundColor: tier.color }}
              />
              <div className={`text-[10px] text-center truncate ${active ? 'font-bold text-earth-900' : 'text-earth-600'}`}>
                {tier.level} · {tier.label}
              </div>
            </div>
          );
        })}
      </div>

      {/* Advisory Banner + Dispatch Advisory Generator */}
      <div className={`p-3.5 rounded-xl border flex flex-col sm:flex-row sm:items-start justify-between gap-3 ${bannerStyle}`}>
        <div className="flex items-start gap-2.5">
          {eaws.level >= 4 ? (
            <ShieldAlert className="w-5 h-5 flex-shrink-0 text-clay-700 mt-0.5" />
          ) : eaws.level === 3 ? (
            <AlertTriangle className="w-5 h-5 flex-shrink-0 text-terracotta-700 mt-0.5" />
          ) : (
            <CheckCircle className="w-5 h-5 flex-shrink-0 text-moss-700 mt-0.5" />
          )}
          <div>
            <h4 className="text-xs font-heading font-extrabold uppercase tracking-wider mb-0.5">
              EAWS {eaws.level} ({eaws.label}) — Operational Advisory
            </h4>
            <p className="text-xs font-medium leading-relaxed opacity-95">
              {village.explanation || village.statusSummary}
            </p>
          </div>
        </div>

        {!village.isCustom && (
          <button
            onClick={handleGenerateDispatch}
            disabled={loadingAdv}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-earth-900 hover:bg-earth-800 text-earth-50 text-xs font-semibold flex-shrink-0 transition cursor-pointer disabled:opacity-60"
          >
            {loadingAdv ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileText className="w-3.5 h-3.5" />}
            <span>Generate Bulletin</span>
          </button>
        )}
      </div>

      {/* Generated SDRF/NDRF Dispatch Card */}
      {advisory && advisory.targetSector === (village.fullName || village.name) && (
        <div className="bg-white rounded-xl border border-earth-300 p-4 space-y-2 shadow-sm">
          <div className="flex items-center justify-between gap-2 border-b border-earth-100 pb-2">
            <div>
              <span className="text-[10px] font-mono font-bold text-terracotta-700 uppercase">
                Dispatch {advisory.dispatchId}
              </span>
              <h5 className="text-sm font-bold text-earth-900">
                Ready-to-Share Sector Bulletin — {advisory.targetSector}
              </h5>
            </div>
            <button
              onClick={handleCopyDispatch}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-earth-100 hover:bg-earth-200 text-earth-900 text-xs font-semibold cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-moss-700" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied' : 'Copy Text'}
            </button>
          </div>
          <p className="text-xs text-earth-800 font-medium leading-relaxed">
            <b>Action:</b> {advisory.recommendedAction}
          </p>
          <p className="text-[11px] font-mono text-earth-700">
            Weather: {advisory.weatherSummary} · Top Driver: {advisory.primaryDriver}
          </p>
        </div>
      )}
    </div>
  );
}
