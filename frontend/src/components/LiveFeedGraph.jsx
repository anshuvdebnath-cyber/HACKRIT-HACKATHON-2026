import React, { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { Activity, RefreshCw, WifiOff, Terminal, ChevronDown, ChevronUp } from 'lucide-react';
import { fetchLiveFeed } from '../services/riskService';

gsap.registerPlugin(useGSAP);

const POLL_INTERVAL_SEC = 5;
const MAX_POINTS = 28;

const METRICS = [
  { id: 'score', label: 'Avalanche Index', unit: '/100', get: (p) => p.score },
  { id: 'windMs', label: 'Wind Speed', unit: 'm/s', get: (p) => p.windMs },
  { id: 'tempC', label: 'Temperature', unit: '°C', get: (p) => p.tempC },
  { id: 'latencyMs', label: 'API Latency', unit: 'ms', get: (p) => p.latencyMs },
];

function formatClock(iso) {
  if (!iso) return '--:--:--';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '--:--:--';
  return d.toLocaleTimeString([], { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

function buildSmoothPath(coords) {
  if (coords.length === 0) return '';
  if (coords.length === 1) return `M ${coords[0].x} ${coords[0].y}`;
  let d = `M ${coords[0].x} ${coords[0].y}`;
  for (let i = 0; i < coords.length - 1; i++) {
    const p0 = coords[i];
    const p1 = coords[i + 1];
    const cx = (p0.x + p1.x) / 2;
    d += ` C ${cx} ${p0.y}, ${cx} ${p1.y}, ${p1.x} ${p1.y}`;
  }
  return d;
}

export default function LiveFeedGraph({ sectorId = null, compact = false }) {
  const [samples, setSamples] = useState([]);
  const [logs, setLogs] = useState([]);
  const [showLogs, setShowLogs] = useState(!compact);
  const [metricId, setMetricId] = useState('score');
  const [status, setStatus] = useState('connecting'); // connecting | live | cached | offline
  const [latestMeta, setLatestMeta] = useState(null);
  const [displayValue, setDisplayValue] = useState(null);

  const rootRef = useRef(null);
  const progressRef = useRef(null);
  const pulseRef = useRef(null);
  const lineRef = useRef(null);
  const valueProxyRef = useRef({ v: 0 });
  const mountedRef = useRef(true);

  const metric = METRICS.find((m) => m.id === metricId) || METRICS[0];

  // Smooth 5-second GSAP countdown bar
  const restartProgressBar = () => {
    const el = progressRef.current;
    if (!el) return;
    gsap.killTweensOf(el);
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      gsap.set(el, { scaleX: 1, transformOrigin: 'left center' });
      return;
    }
    gsap.fromTo(
      el,
      { scaleX: 0, transformOrigin: 'left center' },
      { scaleX: 1, duration: POLL_INTERVAL_SEC, ease: 'none' }
    );
  };

  const pullSnapshot = async (force = false) => {
    const reqT0 = performance.now();
    try {
      const res = await fetchLiveFeed(sectorId, force);
      if (!mountedRef.current) return;
      if (!res || !res.sector) {
        setStatus('offline');
        restartProgressBar();
        return;
      }
      const roundTripMs = Math.round(performance.now() - reqT0);
      const nextPoint = {
        time: res.timestamp,
        label: formatClock(res.timestamp),
        score: Number(res.sector.score ?? 0),
        windMs: Number(res.sector.windMs ?? 0),
        tempC: res.sector.tempC != null ? Number(res.sector.tempC) : null,
        latencyMs: Number(res.latencyMs ?? roundTripMs),
      };
      setLatestMeta({ ...res, clientRoundTripMs: roundTripMs });
      if (Array.isArray(res.logs)) {
        setLogs(res.logs);
      }
      setStatus(
        res.sector.weatherSource === 'open-meteo-live'
          ? 'live'
          : res.sector.weatherSource === 'open-meteo-stale-cache'
            ? 'cached'
            : 'offline'
      );
      setSamples((prev) => [...prev.slice(-(MAX_POINTS - 1)), nextPoint]);
      restartProgressBar();
    } catch {
      if (!mountedRef.current) return;
      setStatus('offline');
      restartProgressBar();
    }
  };

  useEffect(() => {
    mountedRef.current = true;
    setSamples([]);
    setStatus('connecting');
    pullSnapshot(false);
    const id = setInterval(() => pullSnapshot(false), POLL_INTERVAL_SEC * 1000);
    return () => {
      mountedRef.current = false;
      clearInterval(id);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sectorId]);

  const activeValues = samples
    .map((s) => metric.get(s))
    .filter((v) => typeof v === 'number' && Number.isFinite(v));
  const latestVal = activeValues.length ? activeValues[activeValues.length - 1] : null;

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        if (latestVal != null) {
          gsap.to(valueProxyRef.current, {
            v: latestVal,
            duration: 0.65,
            ease: 'power2.out',
            onUpdate: () => {
              setDisplayValue(valueProxyRef.current.v);
            },
          });
        }
        if (pulseRef.current) {
          gsap.fromTo(
            pulseRef.current,
            { scale: 0.8, autoAlpha: 0.9 },
            { scale: 2.35, autoAlpha: 0, duration: 0.9, ease: 'power2.out' }
          );
        }
        if (lineRef.current) {
          gsap.fromTo(
            lineRef.current,
            { autoAlpha: 0.72 },
            { autoAlpha: 1, duration: 0.45, ease: 'power2.out' }
          );
        }
      });
      mm.add('(prefers-reduced-motion: reduce)', () => {
        if (latestVal != null) setDisplayValue(latestVal);
      });
      return () => mm.revert();
    },
    { scope: rootRef, dependencies: [samples.length, metricId, latestVal] }
  );

  const W = 720;
  const H = compact ? 110 : 185;
  const padX = 16;
  const padY = 18;
  const plotW = W - padX * 2;
  const plotH = H - padY * 2;

  const validSamples = samples.filter((s) => {
    const v = metric.get(s);
    return typeof v === 'number' && Number.isFinite(v);
  });

  const minRaw = validSamples.length ? Math.min(...validSamples.map(metric.get)) : 0;
  const maxRaw = validSamples.length ? Math.max(...validSamples.map(metric.get)) : 100;
  const isFlat = validSamples.length >= 2 && Math.abs(maxRaw - minRaw) < 0.001;
  const span = Math.max(metricId === 'score' ? 10 : metricId === 'tempC' ? 2 : 5, maxRaw - minRaw);
  const yMin = minRaw - span * 0.25;
  const yMax = maxRaw + span * 0.25;

  const coords = validSamples.map((s, idx) => {
    const x =
      validSamples.length === 1
        ? padX + plotW / 2
        : padX + (idx / (validSamples.length - 1)) * plotW;
    const norm = (metric.get(s) - yMin) / Math.max(0.001, yMax - yMin);
    const y = padY + plotH - norm * plotH;
    return { x, y, raw: metric.get(s), label: s.label };
  });

  const linePath = buildSmoothPath(coords);
  const areaPath =
    coords.length >= 2
      ? `${linePath} L ${coords[coords.length - 1].x} ${H - padY} L ${coords[0].x} ${H - padY} Z`
      : '';
  const lastPt = coords[coords.length - 1] || null;

  const statusLabel =
    status === 'live'
      ? `LIVE · ${POLL_INTERVAL_SEC}s`
      : status === 'cached'
        ? `CACHED · ${POLL_INTERVAL_SEC}s`
        : status === 'offline'
          ? 'OFFLINE'
          : 'CONNECTING';

  return (
    <div ref={rootRef} className="hv-panel overflow-hidden p-5 space-y-4">
      {/* Header Row */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#05070B]/70 px-2.5 py-0.5 text-[10px] font-mono uppercase tracking-[0.12em] hv-ink">
              {status === 'offline' ? (
                <WifiOff className="w-3 h-3 text-[#F4F7FB]/70" />
              ) : (
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{
                    backgroundColor: status === 'live' ? '#3B82F6' : '#F4F7FB',
                    boxShadow: status === 'live' ? '0 0 10px rgba(59,130,246,0.95)' : 'none',
                  }}
                />
              )}
              {statusLabel}
            </span>
            <span className="text-[11px] font-mono hv-dim">
              {latestMeta?.sector?.name || 'Syncing sector'}
              {latestMeta?.latencyMs != null ? ` · server ${latestMeta.latencyMs}ms` : ''}
              {latestMeta?.sector?.cacheAgeSec != null ? ` · cache ${latestMeta.sector.cacheAgeSec}s` : ''}
            </span>
          </div>
          <h3 className="font-display text-lg sm:text-xl font-semibold hv-ink flex items-center gap-2">
            <Activity className="w-4 h-4 text-[#3B82F6]" />
            Real-Time Telemetry Stream
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!compact && (
            <div className="hv-subtle rounded-full p-1 inline-flex flex-wrap gap-1">
              {METRICS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMetricId(m.id)}
                  className={`rounded-full px-3 py-1 text-[11px] font-medium transition cursor-pointer ${
                    metricId === m.id ? 'hv-pill-white font-semibold' : 'hv-muted hover:text-[#F4F7FB]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          )}
          {!compact && (
            <button
              type="button"
              onClick={() => setShowLogs((s) => !s)}
              className="hv-pill-dark inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-mono cursor-pointer"
              title="Toggle live backend & Open-Meteo logs"
            >
              <Terminal className="w-3 h-3 text-[#3B82F6]" />
              <span>Logs ({logs.length})</span>
              {showLogs ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
            </button>
          )}
          <button
            type="button"
            onClick={() => pullSnapshot(true)}
            title="Force fresh Open-Meteo fetch now"
            className="hv-subtle-btn inline-flex h-8 w-8 items-center justify-center rounded-full cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Big Live Readout + Smooth SVG Graph */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 items-center">
        <div className="lg:col-span-3 space-y-1">
          <div className="text-[10px] font-mono uppercase tracking-[0.14em] hv-dim">
            {metric.label}
          </div>
          <div className="flex items-baseline gap-1.5 font-mono leading-none">
            <span className="text-3xl sm:text-4xl font-semibold tabular-nums hv-ink">
              {displayValue != null
                ? metricId === 'latencyMs'
                  ? Math.round(displayValue)
                  : displayValue.toFixed(1)
                : '—'}
            </span>
            <span className="text-xs hv-dim">{metric.unit}</span>
          </div>
          <div className="text-[10px] font-mono hv-muted pt-1">
            {samples.length} live {samples.length === 1 ? 'sample' : 'samples'} · obs{' '}
            {latestMeta?.sector?.observationTime
              ? String(latestMeta.sector.observationTime).replace('T', ' ').slice(5, 16)
              : '—'}
          </div>
          {isFlat && metricId !== 'latencyMs' && (
            <div className="text-[10px] hv-dim leading-snug pt-1">
              Line is flat because real weather hasn&apos;t shifted since the last Open-Meteo obs (~15m updates). Try{' '}
              <button
                type="button"
                onClick={() => setMetricId('latencyMs')}
                className="text-[#3B82F6] underline underline-offset-2 cursor-pointer"
              >
                API Latency
              </button>{' '}
              to see live per-tick variation.
            </div>
          )}
        </div>

        <div className="lg:col-span-9 rounded-2xl border border-white/10 bg-[#05070B]/65 p-3">
          {coords.length === 0 ? (
            <div
              className="flex items-center justify-center text-xs font-mono hv-dim"
              style={{ height: `${H}px` }}
            >
              {status === 'offline'
                ? `Backend /api/live-feed unreachable — retrying every ${POLL_INTERVAL_SEC}s…`
                : 'Waiting for first live API reading…'}
            </div>
          ) : (
            <svg viewBox={`0 0 ${W} ${H}`} className="w-full overflow-visible" style={{ height: `${H}px` }}>
              <defs>
                <linearGradient id="hvLiveAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#3B82F6" stopOpacity="0.42" />
                  <stop offset="100%" stopColor="#3B82F6" stopOpacity="0.0" />
                </linearGradient>
              </defs>

              {[0.2, 0.5, 0.8].map((t) => (
                <line
                  key={t}
                  x1={padX}
                  x2={W - padX}
                  y1={padY + plotH * t}
                  y2={padY + plotH * t}
                  stroke="rgba(244,247,251,0.08)"
                  strokeWidth="1"
                  strokeDasharray="3 4"
                />
              ))}

              {areaPath && <path d={areaPath} fill="url(#hvLiveAreaGrad)" />}

              <path
                ref={lineRef}
                d={linePath}
                fill="none"
                stroke="#3B82F6"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
                style={{ filter: 'drop-shadow(0 0 8px rgba(59,130,246,0.65))' }}
              />

              {coords.map((pt, i) => (
                <circle
                  key={`${pt.label}-${i}`}
                  cx={pt.x}
                  cy={pt.y}
                  r={i === coords.length - 1 ? 3.5 : 2}
                  fill={i === coords.length - 1 ? '#F4F7FB' : '#3B82F6'}
                  opacity={i === coords.length - 1 ? 1 : 0.72}
                />
              ))}

              {lastPt && (
                <g transform={`translate(${lastPt.x}, ${lastPt.y})`}>
                  <circle
                    ref={pulseRef}
                    cx="0"
                    cy="0"
                    r="6"
                    fill="none"
                    stroke="#3B82F6"
                    strokeWidth="2"
                  />
                  <circle cx="0" cy="0" r="4.5" fill="#F4F7FB" stroke="#3B82F6" strokeWidth="2" />
                </g>
              )}

              <text x={padX} y={H - 2} fill="rgba(244,247,251,0.52)" fontSize="10" fontFamily="JetBrains Mono">
                {coords[0].label}
              </text>
              {coords.length > 1 && (
                <text
                  x={W - padX}
                  y={H - 2}
                  textAnchor="end"
                  fill="rgba(244,247,251,0.72)"
                  fontSize="10"
                  fontFamily="JetBrains Mono"
                >
                  {coords[coords.length - 1].label}
                </text>
              )}
            </svg>
          )}
        </div>
      </div>

      {/* Live Backend & Open-Meteo Data Fetch Log Console */}
      {!compact && showLogs && (
        <div className="rounded-2xl border border-white/10 bg-[#05070B]/78 p-3.5 space-y-2">
          <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-[0.12em] hv-dim border-b border-white/[0.08] pb-1.5">
            <span className="inline-flex items-center gap-1.5">
              <Terminal className="w-3 h-3 text-[#3B82F6]" />
              Live Backend &amp; Open-Meteo Fetch Logs
            </span>
            <span>
              uptime {latestMeta?.serverUptimeSec != null ? `${latestMeta.serverUptimeSec}s` : '—'} ·{' '}
              {latestMeta?.network?.mlOnline ? 'ML online' : 'ML offline'}
            </span>
          </div>
          {logs.length === 0 ? (
            <div className="py-2 text-[11px] font-mono hv-dim">
              Restart backend (`npm run dev:all`) if logs do not appear here yet.
            </div>
          ) : (
            <div className="max-h-36 overflow-y-auto space-y-1 font-mono text-[10.5px] leading-snug pr-1">
              {logs.map((entry) => (
                <div key={entry.id} className="flex items-start gap-2">
                  <span className="hv-dim flex-shrink-0">{String(entry.time || '').slice(11, 19)}</span>
                  <span
                    className="flex-shrink-0 font-semibold"
                    style={{
                      color: entry.tag === 'OPEN-METEO' ? '#3B82F6' : '#F4F7FB',
                      opacity: entry.level === 'warn' || entry.level === 'error' ? 1 : 0.85,
                    }}
                  >
                    [{entry.tag}]
                  </span>
                  <span className="hv-muted break-all">{entry.message}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Footer note + smooth 5s GSAP countdown progress bar */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono hv-dim">
          <span>Polls /api/live-feed every {POLL_INTERVAL_SEC}s · Open-Meteo upstream cached 60s</span>
          <span>
            {latestMeta?.sector?.cacheAgeSec != null
              ? `Cache age: ${latestMeta.sector.cacheAgeSec}s`
              : 'Cache age: —'}
          </span>
        </div>
        <div className="h-[2px] w-full overflow-hidden rounded-full bg-white/10">
          <div
            ref={progressRef}
            className="h-full w-full rounded-full bg-[#3B82F6]"
            style={{ transform: 'scaleX(0)', transformOrigin: 'left center' }}
          />
        </div>
      </div>
    </div>
  );
}
