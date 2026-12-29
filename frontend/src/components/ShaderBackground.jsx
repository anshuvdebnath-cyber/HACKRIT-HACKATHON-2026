import React, { useEffect, useRef } from 'react';

const VERTEX_SHADER = `
  attribute vec2 a_position;
  varying vec2 v_uv;
  void main() {
    v_uv = a_position * 0.5 + 0.5;
    gl_Position = vec4(a_position, 0.0, 1.0);
  }
`;

// Live-animated grainy obsidian ambient-orb WebGL shader matching reference image:
// Pitch-black canvas with huge luminous cobalt/cerulean blue, icy sky, muted olive-sage,
// warm dark taupe/bronze eclipsed inner shadow, and tactile analog film grain.
// Strictly non-interactive with mouse/pointer input.
const FRAGMENT_SHADER = `
  precision highp float;
  varying vec2 v_uv;
  uniform float u_time;
  uniform vec2 u_resolution;
  uniform float u_mode; // 0.0 = hero (vivid reference palette), 1.0 = dashboard (restrained emerald-teal)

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
    // Centered aspect-corrected coords, height spans [-0.5, 0.5]
    vec2 p = (uv - 0.5) * vec2(aspect, 1.0);
    // Smooth, clearly perceptible autonomous motion
    float t = u_time * 0.42;

    // Slight organic slow liquid warp so shapes breathe continuously
    vec2 warp = vec2(
      sin(p.y * 2.4 + t * 0.65) * 0.045 + cos(p.x * 1.9 - t * 0.48) * 0.030,
      cos(p.x * 2.2 + t * 0.55) * 0.040 + sin(p.y * 1.8 + t * 0.72) * 0.028
    );
    vec2 pw = p + warp;

    // Pure deep black base matching left edge of reference
    vec3 col = vec3(0.008, 0.011, 0.016);

    // 1. Huge bright cerulean/cobalt primary mass (upper-right sweeping down to lower-right)
    vec2 cBlueMain = vec2(
      0.34 * aspect * 0.55 + sin(t * 0.62) * 0.14,
      -0.08 + cos(t * 0.48) * 0.11
    );
    vec2 cBlueCorner = vec2(
      0.66 * aspect * 0.55 + cos(t * 0.44 + 1.0) * 0.12,
      -0.30 + sin(t * 0.52) * 0.09
    );
    vec2 cBlueArcTop = vec2(
      0.16 * aspect * 0.55 + sin(t * 0.50 + 2.2) * 0.11,
      0.30 + cos(t * 0.41) * 0.08
    );

    // 2. Signature warm eclipsed hollow pocket (carved into upper-center-right blue arc)
    vec2 cEclipse = vec2(
      0.20 * aspect * 0.55 + sin(t * 0.38 + 0.6) * 0.09,
      0.26 + cos(t * 0.46 + 0.3) * 0.07
    );

    // 3. Muted olive-sage glowing orb behind lower-center headline
    vec2 cSage = vec2(
      -0.08 * aspect * 0.55 + cos(t * 0.46 + 1.7) * 0.14,
      -0.36 + sin(t * 0.54 + 0.8) * 0.08
    );

    // 4. Secondary drifting icy-sky halo (left side, subtly enters/exits like slide 2)
    vec2 cSkyLeft = vec2(
      -0.78 * aspect * 0.55 + sin(t * 0.36 + 2.9) * 0.16,
      -0.02 + cos(t * 0.42 + 1.4) * 0.14
    );

    // 5. Subtle warm dusty-rose/mauve far-right rim glow (slide 2 detail)
    vec2 cMauve = vec2(
      0.86 * aspect * 0.55 + sin(t * 0.31 + 4.0) * 0.09,
      0.18 + cos(t * 0.39 + 2.1) * 0.13
    );

    // Field intensities
    float fBlueMain   = softBlob(pw, cBlueMain,   vec2(0.56, 0.44), -0.35 + sin(t * 0.25) * 0.15, 1.45);
    float fBlueCorner = softBlob(pw, cBlueCorner, vec2(0.50, 0.36),  0.18, 1.55);
    float fBlueArc    = softBlob(pw, cBlueArcTop, vec2(0.46, 0.30), -0.22, 1.95);
    float fSage       = softBlob(pw, cSage,       vec2(0.32, 0.26),  0.20, 2.05);
    float fSkyLeft    = softBlob(pw, cSkyLeft,    vec2(0.36, 0.40),  0.10, 1.85);
    float fMauve      = softBlob(pw, cMauve,      vec2(0.28, 0.40), -0.15, 2.15);

    // Soft glowing edge ring on left icy orb
    float dLeft = length((pw - cSkyLeft) / vec2(0.28, 0.31));
    float skyRim = exp(-pow((dLeft - 0.85) * 3.4, 2.0));

    // Exact colors sampled from reference image
    vec3 cobaltDeep  = vec3(0.08, 0.34, 0.72);
    vec3 cerulean    = vec3(0.22, 0.58, 0.90);
    vec3 skyBright   = vec3(0.48, 0.76, 0.93);
    vec3 sageOlive   = vec3(0.40, 0.53, 0.46);
    vec3 warmTaupe   = vec3(0.46, 0.39, 0.31);
    vec3 darkBronze  = vec3(0.22, 0.16, 0.10);
    vec3 dustyMauve  = vec3(0.60, 0.44, 0.52);

    // Compose luminous hero layers
    vec3 hero = vec3(0.008, 0.011, 0.016);
    hero += cobaltDeep * clamp(fBlueMain * 1.15 + fBlueCorner * 0.95 + fBlueArc * 0.72, 0.0, 1.45);
    hero += cerulean   * clamp(fBlueMain * 0.78 + fBlueCorner * 0.62 + fBlueArc * 0.35, 0.0, 1.25);
    hero += skyBright  * clamp(pow(fBlueMain, 1.6) * 0.62 + fSkyLeft * 0.52 + skyRim * 0.38, 0.0, 1.0);
    hero += sageOlive  * fSage * 0.85;
    hero += dustyMauve * fMauve * 0.42;

    // Signature eclipsed warm taupe/bronze transition & dark espresso hollow core
    float fBronzeRing = softBlob(pw, cEclipse + vec2(0.05, 0.02), vec2(0.30, 0.17), -0.18, 1.85);
    float fVoidCore   = softBlob(pw, cEclipse, vec2(0.18, 0.095), -0.20, 2.55);
    float fWarmHalo   = softBlob(pw, cEclipse + vec2(0.13, 0.02), vec2(0.22, 0.13), -0.12, 2.25);

    hero = mix(hero, mix(darkBronze, warmTaupe, clamp(fWarmHalo * 1.25, 0.0, 1.0)), clamp(fBronzeRing * 0.86, 0.0, 0.88));
    hero = mix(hero, vec3(0.018, 0.012, 0.008), clamp(fVoidCore * 0.98, 0.0, 0.98));

    // Subtle lift on upper-right rim behind the dark eclipse (exact cool sky halo)
    float upperRim = softBlob(pw, cEclipse + vec2(-0.08, -0.09), vec2(0.24, 0.10), -0.15, 2.8);
    hero += skyBright * upperRim * 0.28;

    // Dashboard palette (restrained dark matte emerald-teal so charts/maps pop sharply)
    vec3 dash = vec3(0.020, 0.026, 0.024);
    dash += vec3(0.04, 0.24, 0.19) * fBlueMain * 0.65;
    dash += vec3(0.06, 0.30, 0.26) * fSage * 0.55;
    dash += vec3(0.03, 0.14, 0.24) * fBlueCorner * 0.55;
    dash += vec3(0.11, 0.09, 0.06) * fMauve * 0.28;

    col = mix(hero, dash, u_mode);

    // Tactile photographic film grain / stipple texture matching reference
    float gSeed = floor(u_time * 12.0) * 0.41;
    float g1 = hash21(gl_FragCoord.xy + gSeed);
    float g2 = hash21(gl_FragCoord.xy * 0.5 + gSeed * 1.3 + 27.1);
    float grain = (g1 * 0.62 + g2 * 0.38) - 0.5;
    float luma = dot(col, vec3(0.299, 0.587, 0.114));
    float grainStrength = mix(0.115, 0.038, u_mode);
    col += grain * grainStrength * (0.28 + 1.25 * smoothstep(0.01, 0.48, luma));

    // Soft tone curve so highlights stay creamy & blacks stay rich
    col = clamp(col, 0.0, 1.0);
    gl_FragColor = vec4(col, 1.0);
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

export default function ShaderBackground({ mode = 'hero' }) {
  const canvasRef = useRef(null);
  const modeRef = useRef(mode === 'dashboard' ? 1 : 0);

  useEffect(() => {
    modeRef.current = mode === 'dashboard' ? 1 : 0;
  }, [mode]);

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
    const uMode = gl.getUniformLocation(prog, 'u_mode');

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
    let modeMix = modeRef.current;
    const start = performance.now();

    const render = (now) => {
      if (document.hidden) {
        rafId = requestAnimationFrame(render);
        return;
      }
      modeMix += (modeRef.current - modeMix) * 0.08;
      gl.uniform1f(uTime, reduceMotion ? 0 : (now - start) * 0.001);
      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform1f(uMode, modeMix);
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
      className={`fixed inset-0 z-0 pointer-events-none select-none overflow-hidden ${
        mode === 'dashboard' ? 'hv-shader-fallback-dash' : 'hv-shader-fallback-hero'
      }`}
    >
      <canvas ref={canvasRef} className="w-full h-full block pointer-events-none select-none" />
    </div>
  );
}
