import React, { useState } from 'react';
import {
  Mountain,
  RefreshCw,
  ShieldAlert,
  ChevronDown,
  Menu,
  X,
  ArrowUpRight,
} from 'lucide-react';
import { NAV_ITEMS } from './navItems';

export default function Header({
  activeTab,
  setActiveTab,
  villages,
  selectedVillageId,
  customLocation,
  onClearCustom,
  onSelectVillage,
  alertCount,
  modelStatus,
  isRefreshing,
  onRefresh,
}) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const mlOnline = Boolean(modelStatus?.connected && modelStatus?.modelLoaded);
  const isHome = activeTab === 'home';

  // Image 1 ultra-minimal editorial top strip on Landing page
  if (isHome) {
    return (
      <header className="sticky top-0 z-[100] w-full">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-4 px-5 py-4 sm:px-8 lg:px-10">
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className="hv-pill-white inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-[11px] font-bold tracking-tight cursor-pointer flex-shrink-0"
          >
            <Mountain className="w-3.5 h-3.5" />
            <span>HimVigil</span>
          </button>

          <div className="hidden md:flex items-center gap-4 text-[11px] font-medium tracking-wide hv-muted">
            <span>Himalayan Avalanche &amp; Snowmelt Intelligence</span>
            <span className="h-1 w-1 rounded-full" style={{ backgroundColor: mlOnline ? '#22c55e' : '#f59e0b' }} />
            <span className="font-mono text-[10px]">
              {mlOnline ? `XGB v${modelStatus.version || '2'} LIVE` : 'PHYSICS ENGINE'}
            </span>
          </div>

          <div className="flex items-center gap-3 flex-shrink-0">
            <span className="hidden sm:inline font-mono text-[11px] font-semibold hv-ink opacity-90">
              {new Date().getFullYear()}
            </span>
            <button
              type="button"
              onClick={() => setActiveTab('map')}
              className="hv-pill-dark inline-flex items-center gap-1 rounded-full px-3.5 py-1 text-[11px] font-medium cursor-pointer"
            >
              <span>Console</span>
              <ArrowUpRight className="w-3 h-3" />
            </button>
          </div>
        </div>
      </header>
    );
  }

  // Image 2 matte obsidian Splunk-style single-row command bar
  return (
    <>
      <header className="sticky top-0 z-[100] w-full border-b border-white/[0.08] bg-[#070a09]/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1480px] items-center justify-between gap-3 px-4 py-2.5 sm:px-6 lg:px-8">
          {/* Left: Brand */}
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className="flex items-center gap-2 flex-shrink-0 cursor-pointer text-left group"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/[0.06] text-[#f4f7f6] transition group-hover:bg-white/[0.12]">
              <Mountain className="w-4 h-4" />
            </span>
            <span className="leading-none whitespace-nowrap">
              <span className="font-display text-[17px] font-bold tracking-tight hv-ink">
                himvigil<span style={{ color: '#22c55e' }}>&gt;</span>
              </span>
              <span className="block text-[9px] font-mono uppercase tracking-[0.14em] hv-dim mt-0.5">
                command v2
              </span>
            </span>
          </button>

          {/* Center: Compact matte dropdown-style nav pills (exact Image 2 rhythm) */}
          <nav
            aria-label="Main navigation"
            className="hidden lg:flex items-center gap-1 rounded-full border border-white/[0.08] bg-white/[0.03] p-1"
          >
            {NAV_ITEMS.map(({ id, label }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`rounded-full px-3.5 py-1.5 text-[12px] font-medium tracking-tight transition cursor-pointer whitespace-nowrap ${
                    active
                      ? 'hv-pill-white font-semibold'
                      : 'text-[#a8b4b0] hover:text-[#f4f7f6] hover:bg-white/[0.06]'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </nav>

          {/* Right: Sector selector + ML status + Alert badge + Sync */}
          <div className="flex items-center gap-2 flex-shrink-0">
            <span
              className="hv-subtle hidden xl:inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-mono font-medium whitespace-nowrap"
              title={modelStatus?.service || 'Inference status'}
            >
              <span
                className="w-1.5 h-1.5 rounded-full"
                style={{
                  backgroundColor: mlOnline ? '#22c55e' : '#f59e0b',
                  boxShadow: mlOnline ? '0 0 8px rgba(34,197,94,0.85)' : '0 0 8px rgba(245,158,11,0.75)',
                }}
              />
              {mlOnline ? `XGB v${modelStatus.version || '2'}` : 'PHYSICS'}
            </span>

            {customLocation && (
              <button
                type="button"
                onClick={onClearCustom}
                className="hv-pill-dark hidden sm:inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium cursor-pointer"
                title="Clear custom coordinate pin"
              >
                <X className="w-3 h-3" />
                <span>Clear Pin</span>
              </button>
            )}

            <div className="relative hidden md:block w-40 xl:w-48">
              <label htmlFor="sector-select" className="sr-only">Select Sector</label>
              <select
                id="sector-select"
                value={customLocation ? customLocation.id : selectedVillageId || ''}
                onChange={(e) => {
                  onSelectVillage(e.target.value);
                  if (activeTab === 'home') setActiveTab('map');
                }}
                className="hv-input w-full appearance-none rounded-full pl-3.5 pr-8 py-1.5 text-[11px] font-medium cursor-pointer truncate"
              >
                {customLocation && (
                  <option value={customLocation.id} className="bg-[#0d1211] text-[#f4f7f6]">
                    Pin ({customLocation.lat.toFixed(2)}°, {customLocation.lng.toFixed(2)}°)
                  </option>
                )}
                {villages.map((v) => (
                  <option key={v.id} value={v.id} className="bg-[#0d1211] text-[#f4f7f6]">
                    {v.name} · L{v.avalancheRisk?.eawsLevel ?? 1}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 hv-muted" />
            </div>

            {alertCount > 0 && (
              <button
                type="button"
                onClick={() => setActiveTab('matrix')}
                className="hidden sm:inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-mono font-semibold cursor-pointer border border-red-500/35 bg-red-500/15 text-red-300 hover:bg-red-500/25 transition"
                title={`${alertCount} sectors at EAWS 3+ or High Flood`}
              >
                <ShieldAlert className="w-3.5 h-3.5" />
                {alertCount}
              </button>
            )}

            {onRefresh && (
              <button
                type="button"
                onClick={onRefresh}
                disabled={isRefreshing}
                aria-label="Sync live telemetry"
                title="Refresh live Open-Meteo telemetry"
                className="hv-subtle-btn inline-flex items-center justify-center rounded-full w-8 h-8 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
              </button>
            )}

            <button
              type="button"
              onClick={() => setDrawerOpen((o) => !o)}
              aria-label={drawerOpen ? 'Close menu' : 'Open menu'}
              className="hv-subtle-btn inline-flex items-center justify-center rounded-full w-8 h-8 lg:hidden cursor-pointer"
            >
              {drawerOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Mobile dropdown drawer */}
        {drawerOpen && (
          <nav className="hv-popover mx-4 mb-3 flex flex-col gap-1 rounded-2xl p-2.5 lg:hidden">
            {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setActiveTab(id);
                    setDrawerOpen(false);
                  }}
                  className={`flex items-center gap-2.5 rounded-xl px-3.5 py-2 text-sm font-medium transition cursor-pointer ${
                    active ? 'hv-pill-white' : 'text-[#c2ceca] hover:bg-white/[0.06]'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{label}</span>
                </button>
              );
            })}
          </nav>
        )}
      </header>

      {/* Mobile Floating Bottom Bar */}
      <nav aria-label="Mobile navigation" className="fixed inset-x-3 bottom-3 z-[100] lg:hidden">
        <div className="hv-popover mx-auto grid max-w-md grid-cols-5 items-center gap-1 rounded-full p-1">
          {NAV_ITEMS.filter((n) => n.mobile).map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`flex flex-col items-center gap-0.5 rounded-full py-1.5 text-[10px] font-medium transition cursor-pointer ${
                  active ? 'hv-pill-white' : 'hv-muted'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span className="truncate max-w-full px-1">{label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
