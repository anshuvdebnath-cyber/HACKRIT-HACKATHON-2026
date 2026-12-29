import React from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  ShieldCheck,
  AlertTriangle,
  ShieldAlert,
  Activity,
} from 'lucide-react';
import { getEawsMeta } from '../services/riskService';

function ThinRingGauge({ value = 0, max = 100, color = '#3B82F6', label, sublabel, unit = '/100' }) {
  const radius = 38;
  const circ = 2 * Math.PI * radius;
  const clamped = Math.min(max, Math.max(0, Number(value) || 0));
  const offset = circ - (clamped / max) * circ;

  return (
    <div className="flex flex-col items-center text-center gap-2.5 py-2">
      <div className="relative h-24 w-24 flex items-center justify-center">
        <svg className="h-full w-full -rotate-90" viewBox="0 0 92 92">
          <circle
            cx="46"
            cy="46"
            r={radius}
            stroke="rgba(255,255,255,0.09)"
            strokeWidth="2.8"
            fill="none"
          />
          <circle
            cx="46"
            cy="46"
            r={radius}
            stroke={color}
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeDasharray={circ}
            strokeDashoffset={offset}
            fill="none"
            style={{
              transition: 'stroke-dashoffset 0.7s cubic-bezier(0.22, 1, 0.36, 1)',
              filter: `drop-shadow(0 0 6px ${color}88)`,
            }}
          />
        </svg>
        <div
          className="h-1.5 w-1.5 rounded-full absolute"
          style={{
            top: '50%',
            left: '50%',
            transform: 'translate(-50%, -50%)',
            backgroundColor: color,
            opacity: 0.45,
          }}
        />
      </div>
      <div className="space-y-0.5">
        <div className="text-[11px] font-medium hv-muted">{label}</div>
        <div className="flex items-baseline justify-center gap-1 font-mono leading-none">
          <span className="text-3xl font-semibold tabular-nums hv-ink">
            {Number(clamped).toFixed(0)}
          </span>
          <span className="text-xs hv-dim">{unit}</span>
        </div>
        {sublabel && (
          <div className="text-[10px] font-mono pt-0.5" style={{ color }}>
            {sublabel}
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
  // Take up to 42 evenly sampled spikes for crisp Image-2 vertical hairline look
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
          Awaiting 72h series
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
                  className="flex-1 rounded-t-[1px] transition-all"
                  style={{
                    height: `${hPct}%`,
                    backgroundColor: isHigh ? accent : 'rgba(255,255,255,0.28)',
                    opacity: val === 0 ? 0.25 : 0.9,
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
  villages = [],
  activeSector,
  onSelectSector,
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

  // Exact live sector alert counts (zero hardcoded numbers)
  const total = villages.length || 0;
  const lowCount = villages.filter((v) => (v.avalancheRisk?.eawsLevel ?? 1) === 1).length;
  const modCount = villages.filter((v) => (v.avalancheRisk?.eawsLevel ?? 1) === 2).length;
  const consCount = villages.filter((v) => (v.avalancheRisk?.eawsLevel ?? 1) === 3).length;
  const highCount = villages.filter((v) => (v.avalancheRisk?.eawsLevel ?? 1) >= 4).length;

  const STATUS_CARDS = [
    {
      label: 'Low Danger',
      sub: 'EAWS Level 1',
      count: lowCount,
      color: 'rgba(244,247,251,0.55)',
      glowClass: 'hv-glow-low',
      icon: ShieldCheck,
    },
    {
      label: 'Moderate',
      sub: 'EAWS Level 2',
      count: modCount,
      color: 'rgba(59,130,246,0.72)',
      glowClass: 'hv-glow-mid',
      icon: Activity,
    },
    {
      label: 'Considerable',
      sub: 'EAWS Level 3',
      count: consCount,
      color: '#3B82F6',
      glowClass: 'hv-glow-high',
      icon: AlertTriangle,
    },
    {
      label: 'High / Very High',
      sub: 'EAWS Level 4–5',
      count: highCount,
      color: '#F4F7FB',
      glowClass: 'hv-glow-peak',
      icon: ShieldAlert,
    },
  ];

  // Arrange 10 sectors spatially on the dot-grid panel
  const GRID_SLOTS = [
    { x: 14, y: 26 },
    { x: 30, y: 58 },
    { x: 46, y: 24 },
    { x: 64, y: 66 },
    { x: 82, y: 30 },
    { x: 20, y: 76 },
    { x: 52, y: 50 },
    { x: 74, y: 18 },
    { x: 38, y: 80 },
    { x: 88, y: 70 },
  ];

  return (
    <div className="hv-panel hv-command-wash overflow-hidden">
      {/* TOP 3-COLUMN SPLUNK COMMAND VIEW (exact Image 2 structure) */}
      <div className="grid grid-cols-1 gap-5 p-5 lg:grid-cols-12 lg:p-6">
        {/* LEFT RAIL: Sector Heading + Spike Intensity Mini Histograms */}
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
              <h1 className="font-display text-2xl sm:text-[28px] font-semibold tracking-tight hv-ink leading-[1.08] truncate">
                {activeSector?.name || 'Himalayan Sectors'}
              </h1>
              <p className="mt-1.5 text-[11px] hv-dim leading-snug">
                {activeSector?.isCustom
                  ? 'Custom Horn 3×3 DEM evaluation'
                  : `${activeSector?.region || 'Live telemetry'} · ${obsLabel}`}
              </p>
              {activeSector && (
                <div className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 text-[10px] font-mono hv-muted">
                  <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: eaws.color }} />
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

          <div className="grid grid-cols-2 gap-2 border-t border-white/[0.07] pt-3 font-mono text-[11px]">
            <div>
              <span className="block font-sans text-[10px] hv-dim">Snowpack</span>
              <span className="font-semibold tabular-nums hv-ink">
                {w.snow_depth_cm ?? 0} cm
              </span>
            </div>
            <div>
              <span className="block font-sans text-[10px] hv-dim">Temp</span>
              <span className="font-semibold tabular-nums hv-ink">
                {w.temperature != null ? `${w.temperature > 0 ? '+' : ''}${w.temperature}°C` : '—'}
              </span>
            </div>
          </div>
        </div>

        {/* CENTER HERO: Dark Interactive Leaflet Map */}
        <div className="lg:col-span-6">{mapSlot}</div>

        {/* RIGHT RAIL: Action Pills + Thin-Stroke Circular Ring Gauges (Image 2 right column) */}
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
              sublabel={`EAWS ${eaws.level} · ${eaws.label}${
                aval.calibratedProbability != null
                  ? ` (${Math.round(aval.calibratedProbability * 100)}%)`
                  : ''
              }`}
            />
            <div className="hidden lg:block h-px bg-white/[0.06] mx-6" />
            <ThinRingGauge
              value={flood.score ?? 0}
              color="#3B82F6"
              label="Snowmelt / GLOF"
              sublabel={`${flood.level || 'Low'} · ${Number(flood.effectiveWaterMm ?? 0).toFixed(1)} mm eff.`}
            />
          </div>

          <div className="border-t border-white/[0.07] pt-3 text-center lg:text-right">
            <span className="text-[10px] font-mono hv-dim">
              {activeSector?.source === 'xgboost-v2-calibrated'
                ? `XGBoost v${activeSector.modelVersion || '2'} calibrated`
                : activeSector?.source || 'Telemetry ready'}
            </span>
          </div>
        </div>
      </div>

      {/* BOTTOM SPLIT STRIP (exact Image 2 bottom row: 360 Dot-Grid + 4 Top-Glow Status Cards) */}
      <div className="grid grid-cols-1 gap-4 border-t border-white/[0.10] bg-[#05070B]/40 p-5 lg:grid-cols-12 lg:p-6">
        {/* Left: 360° View by Sectors (Dot Grid) */}
        <div className="lg:col-span-5 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold hv-ink">360° View by Sectors</span>
            <button
              type="button"
              onClick={() => onNavigate('matrix')}
              title="Open full sector table"
              className="hv-subtle-btn inline-flex h-6 w-6 items-center justify-center rounded-full cursor-pointer"
            >
              <ArrowUpRight className="w-3 h-3" />
            </button>
          </div>

          <div className="hv-dot-grid relative min-h-[168px] flex-1 overflow-hidden rounded-2xl border border-white/[0.10] bg-[#05070B]/60 p-3">
            {villages.slice(0, 10).map((v, i) => {
              const pos = GRID_SLOTS[i] || { x: 15 + ((i * 17) % 70), y: 20 + ((i * 23) % 60) };
              const meta = getEawsMeta(v.avalancheRisk?.eawsLevel ?? 1);
              const isSelected = activeSector && !activeSector.isCustom && activeSector.id === v.id;
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => onSelectSector(v.id)}
                  title={`${v.name} — EAWS ${meta.level} ${meta.label} (${Number(v.avalancheRisk?.score ?? 0).toFixed(1)})`}
                  style={{
                    left: `${pos.x}%`,
                    top: `${pos.y}%`,
                    transform: 'translate(-50%, -50%)',
                    borderColor: isSelected ? '#f4f7f6' : `${meta.color}88`,
                    boxShadow: isSelected
                      ? `0 0 0 3px ${meta.color}44, 0 0 18px ${meta.color}66`
                      : `0 0 10px ${meta.color}33`,
                  }}
                  className="absolute flex h-7 w-7 items-center justify-center rounded-full border bg-[#0c1110] font-mono text-[10px] font-bold transition hover:scale-110 cursor-pointer"
                >
                  <span style={{ color: meta.color }}>{meta.level}</span>
                </button>
              );
            })}

            {/* Active Sector Callout Pill */}
            {activeSector && (
              <div className="pointer-events-none absolute bottom-2.5 left-3 right-3 flex items-center justify-between gap-2 rounded-full border border-white/10 bg-[#0d1211]/95 px-3 py-1 text-[10px] backdrop-blur-md">
                <span className="inline-flex items-center gap-1.5 font-medium hv-ink truncate">
                  <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: eaws.color }} />
                  {activeSector.name}
                </span>
                <span className="font-mono hv-muted flex-shrink-0">
                  {Number(aval.score ?? 0).toFixed(1)} · {eaws.label}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Right: 4 Top-Glowing Alert Status Summary Cards */}
        <div className="lg:col-span-7 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold hv-ink">Total Sectors by Alert Level</span>
            <span className="font-mono text-[10px] hv-dim">Live EAWS distribution</span>
          </div>

          <div className="grid flex-1 grid-cols-2 gap-3 sm:grid-cols-4">
            {STATUS_CARDS.map(({ label, sub, count, color, glowClass, icon: Icon }) => (
              <button
                key={label}
                type="button"
                onClick={() => onNavigate('matrix')}
                className={`${glowClass} flex flex-col justify-between rounded-2xl border border-white/[0.08] p-4 text-left transition hover:border-white/20 cursor-pointer`}
              >
                <div className="flex items-center gap-2">
                  <span
                    className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-lg"
                    style={{ backgroundColor: 'rgba(59,130,246,0.16)', color }}
                  >
                    <Icon className="w-3.5 h-3.5" />
                  </span>
                  <span className="text-[11px] font-semibold hv-ink leading-tight">{label}</span>
                </div>

                <div className="mt-6 space-y-0.5">
                  <div className="text-[10px] hv-dim">{sub}</div>
                  <div className="flex items-baseline gap-1 font-mono leading-none">
                    <span className="text-3xl font-semibold tabular-nums hv-ink">{count}</span>
                    <span className="text-xs hv-dim">/{total || '—'}</span>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
