import React, { useState } from 'react';
import { RefreshCw, Menu, X } from 'lucide-react';
import { NAV_ITEMS } from './navItems';

export default function Header({
  activeTab,
  setActiveTab,
  customLocation,
  onClearCustom,
  alertCount,
  isRefreshing,
  onRefresh,
  apiOnline = true,
}) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const isHome = activeTab === 'home';

  // Full-width frosted gradient navbar matching Reelo (MLH_HACKDAY_HACKATHON_2)
  if (isHome) {
    return (
      <header className="hv-reelo-navbar">
        <div className="hv-reelo-inner" style={{ maxWidth: '1440px' }}>
          <div className="hv-reelo-left">
            <button
              type="button"
              onClick={() => setActiveTab('home')}
              className="font-display text-2xl sm:text-3xl font-bold tracking-[-0.04em] text-[#F4F7FB] cursor-pointer hover:opacity-85 transition"
              style={{ textShadow: '0 2px 18px rgba(5,7,11,0.55)' }}
            >
              HimVigil
            </button>
          </div>
        </div>
      </header>
    );
  }

  return (
    <>
      <header className="hv-reelo-navbar">
        <div className="hv-reelo-inner">
          <div className="hv-reelo-left">
            <button
              type="button"
              onClick={() => {
                setActiveTab('home');
                setDrawerOpen(false);
              }}
              className="font-display text-xl sm:text-2xl font-bold tracking-[-0.04em] text-[#F4F7FB] flex-shrink-0 cursor-pointer hover:opacity-85 transition"
            >
              HimVigil
            </button>

            <nav aria-label="Primary" className="hv-reelo-links">
              {NAV_ITEMS.map(({ id, label }) => {
                const active = activeTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setActiveTab(id)}
                    className={`hv-reelo-link ${active ? 'active' : ''}`}
                  >
                    {label}
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="hv-reelo-right">
            {customLocation && (
              <button
                type="button"
                onClick={onClearCustom}
                className="hv-reelo-pill hv-reelo-pill-outline hv-reelo-status cursor-pointer hover:border-[#F4F7FB]/50 hover:text-[#F4F7FB]"
                title="Clear custom coordinate pin"
              >
                <X className="w-3 h-3" />
                <span>Clear</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => alertCount > 0 && setActiveTab('matrix')}
              className={`hv-reelo-pill hv-reelo-pill-outline hv-reelo-status ${
                alertCount > 0 ? 'cursor-pointer border-[#EF4444]/45 text-[#F4F7FB]' : 'cursor-default'
              }`}
              title={
                !apiOnline
                  ? 'API service offline'
                  : alertCount > 0
                    ? `${alertCount} high-danger alert active`
                    : 'Live telemetry connected'
              }
            >
              <span
                className={`hv-reelo-dot ${
                  !apiOnline ? 'offline' : alertCount > 0 ? 'danger' : ''
                }`}
              />
              <span>
                {!apiOnline ? 'Offline' : alertCount > 0 ? `${alertCount} Alert` : 'Live'}
              </span>
            </button>

            {onRefresh && (
              <button
                type="button"
                onClick={onRefresh}
                disabled={isRefreshing}
                aria-label="Sync telemetry"
                title="Refresh telemetry"
                className="hv-reelo-pill hv-reelo-pill-accent disabled:opacity-50"
              >
                <RefreshCw className={`w-3 h-3 ${isRefreshing ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">Sync</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setDrawerOpen((o) => !o)}
              aria-label={drawerOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={drawerOpen}
              className="hv-reelo-pill hv-reelo-pill-accent hv-reelo-mobile-only !px-2.5"
            >
              {drawerOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {drawerOpen && (
          <nav
            aria-label="Menu navigation"
            className="hv-popover mx-3 mb-3 flex flex-col gap-1 rounded-2xl p-2 sm:mx-6 hv-reelo-bottom-dock"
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
                  className={`flex min-h-[44px] w-full items-center gap-2.5 rounded-xl px-3.5 py-2 text-sm font-medium hv-color-smooth cursor-pointer ${
                    active ? 'hv-pill-white font-semibold' : 'text-[#F4F7FB]/80 hover:bg-white/[0.06]'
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
        className="hv-reelo-bottom-dock fixed inset-x-2.5 bottom-[max(0.65rem,env(safe-area-inset-bottom))] z-[100] sm:inset-x-4"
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
