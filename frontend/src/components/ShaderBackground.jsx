import React, { useEffect, useRef } from 'react';

const VERTEX_SHADER = `
  attribute vec2 a_position;
  varying vec2 v_uv;
  void main() {
    v_uv = a_position * 0.5 + 0.5;
    gl_Position = vec4(a_position, 0.0, 1.0);
  }
`;

// Live-animated grainy obsidian ambient-orb WebGL shader.
// Strictly non-interactive with mouse/pointer input.
const FRAGMENT_SHADER = `
  precision highp float;
  varying vec2 v_uv;
  uniform float u_time;
  uniform vec2 u_resolution;
  uniform float u_mode; // 0.0 = hero (cobalt/cyan/bronze/mauve), 1.0 = dashboard (subtle emerald-teal tint)

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float softOrb(vec2 p, vec2 center, vec2 radii, float softness) {
    vec2 d = (p - center) / radii;
    float r2 = dot(d, d);
    return exp(-r2 * softness);
  }

  void main() {
    float aspect = max(u_resolution.x / max(u_resolution.y, 1.0), 0.5);
    vec2 uv = v_uv;
    // Aspect-corrected coordinates centered at (0, 0)
    vec2 p = (uv - 0.5) * vec2(aspect, 1.0);
    float t = u_time * 0.16;

    // Pure near-black base matching Image 1
    vec3 col = vec3(0.016, 0.020, 0.028);

    // Subtle organic slow-drifting positions (purely autonomous time-based)
    vec2 cBlueMain = vec2(
      0.24 * aspect * 0.5 + sin(t * 0.85) * 0.11,
      0.06 + cos(t * 0.62) * 0.08
    );
    vec2 cVoidCutout = vec2(
      cBlueMain.x - 0.10 + sin(t * 0.45 + 1.2) * 0.04,
      cBlueMain.y + 0.16 + cos(t * 0.52) * 0.04
    );
    vec2 cSkyLeft = vec2(
      -0.46 * aspect * 0.5 + cos(t * 0.58 + 0.6) * 0.10,
      -0.08 + sin(t * 0.72) * 0.09
    );
    vec2 cSageBridge = vec2(
      -0.08 + sin(t * 0.51 + 2.4) * 0.13,
      -0.36 + cos(t * 0.44) * 0.06
    );
    vec2 cMauveEdge = vec2(
      0.56 * aspect * 0.5 + sin(t * 0.42 + 4.1) * 0.06,
      -0.06 + cos(t * 0.63 + 1.1) * 0.10
    );

    // Hero palette (exact Image 1 tones: cobalt blue, icy sky, muted olive-sage, dark warm bronze core, dusty mauve edge)
    vec3 cobaltBlue  = vec3(0.11, 0.44, 0.84);
    vec3 ceruleanSky = vec3(0.38, 0.71, 0.91);
    vec3 sageOlive   = vec3(0.32, 0.47, 0.43);
    vec3 warmBronze  = vec3(0.29, 0.21, 0.13);
    vec3 dustyMauve  = vec3(0.62, 0.42, 0.50);

    // Dashboard palette (Image 2 matte dark obsidian with restrained emerald-teal wash)
    vec3 dEmerald    = vec3(0.04, 0.22, 0.18);
    vec3 dTeal       = vec3(0.06, 0.30, 0.27);
    vec3 dDeepBlue   = vec3(0.04, 0.14, 0.22);
    vec3 dAmberHint  = vec3(0.13, 0.10, 0.06);

    float oBlue  = softOrb(p, cBlueMain, vec2(0.56, 0.48), 1.35);
    float oSky   = softOrb(p, cSkyLeft, vec2(0.42, 0.46), 1.65);
    float oSage  = softOrb(p, cSageBridge, vec2(0.44, 0.34), 1.85);
    float oMauve = softOrb(p, cMauveEdge, vec2(0.30, 0.48), 2.15);

    // Luminous rim around left sky orb (like Image 1 slide 2)
    float dSkyRim = length((p - cSkyLeft) / vec2(0.34, 0.36));
    float skyRim = exp(-pow((dSkyRim - 0.86) * 3.1, 2.0));

    // Inner dark eclipsed bronze/black pocket carving into the blue orb (exact Image 1 slide 1 motif)
    float voidMask = softOrb(p, cVoidCutout, vec2(0.24, 0.18), 2.1);
    float bronzeRim = softOrb(p, cVoidCutout + vec2(0.02, -0.02), vec2(0.36, 0.26), 1.85);

    // Accumulate hero colors
    vec3 heroCol = vec3(0.014, 0.018, 0.024);
    heroCol += cobaltBlue * oBlue * 0.92;
    heroCol += ceruleanSky * (oBlue * oBlue * 0.38 + oSky * 0.46 + skyRim * 0.34);
    heroCol += sageOlive * oSage * 0.62;
    heroCol += dustyMauve * oMauve * 0.44;
    // Warm bronze ring transition around the dark cutout
    heroCol = mix(heroCol, heroCol * 0.45 + warmBronze * 0.72, clamp(bronzeRim * 0.68, 0.0, 0.75));
    // Carve dark espresso-black hole inside the eclipse
    heroCol = mix(heroCol, vec3(0.020, 0.014, 0.010), clamp(voidMask * 0.92, 0.0, 0.92));

    // Secondary slow cobalt sweep at bottom-right
    vec2 cCorner = vec2(0.38 * aspect * 0.5 + cos(t * 0.35) * 0.09, -0.44 + sin(t * 0.48) * 0.06);
    float oCorner = softOrb(p, cCorner, vec2(0.46, 0.32), 1.55);
    heroCol += ceruleanSky * oCorner * 0.42;

    // Subtle dashboard atmosphere (restrained so matte cards & data stay sharp)
    vec3 dashCol = vec3(0.026, 0.033, 0.031);
    dashCol += dEmerald * softOrb(p, cSkyLeft * 0.5, vec2(0.65, 0.55), 1.35) * 0.85;
    dashCol += dTeal * softOrb(p, vec2(0.0, 0.10) + vec2(sin(t * 0.4) * 0.12, 0.0), vec2(0.58, 0.42), 1.55) * 0.80;
    dashCol += dDeepBlue * oBlue * 0.55;
    dashCol += dAmberHint * oMauve * 0.35;

    col = mix(heroCol, dashCol, u_mode);

    // Subtle vignette to anchor deep black edges
    float vig = smoothstep(1.38, 0.35, length((uv - 0.5) * vec2(1.18, 1.05)));
    col *= mix(0.62, 1.0, vig);

    // Tactile analog film-grain / stipple noise matching Image 1 texture
    float grainFrame = floor(u_time * 10.0) * 0.37;
    float g1 = hash21(gl_FragCoord.xy + grainFrame);
    float g2 = hash21(gl_FragCoord.xy * 0.5 + grainFrame * 1.7 + 19.3);
    float grain = (g1 * 0.65 + g2 * 0.35) - 0.5;
    float grainStrength = mix(0.088, 0.036, u_mode);
    // Stronger grain in midtones, gentler in pitch black
    float luma = dot(col, vec3(0.299, 0.587, 0.114));
    col += grain * grainStrength * (0.35 + 1.15 * smoothstep(0.0, 0.45, luma));

    gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
  }
`;

function compileShader(gl, type, source) {
  const s = gl.createShader(type);
  if (!s) return null;
  gl.shaderSource(s, source);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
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
      powerPreference: 'low-power',
    });
    if (!gl) return undefined;

    const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    if (!vs || !fs) return undefined;

    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return undefined;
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
      modeMix += (modeRef.current - modeMix) * 0.06;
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
      className={`fixed inset-0 -z-10 pointer-events-none select-none overflow-hidden ${
        mode === 'dashboard' ? 'hv-shader-fallback-dash' : 'hv-shader-fallback-hero'
      }`}
    >
      <canvas ref={canvasRef} className="w-full h-full block pointer-events-none select-none" />
    </div>
  );
}
