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
import { AnimatedNumber, AnimatedWord } from './SmoothValue';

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
  const isMl = String(village.source || '').startsWith('xgboost-');
  const sourceLabel = isMl
    ? `XGBoost v${village.modelVersion || '3'} · EAWS`
    : village.source === 'marine-physics-guard' || village.source === 'sea-level-physics-guard'
      ? 'Marine Physics Guard'
      : 'Physics Baseline';

  const radius = 40;
  const circ = 2 * Math.PI * radius;
  const avalOffset = circ - (Math.min(100, Math.max(0, avalScore)) / 100) * circ;
  const floodOffset = circ - (Math.min(100, Math.max(0, floodScore)) / 100) * circ;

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
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  return (
    <div className="hv-panel p-4 sm:p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between pb-3 gap-2 border-b border-white/[0.08]">
        <div>
          <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider hv-dim">
            <MapPin className="w-3 h-3 text-[#3B82F6]" />
            <span>
              {village.isCustom
                ? `Custom GPS · ${village.lat?.toFixed(4)}°N, ${village.lng?.toFixed(4)}°E`
                : `${village.region} · ${village.district}`}
            </span>
            {village.dgreZone && (
              <span className="hv-subtle rounded-full px-2 py-0.5 text-[9px] font-semibold hv-muted">
                {village.dgreZone}
              </span>
            )}
          </div>
          <h2 className="font-display text-xl sm:text-2xl font-semibold hv-ink mt-1">
            {village.fullName || village.name}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2 flex-shrink-0">
          <span className="hv-subtle rounded-full px-2.5 py-1 text-[10px] font-mono font-medium inline-flex items-center gap-1.5 hv-muted">
            <span
              className="w-1.5 h-1.5 rounded-full"
              style={{ backgroundColor: isMl ? '#3B82F6' : 'rgba(244,247,251,0.45)' }}
            />
            {sourceLabel}
          </span>
          <span className="hv-subtle rounded-full px-2.5 py-1 text-[11px] font-mono font-semibold hv-ink">
            {village.elevation ?? '—'} m
          </span>
        </div>
      </div>

      {/* Thin-Stroke Obsidian Circular Gauges */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        <div className="hv-card rounded-2xl p-3.5 sm:p-4 flex items-center gap-3 sm:gap-4 min-w-0">
          <div className="relative w-20 h-20 sm:w-24 sm:h-24 flex-shrink-0 flex items-center justify-center">
            <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
              <circle cx="50" cy="50" r={radius} stroke="rgba(255,255,255,0.09)" strokeWidth="4" fill="transparent" />
              <circle
                cx="50" cy="50" r={radius} stroke={eaws.color} strokeWidth="4"
                strokeDasharray={circ} strokeDashoffset={avalOffset} strokeLinecap="round" fill="transparent"
                style={{
                  transition: 'stroke-dashoffset 0.7s ease-in-out',
                  filter: `drop-shadow(0 0 6px ${eaws.color}88)`,
                }}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center select-none">
              <span className="text-xl font-mono font-semibold hv-ink leading-none">
                <AnimatedNumber value={avalScore} decimals={1} />
              </span>
              <span className="text-[9px] font-mono uppercase tracking-wider hv-dim mt-1">
                EAWS {eaws.level}/5
              </span>
            </div>
          </div>

          <div className="flex-1 min-w-0 space-y-1.5">
            <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider hv-dim">
              <Mountain className="w-3.5 h-3.5" />
              Avalanche Danger
            </div>
            <div className="flex items-baseline gap-2 flex-wrap">
              <span className="font-display text-xl font-semibold hv-color-smooth" style={{ color: eaws.color }}>
                <AnimatedWord text={eaws.label} />
              </span>
              {calProbPct != null && (
                <span className="hv-subtle rounded-full px-2 py-0.5 text-[10px] font-mono hv-muted">
                  <AnimatedNumber value={calProbPct} suffix="%" /> · {Number(aval.terrainMultiplier ?? 0).toFixed(2)}×
                </span>
              )}
            </div>
            {problems.length > 0 && (
              <div className="flex flex-wrap gap-1 pt-0.5">
                {problems.map((p) => (
                  <span
                    key={p.type}
                    title={p.summary}
                    className="hv-subtle inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium hv-ink"
                  >
                    <ProblemIcon type={p.type} />
                    {p.type}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="hv-card rounded-2xl p-3.5 sm:p-4 flex items-center gap-3 sm:gap-4 min-w-0">
          <div className="relative w-20 h-20 sm:w-24 sm:h-24 flex-shrink-0 flex items-center justify-center">
            <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
              <circle cx="50" cy="50" r={radius} stroke="rgba(255,255,255,0.09)" strokeWidth="4" fill="transparent" />
              <circle
                cx="50" cy="50" r={radius} stroke={floodScore >= 60 ? '#EF4444' : '#3B82F6'} strokeWidth="4"
                strokeDasharray={circ} strokeDashoffset={floodOffset} strokeLinecap="round" fill="transparent"
                className="hv-color-smooth"
                style={{
                  transition: 'stroke-dashoffset 0.7s ease-in-out, stroke 0.6s ease',
                  filter: `drop-shadow(0 0 6px ${floodScore >= 60 ? 'rgba(239,68,68,0.65)' : 'rgba(59,130,246,0.65)'})`,
                }}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center select-none">
              <span className="text-xl font-mono font-semibold hv-ink leading-none tabular-nums">
                {floodScore.toFixed(0)}
              </span>
              <span className="text-[9px] font-mono uppercase tracking-wider hv-dim mt-1">
                / 100
              </span>
            </div>
          </div>

          <div className="flex-1 min-w-0 space-y-1.5">
            <div className="flex items-center justify-between gap-1">
              <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider hv-dim">
                <Droplets className="w-3.5 h-3.5" />
                Snowmelt / GLOF
              </div>
              {village.isGlacialBasin && (
                <span className="rounded-full border border-[#3B82F6]/35 bg-[#3B82F6]/15 px-2 py-0.5 text-[9px] font-semibold text-[#F4F7FB]">
                  Glacial
                </span>
              )}
            </div>
            <div className="flex items-baseline gap-2 flex-wrap">
              <span className="font-display text-xl font-semibold text-[#3B82F6]">
                {flood.level || 'Low'}
              </span>
              <span className="text-[11px] font-mono hv-muted">
                {Number(flood.effectiveWaterMm ?? 0).toFixed(1)} mm eff.
              </span>
            </div>
            <p className="text-[11px] hv-muted leading-snug line-clamp-2">
              {flood.details}
            </p>
          </div>
        </div>
      </div>

      {/* EAWS 1-5 Scale Bar */}
      <div className="grid grid-cols-5 gap-1.5">
        {EAWS_SCALE.map((tier) => {
          const active = tier.level === eaws.level;
          return (
            <div key={tier.level} className="space-y-1">
              <div
                className="h-1.5 rounded-full hv-color-smooth"
                style={{
                  backgroundColor: tier.color,
                  opacity: active ? 1 : 0.22,
                  boxShadow: active ? `0 0 12px ${tier.color}` : 'none',
                }}
              />
              <div className={`text-[10px] text-center truncate ${active ? 'font-semibold hv-ink' : 'hv-dim'}`}>
                <span className="sm:hidden">L{tier.level}</span>
                <span className="hidden sm:inline">{tier.level} · {tier.label}</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Advisory + Bulletin Generator */}
      <div className="hv-card rounded-2xl p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          {eaws.level >= 4 ? (
            <ShieldAlert className="w-5 h-5 flex-shrink-0 mt-0.5" style={{ color: eaws.color }} />
          ) : eaws.level === 3 ? (
            <AlertTriangle className="w-5 h-5 flex-shrink-0 mt-0.5" style={{ color: eaws.color }} />
          ) : (
            <CheckCircle className="w-5 h-5 flex-shrink-0 mt-0.5" style={{ color: eaws.color }} />
          )}
          <div>
            <h4 className="text-[11px] font-mono font-semibold uppercase tracking-wider hv-ink mb-0.5">
              EAWS {eaws.level} ({eaws.label}) — Operational Advisory
            </h4>
            <p className="text-xs leading-relaxed hv-muted">
              {village.explanation || village.statusSummary}
            </p>
          </div>
        </div>

        {!village.isCustom && (
          <button
            type="button"
            onClick={handleGenerateDispatch}
            disabled={loadingAdv}
            className="hv-pill-white inline-flex w-full sm:w-auto items-center justify-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold flex-shrink-0 cursor-pointer disabled:opacity-60"
          >
            {loadingAdv ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileText className="w-3.5 h-3.5" />}
            <span>Generate Bulletin</span>
          </button>
        )}
      </div>

      {advisory && advisory.targetSector === (village.fullName || village.name) && (
        <div className="hv-card rounded-2xl p-4 space-y-2 border-[#3B82F6]/40">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/[0.08]">
            <div>
              <span className="text-[10px] font-mono font-semibold text-[#3B82F6] uppercase">
                Dispatch {advisory.dispatchId}
              </span>
              <h5 className="font-display text-base font-semibold hv-ink">
                Sector Bulletin — {advisory.targetSector}
              </h5>
            </div>
            <button
              type="button"
              onClick={handleCopyDispatch}
              className="hv-pill-dark inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-[#3B82F6]" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
          <p className="text-xs hv-ink leading-relaxed">
            <b className="text-[#3B82F6]">Action:</b> {advisory.recommendedAction}
          </p>
          <p className="text-[11px] font-mono hv-muted">
            {advisory.weatherSummary} · Top Driver: {advisory.primaryDriver}
          </p>
        </div>
      )}
    </div>
  );
}
