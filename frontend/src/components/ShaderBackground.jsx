import React, { useEffect, useRef } from 'react';

const VERTEX_SHADER = `
  attribute vec2 a_position;
  varying vec2 v_uv;
  void main() {
    v_uv = a_position * 0.5 + 0.5;
    gl_Position = vec4(a_position, 0.0, 1.0);
  }
`;

// Unified strict 3-color live-animated WebGL shader:
//   Obsidian (#05070B), Glacier Blue (#3B82F6), Snow White (#F4F7FB)
// Runs continuously across EVERY page and section with clearly perceptible
// smooth orbital motion, tactile film grain, and controlled glare so white text
// stays effortlessly readable. Strictly non-interactive with mouse/pointer.
const FRAGMENT_SHADER = `
  precision highp float;
  varying vec2 v_uv;
  uniform float u_time;
  uniform vec2 u_resolution;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float softBlob(vec2 p, vec2 center, vec2 radii, float angle, float softness) {
    float cs = cos(angle);
    float sn = sin(angle);
    vec2 d = p - center;
    vec2 r = vec2(cs * d.x - sn * d.y, sn * d.x + cs * d.y) / radii;
    return exp(-dot(r, r) * softness);
  }

  void main() {
    vec2 uv = v_uv;
    float aspect = max(u_resolution.x / max(u_resolution.y, 1.0), 0.5);
    vec2 p = (uv - 0.5) * vec2(aspect, 1.0);

    // Clearly visible smooth orbital drift
    float t = u_time * 0.72;

    // Gentle liquid domain warp
    vec2 warp = vec2(
      sin(p.y * 2.5 + t * 0.75) * 0.055 + cos(p.x * 1.9 - t * 0.58) * 0.038,
      cos(p.x * 2.2 + t * 0.64) * 0.048 + sin(p.y * 1.8 + t * 0.72) * 0.034
    );
    vec2 pw = p + warp;

    // Strict 3-color palette definitions
    vec3 obsidian    = vec3(0.020, 0.027, 0.043); // #05070B
    vec3 glacierBlue = vec3(0.231, 0.510, 0.965); // #3B82F6
    vec3 snowWhite   = vec3(0.957, 0.969, 0.984); // #F4F7FB

    // Autonomous drifting orb paths spanning visibly across the viewport
    vec2 cMain = vec2(
      0.30 * aspect * 0.55 + sin(t * 0.62) * 0.28,
      0.04 + cos(t * 0.48) * 0.18
    );
    vec2 cSecondary = vec2(
      -0.44 * aspect * 0.55 + cos(t * 0.52 + 1.4) * 0.26,
      -0.16 + sin(t * 0.44 + 0.7) * 0.19
    );
    vec2 cSweep = vec2(
      0.62 * aspect * 0.55 + sin(t * 0.39 + 2.8) * 0.24,
      -0.28 + cos(t * 0.56 + 1.9) * 0.16
    );
    vec2 cEclipse = vec2(
      cMain.x - 0.06 + sin(t * 0.44 + 0.6) * 0.11,
      cMain.y + 0.20 + cos(t * 0.51 + 0.3) * 0.09
    );
    vec2 cCrest = vec2(
      -0.06 + sin(t * 0.47 + 3.2) * 0.30,
      0.30 + cos(t * 0.38 + 2.1) * 0.14
    );

    float pulse1 = 1.0 + sin(t * 0.58) * 0.08;
    float pulse2 = 1.0 + cos(t * 0.46 + 1.2) * 0.10;

    float fMain      = softBlob(pw, cMain,      vec2(0.58, 0.42) * pulse1, -0.32 + sin(t * 0.28) * 0.24, 1.45);
    float fSecondary = softBlob(pw, cSecondary, vec2(0.46, 0.38) * pulse2,  0.22 + cos(t * 0.26) * 0.20, 1.65);
    float fSweep     = softBlob(pw, cSweep,     vec2(0.52, 0.34),          -0.18 + sin(t * 0.31) * 0.18, 1.55);
    float fCrest     = softBlob(pw, cCrest,     vec2(0.38, 0.26),           0.15,                        1.95);

    // Subtle thin halo ring around secondary orb (monochromatic Glacier Blue / White)
    float dSec = length((pw - cSecondary) / (vec2(0.32, 0.30) * pulse2));
    float secRim = exp(-pow((dSec - 0.88) * 3.8, 2.0));

    // Combine strictly using Obsidian, Glacier Blue, and Snow White
    vec3 col = obsidian;
    col += glacierBlue * clamp(fMain * 0.58 + fSweep * 0.46 + fSecondary * 0.40 + fCrest * 0.28, 0.0, 0.92);
    col += mix(glacierBlue, snowWhite, 0.45) * clamp(pow(max(fMain, 0.0), 1.9) * 0.22 + secRim * 0.16, 0.0, 0.34);

    // Eclipsed obsidian hollow oval cutting softly into the main orb (exact reference motif)
    float fVoidCore = softBlob(pw, cEclipse, vec2(0.20, 0.11), -0.22 + sin(t * 0.22) * 0.15, 2.25);
    col = mix(col, obsidian * 0.72, clamp(fVoidCore * 0.92, 0.0, 0.92));

    // Soft filmic shoulder to prevent bright glare behind white text
    col = col / (1.0 + col * 0.72);

    // Crisp animated photographic film grain
    float gSeed = floor(u_time * 12.0) * 0.41;
    float g1 = hash21(gl_FragCoord.xy + gSeed);
    float g2 = hash21(gl_FragCoord.xy * 0.5 + gSeed * 1.3 + 27.1);
    float grain = (g1 * 0.62 + g2 * 0.38) - 0.5;
    float luma = dot(col, vec3(0.299, 0.587, 0.114));
    col += grain * 0.068 * (0.28 + 1.15 * smoothstep(0.01, 0.36, luma));

    // Subtle edge vignette anchored to obsidian
    float vig = smoothstep(1.48, 0.32, length((uv - 0.5) * vec2(1.08, 1.04)));
    col = mix(obsidian * 0.7, col, vig);

    gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
  }
`;

function compileShader(gl, type, source) {
  const s = gl.createShader(type);
  if (!s) return null;
  gl.shaderSource(s, source);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    console.warn('HimVigil shader compile error:', gl.getShaderInfoLog(s));
    gl.deleteShader(s);
    return null;
  }
  return s;
}

export default function ShaderBackground() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    const gl = canvas.getContext('webgl', {
      alpha: false,
      antialias: false,
      powerPreference: 'default',
    });
    if (!gl) {
      console.warn('HimVigil: WebGL unavailable, using CSS fallback gradient.');
      return undefined;
    }

    const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    if (!vs || !fs) return undefined;

    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      console.warn('HimVigil shader link error:', gl.getProgramInfoLog(prog));
      return undefined;
    }
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
      gl.STATIC_DRAW
    );
    const posLoc = gl.getAttribLocation(prog, 'a_position');
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

    const uTime = gl.getUniformLocation(prog, 'u_time');
    const uRes = gl.getUniformLocation(prog, 'u_resolution');

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.max(1, Math.floor(window.innerWidth * dpr));
      canvas.height = Math.max(1, Math.floor(window.innerHeight * dpr));
      gl.viewport(0, 0, canvas.width, canvas.height);
    };
    resize();
    window.addEventListener('resize', resize, { passive: true });

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let rafId = 0;
    const start = performance.now();

    const render = (now) => {
      if (document.hidden) {
        rafId = requestAnimationFrame(render);
        return;
      }
      gl.uniform1f(uTime, reduceMotion ? 0 : (now - start) * 0.001);
      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      rafId = requestAnimationFrame(render);
    };
    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      gl.deleteProgram(prog);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      gl.deleteBuffer(buf);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden hv-shader-fallback-hero"
    >
      <canvas ref={canvasRef} className="w-full h-full block pointer-events-none select-none" />
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(180deg, rgba(5,7,11,0.18) 0%, rgba(5,7,11,0.08) 50%, rgba(5,7,11,0.28) 100%)',
        }}
      />
    </div>
  );
}
