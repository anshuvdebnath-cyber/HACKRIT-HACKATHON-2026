import React from 'react';
import { ArrowLeft, ShieldCheck, Activity, AlertTriangle, ShieldAlert } from 'lucide-react';
import { getEawsMeta } from '../services/riskService';
import { AnimatedNumber, AnimatedWord } from './SmoothValue';
import verifiedData from '../data/verifiedZones.json';

function ThinRingGauge({ value = 0, max = 100, color = '#3B82F6', label, sublabel, unit = '/100' }) {
  const radius = 38;
  const circ = 2 * Math.PI * radius;
  const clamped = Math.min(max, Math.max(0, Number(value) || 0));
  const offset = circ - (clamped / max) * circ;

  return (
    <div className="flex flex-col items-center text-center gap-2.5 py-2">
      <div className="relative h-24 w-24 flex items-center justify-center">
        <svg className="h-full w-full -rotate-90" viewBox="0 0 92 92">
          <circle cx="46" cy="46" r={radius} stroke="rgba(244,247,251,0.12)" strokeWidth="2.8" fill="none" />
          <circle
            cx="46"
            cy="46"
            r={radius}
            stroke={color}
            strokeWidth="3.4"
            strokeLinecap="round"
            strokeDasharray={circ}
            strokeDashoffset={offset}
            fill="none"
            className="hv-color-smooth"
            style={{
              transition: 'stroke-dashoffset 0.75s cubic-bezier(0.22, 1, 0.36, 1), stroke 0.65s ease',
              filter: `drop-shadow(0 0 8px ${color}88)`,
            }}
          />
        </svg>
        <div
          className="h-1.5 w-1.5 rounded-full absolute hv-color-smooth"
          style={{
            top: '50%',
            left: '50%',
            transform: 'translate(-50%, -50%)',
            backgroundColor: color,
            opacity: 0.75,
          }}
        />
      </div>
      <div className="space-y-0.5">
        <div className="text-[11px] font-medium hv-muted">{label}</div>
        <div className="flex items-baseline justify-center gap-1 font-mono leading-none">
          <span className="text-3xl font-semibold hv-ink">
            <AnimatedNumber value={clamped} decimals={0} />
          </span>
          <span className="text-xs hv-dim">{unit}</span>
        </div>
        {sublabel && (
          <div className="text-[10px] font-mono pt-0.5 hv-color-smooth" style={{ color }}>
            <AnimatedWord text={sublabel} />
          </div>
        )}
      </div>
    </div>
  );
}

function SpikeHistogram({ values = [], label, unit, accent = '#3B82F6' }) {
  const clean = values.map((v) => Number(v) || 0);
  const maxVal = Math.max(0.1, ...clean);
  const minVal = clean.length ? Math.min(...clean) : 0;
  const peakVal = clean.length ? Math.max(...clean) : 0;
  const sampleCount = Math.min(42, clean.length);
  const bars = [];
  if (sampleCount > 0) {
    for (let i = 0; i < sampleCount; i++) {
      const idx = Math.min(clean.length - 1, Math.floor((i / Math.max(1, sampleCount - 1)) * (clean.length - 1)));
      bars.push(clean[idx]);
    }
  }

  return (
    <div className="space-y-2">
      <div className="text-[11px] font-medium hv-ink/90">{label}</div>
      {bars.length === 0 ? (
        <div className="flex h-16 items-center justify-center rounded-xl border border-dashed border-white/10 text-[10px] hv-dim">
          Select a verified zone on map
        </div>
      ) : (
        <>
          <div className="flex h-14 items-end gap-[2px] border-b border-white/15 pb-1">
            {bars.map((val, i) => {
              const hPct = Math.max(6, Math.round((val / maxVal) * 100));
              const isHigh = val >= maxVal * 0.72 && val > 0;
              return (
                <span
                  key={i}
                  className="flex-1 rounded-t-[1px] hv-color-smooth"
                  style={{
                    height: `${hPct}%`,
                    backgroundColor: isHigh ? accent : 'rgba(244,247,251,0.28)',
                    opacity: val === 0 ? 0.25 : 0.92,
                    transition: 'height 0.55s cubic-bezier(0.22,1,0.36,1), background-color 0.5s ease',
                  }}
                />
              );
            })}
          </div>
          <div className="flex items-center justify-between font-mono text-[10px] hv-muted tabular-nums">
            <span>{minVal.toFixed(1)}{unit}</span>
            <span>peak {peakVal.toFixed(1)}{unit}</span>
          </div>
        </>
      )}
    </div>
  );
}

export default function CommandOverview({
  activeSector,
  onNavigate,
  onScrollToBulletin,
  mapSlot,
}) {
  const aval = activeSector?.avalancheRisk || {};
  const flood = activeSector?.floodRisk || {};
  const w = activeSector?.weather || {};
  const eaws = getEawsMeta(aval.eawsLevel ?? 1);
  const series = Array.isArray(w.series72h) ? w.series72h : [];
  const obsLabel = w.observationTime
    ? String(w.observationTime).replace('T', ' ').slice(0, 16)
    : 'Awaiting telemetry';

  const totalClusters = verifiedData.clusters?.length || 0;
  const totalPositives = verifiedData.totalPositives || 0;

  const STATUS_CARDS = [
    {
      label: 'Verified Zones',
      sub: 'High-support clusters',
      value: totalClusters,
      decimals: 0,
      color: '#3B82F6',
      glowClass: 'hv-glow-low',
      icon: ShieldCheck,
    },
    {
      label: 'Training Events',
      sub: 'Exact-date positives',
      value: totalPositives,
      decimals: 0,
      color: '#60A5FA',
      glowClass: 'hv-glow-mid',
      icon: Activity,
    },
    {
      label: 'Release Prob.',
      sub: activeSector?.region || 'Selected coordinate',
      value: aval.calibratedProbability != null ? aval.calibratedProbability * 100 : null,
      decimals: 0,
      suffix: '%',
      color: '#F4F7FB',
      glowClass: 'hv-glow-high',
      icon: AlertTriangle,
    },
    {
      label: 'Danger Level',
      sub: eaws.label,
      value: activeSector ? eaws.level : null,
      decimals: 0,
      suffix: '/5',
      color: eaws.color,
      glowClass: eaws.level >= 4 ? 'hv-glow-peak' : 'hv-glow-mid',
      icon: ShieldAlert,
    },
  ];

  return (
    <div className="hv-panel hv-command-wash overflow-hidden">
      {/* 3-Column Command View */}
      <div className="grid grid-cols-1 gap-5 p-5 lg:grid-cols-12 lg:p-6">
        {/* LEFT RAIL */}
        <div className="flex flex-col justify-between gap-6 lg:col-span-3">
          <div className="flex items-start gap-3">
            <button
              type="button"
              onClick={() => onNavigate('home')}
              title="Back to Overview"
              className="hv-subtle-btn mt-1 inline-flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
            </button>
            <div className="min-w-0">
              <h1 className="font-display text-2xl sm:text-[26px] font-semibold tracking-tight hv-ink leading-[1.08] truncate">
                <AnimatedWord text={activeSector?.region || 'Validated Zone'} />
              </h1>
              <p className="mt-1.5 text-[11px] font-mono hv-dim leading-snug">
                {activeSector?.name || 'Click map'} · {obsLabel}
              </p>
              {activeSector && (
                <div className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#05070B]/55 px-2.5 py-0.5 text-[10px] font-mono hv-muted">
                  <span
                    className="h-1.5 w-1.5 rounded-full hv-color-smooth"
                    style={{ backgroundColor: eaws.color }}
                  />
                  {activeSector.elevation ?? '—'}m · {activeSector.slopeAngle ?? '—'}° {activeSector.aspect || ''}
                </div>
              )}
            </div>
          </div>

          <div className="space-y-5">
            <SpikeHistogram
              values={series.map((p) => p.snowfallCm ?? 0)}
              label="Snowfall Intensity (72h)"
              unit="cm"
              accent="#3B82F6"
            />
            <SpikeHistogram
              values={series.map((p) => p.windMs ?? 0)}
              label="Wind Speed Profile (72h)"
              unit="m/s"
              accent="#F4F7FB"
            />
          </div>

          <div className="grid grid-cols-2 gap-2 border-t border-white/[0.10] pt-3 font-mono text-[11px]">
            <div>
              <span className="block font-sans text-[10px] hv-dim">Snowpack</span>
              <span className="font-semibold hv-ink">
                <AnimatedNumber value={w.snow_depth_cm ?? 0} decimals={0} suffix=" cm" />
              </span>
            </div>
            <div>
              <span className="block font-sans text-[10px] hv-dim">Temp</span>
              <span className="font-semibold hv-ink">
                {w.temperature != null ? (
                  <AnimatedNumber
                    value={w.temperature}
                    decimals={1}
                    prefix={w.temperature > 0 ? '+' : ''}
                    suffix="°C"
                  />
                ) : (
                  '—'
                )}
              </span>
            </div>
          </div>
        </div>

        {/* CENTER: Topological Map with Verified Zones Only */}
        <div className="lg:col-span-6">{mapSlot}</div>

        {/* RIGHT RAIL: Actions + Smooth Ring Gauges */}
        <div className="flex flex-col justify-between gap-5 lg:col-span-3">
          <div className="flex flex-wrap items-center justify-start gap-2 lg:justify-end">
            <button
              type="button"
              onClick={onScrollToBulletin}
              className="hv-pill-white rounded-full px-4 py-1.5 text-[11px] font-semibold cursor-pointer"
            >
              Bulletin
            </button>
            <button
              type="button"
              onClick={() => onNavigate('matrix')}
              className="hv-pill-dark rounded-full px-3.5 py-1.5 text-[11px] font-medium cursor-pointer"
            >
              Sectors
            </button>
            <button
              type="button"
              onClick={() => onNavigate('simulator')}
              className="hv-pill-dark rounded-full px-3.5 py-1.5 text-[11px] font-medium cursor-pointer"
            >
              What-If
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2 lg:grid-cols-1 lg:gap-4 my-auto">
            <ThinRingGauge
              value={aval.score ?? 0}
              color={eaws.color}
              label="Avalanche Danger"
              sublabel={`EAWS ${eaws.level} · ${eaws.label}`}
            />
            <div className="hidden lg:block h-px bg-white/[0.08] mx-6" />
            <ThinRingGauge
              value={flood.score ?? 0}
              color={Number(flood.score ?? 0) >= 60 ? '#EF4444' : '#3B82F6'}
              label="Snowmelt / GLOF"
              sublabel={`${flood.level || 'Low'} · ${Number(flood.effectiveWaterMm ?? 0).toFixed(1)} mm`}
            />
          </div>

          <div className="border-t border-white/[0.10] pt-3 text-center lg:text-right">
            <span className="text-[10px] font-mono hv-dim">
              {activeSector?.isHighSupport
                ? 'High-support training zone'
                : 'Low-data region estimate'}
            </span>
          </div>
        </div>
      </div>

      {/* Full-width 4 Summary Cards (360° View by Sectors removed!) */}
      <div className="grid grid-cols-2 gap-3 border-t border-white/[0.10] bg-[#05070B]/40 p-5 sm:grid-cols-4 lg:p-6">
        {STATUS_CARDS.map(({ label, sub, value, decimals, suffix, color, glowClass, icon: Icon }) => (
          <div
            key={label}
            className={`${glowClass} flex flex-col justify-between rounded-2xl border border-white/[0.10] p-4 text-left hv-color-smooth`}
          >
            <div className="flex items-center gap-2">
              <span
                className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-lg hv-color-smooth"
                style={{ backgroundColor: `${color}22`, color }}
              >
                <Icon className="w-3.5 h-3.5" />
              </span>
              <span className="text-[11px] font-semibold hv-ink leading-tight">{label}</span>
            </div>

            <div className="mt-5 space-y-0.5">
              <div className="text-[10px] hv-dim truncate">
                <AnimatedWord text={sub} />
              </div>
              <div className="font-mono text-2xl sm:text-3xl font-semibold leading-none hv-ink">
                <AnimatedNumber value={value} decimals={decimals} suffix={suffix || ''} />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
