import React, { useMemo, useState } from 'react';
import { Search, ArrowUpRight, ShieldCheck } from 'lucide-react';
import verifiedData from '../data/verifiedZones.json';
import { AnimatedNumber } from './SmoothValue';

const CLUSTERS = verifiedData.clusters || [];

function getSupportMeta(events) {
  if (events >= 10) return { label: 'Very High', color: '#EF4444', bg: 'rgba(239,68,68,0.16)', text: '#F4F7FB' };
  if (events >= 5) return { label: 'High', color: '#F4F7FB', bg: 'rgba(244,247,251,0.14)', text: '#05070B' };
  return { label: 'Moderate', color: '#3B82F6', bg: 'rgba(59,130,246,0.16)', text: '#F4F7FB' };
}

export default function ComparativeMatrix({ onInspectCluster }) {
  const [searchTerm, setSearchTerm] = useState('');
  const [tier, setTier] = useState('ALL');

  const maxEvents = Math.max(1, ...CLUSTERS.map((c) => c.events));

  const countryStats = useMemo(() => {
    const map = new Map();
    for (const c of CLUSTERS) {
      map.set(c.country, (map.get(c.country) || 0) + c.events);
    }
    return [...map.entries()].sort((a, b) => b[1] - a[1]);
  }, []);

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return CLUSTERS.filter((c) => {
      const matchQ = !q || c.country.toLowerCase().includes(q) || c.id.toLowerCase().includes(q);
      const matchTier =
        tier === 'ALL' ||
        (tier === '10+' && c.events >= 10) ||
        (tier === '5-9' && c.events >= 5 && c.events <= 9) ||
        (tier === '2-4' && c.events <= 4);
      return matchQ && matchTier;
    });
  }, [searchTerm, tier]);

  const FILTERS = [
    { id: 'ALL', label: 'All', count: CLUSTERS.length },
    { id: '10+', label: '10+ events', count: CLUSTERS.filter((c) => c.events >= 10).length },
    { id: '5-9', label: '5–9', count: CLUSTERS.filter((c) => c.events >= 5 && c.events <= 9).length },
    { id: '2-4', label: '2–4', count: CLUSTERS.filter((c) => c.events <= 4).length },
  ];

  return (
    <div className="space-y-5">
      {/* Clean Overview Header */}
      <div className="hv-panel p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1">
            <h2 className="font-display text-2xl sm:text-3xl font-semibold hv-ink">
              Verified Coverage Zones
            </h2>
            <p className="text-xs hv-muted">
              Empirically supported regions with repeated historical avalanche records.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 hv-dim" />
              <input
                type="text"
                placeholder="Filter country..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="hv-input rounded-full pl-9 pr-4 py-1.5 text-xs w-44"
              />
            </div>

            <div className="hv-subtle rounded-full p-1 inline-flex flex-wrap gap-1">
              {FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setTier(f.id)}
                  className={`rounded-full px-3 py-1 text-[11px] font-medium hv-color-smooth cursor-pointer inline-flex items-center gap-1.5 ${
                    tier === f.id ? 'hv-pill-white font-semibold' : 'hv-muted hover:text-[#F4F7FB]'
                  }`}
                >
                  <span>{f.label}</span>
                  <span className="font-mono text-[10px] opacity-75">{f.count}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Regional summary strip */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5 border-t border-white/[0.08] pt-4">
          {countryStats.slice(0, 5).map(([country, events]) => (
            <button
              key={country}
              type="button"
              onClick={() => setSearchTerm(searchTerm === country ? '' : country)}
              className={`hv-card hv-card-hover rounded-2xl p-3.5 text-left cursor-pointer hv-color-smooth ${
                searchTerm.toLowerCase() === country.toLowerCase() ? 'border-[#3B82F6]' : ''
              }`}
            >
              <div className="text-[11px] hv-muted truncate">{country}</div>
              <div className="mt-1 flex items-baseline gap-1 font-mono">
                <span className="text-xl font-semibold hv-ink">
                  <AnimatedNumber value={events} />
                </span>
                <span className="text-[10px] hv-dim">events</span>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Airy Visual Zone Card Grid (replaces dense 11-column table) */}
      {filtered.length === 0 ? (
        <div className="hv-panel p-10 text-center text-xs hv-muted">
          No verified zones match this filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filtered.map((c) => {
            const meta = getSupportMeta(c.events);
            const pct = Math.max(8, Math.round((c.events / maxEvents) * 100));
            return (
              <div
                key={c.id}
                className="hv-card hv-card-hover flex flex-col justify-between gap-4 p-4"
                style={{ borderTop: `2px solid ${meta.color}` }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 flex-shrink-0 hv-color-smooth" style={{ color: meta.color }} />
                      <h3 className="font-display text-base font-semibold hv-ink truncate">
                        {c.country}
                      </h3>
                    </div>
                    <div className="mt-0.5 font-mono text-[11px] hv-dim">
                      {c.lat.toFixed(1)}°N, {c.lng.toFixed(1)}°E
                    </div>
                  </div>
                  <span
                    className="rounded-full px-2.5 py-0.5 font-mono text-[11px] font-bold flex-shrink-0"
                    style={{ backgroundColor: meta.color, color: meta.text }}
                  >
                    {c.events}
                  </span>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="hv-dim">Data Density</span>
                    <span className="font-mono font-semibold" style={{ color: meta.color }}>
                      {meta.label}
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full hv-color-smooth"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: meta.color,
                        boxShadow: `0 0 10px ${meta.color}66`,
                      }}
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-white/[0.08] pt-3">
                  <div className="font-mono text-[11px] hv-muted">
                    {c.elevation}m avg
                  </div>
                  <button
                    type="button"
                    onClick={() => onInspectCluster?.(c)}
                    className="hv-pill-white inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-semibold cursor-pointer"
                  >
                    Inspect <ArrowUpRight className="w-3 h-3" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
