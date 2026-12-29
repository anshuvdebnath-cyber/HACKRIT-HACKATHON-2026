import React, { useRef } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';

gsap.registerPlugin(useGSAP);

export default function NotFoundPage({ missingPath = '', onGoHome, onOpenMap }) {
  const rootRef = useRef(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
        tl.from('.hv-poster-frame', {
          scale: 0.96,
          autoAlpha: 0,
          duration: 0.72,
        })
          .from(
            '.hv-poster-digit',
            {
              y: 36,
              autoAlpha: 0,
              duration: 0.8,
              stagger: 0.08,
            },
            '-=0.45'
          )
          .from(
            '.hv-poster-brush',
            {
              scaleX: 0,
              transformOrigin: 'left center',
              duration: 0.65,
              ease: 'power2.out',
            },
            '-=0.35'
          )
          .from(
            '.hv-poster-meta',
            {
              autoAlpha: 0,
              y: 8,
              duration: 0.5,
              stagger: 0.08,
            },
            '-=0.4'
          );
      });
      return () => mm.revert();
    },
    { scope: rootRef }
  );

  return (
    <section
      ref={rootRef}
      aria-labelledby="hv-404-heading"
      className="flex min-h-[calc(100svh-140px)] w-full flex-col items-center justify-center px-1 py-6 sm:px-4 sm:py-10"
    >
      {/* Exact reference-inspired full-bleed brutalist 404 poster card
          re-themed in HimVigil's Obsidian (#05070B), Glacier Blue (#3B82F6),
          Snow White (#F4F7FB), and subtle Danger Red (#EF4444) palette */}
      <div
        className="hv-poster-frame relative w-full max-w-[1160px] overflow-hidden rounded-2xl border border-white/[0.14] bg-[#05070B]/92 shadow-[0_32px_90px_-18px_rgba(5,7,11,0.9),0_0_80px_-24px_rgba(59,130,246,0.35)]"
        style={{
          backdropFilter: 'blur(18px)',
          WebkitBackdropFilter: 'blur(18px)',
          aspectRatio: '16 / 10',
          minHeight: 'clamp(300px, 56svh, 620px)',
        }}
      >
        {/* Subtle obsidian-to-glacier inner vignette */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 68% 68% at 50% 50%, rgba(59,130,246,0.16) 0%, rgba(5,7,11,0.5) 70%, rgba(5,7,11,0.92) 100%)',
          }}
        />

        {/* Monumental edge-to-edge cropped condensed 404 numerals */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex select-none items-center justify-center overflow-hidden"
        >
          <div
            className="flex w-[112%] items-center justify-between leading-[0.78] tracking-[-0.025em]"
            style={{
              fontFamily: "'Anton', 'Plus Jakarta Sans', sans-serif",
              fontSize: 'clamp(11rem, 42vw, 44rem)',
            }}
          >
            <span
              className="hv-poster-digit -ml-[5%] block text-[#3B82F6]"
              style={{
                textShadow:
                  '0 0 38px rgba(59,130,246,0.55), 0 0 90px rgba(59,130,246,0.22)',
                transform: 'scaleY(1.18)',
              }}
            >
              4
            </span>
            <span
              className="hv-poster-digit relative block text-[#3B82F6]"
              style={{
                textShadow:
                  '0 0 42px rgba(59,130,246,0.6), 0 0 96px rgba(59,130,246,0.24)',
                transform: 'scaleY(1.18)',
              }}
            >
              0
            </span>
            <span
              className="hv-poster-digit -mr-[5%] block text-[#3B82F6]"
              style={{
                textShadow:
                  '0 0 38px rgba(59,130,246,0.55), 0 0 90px rgba(59,130,246,0.22)',
                transform: 'scaleY(1.18)',
              }}
            >
              4
            </span>
          </div>
        </div>

        {/* Expressive sweeping frosted brush-stroke across the center (matches reference gesture) */}
        <svg
          aria-hidden="true"
          viewBox="0 0 800 180"
          preserveAspectRatio="none"
          className="hv-poster-brush pointer-events-none absolute left-[18%] right-[8%] top-[44%] z-10 h-[26%] w-[74%] opacity-55"
        >
          <path
            d="M 18 118 C 120 74, 210 128, 300 94 C 385 62, 470 72, 785 38"
            fill="none"
            stroke="rgba(244,247,251,0.52)"
            strokeWidth="7"
            strokeLinecap="round"
          />
          <path
            d="M 55 138 C 170 105, 290 124, 420 96 C 530 72, 650 66, 760 54"
            fill="none"
            stroke="rgba(244,247,251,0.28)"
            strokeWidth="4"
            strokeLinecap="round"
          />
          <path
            d="M 140 94 C 190 66, 265 136, 335 88"
            fill="none"
            stroke="rgba(239,68,68,0.50)"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
        </svg>

        {/* Top overlay anchor inside the 0 */}
        <div className="hv-poster-meta pointer-events-none absolute inset-x-0 top-[4%] sm:top-[5%] z-20 flex flex-col items-center text-center">
          <span className="font-mono text-[9px] sm:text-[11px] font-bold uppercase leading-[1.15] tracking-[0.14em] text-[#F4F7FB]">
            404
            <br />
            Error Page
          </span>
        </div>

        {/* Center overlay anchor inside the 0 + handwritten GO BACK trigger */}
        <div className="hv-poster-meta absolute inset-0 z-20 flex flex-col items-center justify-center px-4 text-center">
          <span className="font-mono text-[10px] sm:text-xs font-bold tracking-[0.16em] text-[#F4F7FB] drop-shadow-[0_2px_10px_rgba(5,7,11,0.95)]">
            404
          </span>
          <h1
            id="hv-404-heading"
            className="mt-0.5 max-w-[260px] sm:max-w-none font-mono text-[9px] sm:text-[12px] font-bold uppercase tracking-[0.1em] text-[#F4F7FB] drop-shadow-[0_2px_12px_rgba(5,7,11,0.95)]"
          >
            Sorry, we couldn&apos;t find this page
          </h1>
          <button
            type="button"
            onClick={onGoHome}
            className="group relative mt-1 inline-flex min-h-[44px] items-center justify-center px-4 py-1 text-[#F4F7FB] transition-transform duration-300 hover:scale-105 cursor-pointer"
            style={{
              fontFamily: "'Caveat', 'Plus Jakarta Sans', cursive",
              fontSize: 'clamp(1.6rem, 3.8vw, 2.6rem)',
              fontWeight: 700,
              letterSpacing: '0.03em',
              lineHeight: 1,
              textShadow:
                '0 2px 14px rgba(5,7,11,0.95), 0 0 22px rgba(244,247,251,0.4)',
            }}
          >
            <span className="relative">
              GO BACK
              <span className="block h-[2px] w-full origin-left scale-x-0 rounded-full bg-[#EF4444] transition-transform duration-300 group-hover:scale-x-100" />
            </span>
          </button>
        </div>

        {/* Bottom overlay anchor inside the 0 */}
        <div className="hv-poster-meta pointer-events-none absolute inset-x-0 bottom-[4%] sm:bottom-[5%] z-20 flex flex-col items-center px-6 text-center">
          <p className="font-mono text-[8px] sm:text-[11px] font-bold uppercase leading-[1.25] tracking-[0.1em] text-[#F4F7FB] drop-shadow-[0_2px_10px_rgba(5,7,11,0.95)]">
            The page you are looking for doesn&apos;t
            <br />
            exist or another error occurred.
          </p>
        </div>

        {/* Subtle corner glass specular sheen */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-2xl border border-white/[0.08]"
          style={{
            background:
              'linear-gradient(135deg, rgba(244,247,251,0.06) 0%, transparent 28%, transparent 72%, rgba(59,130,246,0.05) 100%)',
          }}
        />
      </div>

      {/* Minimal uppercase caption below the poster frame (matching reference's bottom text layout) */}
      <div className="hv-poster-meta mt-6 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-center font-mono text-[10px] sm:text-[11px] uppercase tracking-[0.16em] hv-muted">
        {missingPath && missingPath !== '/' && (
          <span className="inline-flex items-center gap-1.5 max-w-[260px] truncate">
            <span className="h-1.5 w-1.5 flex-shrink-0 rounded-full bg-[#EF4444]" />
            <span className="truncate">{missingPath}</span>
          </span>
        )}
        <button
          type="button"
          onClick={onOpenMap}
          className="text-[#F4F7FB]/80 underline underline-offset-4 decoration-white/25 hover:text-[#F4F7FB] hover:decoration-[#3B82F6] transition cursor-pointer"
        >
          Open Live Risk Map
        </button>
      </div>
    </section>
  );
}
