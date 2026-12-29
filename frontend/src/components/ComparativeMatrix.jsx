import React, { useMemo, useState } from 'react';
import { Search, ArrowUpRight, Mountain } from 'lucide-react';
import himalayaData from '../data/himalayanRegions.json';

const REGIONS = himalayaData.regions || [];

export default function ComparativeMatrix({ onInspectRegion }) {
  const [searchTerm, setSearchTerm] = useState('');
  const [countryFilter, setCountryFilter] = useState('ALL');

  const countries = useMemo(() => {
    const uniq = Array.from(new Set(REGIONS.map((r) => r.country)));
    return ['ALL', ...uniq];
  }, []);

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return REGIONS.filter((r) => {
      const matchCountry = countryFilter === 'ALL' || r.country === countryFilter;
      const matchQ =
        !q ||
        r.name.toLowerCase().includes(q) ||
        r.subregion.toLowerCase().includes(q) ||
        r.country.toLowerCase().includes(q);
      return matchCountry && matchQ;
    });
  }, [searchTerm, countryFilter]);

  return (
    <div className="space-y-5">
      <div className="hv-panel p-4 sm:p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1">
          <h2 className="font-display text-2xl sm:text-3xl font-semibold hv-ink">
            Himalayan Snow-Belt Regions
          </h2>
          <p className="text-xs hv-muted">
            High-altitude mountain corridors with active seasonal snowpack and melt runoff.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5 w-full lg:w-auto">
          <div className="relative w-full sm:w-auto">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 hv-dim" />
            <input
              type="text"
              placeholder="Search range..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="hv-input rounded-full pl-9 pr-4 py-2 sm:py-1.5 text-xs w-full sm:w-44"
            />
          </div>

          <div className="hv-subtle hv-scroll-x rounded-full p-1 inline-flex max-w-full flex-nowrap sm:flex-wrap gap-1">
            {countries.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCountryFilter(c)}
                className={`rounded-full px-3 py-1.5 sm:py-1 text-[11px] font-medium whitespace-nowrap hv-color-smooth cursor-pointer ${
                  countryFilter === c ? 'hv-pill-white font-semibold' : 'hv-muted hover:text-[#F4F7FB]'
                }`}
              >
                {c === 'ALL' ? 'All' : c}
              </button>
            ))}
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="hv-panel p-10 text-center text-xs hv-muted">
          No mountain ranges match this filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filtered.map((r) => (
            <div
              key={r.id}
              className="hv-card hv-card-hover flex min-w-0 flex-col justify-between gap-4 p-4 sm:p-5"
              style={{ borderTop: '2px solid #3B82F6' }}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <Mountain className="w-3.5 h-3.5 flex-shrink-0 text-[#3B82F6]" />
                    <h3 className="font-display text-base font-semibold hv-ink truncate">
                      {r.name}
                    </h3>
                  </div>
                  <div className="mt-0.5 text-xs hv-muted truncate">{r.subregion}</div>
                </div>
                <span className="hv-subtle rounded-full px-2.5 py-0.5 font-mono text-[10px] hv-ink flex-shrink-0">
                  {r.country}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 font-mono text-[11px]">
                <div className="hv-subtle rounded-xl p-2">
                  <span className="block font-sans text-[10px] hv-dim">Elevation</span>
                  <span className="font-semibold hv-ink">{r.elevation} m</span>
                </div>
                <div className="hv-subtle rounded-xl p-2">
                  <span className="block font-sans text-[10px] hv-dim">Coords</span>
                  <span className="font-semibold hv-ink">
                    {r.lat.toFixed(1)}°, {r.lng.toFixed(1)}°
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onInspectRegion?.(r)}
                className="hv-pill-white inline-flex w-full items-center justify-center gap-1.5 rounded-full py-2 text-xs font-semibold cursor-pointer"
              >
                Inspect Live Forecast
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
