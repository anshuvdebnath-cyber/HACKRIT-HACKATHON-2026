import React, { useRef } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { ArrowUpRight } from 'lucide-react';

gsap.registerPlugin(useGSAP);

export default function NotFoundPage({ onGoHome }) {
  const rootRef = useRef(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.from('.hv-full-404-digit', {
          y: 48,
          autoAlpha: 0,
          duration: 0.85,
          stagger: 0.08,
          ease: 'power3.out',
        });
        gsap.from('.hv-full-404-btn', {
          y: 20,
          autoAlpha: 0,
          duration: 0.65,
          delay: 0.28,
          ease: 'power3.out',
        });
      });
      return () => mm.revert();
    },
    { scope: rootRef }
  );

  return (
    <section
      ref={rootRef}
      aria-label="404 Not Found"
      className="fixed inset-0 z-50 flex h-dvh w-screen items-center justify-center overflow-hidden bg-transparent"
    >
      {/* Monumental full-viewport edge-to-edge 404 */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 flex select-none items-center justify-center overflow-hidden"
      >
        <div
          className="flex w-[108vw] items-center justify-between leading-[0.76] tracking-[-0.03em]"
          style={{
            fontFamily: "'Anton', 'Plus Jakarta Sans', sans-serif",
            fontSize: 'clamp(13rem, 48vw, 62rem)',
          }}
        >
          <span
            className="hv-full-404-digit -ml-[4vw] block text-[#3B82F6]"
            style={{
              textShadow:
                '0 0 60px rgba(59,130,246,0.55), 0 0 140px rgba(59,130,246,0.22)',
              transform: 'scaleY(1.22)',
            }}
          >
            4
          </span>
          <span
            className="hv-full-404-digit block text-[#3B82F6]"
            style={{
              textShadow:
                '0 0 68px rgba(59,130,246,0.6), 0 0 150px rgba(59,130,246,0.25)',
              transform: 'scaleY(1.22)',
            }}
          >
            0
          </span>
          <span
            className="hv-full-404-digit -mr-[4vw] block text-[#3B82F6]"
            style={{
              textShadow:
                '0 0 60px rgba(59,130,246,0.55), 0 0 140px rgba(59,130,246,0.22)',
              transform: 'scaleY(1.22)',
            }}
          >
            4
          </span>
        </div>
      </div>

      {/* Single centered redirect button */}
      <button
        type="button"
        onClick={onGoHome}
        className="hv-full-404-btn hv-pill-white relative z-10 inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full px-8 py-3 text-sm sm:text-base font-semibold cursor-pointer shadow-[0_20px_60px_rgba(5,7,11,0.75)]"
      >
        <span>Go Back</span>
        <ArrowUpRight className="w-4 h-4" />
      </button>
    </section>
  );
}
