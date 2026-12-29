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
          duration: 0.75,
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
      className="fixed inset-0 z-50 flex h-dvh w-screen flex-col items-center justify-end overflow-hidden bg-[#000000] px-4"
    >
      {/* Centered giant crisp geometric white 404 */}
      <div className="flex flex-1 w-full items-center justify-center">
        <h1
          className="hv-min-404 select-none text-center font-display font-light text-[#FFFFFF] leading-[0.88] tracking-[0.04em]"
          style={{
            fontSize: 'clamp(7.5rem, 34vw, 31rem)',
          }}
        >
          404
        </h1>
      </div>

      {/* Single bottom rounded dark button matching the exact reference silhouette */}
      <button
        type="button"
        onClick={onGoHome}
        aria-label="Oops! Page not found. Return to home page."
        className="hv-min-404 w-full max-w-[540px] rounded-t-[2.25rem] border-x border-t border-white/[0.06] bg-[#111111] px-8 pt-10 pb-[max(2.75rem,env(safe-area-inset-bottom))] text-center transition-colors duration-200 hover:bg-[#191919] hover:border-white/[0.14] cursor-pointer"
      >
        <span className="font-display text-lg sm:text-2xl font-normal tracking-[-0.01em] text-[#EAEAEA]">
          Oops! Page not found
        </span>
      </button>
    </section>
  );
}
