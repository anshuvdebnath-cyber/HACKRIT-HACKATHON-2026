import React, { useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import {
  ArrowUpRight,
  CloudSnow,
  Mountain,
  Brain,
  ShieldAlert,
  ChevronRight,
  BookOpen,
} from 'lucide-react';
import { EAWS_SCALE } from '../services/riskService';
import { AnimatedNumber, AnimatedWord } from './SmoothValue';

gsap.registerPlugin(useGSAP, ScrollTrigger);

const PIPELINE_STAGES = [
  {
    id: 'weather',
    step: '01',
    icon: CloudSnow,
    title: 'Weather Forcing',
    accent: '#3B82F6',
    summary: 'Rolling 7-day meteorological history adjusted for exact elevation.',
    inputs: ['Temperature & Dewpoint', 'Snowfall (24h / 72h / 7d)', 'Wind Speed & Direction', 'Rainfall & Pressure'],
    output: 'Lapse-corrected SI atmospheric state',
  },
  {
    id: 'terrain',
    step: '02',
    icon: Mountain,
    title: 'Terrain Geometry',
    accent: '#60A5FA',
    summary: '3×3 digital elevation analysis captures true slope steepness & wind loading.',
    inputs: ['9-Point DEM Grid', 'Horn Slope Angle (°)', 'Aspect Bearing', 'Curvature & Relief'],
    output: 'Physical terrain multiplier & leeward index',
  },
  {
    id: 'model',
    step: '03',
    icon: Brain,
    title: 'Hazard Inference',
    accent: '#F4F7FB',
    summary: 'Calibrated gradient-boosted classifier trained on verified historical avalanches.',
    inputs: ['25 Atmospheric Features', 'Hard Snow-Covered Negatives', 'Isotonic Calibration', 'Physical Zero Guards'],
    output: 'Calibrated release probability & EAWS 1–5',
  },
  {
    id: 'explain',
    step: '04',
    icon: ShieldAlert,
    title: 'Explain & Alert',
    accent: '#EF4444',
    summary: 'Actionable driver breakdown paired with snowmelt runoff and dispatch bulletins.',
    inputs: ['Signed TreeSHAP Drivers', 'Active Slab Problem Tags', 'SWE-Bounded Snowmelt', 'Verified Zone Check'],
    output: 'Transparent sector danger bulletin',
  },
];

export default function LandingPage({ modelCard = null, onNavigate }) {
  const rootRef = useRef(null);
  const [activeStageIdx, setActiveStageIdx] = useState(0);
  const [activeEawsIdx, setActiveEawsIdx] = useState(2); // Start on Level 3 Considerable
  const stageDetailRef = useRef(null);
  const eawsDetailRef = useRef(null);

  const stage = PIPELINE_STAGES[activeStageIdx];
  const eaws = EAWS_SCALE[activeEawsIdx];
  const eawsBarPct = (eaws.level / 5) * 100;

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
        tl.from('.hv-hero-anim', {
          y: 34,
          autoAlpha: 0,
          duration: 0.85,
          stagger: 0.1,
        });

        gsap.set('.hv-reveal', { y: 28, autoAlpha: 0 });
        ScrollTrigger.batch('.hv-reveal', {
          start: 'top 86%',
          once: true,
          onEnter: (batch) =>
            gsap.to(batch, {
              y: 0,
              autoAlpha: 1,
              duration: 0.72,
              ease: 'power3.out',
              stagger: 0.08,
              overwrite: true,
            }),
        });
      });
      return () => mm.revert();
    },
    { scope: rootRef }
  );

  // Fluid stage panel transition on selection
  useGSAP(
    () => {
      if (!stageDetailRef.current) return;
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.fromTo(
          stageDetailRef.current,
          { y: 12, autoAlpha: 0 },
          { y: 0, autoAlpha: 1, duration: 0.42, ease: 'power3.out', overwrite: true }
        );
      });
      return () => mm.revert();
    },
    { scope: rootRef, dependencies: [activeStageIdx] }
  );

  // Fluid EAWS panel transition on selection
  useGSAP(
    () => {
      if (!eawsDetailRef.current) return;
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.fromTo(
          eawsDetailRef.current,
          { y: 10, autoAlpha: 0 },
          { y: 0, autoAlpha: 1, duration: 0.4, ease: 'power3.out', overwrite: true }
        );
      });
      return () => mm.revert();
    },
    { scope: rootRef, dependencies: [activeEawsIdx] }
  );

  const cvAuc = modelCard?.test_metrics_multiclass?.roc_auc_l3_plus;
  const totalPos = modelCard?.dataset_summary?.total_rows;

  return (
    <div ref={rootRef} className="space-y-12 pb-10 sm:space-y-20 sm:pb-14">
      {/* MINIMAL EDITORIAL HERO */}
      <section className="flex min-h-[calc(100svh-88px)] flex-col justify-end pb-6 pt-10 sm:min-h-[calc(100dvh-110px)] sm:pb-12 sm:pt-16">
        <div className="space-y-4 sm:space-y-6">
          <div className="hv-hero-anim flex flex-wrap items-center gap-3 sm:gap-7">
            <h1
              className="font-display text-[clamp(2.45rem,9.2vw,7.6rem)] font-bold tracking-[-0.045em] leading-[0.94] text-[#F4F7FB]"
              style={{ textShadow: '0 6px 36px rgba(5,7,11,0.5)' }}
            >
              Avalanche Watch
            </h1>
            <button
              type="button"
              onClick={() => onNavigate('map')}
              aria-label="Open Risk Map"
              title="Open Risk Map"
              className="group hv-pill-white inline-flex h-[clamp(3.1rem,6.6vw,5.6rem)] w-[clamp(3.1rem,6.6vw,5.6rem)] items-center justify-center rounded-full flex-shrink-0 cursor-pointer transition-transform duration-300 hover:scale-105"
            >
              <ArrowUpRight
                className="h-[46%] w-[46%] text-[#05070B] transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                strokeWidth={2.2}
              />
            </button>
          </div>

          <div className="hv-hero-anim border-t border-white/25 pt-4 sm:pt-5">
            <p
              className="text-sm sm:text-lg font-medium text-[#F4F7FB]/90"
              style={{ textShadow: '0 2px 14px rgba(5,7,11,0.55)' }}
            >
              Real-time Himalayan avalanche forecasting.
            </p>
          </div>
        </div>
      </section>

      {/* INTERACTIVE PIPELINE STRUCTURE DIAGRAM */}
      <section className="hv-reveal space-y-4 sm:space-y-6">
        <div>
          <h2 className="font-display text-2xl sm:text-4xl font-semibold tracking-tight hv-ink">
            Engineered for scientific honesty
          </h2>
        </div>

        <div className="hv-panel p-4 sm:p-8 space-y-5 sm:space-y-6">
          {/* Connected horizontal stepped flow nodes */}
          <div className="relative grid grid-cols-2 gap-2.5 sm:gap-3 md:grid-cols-4 md:gap-0">
            {/* Animated connecting rail behind desktop nodes */}
            <div className="hidden md:block absolute left-[12.5%] right-[12.5%] top-7 h-[2px] bg-white/10">
              <div
                className="h-full hv-color-smooth"
                style={{
                  width: `${(activeStageIdx / (PIPELINE_STAGES.length - 1)) * 100}%`,
                  background: `linear-gradient(90deg, #3B82F6, ${stage.accent})`,
                  boxShadow: `0 0 12px ${stage.accent}88`,
                  transition: 'width 0.6s cubic-bezier(0.22, 1, 0.36, 1), background 0.6s ease',
                }}
              />
            </div>

            {PIPELINE_STAGES.map((s, idx) => {
              const Icon = s.icon;
              const isActive = idx === activeStageIdx;
              const isPast = idx < activeStageIdx;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setActiveStageIdx(idx)}
                  className="group relative z-10 flex flex-col items-center text-center gap-3 p-2 cursor-pointer"
                >
                  <div
                    className="flex h-14 w-14 items-center justify-center rounded-full border hv-color-smooth"
                    style={{
                      backgroundColor: isActive ? s.accent : isPast ? 'rgba(59,130,246,0.22)' : 'rgba(5,7,11,0.8)',
                      borderColor: isActive ? s.accent : isPast ? '#3B82F6' : 'rgba(244,247,251,0.2)',
                      color: isActive && s.accent === '#F4F7FB' ? '#05070B' : '#F4F7FB',
                      boxShadow: isActive ? `0 0 28px ${s.accent}66` : 'none',
                      transform: isActive ? 'scale(1.08)' : 'scale(1)',
                      transition: 'transform 0.4s cubic-bezier(0.22,1,0.36,1), background-color 0.5s ease, border-color 0.5s ease, box-shadow 0.5s ease',
                    }}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="space-y-0.5">
                    <div
                      className="font-mono text-[10px] tracking-[0.16em] hv-color-smooth"
                      style={{ color: isActive ? s.accent : 'rgba(244,247,251,0.48)' }}
                    >
                      STEP {s.step}
                    </div>
                    <div className="font-display text-sm sm:text-[15px] font-semibold hv-ink">
                      {s.title}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Interactive detail panel */}
          <div
            ref={stageDetailRef}
            className="hv-card grid grid-cols-1 gap-5 p-4 sm:p-6 md:grid-cols-12 md:items-center md:gap-6 hv-color-smooth"
            style={{ borderColor: `${stage.accent}55` }}
          >
            <div className="md:col-span-5 space-y-2">
              <div className="flex items-center gap-2">
                <span
                  className="font-mono text-[11px] font-semibold px-2.5 py-0.5 rounded-full hv-color-smooth"
                  style={{
                    backgroundColor: `${stage.accent}24`,
                    color: stage.accent === '#F4F7FB' ? '#F4F7FB' : stage.accent,
                  }}
                >
                  Stage {stage.step} / 04
                </span>
              </div>
              <h3 className="font-display text-2xl font-semibold hv-ink">
                <AnimatedWord text={stage.title} />
              </h3>
              <p className="text-sm hv-muted leading-relaxed">{stage.summary}</p>
            </div>

            <div className="md:col-span-4 space-y-2">
              <div className="font-mono text-[10px] uppercase tracking-[0.14em] hv-dim">
                Key Inputs
              </div>
              <ul className="space-y-1.5">
                {stage.inputs.map((inp) => (
                  <li key={inp} className="flex items-center gap-2 text-xs hv-ink">
                    <span
                      className="h-1.5 w-1.5 rounded-full flex-shrink-0 hv-color-smooth"
                      style={{ backgroundColor: stage.accent }}
                    />
                    {inp}
                  </li>
                ))}
              </ul>
            </div>

            <div className="md:col-span-3 flex flex-col justify-between gap-4 border-t border-white/10 pt-4 md:border-t-0 md:border-l md:pt-0 md:pl-5">
              <div>
                <div className="font-mono text-[10px] uppercase tracking-[0.14em] hv-dim">
                  Output
                </div>
                <div className="mt-1 text-sm font-medium hv-ink leading-snug">{stage.output}</div>
              </div>
              <button
                type="button"
                onClick={() => setActiveStageIdx((i) => (i + 1) % PIPELINE_STAGES.length)}
                className="hv-pill-dark inline-flex items-center justify-center gap-1.5 rounded-full px-4 py-2 text-xs font-medium cursor-pointer"
              >
                Next Stage
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Real verification figures cleanly integrated */}
          {(cvAuc != null || totalPos != null) && (
            <div className="grid grid-cols-2 gap-4 border-t border-white/10 pt-4 sm:grid-cols-4">
              <div>
                <div className="font-mono text-[10px] uppercase tracking-[0.14em] hv-dim">
                  Training Records
                </div>
                <div className="mt-1 font-mono text-xl font-semibold hv-ink">
                  <AnimatedNumber value={totalPos} />
                </div>
              </div>
              <div>
                <div className="font-mono text-[10px] uppercase tracking-[0.14em] hv-dim">
                  L3+ ROC-AUC
                </div>
                <div className="mt-1 font-mono text-xl font-semibold text-[#3B82F6]">
                  <AnimatedNumber value={cvAuc} decimals={3} />
                </div>
              </div>
              <div>
                <div className="font-mono text-[10px] uppercase tracking-[0.14em] hv-dim">
                  Terrain Kernel
                </div>
                <div className="mt-1 font-mono text-xl font-semibold hv-ink">3 × 3</div>
              </div>
              <div>
                <div className="font-mono text-[10px] uppercase tracking-[0.14em] hv-dim">
                  Danger Levels
                </div>
                <div className="mt-1 font-mono text-xl font-semibold text-[#EF4444]">1 – 5</div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* INTERACTIVE EAWS 5-LEVEL DANGER RATINGS */}
      <section className="hv-reveal hv-panel p-4 sm:p-8 space-y-5 sm:space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight hv-ink">
            EAWS 5-Level Danger Ratings
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('safety')}
            className="hv-pill-dark inline-flex items-center gap-2 self-start rounded-full px-4 py-2 text-xs font-medium cursor-pointer sm:self-auto"
          >
            <BookOpen className="w-3.5 h-3.5" />
            Field Safety Guide
          </button>
        </div>

        {/* Clickable 5-segment spectrum bar with smooth Blue → White → Red transitions */}
        <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
          {EAWS_SCALE.map((t, idx) => {
            const selected = idx === activeEawsIdx;
            return (
              <button
                key={t.level}
                type="button"
                onClick={() => setActiveEawsIdx(idx)}
                aria-label={`EAWS Level ${t.level} ${t.label}`}
                className="group flex min-h-[44px] flex-col justify-center gap-2 text-left cursor-pointer"
              >
                <div
                  className="h-3 rounded-full hv-color-smooth"
                  style={{
                    backgroundColor: t.color,
                    opacity: selected ? 1 : 0.28,
                    boxShadow: selected ? `0 0 18px ${t.color}99` : 'none',
                    transform: selected ? 'scaleY(1.25)' : 'scaleY(1)',
                    transition: 'opacity 0.45s ease, box-shadow 0.5s ease, transform 0.35s cubic-bezier(0.22,1,0.36,1), background-color 0.5s ease',
                  }}
                />
                <div className="flex items-center justify-center sm:justify-start gap-1.5">
                  <span
                    className="font-mono text-xs font-bold hv-color-smooth"
                    style={{ color: selected ? t.color : 'rgba(244,247,251,0.48)' }}
                  >
                    <span className="sm:hidden">L{t.level}</span>
                    <span className="hidden sm:inline">{t.level}</span>
                  </span>
                  <span
                    className={`hidden sm:inline text-xs truncate hv-color-smooth ${
                      selected ? 'font-semibold hv-ink' : 'hv-dim group-hover:hv-muted'
                    }`}
                  >
                    {t.label}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Active Rating Live Detail Panel */}
        <div
          ref={eawsDetailRef}
          className="hv-card p-4 sm:p-6 space-y-4 sm:space-y-5 hv-color-smooth"
          style={{
            borderColor: eaws.border,
            background: `radial-gradient(ellipse 70% 80% at 10% 0%, ${eaws.bg}, transparent 68%), rgba(5,7,11,0.68)`,
          }}
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              <div
                className="flex h-16 w-16 flex-shrink-0 flex-col items-center justify-center rounded-2xl hv-color-smooth"
                style={{
                  backgroundColor: eaws.color,
                  color: eaws.level === 3 ? '#05070B' : '#F4F7FB',
                  boxShadow: `0 0 28px ${eaws.color}66`,
                }}
              >
                <span className="font-mono text-[9px] uppercase tracking-wider opacity-85">
                  Level
                </span>
                <span className="font-mono text-3xl font-bold leading-none">
                  <AnimatedNumber value={eaws.level} />
                </span>
              </div>
              <div>
                <h3
                  className="font-display text-2xl sm:text-3xl font-bold hv-color-smooth"
                  style={{ color: eaws.color }}
                >
                  <AnimatedWord text={eaws.label} />
                </h3>
                <p className="text-sm hv-muted mt-0.5">{eaws.brief}</p>
              </div>
            </div>

            <div className="sm:text-right space-y-1 flex-shrink-0">
              <div className="font-mono text-[10px] uppercase tracking-[0.14em] hv-dim">
                Index Band
              </div>
              <div className="font-mono text-xl font-semibold hv-ink">
                <AnimatedWord text={eaws.scoreRange} />
              </div>
            </div>
          </div>

          {/* Smooth animated intensity bar */}
          <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full hv-color-smooth"
              style={{
                width: `${eawsBarPct}%`,
                backgroundColor: eaws.color,
                boxShadow: `0 0 14px ${eaws.color}88`,
                transition: 'width 0.55s cubic-bezier(0.22,1,0.36,1), background-color 0.55s ease',
              }}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 pt-1 sm:grid-cols-3">
            <div className="space-y-1">
              <div className="font-mono text-[10px] uppercase tracking-[0.14em] hv-dim">
                Trigger Likelihood
              </div>
              <p className="text-xs leading-relaxed hv-ink">{eaws.trigger}</p>
            </div>
            <div className="space-y-1">
              <div className="font-mono text-[10px] uppercase tracking-[0.14em] hv-dim">
                Terrain Exposure
              </div>
              <p className="text-xs leading-relaxed hv-ink">{eaws.terrain}</p>
            </div>
            <div className="space-y-1">
              <div className="font-mono text-[10px] uppercase tracking-[0.14em] hv-dim">
                Recommended Action
              </div>
              <p className="text-xs leading-relaxed hv-ink">{eaws.action}</p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
