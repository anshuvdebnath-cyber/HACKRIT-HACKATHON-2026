import React, { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';

gsap.registerPlugin(useGSAP);

/**
 * Smoothly rolls/tweens numeric values using GSAP whenever `value` changes.
 * Respects `prefers-reduced-motion`.
 */
export function AnimatedNumber({ value, decimals = 0, prefix = '', suffix = '', className = '', style }) {
  const num = Number(value);
  const isValid = value !== null && value !== undefined && Number.isFinite(num);
  const [display, setDisplay] = useState(isValid ? num : null);
  const proxyRef = useRef({ v: isValid ? num : 0 });
  const spanRef = useRef(null);

  useGSAP(
    () => {
      if (!isValid) {
        setDisplay(null);
        return;
      }
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.to(proxyRef.current, {
          v: num,
          duration: 0.72,
          ease: 'power3.out',
          overwrite: true,
          onUpdate: () => setDisplay(proxyRef.current.v),
        });
      });
      mm.add('(prefers-reduced-motion: reduce)', () => {
        proxyRef.current.v = num;
        setDisplay(num);
      });
      return () => mm.revert();
    },
    { scope: spanRef, dependencies: [num, isValid] }
  );

  return (
    <span ref={spanRef} className={`tabular-nums hv-color-smooth ${className}`} style={style}>
      {display != null ? `${prefix}${display.toFixed(decimals)}${suffix}` : '—'}
    </span>
  );
}

/**
 * Smoothly animates a word/label swap with a subtle vertical scroll transition.
 */
export function AnimatedWord({ text, className = '', style }) {
  const [shown, setShown] = useState(text);
  const wrapRef = useRef(null);
  const innerRef = useRef(null);

  useEffect(() => {
    if (text === shown) return;
    const el = innerRef.current;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!el || reduced) {
      setShown(text);
      return;
    }
    const tl = gsap.timeline();
    tl.to(el, {
      yPercent: -45,
      autoAlpha: 0,
      duration: 0.18,
      ease: 'power2.in',
      onComplete: () => setShown(text),
    }).fromTo(
      el,
      { yPercent: 45, autoAlpha: 0 },
      { yPercent: 0, autoAlpha: 1, duration: 0.32, ease: 'power3.out' }
    );
    return () => tl.kill();
  }, [text, shown]);

  return (
    <span
      ref={wrapRef}
      className={`inline-flex overflow-hidden align-bottom hv-color-smooth ${className}`}
      style={style}
    >
      <span ref={innerRef} className="inline-block will-change-transform">
        {shown}
      </span>
    </span>
  );
}
