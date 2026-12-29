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
} from 'lucide-react';

const NAV_ITEMS = [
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
    <header className="sticky top-0 z-[100] w-full bg-earth-900 border-b-2 border-terracotta-500/80 shadow-lg">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
        {/* Top Row: Brand, Desktop Nav, Live Controls */}
        <div className="h-16 flex items-center justify-between gap-3">
          {/* Brand */}
          <div className="flex items-center gap-2.5 flex-shrink-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-terracotta-500 to-clay-600 flex items-center justify-center shadow-md text-white flex-shrink-0">
              <Mountain className="w-5 h-5" />
            </div>
            <div className="leading-tight whitespace-nowrap">
              <div className="font-heading text-xl font-extrabold tracking-tight text-white">
                HimVigil
              </div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-terracotta-300">
                Himalayan Hazard Watch
              </div>
            </div>
          </div>

          {/* Desktop Navigation — bold, spacious, unmistakably visible */}
          <nav className="hidden lg:flex items-center gap-1.5 bg-earth-950/90 p-1 rounded-xl border border-earth-700/80">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-semibold transition-all whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-terracotta-500 text-white shadow-md'
                      : 'text-earth-100 hover:bg-earth-800 hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Right Controls: Live ML Status, Sector Picker, Alerts, Sync */}
          <div className="flex items-center gap-2 flex-shrink-0">
            <div
              className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-mono font-bold border whitespace-nowrap ${
                mlOnline
                  ? 'bg-moss-900 text-moss-200 border-moss-500/70'
                  : 'bg-terracotta-900 text-terracotta-200 border-terracotta-500/70'
              }`}
              title={modelStatus?.service || 'Inference service status'}
            >
              <span className={`w-2 h-2 rounded-full ${mlOnline ? 'bg-moss-300' : 'bg-terracotta-300'}`} />
              <span>{mlOnline ? `XGB v${modelStatus.version || '2'}` : 'Physics Mode'}</span>
            </div>

            {customLocation && (
              <button
                onClick={onClearCustom}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-earth-800 hover:bg-earth-700 text-terracotta-200 text-xs font-bold border border-earth-600 transition cursor-pointer"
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
                onChange={(e) => onSelectVillage(e.target.value)}
                className="w-full appearance-none bg-earth-950 text-white text-xs font-semibold rounded-lg pl-3 pr-7 py-2 border border-earth-600 focus:outline-none focus:ring-2 focus:ring-terracotta-500 cursor-pointer hover:border-terracotta-400 transition truncate"
              >
                {customLocation && (
                  <option value={customLocation.id} className="bg-earth-900 text-terracotta-300">
                    Pin ({customLocation.lat.toFixed(2)}°, {customLocation.lng.toFixed(2)}°)
                  </option>
                )}
                {villages.map((v) => (
                  <option key={v.id} value={v.id} className="bg-earth-900 text-white">
                    {v.name} · L{v.avalancheRisk?.eawsLevel ?? 1}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-earth-300 pointer-events-none absolute right-2 top-1/2 -translate-y-1/2" />
            </div>

            {alertCount > 0 && (
              <button
                onClick={() => setActiveTab('matrix')}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-clay-600 hover:bg-clay-500 text-white border border-clay-400/60 text-xs font-bold shadow-sm cursor-pointer"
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
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-earth-800 hover:bg-earth-700 text-white border border-earth-600 text-xs font-bold transition shadow-sm disabled:opacity-60 cursor-pointer whitespace-nowrap"
                title="Refresh live Open-Meteo telemetry"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-terracotta-300' : 'text-moss-300'}`} />
                <span className="hidden sm:inline">{isRefreshing ? 'Syncing…' : 'Sync'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Mobile / Tablet Navigation Row — always-visible labels */}
        <nav className="lg:hidden flex items-center gap-1.5 pb-2.5 overflow-x-auto border-t border-earth-800 pt-2">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap cursor-pointer flex-shrink-0 ${
                  active
                    ? 'bg-terracotta-500 text-white shadow-sm'
                    : 'bg-earth-800/70 text-earth-100 hover:bg-earth-800'
                }`}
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
