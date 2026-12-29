import React, { useState } from 'react';
import { RefreshCw, ShieldAlert, Menu, X } from 'lucide-react';
import { NAV_ITEMS } from './navItems';

export default function Header({
  activeTab,
  setActiveTab,
  customLocation,
  onClearCustom,
  alertCount,
  isRefreshing,
  onRefresh,
}) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const isHome = activeTab === 'home';

  // Clean ultra-minimal Landing header: enlarged HimVigil heading top-left, no white pill, no right buttons
  if (isHome) {
    return (
      <header className="sticky top-0 z-[100] w-full pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between px-4 py-4 sm:px-8 sm:py-5 lg:px-10">
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className="font-display text-2xl sm:text-3xl font-bold tracking-[-0.04em] text-[#F4F7FB] cursor-pointer hover:opacity-90 transition"
            style={{ textShadow: '0 2px 18px rgba(5,7,11,0.55)' }}
          >
            HimVigil
          </button>
        </div>
      </header>
    );
  }

  // Dashboard single-row translucent command bar
  return (
    <>
      <header className="sticky top-0 z-[100] w-full border-b border-white/[0.10] bg-[#05070B]/75 pt-[env(safe-area-inset-top)] backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1480px] items-center justify-between gap-2 px-3 py-2 sm:gap-3 sm:px-6 sm:py-2.5 lg:px-8">
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className="font-display text-xl sm:text-2xl font-bold tracking-[-0.04em] hv-ink flex-shrink-0 cursor-pointer"
          >
            HimVigil
          </button>

          <nav
            aria-label="Main navigation"
            className="hidden lg:flex items-center gap-1 rounded-full border border-white/[0.10] bg-[#05070B]/50 p-1"
          >
            {NAV_ITEMS.map(({ id, label }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`rounded-full px-3.5 py-1.5 text-[12px] font-medium tracking-tight hv-color-smooth cursor-pointer whitespace-nowrap ${
                    active
                      ? 'hv-pill-white font-semibold'
                      : 'text-[#F4F7FB]/70 hover:text-[#F4F7FB] hover:bg-white/[0.06]'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 flex-shrink-0">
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

            {alertCount > 0 && (
              <button
                type="button"
                onClick={() => setActiveTab('matrix')}
                className="hidden sm:inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-mono font-semibold cursor-pointer border border-[#EF4444]/55 bg-[#EF4444]/20 text-[#F4F7FB] hover:bg-[#EF4444]/30 hv-color-smooth"
                title={`${alertCount} verified corridors at EAWS 4–5`}
              >
                <ShieldAlert className="w-3.5 h-3.5 text-[#EF4444]" />
                {alertCount}
              </button>
            )}

            {onRefresh && (
              <button
                type="button"
                onClick={onRefresh}
                disabled={isRefreshing}
                aria-label="Sync telemetry"
                title="Refresh telemetry"
                className="hv-subtle-btn inline-flex items-center justify-center rounded-full w-9 h-9 sm:w-8 sm:h-8 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
              </button>
            )}

            <button
              type="button"
              onClick={() => setDrawerOpen((o) => !o)}
              aria-label={drawerOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={drawerOpen}
              className="hv-subtle-btn inline-flex items-center justify-center rounded-full w-9 h-9 lg:hidden cursor-pointer"
            >
              {drawerOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {drawerOpen && (
          <nav
            aria-label="Menu navigation"
            className="hv-popover mx-3 mb-3 flex flex-col gap-1 rounded-2xl p-2 sm:mx-6 lg:hidden"
          >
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
                  className={`flex min-h-[44px] items-center gap-2.5 rounded-xl px-3.5 py-2 text-sm font-medium hv-color-smooth cursor-pointer ${
                    active ? 'hv-pill-white' : 'text-[#F4F7FB]/80 hover:bg-white/[0.06]'
                  }`}
                >
                  <Icon className="w-4 h-4 flex-shrink-0" />
                  <span>{label}</span>
                </button>
              );
            })}
          </nav>
        )}
      </header>

      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-2.5 bottom-[max(0.65rem,env(safe-area-inset-bottom))] z-[100] sm:inset-x-4 lg:hidden"
      >
        <div className="hv-popover mx-auto grid max-w-md grid-cols-5 items-center gap-0.5 rounded-full p-1">
          {NAV_ITEMS.filter((n) => n.mobile).map(({ id, label, shortLabel, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setActiveTab(id);
                  setDrawerOpen(false);
                }}
                className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-full px-1 py-1 text-[10px] font-medium hv-color-smooth cursor-pointer ${
                  active ? 'hv-pill-white font-semibold' : 'hv-muted'
                }`}
              >
                <Icon className="w-3.5 h-3.5 flex-shrink-0" />
                <span className="truncate max-w-full leading-tight">
                  <span className="sm:hidden">{shortLabel || label}</span>
                  <span className="hidden sm:inline">{label}</span>
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
