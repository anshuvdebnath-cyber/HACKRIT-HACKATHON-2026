import React, { useLayoutEffect, useRef, useState } from 'react';
import {
  Mountain,
  RefreshCw,
  ShieldAlert,
  ChevronDown,
  Menu,
  X,
} from 'lucide-react';
import ThemeToggle from './ThemeToggle';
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
  isDark,
  onToggleTheme,
}) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const navRef = useRef(null);
  const itemRefs = useRef([]);
  const [pill, setPill] = useState({ left: 0, width: 0, opacity: 0 });

  const currentIdx = Math.max(0, NAV_ITEMS.findIndex((n) => n.id === activeTab));
  const mlOnline = Boolean(modelStatus?.connected && modelStatus?.modelLoaded);

  useLayoutEffect(() => {
    const updatePill = () => {
      const el = itemRefs.current[currentIdx];
      const container = navRef.current;
      if (el && container) {
        const cRect = container.getBoundingClientRect();
        const aRect = el.getBoundingClientRect();
        setPill({ left: aRect.left - cRect.left, width: aRect.width, opacity: 1 });
      }
    };
    updatePill();
    window.addEventListener('resize', updatePill, { passive: true });
    const t = setTimeout(updatePill, 80);
    return () => {
      clearTimeout(t);
      window.removeEventListener('resize', updatePill);
    };
  }, [currentIdx, alertCount]);

  return (
    <>
      {/* Floating frosted glassmorphism pill navbar (exact OUTPOST-HACKATHON style) */}
      <header className="sticky top-4 z-[100] mx-auto w-full max-w-7xl px-4 sm:top-5 sm:px-6 lg:px-8">
        <div className="glass-pill flex items-center justify-between gap-3 rounded-full px-4 py-2 sm:px-5 sm:py-2.5">
          {/* Brand Logo */}
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className="flex items-center gap-2.5 flex-shrink-0 cursor-pointer text-left"
          >
            <div className="btn-accent w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0">
              <Mountain className="w-4 h-4" />
            </div>
            <div className="leading-none whitespace-nowrap">
              <div className="font-display text-lg sm:text-xl font-semibold tracking-tight ink-primary">
                HimVigil
              </div>
              <div className="text-[10px] font-medium tracking-wider uppercase ink-muted opacity-75">
                Avalanche Watch
              </div>
            </div>
          </button>

          {/* Desktop Navigation with gliding active pill */}
          <nav
            ref={navRef}
            aria-label="Main navigation"
            className="relative hidden items-center gap-1 lg:flex"
          >
            <span
              aria-hidden="true"
              className="btn-accent pointer-events-none absolute inset-y-0 rounded-full transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
              style={{
                transform: `translate3d(${pill.left}px, 0, 0)`,
                width: `${pill.width}px`,
                opacity: pill.opacity,
              }}
            />
            {NAV_ITEMS.map(({ id, label }, idx) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  ref={(el) => { itemRefs.current[idx] = el; }}
                  onClick={() => setActiveTab(id)}
                  className="relative z-10 inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[14px] font-medium tracking-tight transition-colors duration-300 cursor-pointer whitespace-nowrap"
                  style={{ color: active ? 'rgb(var(--color-accent-ink))' : 'rgb(var(--color-ink) / 0.85)' }}
                >
                  {label}
                </button>
              );
            })}
          </nav>

          {/* Right Controls */}
          <div className="flex items-center gap-2 flex-shrink-0">
            <span
              className="glass-subtle hidden xl:inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-mono font-medium whitespace-nowrap"
              title={modelStatus?.service || 'Inference status'}
            >
              <span
                className="w-2 h-2 rounded-full"
                style={{ backgroundColor: mlOnline ? '#16a34a' : '#d97706' }}
              />
              {mlOnline ? `XGB v${modelStatus.version || '2'}` : 'Physics'}
            </span>

            {customLocation && (
              <button
                type="button"
                onClick={onClearCustom}
                className="glass-subtle hidden sm:inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium cursor-pointer"
                title="Clear custom coordinate pin"
              >
                <X className="w-3 h-3" />
                <span>Reset</span>
              </button>
            )}

            <div className="relative hidden md:block w-36 xl:w-44">
              <label htmlFor="sector-select" className="sr-only">Select Sector</label>
              <select
                id="sector-select"
                value={customLocation ? customLocation.id : selectedVillageId || ''}
                onChange={(e) => {
                  onSelectVillage(e.target.value);
                  if (activeTab === 'home') setActiveTab('map');
                }}
                className="glass-input w-full appearance-none rounded-full pl-3 pr-7 py-1.5 text-xs font-medium cursor-pointer truncate"
              >
                {customLocation && (
                  <option value={customLocation.id} className="text-slate-900">
                    Pin ({customLocation.lat.toFixed(2)}°, {customLocation.lng.toFixed(2)}°)
                  </option>
                )}
                {villages.map((v) => (
                  <option key={v.id} value={v.id} className="text-slate-900">
                    {v.name} · L{v.avalancheRisk?.eawsLevel ?? 1}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 ink-muted" />
            </div>

            {alertCount > 0 && (
              <button
                type="button"
                onClick={() => setActiveTab('matrix')}
                className="hidden sm:inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold text-white cursor-pointer"
                style={{ backgroundColor: '#dc2626' }}
                title={`${alertCount} sectors at EAWS 3+ or High Flood`}
              >
                <ShieldAlert className="w-3.5 h-3.5" />
                {alertCount}
              </button>
            )}

            <ThemeToggle isDark={isDark} onToggle={onToggleTheme} />

            {onRefresh && (
              <button
                type="button"
                onClick={onRefresh}
                disabled={isRefreshing}
                aria-label="Sync live telemetry"
                title="Refresh live Open-Meteo telemetry"
                className="glass-subtle inline-flex items-center justify-center rounded-full w-9 h-9 cursor-pointer hover:scale-105 disabled:opacity-50"
              >
                <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
              </button>
            )}

            <button
              type="button"
              onClick={() => setDrawerOpen((o) => !o)}
              aria-label={drawerOpen ? 'Close menu' : 'Open menu'}
              className="glass-subtle inline-flex items-center justify-center rounded-full w-9 h-9 lg:hidden cursor-pointer"
            >
              {drawerOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Dropdown Drawer */}
        {drawerOpen && (
          <nav className="glass-popover mt-2 flex flex-col gap-1 rounded-3xl p-3 lg:hidden">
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
                  className={`flex items-center gap-2.5 rounded-2xl px-4 py-2.5 text-sm font-medium transition cursor-pointer ${
                    active ? 'btn-accent' : 'ink-primary hover:opacity-80'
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

      {/* Mobile Floating Bottom Glass Dock (exact OUTPOST-HACKATHON pattern) */}
      <nav aria-label="Mobile navigation" className="fixed inset-x-4 bottom-3 z-[100] lg:hidden">
        <div className="glass-pill mx-auto grid max-w-md grid-cols-5 items-center gap-1 rounded-full p-1.5">
          {NAV_ITEMS.filter((n) => n.mobile).map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`flex flex-col items-center gap-0.5 rounded-full py-2 text-[10px] font-medium transition-all cursor-pointer ${
                  active ? 'btn-accent' : 'ink-muted'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span className="truncate max-w-full px-1">{label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
