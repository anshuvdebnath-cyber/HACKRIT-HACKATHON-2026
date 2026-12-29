import React, { useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import {
  ArrowUpRight,
  CloudSnow,
  Mountain,
  Brain,
  Droplets,
  BookOpen,
  ShieldCheck,
  SlidersHorizontal,
  Activity,
} from 'lucide-react';
import { EAWS_SCALE, getEawsMeta } from '../services/riskService';
import LiveFeedGraph from './LiveFeedGraph';

gsap.registerPlugin(useGSAP, ScrollTrigger);

const CAPABILITIES = [
  {
    icon: CloudSnow,
    title: '7-Day Rolling SI Telemetry',
    desc: 'Live Open-Meteo ERA5-Land meteorological forcing in exact SI units (m/s, cm, mm) with lapse-rate & hypsometric correction.',
  },
  {
    icon: Mountain,
    title: 'Horn 3×3 DEM Terrain',
    desc: 'Central-difference 9-point kernel on Copernicus DEM GLO-90 deriving true slope angle, aspect bearing, curvature & wind loading.',
  },
  {
    icon: Brain,
    title: 'Calibrated XGBoost v2',
    desc: 'Trained on exact-date HiAVALDB snow avalanches and same-coordinate snow-covered hard negatives with Leave-Season-Out CV.',
  },
  {
    icon: Droplets,
    title: 'TreeSHAP & SWE Runoff',
    desc: 'Unmodified signed pred_contribs log-odds drivers paired with a snowpack-bounded degree-day melt & GLOF runoff model.',
  },
];

function MiniRing({ value = 0, color = '#3B82F6', size = 40 }) {
  const r = 16;
  const c = 2 * Math.PI * r;
  const pct = Math.min(100, Math.max(0, Number(value) || 0));
  const offset = c - (pct / 100) * c;
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" className="-rotate-90 flex-shrink-0">
      <circle cx="20" cy="20" r={r} stroke="rgba(255,255,255,0.1)" strokeWidth="2.5" fill="none" />
      <circle
        cx="20"
        cy="20"
        r={r}
        stroke={color}
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={offset}
        fill="none"
      />
    </svg>
  );
}

export default function LandingPage({
  villages = [],
  modelCard = null,
  modelStatus = null,
  onNavigate,
  onSelectSector,
}) {
  const rootRef = useRef(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
        tl.from('.hv-hero-anim', {
          y: 30,
          autoAlpha: 0,
          duration: 0.78,
          stagger: 0.09,
        });

        gsap.set('.hv-reveal', { y: 26, autoAlpha: 0 });
        ScrollTrigger.batch('.hv-reveal', {
          start: 'top 88%',
          once: true,
          onEnter: (batch) =>
            gsap.to(batch, {
              y: 0,
              autoAlpha: 1,
              duration: 0.62,
              ease: 'power2.out',
              stagger: 0.07,
              overwrite: true,
            }),
        });
      });
      return () => mm.revert();
    },
    { scope: rootRef }
  );

  const alertCount = villages.filter(
    (v) => (v.avalancheRisk?.eawsLevel ?? 1) >= 3 || v.floodRisk?.level === 'High'
  ).length;
  const highest = [...villages].sort(
    (a, b) => (b.avalancheRisk?.score ?? 0) - (a.avalancheRisk?.score ?? 0)
  )[0];
  const cvAuc = modelCard?.cv_benchmark_group_kfold?.xgboost_v2?.oof_roc_auc;
  const totalPos = modelCard?.dataset_summary?.total_positives;
  const mlOnline = Boolean(modelStatus?.connected && modelStatus?.modelLoaded);

  return (
    <div ref={rootRef} className="space-y-16 pb-10">
      {/* IMAGE 1 EDITORIAL HERO — Open dark canvas letting the live grainy drifting orbs breathe */}
      <section className="flex min-h-[calc(100dvh-110px)] flex-col justify-end pb-6 pt-16 sm:pb-10 lg:pb-12">
        <div className="space-y-6">
          <div className="hv-hero-anim flex flex-wrap items-center gap-3 text-xs font-medium tracking-wide text-[#c8d4d0]">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-[#06090e]/60 px-3 py-1 text-[11px] font-mono text-[#eef4f2] backdrop-blur-md">
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{
                  backgroundColor: mlOnline ? '#3B82F6' : 'rgba(244,247,251,0.5)',
                  boxShadow: mlOnline ? '0 0 8px rgba(59,130,246,0.9)' : 'none',
                }}
              />
              {mlOnline ? 'Calibrated XGBoost v2 Online' : 'Physics Baseline Active'}
            </span>
            <span className="text-[11px] text-[#c2ceca]" style={{ textShadow: '0 1px 12px rgba(0,0,0,0.6)' }}>
              Open-Meteo ERA5-Land · Copernicus DEM GLO-90 · HiAVALDB
            </span>
          </div>

          {/* Signature Image 1 massive bold white headline + large circular white arrow button */}
          <div className="hv-hero-anim flex flex-wrap items-center gap-4 sm:gap-7">
            <h1
              className="font-display text-[clamp(3.2rem,9.2vw,7.4rem)] font-bold tracking-[-0.045em] leading-[0.94] text-[#f8faf9]"
              style={{ textShadow: '0 6px 36px rgba(0,0,0,0.45)' }}
            >
              Avalanche Watch
            </h1>
            <button
              type="button"
              onClick={() => onNavigate('map')}
              aria-label="Open Risk Map Command Console"
              title="Open Risk Map"
              className="group hv-pill-white inline-flex h-[clamp(3.4rem,6.6vw,5.6rem)] w-[clamp(3.4rem,6.6vw,5.6rem)] items-center justify-center rounded-full flex-shrink-0 cursor-pointer transition-transform duration-300 hover:scale-105"
            >
              <ArrowUpRight className="h-[46%] w-[46%] text-[#050608] transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" strokeWidth={2.2} />
            </button>
          </div>

          {/* Image 1 horizontal hairline divider row */}
          <div className="hv-hero-anim flex flex-col gap-4 border-t border-white/25 pt-5 sm:flex-row sm:items-center sm:justify-between">
            <p
              className="max-w-xl text-sm sm:text-[15px] leading-relaxed text-[#e0e8e6]"
              style={{ textShadow: '0 2px 14px rgba(0,0,0,0.55)' }}
            >
              Real-time Himalayan avalanche forecasting, Horn 3×3 terrain analysis, signed TreeSHAP explanations, and SWE-bounded snowmelt monitoring.
            </p>

            <div className="flex flex-wrap items-center gap-2.5 flex-shrink-0">
              <button
                type="button"
                onClick={() => onNavigate('map')}
                className="hv-pill-white inline-flex items-center gap-1.5 rounded-full px-5 py-2.5 text-xs font-semibold cursor-pointer"
              >
                Open Command Map
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('simulator')}
                className="hv-pill-dark inline-flex items-center gap-1.5 rounded-full px-4 py-2.5 text-xs font-medium cursor-pointer"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                What-If Lab
              </button>
              <button
                type="button"
                onClick={() => onNavigate('model')}
                className="hv-pill-dark inline-flex items-center gap-1.5 rounded-full px-4 py-2.5 text-xs font-medium cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                Model Card
              </button>
            </div>
          </div>

          {/* Crisp minimal telemetry strip */}
          <div
            className="hv-hero-anim grid grid-cols-2 gap-x-6 gap-y-4 border-t border-white/20 pt-5 sm:grid-cols-4"
            style={{ textShadow: '0 1px 12px rgba(0,0,0,0.65)' }}
          >
            <div>
              <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#b4c3bf]">
                Sectors Live
              </div>
              <div className="mt-1 font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-[#f8faf9]">
                {villages.length || '—'}
              </div>
              <div className="text-[11px] text-[#cdd8d5]">Himalayan corridors</div>
            </div>

            <div>
              <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#b4c3bf]">
                EAWS 3+ Alerts
              </div>
              <div
                className="mt-1 font-mono text-2xl sm:text-3xl font-semibold tabular-nums"
                style={{ color: alertCount > 0 ? '#3B82F6' : '#F4F7FB' }}
              >
                {villages.length ? alertCount : '—'}
              </div>
              <div className="truncate text-[11px] text-[#cdd8d5]">
                {highest ? `Peak: ${highest.name}` : 'Syncing feed'}
              </div>
            </div>

            <div>
              <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#b4c3bf]">
                OOF ROC-AUC
              </div>
              <div className="mt-1 font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-[#f8faf9]">
                {cvAuc != null ? cvAuc.toFixed(3) : '—'}
              </div>
              <div className="text-[11px] text-[#cdd8d5]">Leave-season-out CV</div>
            </div>

            <div>
              <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#b4c3bf]">
                Verified Positives
              </div>
              <div className="mt-1 font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-[#f8faf9]">
                {totalPos != null ? totalPos : '—'}
              </div>
              <div className="text-[11px] text-[#cdd8d5]">HiAVALDB events</div>
            </div>
          </div>
        </div>
      </section>

      {/* BELOW THE FOLD — Image 2 Matte Obsidian Operational Cards */}
      <section className="space-y-5">
        <div className="flex flex-col gap-2 border-b border-white/[0.08] pb-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] hv-dim">
              Pipeline Architecture
            </p>
            <h2 className="mt-1 font-display text-2xl sm:text-4xl font-semibold tracking-tight hv-ink">
              Engineered for scientific honesty
            </h2>
          </div>
          <p className="max-w-md text-xs sm:text-sm hv-muted">
            Zero fabricated defaults, exact SI parity from API to TreeSHAP, and physically bounded snowmelt runoff.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {CAPABILITIES.map(({ icon: Icon, title, desc }) => (
            <div key={title} className="hv-reveal hv-card hv-card-hover p-5 space-y-3">
              <div className="hv-subtle inline-flex h-10 w-10 items-center justify-center rounded-xl text-[#3B82F6]">
                <Icon className="w-5 h-5" />
              </div>
              <h3 className="font-display text-lg font-semibold hv-ink">{title}</h3>
              <p className="text-xs leading-relaxed hv-muted">{desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* LIVE 10-SECOND TELEMETRY STREAM */}
      <section className="hv-reveal">
        <LiveFeedGraph sectorId={villages[0]?.id || null} compact />
      </section>

      {/* LIVE CORRIDOR SNAPSHOT with Image 2 thin ring gauges */}
      {villages.length > 0 && (
        <section className="space-y-5">
          <div className="flex items-end justify-between border-b border-white/[0.08] pb-4">
            <div>
              <p className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.16em] hv-dim">
                <Activity className="w-3 h-3 text-[#3B82F6]" /> Live Telemetry
              </p>
              <h2 className="mt-1 font-display text-2xl sm:text-3xl font-semibold tracking-tight hv-ink">
                Current corridor conditions
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('matrix')}
              className="hv-pill-dark inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-medium cursor-pointer"
            >
              All {villages.length} sectors <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
            {villages.slice(0, 5).map((v) => {
              const lvl = v.avalancheRisk?.eawsLevel ?? 1;
              const score = Number(v.avalancheRisk?.score ?? 0);
              const meta = getEawsMeta(lvl);
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => {
                    onSelectSector(v.id);
                    onNavigate('map');
                  }}
                  className="hv-reveal hv-card hv-card-hover p-4 text-left space-y-3 cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate font-display text-[15px] font-semibold hv-ink">
                        {v.name}
                      </div>
                      <div className="truncate text-[11px] hv-dim">{v.region}</div>
                    </div>
                    <MiniRing value={score} color={meta.color} />
                  </div>
                  <div className="flex items-baseline justify-between border-t border-white/[0.06] pt-2.5 font-mono">
                    <div>
                      <span className="text-lg font-semibold tabular-nums hv-ink">
                        {score.toFixed(0)}
                      </span>
                      <span className="text-[11px] hv-dim"> /100</span>
                    </div>
                    <span
                      className="text-[10px] font-semibold uppercase tracking-wide"
                      style={{ color: meta.color }}
                    >
                      L{meta.level} {meta.label}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[10px] font-mono hv-muted">
                    <span>Pack {v.weather?.snow_depth_cm ?? 0} cm</span>
                    <span>{v.slopeAngle}°</span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* EAWS 5-LEVEL SCALE */}
      <section className="hv-reveal hv-panel p-6 sm:p-7 space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] hv-dim">
              Standardized Scale
            </p>
            <h2 className="mt-1 font-display text-2xl font-semibold tracking-tight hv-ink">
              EAWS 5-Level Danger Ratings
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('safety')}
            className="hv-pill-dark inline-flex items-center gap-2 self-start rounded-full px-4 py-2 text-xs font-medium cursor-pointer sm:self-auto"
          >
            <BookOpen className="w-3.5 h-3.5" />
            Field Safety &amp; Helplines
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {EAWS_SCALE.map((t) => (
            <div key={t.level} className="hv-card p-4 space-y-2">
              <div className="flex items-center gap-2">
                <span
                  className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full font-mono text-[11px] font-bold"
                  style={{
                    backgroundColor: t.color,
                    color: t.level === 5 ? '#05070B' : '#F4F7FB',
                    boxShadow: t.level >= 3 ? `0 0 12px ${t.color}` : 'none',
                  }}
                >
                  {t.level}
                </span>
                <span className="font-display text-sm font-semibold hv-ink">{t.label}</span>
              </div>
              <p className="text-[11px] leading-relaxed hv-muted">{t.brief}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
