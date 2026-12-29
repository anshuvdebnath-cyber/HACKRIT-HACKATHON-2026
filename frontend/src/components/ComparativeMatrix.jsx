import React, { useState } from 'react';
import { ArrowUpDown, Search, ExternalLink } from 'lucide-react';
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
    const okSearch =
      !q ||
      v.name.toLowerCase().includes(q) ||
      v.region.toLowerCase().includes(q) ||
      (v.district || '').toLowerCase().includes(q);
    return okSearch && matchesFilter(v);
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
    <div className="bg-earth-50 rounded-2xl p-6 border border-earth-200 shadow-sm space-y-5">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-earth-200 pb-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-terracotta-700 font-heading">
            Disaster Management Multi-Sector View
          </span>
          <h2 className="font-heading text-2xl font-extrabold text-earth-900 mt-0.5">
            Himalayan Regional Risk Matrix
          </h2>
          <p className="text-xs text-earth-700 font-medium">
            Filters reflect <b>live EAWS danger levels</b>. Static DGRE historical zones are shown in their own column.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-earth-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Filter sector or district..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9 pr-3 py-1.5 text-xs bg-white rounded-lg border border-earth-300 focus:outline-none focus:ring-2 focus:ring-terracotta-500 text-earth-900 w-48 shadow-sm"
            />
          </div>
          <div className="flex flex-wrap rounded-lg bg-earth-200/80 p-1 text-xs font-semibold font-heading gap-1">
            {FILTERS.map((f) => (
              <button
                key={f.id}
                onClick={() => setFilterTier(f.id)}
                className={`px-2.5 py-1 rounded-md transition flex items-center gap-1.5 cursor-pointer ${
                  filterTier === f.id ? 'bg-white text-earth-900 shadow-sm font-bold' : 'text-earth-700 hover:text-earth-900'
                }`}
              >
                <span>{f.label}</span>
                <span className="text-[10px] font-mono px-1 rounded-full bg-earth-100 text-earth-800">{f.count}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-earth-200 shadow-sm bg-white">
        <table className="w-full text-left text-xs text-earth-800">
          <thead className="bg-earth-100/90 text-[10px] uppercase font-bold text-earth-800 font-heading tracking-wider border-b border-earth-200">
            <tr>
              <th className="py-3 px-4">Sector</th>
              <th className="py-3 px-3">Hist. Zone</th>
              <th className="py-3 px-3 cursor-pointer hover:bg-earth-200/60" onClick={() => toggleSort('score')}>
                <span className="inline-flex items-center gap-1">Live EAWS <ArrowUpDown className="w-3 h-3 text-terracotta-600" /></span>
              </th>
              <th className="py-3 px-3 cursor-pointer hover:bg-earth-200/60" onClick={() => toggleSort('prob')}>
                <span className="inline-flex items-center gap-1">Prob. <ArrowUpDown className="w-3 h-3" /></span>
              </th>
              <th className="py-3 px-3 cursor-pointer hover:bg-earth-200/60" onClick={() => toggleSort('snowpack')}>
                <span className="inline-flex items-center gap-1">Snowpack <ArrowUpDown className="w-3 h-3" /></span>
              </th>
              <th className="py-3 px-3 cursor-pointer hover:bg-earth-200/60" onClick={() => toggleSort('snow72')}>
                <span className="inline-flex items-center gap-1">72h Snow <ArrowUpDown className="w-3 h-3" /></span>
              </th>
              <th className="py-3 px-3 cursor-pointer hover:bg-earth-200/60" onClick={() => toggleSort('slope')}>
                <span className="inline-flex items-center gap-1">Slope <ArrowUpDown className="w-3 h-3" /></span>
              </th>
              <th className="py-3 px-3 cursor-pointer hover:bg-earth-200/60" onClick={() => toggleSort('elev')}>
                <span className="inline-flex items-center gap-1">Elev <ArrowUpDown className="w-3 h-3" /></span>
              </th>
              <th className="py-3 px-3 cursor-pointer hover:bg-earth-200/60" onClick={() => toggleSort('flood')}>
                <span className="inline-flex items-center gap-1">Flood <ArrowUpDown className="w-3 h-3" /></span>
              </th>
              <th className="py-3 px-3">Top Driver</th>
              <th className="py-3 px-4 text-right">Focus</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-earth-100">
            {sorted.length === 0 ? (
              <tr>
                <td colSpan={11} className="py-8 text-center text-earth-600">
                  No sectors match this live danger filter.
                </td>
              </tr>
            ) : (
              sorted.map((v) => {
                const meta = getEawsMeta(v.avalancheRisk?.eawsLevel ?? 1);
                return (
                  <tr key={v.id} className="hover:bg-earth-50/80 transition-colors">
                    <td className="py-3 px-4">
                      <div className="font-bold text-earth-900 font-heading">{v.name}</div>
                      <div className="text-[11px] text-earth-600">{v.region} · {v.district}</div>
                    </td>
                    <td className="py-3 px-3">
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full border whitespace-nowrap ${
                          v.dgreZone?.includes('Red')
                            ? 'bg-clay-50 text-clay-800 border-clay-200'
                            : 'bg-terracotta-50 text-terracotta-800 border-terracotta-200'
                        }`}
                      >
                        {v.dgreZone?.replace('DGRE ', '') || '—'}
                      </span>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <span
                          className="w-5 h-5 rounded-full text-[10px] font-mono font-bold text-white flex items-center justify-center"
                          style={{ backgroundColor: meta.color }}
                        >
                          {meta.level}
                        </span>
                        <span className="font-mono font-extrabold" style={{ color: meta.color }}>
                          {Number(v.avalancheRisk?.score ?? 0).toFixed(1)}
                        </span>
                        <span className="text-[11px] text-earth-700">{meta.label}</span>
                      </div>
                    </td>
                    <td className="py-3 px-3 font-mono font-semibold">
                      {Math.round((v.avalancheRisk?.calibratedProbability ?? 0) * 100)}%
                    </td>
                    <td className="py-3 px-3 font-mono">{v.weather?.snow_depth_cm ?? 0} cm</td>
                    <td className="py-3 px-3 font-mono">{v.weather?.snowfall_72h_cm ?? 0} cm</td>
                    <td className="py-3 px-3 font-mono">
                      <span
                        className={`px-1.5 py-0.5 rounded font-bold ${
                          v.slopeAngle >= 28 && v.slopeAngle <= 45
                            ? 'bg-clay-100 text-clay-800'
                            : 'bg-earth-100 text-earth-700'
                        }`}
                      >
                        {v.slopeAngle}°
                      </span>
                    </td>
                    <td className="py-3 px-3 font-mono">{v.elevation}m</td>
                    <td className="py-3 px-3 font-mono">{Number(v.floodRisk?.score ?? 0).toFixed(0)}</td>
                    <td className="py-3 px-3 text-earth-700 max-w-[150px] truncate">
                      {v.shapDrivers?.[0]?.name || 'No active snowpack'}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        onClick={() => {
                          onSelectVillage(v.id);
                          onSwitchToMap();
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 bg-terracotta-50 hover:bg-terracotta-100 text-terracotta-800 border border-terracotta-300 rounded-lg font-bold transition cursor-pointer"
                      >
                        Focus <ExternalLink className="w-3 h-3" />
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
