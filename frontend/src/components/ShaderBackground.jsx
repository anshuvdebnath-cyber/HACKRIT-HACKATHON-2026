import React, { useEffect, useRef } from 'react';

const VERTEX_SHADER = `
  attribute vec2 a_position;
  varying vec2 v_uv;
  void main() {
    v_uv = a_position * 0.5 + 0.5;
    gl_Position = vec4(a_position, 0.0, 1.0);
  }
`;

// Optical fluted-glass glacial shader matching OUTPOST-HACKATHON (Grantly) aesthetic
const FRAGMENT_SHADER = `
  precision highp float;
  varying vec2 v_uv;
  uniform float u_time;
  uniform vec2 u_resolution;
  uniform float u_dark;

  float hash(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  vec3 sampleLightScene(vec2 p, float t) {
    float w1 = sin(p.x * 3.4 + p.y * 2.8 - t * 0.8 + sin(p.y * 3.0 + t * 0.5) * 0.62);
    float w2 = cos(p.x * 2.8 - p.y * 3.2 + t * 0.65 + cos(p.x * 2.2 - t * 0.42) * 0.48);
    float ribbon = sin((p.x * 1.15 + p.y * 0.95) * 5.0 - t * 0.85 + w1 * 0.55);

    float sunAxis = p.x * 0.76 + p.y * 0.82 - 0.92 + sin(p.y * 2.6 - t * 0.68) * 0.22;
    float sunBeam = exp(-pow(sunAxis * 2.35, 2.0));
    float secondaryRay = exp(-pow((p.x * 0.82 + p.y * 0.65 - 0.58 + cos(p.y * 3.2 + t * 0.58) * 0.18) * 3.4, 2.0));
    float peachGlow = exp(-pow((p.x * 0.68 - p.y * 0.48 - 0.12 + cos(p.x * 2.2 + t * 0.5) * 0.24) * 2.4, 2.0));

    vec3 cobaltDeep     = vec3(0.22, 0.37, 0.78);
    vec3 periwinkleDeep = vec3(0.31, 0.47, 0.85);
    vec3 lavenderLilac  = vec3(0.68, 0.72, 0.91);
    vec3 icyAqua        = vec3(0.70, 0.89, 0.92);
    vec3 deepAquaShadow = vec3(0.30, 0.45, 0.59);
    vec3 champagneWarm  = vec3(1.00, 0.90, 0.76);
    vec3 pureLight      = vec3(1.00, 0.98, 0.95);

    vec3 col = mix(cobaltDeep, periwinkleDeep, smoothstep(-0.75, 0.35, w1));
    col = mix(col, lavenderLilac, smoothstep(-0.35, 0.70, w1 * 0.55 + ribbon * 0.25 + (p.x - 0.26) * 0.85));

    float aquaWeight = smoothstep(-0.05, 0.90, (p.x - 0.22) * 1.15 - (p.y - 0.58) * 0.75 + w2 * 0.38);
    vec3 aquaBand = mix(deepAquaShadow, icyAqua, smoothstep(-0.55, 0.55, ribbon * 0.65 + w2 * 0.45));
    col = mix(col, aquaBand, aquaWeight * 0.88);

    float warmLight = clamp(sunBeam * 1.12 + secondaryRay * 0.48 + peachGlow * 0.30, 0.0, 1.0);
    col = mix(col, champagneWarm, warmLight);
    col = mix(col, pureLight, smoothstep(0.62, 0.98, sunBeam + secondaryRay * 0.35) * 0.55);
    return col;
  }

  vec3 sampleDarkScene(vec2 p, float t) {
    float w1 = sin(p.x * 3.2 + p.y * 2.6 - t * 0.8 + cos(p.y * 2.8 + t * 0.5) * 0.58);
    float w2 = cos(p.x * 2.6 - p.y * 2.9 + t * 0.62);
    float ribbon = sin((p.x * 1.1 + p.y * 0.9) * 5.0 - t * 0.82 + w1 * 0.5);

    float mintBeam = exp(-pow((p.x * 0.75 + p.y * 0.74 - 0.88 + sin(p.y * 2.6 - t * 0.65) * 0.24) * 2.35, 2.0));
    float secondaryMint = exp(-pow((p.x * 0.80 + p.y * 0.60 - 0.54 + cos(p.y * 3.0 + t * 0.55) * 0.18) * 3.3, 2.0));
    float tealFill = exp(-pow((p.x * 0.70 - p.y * 0.50 - 0.15 + cos(p.x * 2.2 + t * 0.5) * 0.22) * 2.5, 2.0));

    vec3 deepAbyss     = vec3(0.01, 0.09, 0.16);
    vec3 forestPine    = vec3(0.02, 0.22, 0.16);
    vec3 richEmerald   = vec3(0.04, 0.50, 0.34);
    vec3 vibrantJade   = vec3(0.18, 0.79, 0.53);
    vec3 mintHighlight = vec3(0.84, 0.99, 0.89);

    vec3 col = mix(deepAbyss, forestPine, smoothstep(-0.7, 0.65, w2 + ribbon * 0.3 + p.x * 0.45));
    col = mix(col, richEmerald, smoothstep(-0.55, 0.68, w1 * 0.6 + ribbon * 0.25 + (p.x - 0.24) * 0.75));
    col = mix(col, vibrantJade, clamp(mintBeam + secondaryMint * 0.45 + tealFill * 0.38, 0.0, 1.0));
    col = mix(col, mintHighlight, smoothstep(0.58, 0.98, mintBeam + secondaryMint * 0.3) * 0.52);
    return col;
  }

  void main() {
    vec2 uv = v_uv;
    float t = u_time * 1.1;

    float fluteWidth = clamp(u_resolution.x / 120.0, 10.0, 15.0);
    float strips = floor(u_resolution.x / fluteWidth);
    float stripPos = uv.x * strips;
    float x = fract(stripPos) * 2.0 - 1.0;

    float lensCurve = sign(x) * pow(abs(x), 1.25) * 0.95;
    float arc = sqrt(max(0.02, 1.0 - lensCurve * lensCurve));
    float ny = sin(uv.y * 5.0 - t * 0.68 + floor(stripPos) * 0.41) * 0.09;
    vec3 normal = normalize(vec3(lensCurve * 1.45, ny, arc));

    vec3 incident = vec3(0.0, 0.0, -1.0);
    vec3 refrR = refract(incident, normal, 1.0 / 1.485);
    vec3 refrG = refract(incident, normal, 1.0 / 1.520);
    vec3 refrB = refract(incident, normal, 1.0 / 1.555);

    float standOff = 0.09;
    vec2 offR = (refrR.xy / max(abs(refrR.z), 0.16)) * vec2(standOff, standOff * 0.5);
    vec2 offG = (refrG.xy / max(abs(refrG.z), 0.16)) * vec2(standOff, standOff * 0.5);
    vec2 offB = (refrB.xy / max(abs(refrB.z), 0.16)) * vec2(standOff, standOff * 0.5);

    float jitter = (hash(gl_FragCoord.xy) - 0.5) * 0.002;
    vec3 accum = vec3(0.0);
    for (int i = -1; i <= 1; i++) {
      float fi = float(i) * 0.0038 + jitter;
      vec2 stepUv = vec2(fi * 0.22, fi * 1.1);
      vec3 sR = mix(sampleLightScene(uv + offR + stepUv, t), sampleDarkScene(uv + offR + stepUv, t), u_dark);
      vec3 sG = mix(sampleLightScene(uv + offG + stepUv, t), sampleDarkScene(uv + offG + stepUv, t), u_dark);
      vec3 sB = mix(sampleLightScene(uv + offB + stepUv, t), sampleDarkScene(uv + offB + stepUv, t), u_dark);
      accum += vec3(sR.r, sG.g, sB.b);
    }
    vec3 refracted = accum / 3.0;

    float waveLuma = dot(refracted, vec3(0.299, 0.587, 0.114));
    vec3 lightDir = normalize(vec3(-0.38, 0.62, 0.68));
    vec3 halfVec = normalize(lightDir + vec3(0.0, 0.0, 1.0));
    float spec = pow(max(dot(normal, halfVec), 0.0), 48.0) * 0.72;
    float pinstripe = exp(-pow((x - 0.24) * 8.0, 2.0)) * 0.09 * (0.35 + 0.65 * waveLuma);
    float seam = smoothstep(0.0, 0.22, 1.0 - abs(x));
    float groove = mix(0.955, 1.0, seam);

    vec3 specCol = mix(vec3(1.0, 0.98, 0.95), vec3(0.85, 0.99, 0.92), u_dark);
    vec3 finalCol = refracted * mix(0.965, 1.025, arc) * groove + specCol * (spec * 0.16 + pinstripe);
    gl_FragColor = vec4(clamp(finalCol, 0.0, 1.0), 1.0);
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

export default function ShaderBackground({ isDark = false }) {
  const canvasRef = useRef(null);
  const darkRef = useRef(isDark ? 1 : 0);

  useEffect(() => {
    darkRef.current = isDark ? 1 : 0;
  }, [isDark]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    const gl = canvas.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'low-power' });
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
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const posLoc = gl.getAttribLocation(prog, 'a_position');
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

    const uTime = gl.getUniformLocation(prog, 'u_time');
    const uRes = gl.getUniformLocation(prog, 'u_resolution');
    const uDark = gl.getUniformLocation(prog, 'u_dark');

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
    let darkMix = darkRef.current;
    const start = performance.now();

    const render = (now) => {
      if (document.hidden) {
        rafId = requestAnimationFrame(render);
        return;
      }
      darkMix += (darkRef.current - darkMix) * 0.08;
      gl.uniform1f(uTime, reduceMotion ? 0 : (now - start) * 0.001);
      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform1f(uDark, darkMix);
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
      className={`fixed inset-0 -z-10 pointer-events-none ${isDark ? 'shader-fallback-dark' : 'shader-fallback-light'}`}
    >
      <canvas ref={canvasRef} className="w-full h-full block" />
    </div>
  );
}
