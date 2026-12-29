import React, { useRef } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { ArrowUpRight, Compass } from 'lucide-react';

gsap.registerPlugin(useGSAP);

export default function NotFoundPage({ missingPath = '', onGoHome, onOpenMap }) {
  const rootRef = useRef(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
        tl.from('.hv-404-digit', {
          y: 44,
          autoAlpha: 0,
          duration: 0.85,
          stagger: 0.1,
        }).from(
          '.hv-404-copy',
          {
            y: 22,
            autoAlpha: 0,
            duration: 0.65,
            stagger: 0.08,
          },
          '-=0.45'
        );

        gsap.to('.hv-404-beacon', {
          scale: 2.1,
          autoAlpha: 0,
          duration: 1.9,
          repeat: -1,
          ease: 'power2.out',
        });
      });
      return () => mm.revert();
    },
    { scope: rootRef }
  );

  return (
    <section
      ref={rootRef}
      aria-labelledby="hv-404-heading"
      className="relative flex min-h-[calc(100svh-140px)] flex-col items-center justify-center overflow-hidden px-3 py-10 text-center sm:px-6 sm:py-16"
    >
      {/* Massive editorial 404 centerpiece matching HimVigil's WebGL glass system */}
      <div
        className="relative select-none flex items-center justify-center leading-[0.82] tracking-[-0.065em]"
        aria-hidden="true"
      >
        {/* Soft glacier-blue ambient halo behind the giant numerals */}
        <div
          className="pointer-events-none absolute inset-x-4 top-1/2 -z-10 h-[55%] -translate-y-1/2 rounded-full blur-[72px]"
          style={{
            background:
              'radial-gradient(ellipse at center, rgba(59,130,246,0.34) 0%, rgba(239,68,68,0.12) 60%, transparent 100%)',
          }}
        />

        <span
          className="hv-404-digit font-display text-[clamp(6.8rem,29vw,23rem)] font-extrabold text-transparent"
          style={{
            backgroundImage:
              'linear-gradient(180deg, #F4F7FB 0%, rgba(244,247,251,0.78) 54%, rgba(59,130,246,0.42) 100%)',
            WebkitBackgroundClip: 'text',
            backgroundClip: 'text',
            filter: 'drop-shadow(0 18px 48px rgba(5,7,11,0.65))',
          }}
        >
          4
        </span>

        {/* Center zero styled as an alpine beacon aperture */}
        <span className="hv-404-digit relative mx-[0.02em] inline-flex items-center justify-center">
          <span
            className="font-display text-[clamp(6.8rem,29vw,23rem)] font-extrabold text-transparent"
            style={{
              backgroundImage:
                'linear-gradient(180deg, rgba(244,247,251,0.95) 0%, rgba(59,130,246,0.72) 58%, rgba(5,7,11,0.35) 100%)',
              WebkitBackgroundClip: 'text',
              backgroundClip: 'text',
              filter: 'drop-shadow(0 18px 48px rgba(59,130,246,0.35))',
            }}
          >
            0
          </span>
          {/* Pulsing Danger Red avalanche beacon at the center of 0 */}
          <span className="pointer-events-none absolute flex items-center justify-center">
            <span
              className="hv-404-beacon absolute h-[clamp(1.1rem,3.4vw,2.6rem)] w-[clamp(1.1rem,3.4vw,2.6rem)] rounded-full border-2 border-[#EF4444]"
            />
            <span
              className="h-[clamp(0.65rem,2vw,1.5rem)] w-[clamp(0.65rem,2vw,1.5rem)] rounded-full bg-[#EF4444]"
              style={{ boxShadow: '0 0 28px rgba(239,68,68,0.95), 0 0 8px #F4F7FB' }}
            />
          </span>
        </span>

        <span
          className="hv-404-digit font-display text-[clamp(6.8rem,29vw,23rem)] font-extrabold text-transparent"
          style={{
            backgroundImage:
              'linear-gradient(180deg, #F4F7FB 0%, rgba(244,247,251,0.78) 54%, rgba(59,130,246,0.42) 100%)',
            WebkitBackgroundClip: 'text',
            backgroundClip: 'text',
            filter: 'drop-shadow(0 18px 48px rgba(5,7,11,0.65))',
          }}
        >
          4
        </span>
      </div>

      {/* Crisp minimal copy + path readout */}
      <div className="hv-404-copy mt-6 sm:mt-8 max-w-xl space-y-3">
        <h1
          id="hv-404-heading"
          className="font-display text-2xl sm:text-4xl font-semibold tracking-tight text-[#F4F7FB]"
          style={{ textShadow: '0 4px 24px rgba(5,7,11,0.65)' }}
        >
          Coordinates off the map
        </h1>
        <p className="text-sm sm:text-base hv-muted leading-relaxed">
          The page you requested doesn&apos;t exist on HimVigil. Head back to the overview or jump straight into live Himalayan forecasting.
        </p>
        {missingPath && missingPath !== '/' && (
          <div className="pt-1">
            <span className="hv-subtle inline-flex max-w-full items-center gap-2 rounded-full px-3.5 py-1 font-mono text-[11px] hv-muted">
              <span className="h-1.5 w-1.5 flex-shrink-0 rounded-full bg-[#EF4444]" />
              <span className="truncate">{missingPath}</span>
            </span>
          </div>
        )}
      </div>

      {/* Signature primary + secondary actions */}
      <div className="hv-404-copy mt-7 sm:mt-9 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 w-full max-w-xs sm:max-w-none">
        <button
          type="button"
          onClick={onGoHome}
          className="hv-pill-white inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full px-6 py-2.5 text-sm font-semibold cursor-pointer"
        >
          <span>Back to Overview</span>
          <ArrowUpRight className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={onOpenMap}
          className="hv-pill-dark inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full px-6 py-2.5 text-sm font-medium cursor-pointer"
        >
          <Compass className="w-4 h-4 text-[#3B82F6]" />
          <span>Open Risk Map</span>
        </button>
      </div>
    </section>
  );
}
