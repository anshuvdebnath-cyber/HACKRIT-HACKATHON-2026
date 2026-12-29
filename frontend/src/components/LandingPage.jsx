import React, { useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import {
  ArrowRight,
  Compass,
  SlidersHorizontal,
  ShieldCheck,
  CloudSnow,
  Mountain,
  Brain,
  Droplets,
  BookOpen,
  Activity,
  Sparkles,
} from 'lucide-react';
import { EAWS_SCALE, getEawsMeta } from '../services/riskService';

gsap.registerPlugin(useGSAP, ScrollTrigger);

const FEATURES = [
  {
    icon: CloudSnow,
    title: '7-Day Rolling SI Telemetry',
    desc: 'Open-Meteo live weather in exact ERA5-Land SI units (m/s wind, cm snow, mm rain) with lapse-rate & hypsometric elevation correction.',
  },
  {
    icon: Mountain,
    title: 'Horn 3×3 DEM Terrain',
    desc: 'Central-difference 9-point kernel on Copernicus DEM GLO-90 deriving true slope, aspect bearing, curvature & leeward wind-loading.',
  },
  {
    icon: Brain,
    title: 'Calibrated XGBoost v2',
    desc: 'Trained on exact-date HiAVALDB snow avalanches & same-coordinate snow-covered hard negatives with Leave-Season-Out CV & isotonic calibration.',
  },
  {
    icon: Droplets,
    title: 'Signed TreeSHAP & SWE Runoff',
    desc: 'Unmodified pred_contribs log-odds explanations paired with a degree-day snowmelt/GLOF engine bounded by real snowpack water equivalent.',
  },
];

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
        tl.from('.outpost-hero-el', {
          y: 26,
          autoAlpha: 0,
          duration: 0.75,
          stagger: 0.08,
        });

        gsap.set('.outpost-reveal', { y: 26, autoAlpha: 0 });
        ScrollTrigger.batch('.outpost-reveal', {
          start: 'top 88%',
          once: true,
          onEnter: (batch) =>
            gsap.to(batch, {
              y: 0,
              autoAlpha: 1,
              duration: 0.65,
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
    <div ref={rootRef} className="space-y-8 pb-8">
      {/* CENTERED FROSTED GLASS HERO (exact OUTPOST-HACKATHON rhythm) */}
      <section className="glass-box px-6 py-12 text-center sm:px-14 sm:py-16 lg:py-20">
        <div className="outpost-hero-el glass-subtle mx-auto mb-5 inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-medium">
          <Sparkles className="w-3.5 h-3.5" />
          <span>
            {mlOnline
              ? 'Live Open-Meteo + Calibrated XGBoost v2 Online'
              : 'Live Open-Meteo + Physics Engine Active'}
          </span>
        </div>

        <h1 className="outpost-hero-el font-display mx-auto max-w-4xl text-4xl font-normal tracking-tight sm:text-6xl lg:text-[64px] ink-primary">
          Read the Himalayas before the snowpack moves.
        </h1>

        <p className="outpost-hero-el mx-auto mt-5 max-w-2xl text-sm sm:text-lg leading-relaxed ink-muted opacity-90">
          Real-time avalanche danger ratings, 7-day rolling meteorological forcing, Horn 3×3 DEM terrain geometry, signed TreeSHAP attributions, and SWE-bounded snowmelt monitoring in one refractive workspace.
        </p>

        <div className="outpost-hero-el mt-8 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate('map')}
            className="btn-accent inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-medium cursor-pointer"
          >
            <Compass className="w-4 h-4" />
            Open Risk Map
            <ArrowRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onNavigate('simulator')}
            className="glass-subtle inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-medium cursor-pointer hover:scale-[1.02]"
          >
            <SlidersHorizontal className="w-4 h-4" />
            What-If Simulator
          </button>
          <button
            type="button"
            onClick={() => onNavigate('model')}
            className="glass-subtle inline-flex items-center gap-2 rounded-full px-5 py-3 text-sm font-medium cursor-pointer hover:scale-[1.02]"
          >
            <ShieldCheck className="w-4 h-4" />
            Model Card
          </button>
        </div>

        {/* Live Telemetry Pill Metrics */}
        <div className="outpost-hero-el mx-auto mt-10 grid max-w-4xl grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="glass-subtle rounded-2xl p-4 text-left">
            <div className="text-[11px] font-medium uppercase tracking-wider ink-muted opacity-75">
              Monitored
            </div>
            <div className="mt-1 font-mono text-2xl font-semibold ink-primary">
              {villages.length || '—'}
            </div>
            <div className="text-[11px] ink-muted opacity-80">Himalayan sectors</div>
          </div>

          <div className="glass-subtle rounded-2xl p-4 text-left">
            <div className="text-[11px] font-medium uppercase tracking-wider ink-muted opacity-75">
              EAWS 3+ Alerts
            </div>
            <div className="mt-1 font-mono text-2xl font-semibold ink-primary">
              {villages.length ? alertCount : '—'}
            </div>
            <div className="truncate text-[11px] ink-muted opacity-80">
              {highest ? `Peak: ${highest.name}` : 'Syncing feed'}
            </div>
          </div>

          <div className="glass-subtle rounded-2xl p-4 text-left">
            <div className="text-[11px] font-medium uppercase tracking-wider ink-muted opacity-75">
              OOF ROC-AUC
            </div>
            <div className="mt-1 font-mono text-2xl font-semibold ink-primary">
              {cvAuc != null ? cvAuc.toFixed(3) : '—'}
            </div>
            <div className="text-[11px] ink-muted opacity-80">Season-group CV</div>
          </div>

          <div className="glass-subtle rounded-2xl p-4 text-left">
            <div className="text-[11px] font-medium uppercase tracking-wider ink-muted opacity-75">
              Verified Events
            </div>
            <div className="mt-1 font-mono text-2xl font-semibold ink-primary">
              {totalPos != null ? totalPos : '—'}
            </div>
            <div className="text-[11px] ink-muted opacity-80">HiAVALDB positives</div>
          </div>
        </div>
      </section>

      {/* CORE CAPABILITIES GRID */}
      <section className="space-y-4">
        <div className="flex flex-col gap-1 px-1 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-medium uppercase tracking-widest ink-muted opacity-75">
              Architecture
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-normal ink-primary">
              Engineered for scientific honesty
            </h2>
          </div>
          <p className="text-xs sm:text-sm ink-muted opacity-85 max-w-md">
            Exact SI unit parity, hard negative sampling, and physically bounded runoff — zero fabricated defaults.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map(({ icon: Icon, title, desc }) => (
            <div key={title} className="outpost-reveal glass-box p-5 space-y-3 hover:-translate-y-0.5">
              <div className="glass-subtle inline-flex h-10 w-10 items-center justify-center rounded-2xl">
                <Icon className="w-5 h-5" />
              </div>
              <h3 className="font-display text-lg font-medium ink-primary">{title}</h3>
              <p className="text-xs sm:text-[13px] leading-relaxed ink-muted opacity-85">{desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* LIVE CORRIDOR SNAPSHOT */}
      {villages.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-end justify-between px-1">
            <div>
              <p className="inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-widest ink-muted opacity-75">
                <Activity className="w-3.5 h-3.5" /> Live Telemetry
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-normal ink-primary">
                Current corridor conditions
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('matrix')}
              className="inline-flex items-center gap-1 text-xs sm:text-sm font-medium ink-primary hover:opacity-75 cursor-pointer"
            >
              All sectors <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
            {villages.slice(0, 5).map((v) => {
              const meta = getEawsMeta(v.avalancheRisk?.eawsLevel ?? 1);
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => {
                    onSelectSector(v.id);
                    onNavigate('map');
                  }}
                  className="outpost-reveal glass-box p-4 text-left space-y-3 cursor-pointer hover:-translate-y-0.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate font-display text-base font-medium ink-primary">
                        {v.name}
                      </div>
                      <div className="truncate text-[11px] ink-muted opacity-80">{v.region}</div>
                    </div>
                    <span
                      className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full font-mono text-xs font-bold text-white"
                      style={{ backgroundColor: meta.color }}
                    >
                      {meta.level}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 font-mono text-[11px]">
                    <div className="glass-subtle rounded-xl px-2.5 py-1.5">
                      <span className="block font-sans text-[10px] ink-muted opacity-75">Index</span>
                      <b>{Number(v.avalancheRisk?.score ?? 0).toFixed(1)}</b>
                    </div>
                    <div className="glass-subtle rounded-xl px-2.5 py-1.5">
                      <span className="block font-sans text-[10px] ink-muted opacity-75">Pack</span>
                      <b>{v.weather?.snow_depth_cm ?? 0} cm</b>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* EAWS 5-LEVEL SCALE */}
      <section className="outpost-reveal glass-box p-6 sm:p-8 space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-medium uppercase tracking-widest ink-muted opacity-75">
              Standardized Scale
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-normal ink-primary">
              EAWS 5-Level Danger Ratings
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('safety')}
            className="glass-subtle inline-flex items-center gap-2 self-start rounded-full px-4 py-2 text-xs font-medium cursor-pointer hover:scale-[1.02] sm:self-auto"
          >
            <BookOpen className="w-3.5 h-3.5" />
            Field Safety & Helplines
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {EAWS_SCALE.map((t) => (
            <div key={t.level} className="glass-subtle rounded-2xl p-4 space-y-2">
              <div className="flex items-center gap-2">
                <span
                  className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full font-mono text-xs font-bold text-white"
                  style={{ backgroundColor: t.color }}
                >
                  {t.level}
                </span>
                <span className="font-display text-base font-medium ink-primary">{t.label}</span>
              </div>
              <p className="text-xs leading-relaxed ink-muted opacity-85">{t.brief}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
