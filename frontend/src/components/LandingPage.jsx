import React, { useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import {
  ArrowRight,
  Compass,
  Sliders,
  ShieldCheck,
  CloudSnow,
  Mountain,
  Brain,
  Droplets,
  AlertTriangle,
  Activity,
} from 'lucide-react';
import { EAWS_SCALE, getEawsMeta } from '../services/riskService';

gsap.registerPlugin(useGSAP, ScrollTrigger);

const PIPELINE_STEPS = [
  {
    num: '01',
    icon: CloudSnow,
    title: '7-Day Rolling SI Telemetry',
    desc: 'Fuses live Open-Meteo Forecast data in exact ERA5-Land SI units (wind m/s, snow cm, rain mm) with lapse-rate and hypsometric pressure corrections.',
    accent: '#c18c5d',
  },
  {
    num: '02',
    icon: Mountain,
    title: 'Horn 3×3 Terrain Geometry',
    desc: 'Computes real slope, aspect bearing, curvature, and leeward wind-loading directly from a 9-point Copernicus DEM GLO-90 central-difference kernel.',
    accent: '#5d7052',
  },
  {
    num: '03',
    icon: Brain,
    title: 'Calibrated XGBoost v2',
    desc: 'Trained on exact-date HiAVALDB snow avalanches and same-coordinate snow-covered hard negatives with OOF isotonic calibration and Leave-Season-Out CV.',
    accent: '#a85448',
  },
  {
    num: '04',
    icon: Droplets,
    title: 'TreeSHAP & SWE Runoff',
    desc: 'Surfaces unmodified signed SHAP log-odds contributions alongside a physically bounded snowmelt/GLOF runoff engine that never cries wolf on dry days.',
    accent: '#855435',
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

      mm.add(
        {
          motion: '(prefers-reduced-motion: no-preference)',
          reduced: '(prefers-reduced-motion: reduce)',
        },
        (context) => {
          const { reduced } = context.conditions;
          if (reduced) return;

          // Hero entrance timeline (scoped, transform + autoAlpha only)
          const heroTl = gsap.timeline({ defaults: { ease: 'power3.out' } });
          heroTl
            .from('.hv-hero-eyebrow', { y: 18, autoAlpha: 0, duration: 0.6 })
            .from('.hv-hero-title', { y: 30, autoAlpha: 0, duration: 0.85 }, '-=0.35')
            .from('.hv-hero-sub', { y: 20, autoAlpha: 0, duration: 0.65 }, '-=0.45')
            .from('.hv-hero-cta', { y: 16, autoAlpha: 0, duration: 0.5, stagger: 0.08 }, '-=0.35')
            .from('.hv-stat-card', { y: 24, autoAlpha: 0, duration: 0.55, stagger: 0.08 }, '-=0.25');

          // Scroll-linked Himalayan ridge parallax (scrub only, no toggleActions!)
          gsap.to('.hv-ridge-back', {
            yPercent: 18,
            ease: 'none',
            scrollTrigger: {
              trigger: '.hv-hero',
              start: 'top top',
              end: 'bottom top',
              scrub: 1,
            },
          });
          gsap.to('.hv-ridge-mid', {
            yPercent: 10,
            ease: 'none',
            scrollTrigger: {
              trigger: '.hv-hero',
              start: 'top top',
              end: 'bottom top',
              scrub: 1,
            },
          });

          // Scroll-revealed pipeline & sector cards via ScrollTrigger.batch
          gsap.set('.hv-reveal-card', { y: 28, autoAlpha: 0 });
          ScrollTrigger.batch('.hv-reveal-card', {
            start: 'top 86%',
            once: true,
            onEnter: (batch) =>
              gsap.to(batch, {
                y: 0,
                autoAlpha: 1,
                duration: 0.65,
                ease: 'power2.out',
                stagger: 0.08,
                overwrite: true,
              }),
          });
        }
      );

      return () => mm.revert();
    },
    { scope: rootRef }
  );

  const alertCount = villages.filter(
    (v) => (v.avalancheRisk?.eawsLevel ?? 1) >= 3 || v.floodRisk?.level === 'High'
  ).length;
  const highestSector = [...villages].sort(
    (a, b) => (b.avalancheRisk?.score ?? 0) - (a.avalancheRisk?.score ?? 0)
  )[0];
  const cvAuc = modelCard?.cv_benchmark_group_kfold?.xgboost_v2?.oof_roc_auc;
  const totalPos = modelCard?.dataset_summary?.total_positives;
  const mlOnline = Boolean(modelStatus?.connected && modelStatus?.modelLoaded);

  return (
    <div ref={rootRef} className="space-y-12 pb-8">
      {/* FULL-BLEED EDITORIAL HERO */}
      <section className="hv-hero relative overflow-hidden rounded-3xl text-white shadow-2xl border border-earth-800/80 min-h-[500px] sm:min-h-[560px] flex flex-col justify-between">
        {/* Subtle Topographic Contour Overlay */}
        <svg
          className="absolute inset-0 w-full h-full opacity-[0.09] pointer-events-none"
          viewBox="0 0 1200 600"
          preserveAspectRatio="xMidYMid slice"
          aria-hidden="true"
        >
          <path d="M-50,480 Q250,360 520,420 T1250,340" fill="none" stroke="#deb898" strokeWidth="1.5" />
          <path d="M-50,420 Q280,290 560,360 T1250,270" fill="none" stroke="#deb898" strokeWidth="1.2" />
          <path d="M-50,350 Q310,210 600,290 T1250,200" fill="none" stroke="#deb898" strokeWidth="1" />
          <path d="M-50,270 Q340,140 650,210 T1250,130" fill="none" stroke="#deb898" strokeWidth="0.9" />
          <circle cx="960" cy="140" r="110" fill="none" stroke="#deb898" strokeWidth="0.8" />
          <circle cx="960" cy="140" r="165" fill="none" stroke="#deb898" strokeWidth="0.6" />
        </svg>

        {/* Animated Layered Himalayan Ridge Silhouettes */}
        <svg
          className="hv-ridge-back absolute bottom-0 left-0 w-full h-56 sm:h-72 pointer-events-none"
          viewBox="0 0 1440 320"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path
            d="M0,250 L140,175 L250,210 L420,95 L560,185 L720,60 L880,170 L1060,85 L1210,165 L1340,120 L1440,190 L1440,320 L0,320 Z"
            fill="rgba(193, 140, 93, 0.14)"
          />
        </svg>
        <svg
          className="hv-ridge-mid absolute bottom-0 left-0 w-full h-44 sm:h-56 pointer-events-none"
          viewBox="0 0 1440 260"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path
            d="M0,200 L180,130 L340,180 L540,95 L700,160 L890,105 L1080,175 L1260,115 L1440,175 L1440,260 L0,260 Z"
            fill="rgba(93, 112, 82, 0.22)"
          />
        </svg>
        <svg
          className="absolute bottom-0 left-0 w-full h-24 sm:h-32 pointer-events-none"
          viewBox="0 0 1440 160"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path
            d="M0,110 L220,75 L460,115 L710,60 L960,112 L1200,72 L1440,108 L1440,160 L0,160 Z"
            fill="#14110d"
          />
        </svg>

        {/* Hero Copy */}
        <div className="relative z-10 px-6 sm:px-10 lg:px-14 pt-12 sm:pt-16 pb-6 max-w-4xl space-y-5">
          <div className="hv-hero-eyebrow inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-semibold tracking-wider uppercase border border-terracotta-400/40 bg-earth-950/70 backdrop-blur-sm" style={{ color: '#ebd4bf' }}>
            <span
              className="w-2 h-2 rounded-full animate-pulse"
              style={{ backgroundColor: mlOnline ? '#a6c29b' : '#deb898' }}
            />
            {mlOnline ? 'Live Open-Meteo + XGBoost v2 Online' : 'Live Open-Meteo + Physics Engine'}
          </div>

          <h1 className="hv-hero-title font-display text-4xl sm:text-6xl lg:text-7xl font-semibold tracking-tight leading-[1.04]" style={{ color: '#faf8f5' }}>
            Read the mountain <em className="italic" style={{ color: '#deb898' }}>before</em> it moves.
          </h1>

          <p className="hv-hero-sub text-sm sm:text-lg leading-relaxed max-w-2xl" style={{ color: '#e7e0d3' }}>
            HimVigil combines 7-day rolling Himalayan weather telemetry, Horn 3×3 Copernicus DEM terrain geometry, calibrated machine learning, and signed TreeSHAP explainability to track avalanche and snowmelt hazards across critical mountain corridors.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              onClick={() => onNavigate('map')}
              className="hv-hero-cta inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-bold shadow-lg transition hover:scale-[1.02] cursor-pointer"
              style={{ backgroundColor: '#c18c5d', color: '#ffffff' }}
            >
              <Compass className="w-4 h-4" />
              <span>Open Live Risk Map</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              onClick={() => onNavigate('simulator')}
              className="hv-hero-cta inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold border transition cursor-pointer"
              style={{ backgroundColor: 'rgba(20, 18, 15, 0.72)', borderColor: '#665546', color: '#faf8f5' }}
            >
              <Sliders className="w-4 h-4" />
              <span>What-If Simulator</span>
            </button>
            <button
              onClick={() => onNavigate('model')}
              className="hv-hero-cta inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold border transition cursor-pointer"
              style={{ backgroundColor: 'transparent', borderColor: '#4a3f34', color: '#e7e0d3' }}
            >
              <ShieldCheck className="w-4 h-4" />
              <span>Model Transparency</span>
            </button>
          </div>
        </div>

        {/* Live KPI Ribbon anchored at bottom of hero */}
        <div className="relative z-10 px-6 sm:px-10 lg:px-14 pb-8 pt-6 grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="hv-stat-card rounded-2xl p-4 backdrop-blur-md border" style={{ backgroundColor: 'rgba(20, 18, 15, 0.82)', borderColor: '#3f362c' }}>
            <div className="text-[11px] uppercase tracking-wider font-semibold" style={{ color: '#c2b098' }}>
              Monitored Sectors
            </div>
            <div className="text-2xl sm:text-3xl font-mono font-bold mt-1" style={{ color: '#faf8f5' }}>
              {villages.length || '—'}
            </div>
            <div className="text-[11px] mt-0.5" style={{ color: '#a6c29b' }}>
              Live Open-Meteo feeds
            </div>
          </div>

          <div className="hv-stat-card rounded-2xl p-4 backdrop-blur-md border" style={{ backgroundColor: 'rgba(20, 18, 15, 0.82)', borderColor: '#3f362c' }}>
            <div className="text-[11px] uppercase tracking-wider font-semibold" style={{ color: '#c2b098' }}>
              Active EAWS 3+
            </div>
            <div className="text-2xl sm:text-3xl font-mono font-bold mt-1" style={{ color: alertCount > 0 ? '#e3afa7' : '#a6c29b' }}>
              {villages.length ? alertCount : '—'}
            </div>
            <div className="text-[11px] mt-0.5 truncate" style={{ color: '#d6cbb8' }}>
              {highestSector ? `Peak: ${highestSector.name} (${highestSector.avalancheRisk?.score})` : 'Awaiting feed'}
            </div>
          </div>

          <div className="hv-stat-card rounded-2xl p-4 backdrop-blur-md border" style={{ backgroundColor: 'rgba(20, 18, 15, 0.82)', borderColor: '#3f362c' }}>
            <div className="text-[11px] uppercase tracking-wider font-semibold" style={{ color: '#c2b098' }}>
              CV OOF ROC-AUC
            </div>
            <div className="text-2xl sm:text-3xl font-mono font-bold mt-1" style={{ color: '#faf8f5' }}>
              {cvAuc != null ? cvAuc.toFixed(3) : '—'}
            </div>
            <div className="text-[11px] mt-0.5" style={{ color: '#d6cbb8' }}>
              Leave-season-out CV
            </div>
          </div>

          <div className="hv-stat-card rounded-2xl p-4 backdrop-blur-md border" style={{ backgroundColor: 'rgba(20, 18, 15, 0.82)', borderColor: '#3f362c' }}>
            <div className="text-[11px] uppercase tracking-wider font-semibold" style={{ color: '#c2b098' }}>
              Training Positives
            </div>
            <div className="text-2xl sm:text-3xl font-mono font-bold mt-1" style={{ color: '#faf8f5' }}>
              {totalPos != null ? totalPos : '—'}
            </div>
            <div className="text-[11px] mt-0.5" style={{ color: '#d6cbb8' }}>
              Exact-date HiAVALDB
            </div>
          </div>
        </div>
      </section>

      {/* HOW IT WORKS — ScrollTrigger Batch Cards */}
      <section className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 px-1">
          <div>
            <span className="text-xs font-bold uppercase tracking-[0.16em]" style={{ color: '#a56f43' }}>
              Scientific Architecture
            </span>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-earth-900 mt-1">
              Built for honest mountain telemetry
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-earth-700 max-w-md leading-relaxed">
            Zero fabricated defaults, zero unit mismatches, and zero fake Shapley bars — every prediction is physically grounded and auditable.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {PIPELINE_STEPS.map((s) => {
            const Icon = s.icon;
            return (
              <div
                key={s.num}
                className="hv-reveal-card bg-white rounded-2xl border border-earth-200 p-5 shadow-sm hover:shadow-md transition-shadow flex flex-col gap-3"
              >
                <div className="flex items-center justify-between">
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center text-white shadow-sm"
                    style={{ backgroundColor: s.accent }}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <span className="font-mono text-xs font-bold text-earth-400">{s.num}</span>
                </div>
                <h3 className="font-heading text-base font-bold text-earth-900">{s.title}</h3>
                <p className="text-xs text-earth-700 leading-relaxed">{s.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* LIVE SECTOR SNAPSHOT */}
      {villages.length > 0 && (
        <section className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 px-1">
            <div>
              <span className="text-xs font-bold uppercase tracking-[0.16em] inline-flex items-center gap-1.5" style={{ color: '#a56f43' }}>
                <Activity className="w-3.5 h-3.5" /> Live Snapshot
              </span>
              <h2 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-earth-900 mt-1">
                Monitored Himalayan corridors
              </h2>
            </div>
            <button
              onClick={() => onNavigate('matrix')}
              className="inline-flex items-center gap-1.5 text-sm font-bold cursor-pointer self-start sm:self-auto"
              style={{ color: '#855435' }}
            >
              <span>View full matrix</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
            {villages.slice(0, 5).map((v) => {
              const meta = getEawsMeta(v.avalancheRisk?.eawsLevel ?? 1);
              return (
                <button
                  key={v.id}
                  onClick={() => {
                    onSelectSector(v.id);
                    onNavigate('map');
                  }}
                  className="hv-reveal-card text-left bg-white rounded-2xl border border-earth-200 p-4 shadow-sm hover:border-terracotta-400 hover:shadow-md transition-all cursor-pointer flex flex-col justify-between gap-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-heading text-sm font-bold text-earth-900 truncate">
                        {v.name}
                      </div>
                      <div className="text-[11px] text-earth-600 truncate">{v.region}</div>
                    </div>
                    <span
                      className="w-7 h-7 rounded-full font-mono text-xs font-bold text-white flex items-center justify-center flex-shrink-0"
                      style={{ backgroundColor: meta.color }}
                    >
                      {meta.level}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5 font-mono text-[11px] text-earth-800">
                    <div className="bg-earth-50 rounded-lg px-2 py-1 border border-earth-100">
                      <span className="text-[9px] text-earth-500 block font-sans">Score</span>
                      <b style={{ color: meta.color }}>{Number(v.avalancheRisk?.score ?? 0).toFixed(1)}</b>
                    </div>
                    <div className="bg-earth-50 rounded-lg px-2 py-1 border border-earth-100">
                      <span className="text-[9px] text-earth-500 block font-sans">Pack</span>
                      <b>{v.weather?.snow_depth_cm ?? 0} cm</b>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* EAWS 5-LEVEL SCALE + SAFETY CTA */}
      <section className="hv-reveal-card bg-earth-50 rounded-3xl border border-earth-200 p-6 sm:p-8 space-y-5 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <span className="text-xs font-bold uppercase tracking-[0.16em]" style={{ color: '#a56f43' }}>
              International Standard
            </span>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-earth-900 mt-0.5">
              EAWS 5-Level Avalanche Danger Scale
            </h2>
          </div>
          <button
            onClick={() => onNavigate('safety')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold cursor-pointer self-start md:self-auto"
            style={{ backgroundColor: '#26221c', color: '#faf8f5' }}
          >
            <AlertTriangle className="w-4 h-4" style={{ color: '#deb898' }} />
            <span>Field Safety & Helplines</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {EAWS_SCALE.map((t) => (
            <div
              key={t.level}
              className="rounded-2xl p-4 border bg-white space-y-2"
              style={{ borderColor: t.border }}
            >
              <div className="flex items-center gap-2">
                <span
                  className="w-7 h-7 rounded-full font-mono text-sm font-bold text-white flex items-center justify-center flex-shrink-0"
                  style={{ backgroundColor: t.color }}
                >
                  {t.level}
                </span>
                <span className="font-heading text-sm font-bold" style={{ color: t.text }}>
                  {t.label}
                </span>
              </div>
              <p className="text-xs text-earth-700 leading-relaxed">{t.brief}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
