import React, { useEffect, useRef } from 'react';

const VERTEX_SHADER = `
  attribute vec2 a_position;
  varying vec2 v_uv;
  void main() {
    v_uv = a_position * 0.5 + 0.5;
    gl_Position = vec4(a_position, 0.0, 1.0);
  }
`;

// Unified live-animated moody ambient-orb WebGL shader applied consistently
// across every page of the site (zero mode switching / zero tab glitches).
// Luminance is toned down and filmically rolled off so crisp white UI text
// remains effortlessly readable everywhere. Strictly non-interactive with mouse.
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
    float t = u_time * 0.36;

    // Gentle autonomous liquid drift
    vec2 warp = vec2(
      sin(p.y * 2.3 + t * 0.62) * 0.042 + cos(p.x * 1.8 - t * 0.46) * 0.028,
      cos(p.x * 2.1 + t * 0.52) * 0.036 + sin(p.y * 1.7 + t * 0.68) * 0.026
    );
    vec2 pw = p + warp;

    // Deep pitch-obsidian base
    vec3 col = vec3(0.008, 0.011, 0.016);

    // Drifting ambient orbs (exact reference palette, moody low-glare exposure)
    vec2 cBlueMain = vec2(
      0.34 * aspect * 0.55 + sin(t * 0.58) * 0.14,
      -0.08 + cos(t * 0.45) * 0.10
    );
    vec2 cBlueCorner = vec2(
      0.68 * aspect * 0.55 + cos(t * 0.42 + 1.0) * 0.12,
      -0.30 + sin(t * 0.50) * 0.08
    );
    vec2 cBlueArcTop = vec2(
      0.16 * aspect * 0.55 + sin(t * 0.48 + 2.2) * 0.11,
      0.30 + cos(t * 0.39) * 0.08
    );
    vec2 cEclipse = vec2(
      0.20 * aspect * 0.55 + sin(t * 0.36 + 0.6) * 0.09,
      0.26 + cos(t * 0.44 + 0.3) * 0.07
    );
    vec2 cSage = vec2(
      -0.08 * aspect * 0.55 + cos(t * 0.44 + 1.7) * 0.14,
      -0.34 + sin(t * 0.52 + 0.8) * 0.08
    );
    vec2 cSkyLeft = vec2(
      -0.78 * aspect * 0.55 + sin(t * 0.34 + 2.9) * 0.15,
      -0.02 + cos(t * 0.40 + 1.4) * 0.13
    );
    vec2 cMauve = vec2(
      0.86 * aspect * 0.55 + sin(t * 0.30 + 4.0) * 0.09,
      0.18 + cos(t * 0.37 + 2.1) * 0.12
    );

    float fBlueMain   = softBlob(pw, cBlueMain,   vec2(0.56, 0.44), -0.35 + sin(t * 0.24) * 0.14, 1.50);
    float fBlueCorner = softBlob(pw, cBlueCorner, vec2(0.50, 0.36),  0.18, 1.60);
    float fBlueArc    = softBlob(pw, cBlueArcTop, vec2(0.46, 0.30), -0.22, 1.95);
    float fSage       = softBlob(pw, cSage,       vec2(0.32, 0.26),  0.20, 2.05);
    float fSkyLeft    = softBlob(pw, cSkyLeft,    vec2(0.36, 0.40),  0.10, 1.85);
    float fMauve      = softBlob(pw, cMauve,      vec2(0.28, 0.40), -0.15, 2.15);

    float dLeft = length((pw - cSkyLeft) / vec2(0.28, 0.31));
    float skyRim = exp(-pow((dLeft - 0.85) * 3.4, 2.0));

    // Restrained moody cobalt, steel-cerulean, muted sage, taupe-bronze, dusty mauve
    vec3 cobaltDeep  = vec3(0.055, 0.195, 0.415);
    vec3 cerulean    = vec3(0.110, 0.295, 0.475);
    vec3 skySoft     = vec3(0.210, 0.370, 0.485);
    vec3 sageOlive   = vec3(0.185, 0.255, 0.220);
    vec3 warmTaupe   = vec3(0.265, 0.215, 0.165);
    vec3 darkBronze  = vec3(0.125, 0.088, 0.052);
    vec3 dustyMauve  = vec3(0.320, 0.220, 0.270);

    col += cobaltDeep * clamp(fBlueMain * 1.05 + fBlueCorner * 0.88 + fBlueArc * 0.65, 0.0, 1.25);
    col += cerulean   * clamp(fBlueMain * 0.56 + fBlueCorner * 0.45 + fBlueArc * 0.24, 0.0, 0.90);
    col += skySoft    * clamp(pow(max(fBlueMain, 0.0), 1.8) * 0.34 + fSkyLeft * 0.38 + skyRim * 0.24, 0.0, 0.65);
    col += sageOlive  * fSage * 0.72;
    col += dustyMauve * fMauve * 0.36;

    // Signature eclipsed warm taupe/bronze ring & pitch-dark oval core
    float fBronzeRing = softBlob(pw, cEclipse + vec2(0.05, 0.02), vec2(0.30, 0.17), -0.18, 1.85);
    float fVoidCore   = softBlob(pw, cEclipse, vec2(0.18, 0.095), -0.20, 2.55);
    float fWarmHalo   = softBlob(pw, cEclipse + vec2(0.13, 0.02), vec2(0.22, 0.13), -0.12, 2.25);

    col = mix(col, mix(darkBronze, warmTaupe, clamp(fWarmHalo * 1.20, 0.0, 1.0)), clamp(fBronzeRing * 0.88, 0.0, 0.88));
    col = mix(col, vec3(0.012, 0.009, 0.006), clamp(fVoidCore * 0.98, 0.0, 0.98));

    float upperRim = softBlob(pw, cEclipse + vec2(-0.08, -0.09), vec2(0.24, 0.10), -0.15, 2.8);
    col += skySoft * upperRim * 0.20;

    // Soft photographic shoulder so highlights never clip into glare behind white text
    col = col / (1.0 + col * 0.62);

    // Tactile photographic film grain / stipple texture
    float gSeed = floor(u_time * 10.0) * 0.41;
    float g1 = hash21(gl_FragCoord.xy + gSeed);
    float g2 = hash21(gl_FragCoord.xy * 0.5 + gSeed * 1.3 + 27.1);
    float grain = (g1 * 0.62 + g2 * 0.38) - 0.5;
    float luma = dot(col, vec3(0.299, 0.587, 0.114));
    col += grain * 0.072 * (0.30 + 1.10 * smoothstep(0.01, 0.38, luma));

    // Gentle edge vignette for editorial depth
    float vig = smoothstep(1.42, 0.35, length((uv - 0.5) * vec2(1.12, 1.04)));
    col *= mix(0.68, 1.0, vig);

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
      {/* Subtle dark veil so foreground text stays effortlessly readable at all times */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(180deg, rgba(4,6,9,0.22) 0%, rgba(4,6,9,0.10) 45%, rgba(4,6,9,0.34) 100%)',
        }}
      />
    </div>
  );
}
