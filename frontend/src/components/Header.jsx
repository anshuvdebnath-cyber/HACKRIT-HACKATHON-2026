import React from 'react';
import {
  Mountain,
  ShieldAlert,
  Compass,
  Sliders,
  Table,
  RefreshCw,
  ChevronDown,
  X,
  BookOpen,
  ShieldCheck,
  Home,
} from 'lucide-react';

const NAV_ITEMS = [
  { id: 'home', label: 'Overview', icon: Home },
  { id: 'map', label: 'Risk Map', icon: Compass },
  { id: 'matrix', label: 'Multi-Village', icon: Table },
  { id: 'simulator', label: 'What-If Lab', icon: Sliders },
  { id: 'safety', label: 'Safety & Log', icon: BookOpen },
  { id: 'model', label: 'Model Card', icon: ShieldCheck },
];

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
  const mlOnline = Boolean(modelStatus?.connected && modelStatus?.modelLoaded);

  return (
    <header className="hv-navbar sticky top-0 z-[100] w-full">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
        <div className="h-16 flex items-center justify-between gap-3">
          {/* Brand (clicking returns to Landing Overview) */}
          <button
            onClick={() => setActiveTab('home')}
            className="flex items-center gap-2.5 flex-shrink-0 text-left cursor-pointer"
          >
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center shadow-md flex-shrink-0"
              style={{ background: 'linear-gradient(135deg, #c18c5d 0%, #a85448 100%)', color: '#ffffff' }}
            >
              <Mountain className="w-5 h-5" />
            </div>
            <div className="leading-tight whitespace-nowrap">
              <div className="font-display text-xl font-bold tracking-tight" style={{ color: '#ffffff' }}>
                HimVigil
              </div>
              <div className="text-[10px] font-semibold uppercase tracking-[0.14em]" style={{ color: '#deb898' }}>
                Himalayan Hazard Watch
              </div>
            </div>
          </button>

          {/* Desktop Nav */}
          <nav className="hv-nav-tray hidden xl:flex items-center gap-1 p-1 rounded-xl">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[13px] font-semibold transition-all whitespace-nowrap cursor-pointer ${
                    active ? 'hv-nav-btn-active' : 'hv-nav-btn'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Right Controls */}
          <div className="flex items-center gap-2 flex-shrink-0">
            <div
              className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-mono font-semibold whitespace-nowrap ${
                mlOnline ? 'hv-badge-ml-on' : 'hv-badge-ml-off'
              }`}
              title={modelStatus?.service || 'Inference service status'}
            >
              <span
                className="w-2 h-2 rounded-full"
                style={{ backgroundColor: mlOnline ? '#a6c29b' : '#deb898' }}
              />
              <span>{mlOnline ? `XGB v${modelStatus.version || '2'}` : 'Physics'}</span>
            </div>

            {customLocation && (
              <button
                onClick={onClearCustom}
                className="hv-sync-btn inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer"
                title="Clear custom coordinate pin"
              >
                <X className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Reset Pin</span>
              </button>
            )}

            <div className="relative hidden md:block w-44">
              <label htmlFor="village-select" className="sr-only">Select Sector</label>
              <select
                id="village-select"
                value={customLocation ? customLocation.id : selectedVillageId || ''}
                onChange={(e) => {
                  onSelectVillage(e.target.value);
                  if (activeTab === 'home') setActiveTab('map');
                }}
                className="hv-select w-full appearance-none text-xs font-semibold rounded-lg pl-3 pr-7 py-2 focus:outline-none cursor-pointer truncate"
              >
                {customLocation && (
                  <option value={customLocation.id}>
                    Pin ({customLocation.lat.toFixed(2)}°, {customLocation.lng.toFixed(2)}°)
                  </option>
                )}
                {villages.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name} · L{v.avalancheRisk?.eawsLevel ?? 1}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="w-3.5 h-3.5 pointer-events-none absolute right-2 top-1/2 -translate-y-1/2"
                style={{ color: '#d6cbb8' }}
              />
            </div>

            {alertCount > 0 && (
              <button
                onClick={() => setActiveTab('matrix')}
                className="hv-alert-btn inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold shadow-sm cursor-pointer"
                title={`${alertCount} sectors at EAWS 3+ or High Flood`}
              >
                <ShieldAlert className="w-3.5 h-3.5" />
                <span>{alertCount}</span>
              </button>
            )}

            {onRefresh && (
              <button
                onClick={onRefresh}
                disabled={isRefreshing}
                className="hv-sync-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition shadow-sm disabled:opacity-60 cursor-pointer whitespace-nowrap"
                title="Refresh live Open-Meteo telemetry"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`}
                  style={{ color: isRefreshing ? '#deb898' : '#a6c29b' }}
                />
                <span className="hidden sm:inline">{isRefreshing ? 'Syncing…' : 'Sync'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Tablet / Mobile Always-Visible Nav Row */}
        <nav
          className="xl:hidden flex items-center gap-1.5 pb-2.5 pt-2 overflow-x-auto"
          style={{ borderTop: '1px solid #352d24' }}
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap flex-shrink-0 cursor-pointer ${
                  active ? 'hv-nav-btn-active' : 'hv-nav-btn'
                }`}
                style={!active ? { backgroundColor: '#2a241d' } : undefined}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
