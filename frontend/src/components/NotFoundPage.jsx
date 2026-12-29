import React, { useRef } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';

gsap.registerPlugin(useGSAP);

export default function NotFoundPage({ onGoHome }) {
  const rootRef = useRef(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.from('.hv-min-404', {
          y: 28,
          autoAlpha: 0,
          duration: 0.72,
          stagger: 0.12,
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
      aria-label="404 Page not found"
      className="fixed inset-0 z-50 flex h-dvh w-screen flex-col items-center justify-end overflow-hidden bg-transparent px-4 sm:px-6"
    >
      {/* Centered monumental geometric 404 harmonised with HimVigil's WebGL shader & 3-color palette */}
      <div className="flex w-full flex-1 items-center justify-center">
        <h1
          className="hv-min-404 select-none text-center font-display font-light leading-[0.86] tracking-[0.03em] text-[#F4F7FB]"
          style={{
            fontSize: 'clamp(5.5rem, min(32vw, 46vh), 30rem)',
            textShadow:
              '0 0 42px rgba(59, 130, 246, 0.42), 0 12px 48px rgba(5, 7, 11, 0.72)',
          }}
        >
          404
        </h1>
      </div>

      {/* Single bottom frosted Obsidian glass button matching HimVigil's glassmorphic system */}
      <button
        type="button"
        onClick={onGoHome}
        aria-label="Oops! Page not found. Return to home page."
        className="hv-min-404 group w-full max-w-[540px] rounded-t-[2rem] sm:rounded-t-[2.25rem] border-x border-t border-white/[0.14] bg-[#05070B]/68 px-6 pt-8 pb-[max(2.25rem,env(safe-area-inset-bottom))] sm:px-8 sm:pt-10 sm:pb-[max(2.75rem,env(safe-area-inset-bottom))] text-center shadow-[0_-18px_56px_-18px_rgba(5,7,11,0.85),inset_0_1px_0_rgba(244,247,251,0.10)] backdrop-blur-xl transition-all duration-300 hover:border-[#3B82F6]/55 hover:bg-[#05070B]/84 cursor-pointer"
      >
        <span className="block font-display text-lg sm:text-2xl font-medium tracking-[-0.015em] text-[#F4F7FB] transition-colors group-hover:text-white">
          Oops! Page not found
        </span>
        <span className="mt-2 inline-block font-mono text-[10px] sm:text-xs uppercase tracking-[0.16em] text-[#3B82F6] transition-transform duration-300 group-hover:translate-x-0.5">
          Return Home →
        </span>
      </button>
    </section>
  );
}
