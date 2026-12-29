import React, { useState } from 'react';
import { ArrowUpDown, Search, ArrowRight } from 'lucide-react';
import { getEawsMeta } from '../services/riskService';

export default function ComparativeMatrix({ villages = [], onSelectVillage, onSwitchToMap }) {
  const [searchTerm, setSearchTerm] = useState('');
  const [filterTier, setFilterTier] = useState('ALL');
  const [sortBy, setSortBy] = useState('score');
  const [sortOrder, setSortOrder] = useState('desc');

  const matchesFilter = (v) => {
    const lvl = v.avalancheRisk?.eawsLevel ?? 1;
    if (filterTier === 'HIGH') return lvl >= 4;
    if (filterTier === 'CONSIDERABLE') return lvl === 3;
    if (filterTier === 'LOWMOD') return lvl <= 2;
    return true;
  };

  const filtered = villages.filter((v) => {
    const q = searchTerm.trim().toLowerCase();
    return (
      (!q ||
        v.name.toLowerCase().includes(q) ||
        v.region.toLowerCase().includes(q) ||
        (v.district || '').toLowerCase().includes(q)) &&
      matchesFilter(v)
    );
  });

  const getSortVal = (v) => {
    if (sortBy === 'score') return v.avalancheRisk?.score ?? 0;
    if (sortBy === 'prob') return v.avalancheRisk?.calibratedProbability ?? 0;
    if (sortBy === 'snowpack') return v.weather?.snow_depth_cm ?? 0;
    if (sortBy === 'snow72') return v.weather?.snowfall_72h_cm ?? 0;
    if (sortBy === 'slope') return v.slopeAngle ?? 0;
    if (sortBy === 'elev') return v.elevation ?? 0;
    if (sortBy === 'flood') return v.floodRisk?.score ?? 0;
    return 0;
  };

  const sorted = [...filtered].sort((a, b) =>
    sortOrder === 'desc' ? getSortVal(b) - getSortVal(a) : getSortVal(a) - getSortVal(b)
  );

  const toggleSort = (key) => {
    if (sortBy === key) setSortOrder((o) => (o === 'desc' ? 'asc' : 'desc'));
    else {
      setSortBy(key);
      setSortOrder('desc');
    }
  };

  const FILTERS = [
    { id: 'ALL', label: 'All', count: villages.length },
    { id: 'HIGH', label: 'EAWS 4–5', count: villages.filter((v) => (v.avalancheRisk?.eawsLevel ?? 1) >= 4).length },
    { id: 'CONSIDERABLE', label: 'EAWS 3', count: villages.filter((v) => v.avalancheRisk?.eawsLevel === 3).length },
    { id: 'LOWMOD', label: 'EAWS 1–2', count: villages.filter((v) => (v.avalancheRisk?.eawsLevel ?? 1) <= 2).length },
  ];

  return (
    <div className="hv-panel p-6 space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-4 border-b border-white/[0.08]">
        <div>
          <span className="text-[10px] font-mono uppercase tracking-[0.14em] hv-dim">
            Multi-Sector Matrix
          </span>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold hv-ink mt-0.5">
            Himalayan Regional Risk Overview
          </h2>
          <p className="text-xs hv-muted">
            Filters reflect live EAWS ratings. Static DGRE historical zones are listed separately.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 hv-dim" />
            <input
              type="text"
              placeholder="Search sector..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="hv-input rounded-full pl-9 pr-4 py-1.5 text-xs w-48"
            />
          </div>
          <div className="hv-subtle rounded-full p-1 flex flex-wrap gap-1">
            {FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilterTier(f.id)}
                className={`rounded-full px-3 py-1 text-xs font-medium transition cursor-pointer inline-flex items-center gap-1.5 ${
                  filterTier === f.id ? 'hv-pill-white font-semibold' : 'hv-muted hover:text-[#f4f7f6]'
                }`}
              >
                <span>{f.label}</span>
                <span className="font-mono text-[10px] opacity-80">{f.count}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-white/[0.10] bg-[#05070B]/55">
        <table className="w-full text-left text-xs">
          <thead className="text-[10px] font-mono uppercase tracking-wider font-semibold hv-dim border-b border-white/[0.08]">
            <tr>
              <th className="py-3 px-4">Sector</th>
              <th className="py-3 px-3">Hist. Zone</th>
              <th className="py-3 px-3 cursor-pointer hover:text-[#f4f7f6]" onClick={() => toggleSort('score')}>
                <span className="inline-flex items-center gap-1">Live EAWS <ArrowUpDown className="w-3 h-3" /></span>
              </th>
              <th className="py-3 px-3 cursor-pointer hover:text-[#f4f7f6]" onClick={() => toggleSort('prob')}>
                <span className="inline-flex items-center gap-1">Prob. <ArrowUpDown className="w-3 h-3" /></span>
              </th>
              <th className="py-3 px-3 cursor-pointer hover:text-[#f4f7f6]" onClick={() => toggleSort('snowpack')}>
                <span className="inline-flex items-center gap-1">Snowpack <ArrowUpDown className="w-3 h-3" /></span>
              </th>
              <th className="py-3 px-3 cursor-pointer hover:text-[#f4f7f6]" onClick={() => toggleSort('snow72')}>
                <span className="inline-flex items-center gap-1">72h Snow <ArrowUpDown className="w-3 h-3" /></span>
              </th>
              <th className="py-3 px-3 cursor-pointer hover:text-[#f4f7f6]" onClick={() => toggleSort('slope')}>
                <span className="inline-flex items-center gap-1">Slope <ArrowUpDown className="w-3 h-3" /></span>
              </th>
              <th className="py-3 px-3 cursor-pointer hover:text-[#f4f7f6]" onClick={() => toggleSort('elev')}>
                <span className="inline-flex items-center gap-1">Elev <ArrowUpDown className="w-3 h-3" /></span>
              </th>
              <th className="py-3 px-3 cursor-pointer hover:text-[#f4f7f6]" onClick={() => toggleSort('flood')}>
                <span className="inline-flex items-center gap-1">Flood <ArrowUpDown className="w-3 h-3" /></span>
              </th>
              <th className="py-3 px-3">Top Driver</th>
              <th className="py-3 px-4 text-right">Focus</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/[0.06]">
            {sorted.length === 0 ? (
              <tr>
                <td colSpan={11} className="py-8 text-center hv-muted">
                  No sectors match this live filter.
                </td>
              </tr>
            ) : (
              sorted.map((v) => {
                const meta = getEawsMeta(v.avalancheRisk?.eawsLevel ?? 1);
                return (
                  <tr key={v.id} className="hover:bg-white/[0.035] transition-colors">
                    <td className="py-3 px-4">
                      <div className="font-display text-sm font-semibold hv-ink">{v.name}</div>
                      <div className="text-[11px] hv-dim">{v.region} · {v.district}</div>
                    </td>
                    <td className="py-3 px-3">
                      <span className="hv-subtle rounded-full px-2 py-0.5 text-[10px] font-mono hv-muted whitespace-nowrap">
                        {v.dgreZone?.replace('DGRE ', '') || '—'}
                      </span>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <span
                          className="w-5 h-5 rounded-full text-[10px] font-mono font-bold flex items-center justify-center"
                          style={{
                            backgroundColor: meta.color,
                            color: meta.level === 5 ? '#05070B' : '#F4F7FB',
                            boxShadow: meta.level >= 3 ? `0 0 8px ${meta.color}` : 'none',
                          }}
                        >
                          {meta.level}
                        </span>
                        <span className="font-mono font-semibold" style={{ color: meta.color }}>
                          {Number(v.avalancheRisk?.score ?? 0).toFixed(1)}
                        </span>
                        <span className="text-[11px] hv-muted">{meta.label}</span>
                      </div>
                    </td>
                    <td className="py-3 px-3 font-mono hv-ink">
                      {Math.round((v.avalancheRisk?.calibratedProbability ?? 0) * 100)}%
                    </td>
                    <td className="py-3 px-3 font-mono hv-ink">{v.weather?.snow_depth_cm ?? 0} cm</td>
                    <td className="py-3 px-3 font-mono hv-ink">{v.weather?.snowfall_72h_cm ?? 0} cm</td>
                    <td className="py-3 px-3 font-mono font-semibold hv-ink">{v.slopeAngle}°</td>
                    <td className="py-3 px-3 font-mono hv-muted">{v.elevation}m</td>
                    <td className="py-3 px-3 font-mono hv-muted">{Number(v.floodRisk?.score ?? 0).toFixed(0)}</td>
                    <td className="py-3 px-3 hv-muted max-w-[160px] truncate">
                      {v.shapDrivers?.[0]?.name || 'No active snowpack'}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          onSelectVillage(v.id);
                          onSwitchToMap();
                        }}
                        className="hv-pill-white inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-semibold cursor-pointer"
                      >
                        Focus <ArrowRight className="w-3 h-3" />
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
