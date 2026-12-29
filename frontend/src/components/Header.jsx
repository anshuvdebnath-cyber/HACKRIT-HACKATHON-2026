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
  { id: 'simulator', label: 'What-If', icon: Sliders },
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
    <header className="sticky top-3 sm:top-4 z-[100] w-full px-3 sm:px-6 lg:px-8 max-w-[1440px] mx-auto">
      {/* Floating organic capsule navbar (restored HimVigil aesthetic) */}
      <div className="bg-earth-900/95 backdrop-blur-xl border border-earth-800/90 shadow-xl shadow-earth-950/25 rounded-full px-4 sm:px-6 py-2.5 sm:py-3 transition-all">
        <div className="flex items-center justify-between gap-2 sm:gap-4 w-full">
          {/* Brand */}
          <div className="flex items-center gap-2.5 flex-shrink-0">
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-terracotta-500 to-clay-600 flex items-center justify-center shadow-md text-white flex-shrink-0">
              <Mountain className="w-4 h-4" />
            </div>
            <div className="flex items-center gap-2 whitespace-nowrap">
              <span className="font-heading text-lg sm:text-xl font-extrabold tracking-tight text-earth-50">
                HimVigil
              </span>
              <span
                className={`hidden xl:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold border ${
                  mlOnline
                    ? 'bg-moss-900/70 text-moss-200 border-moss-600/60'
                    : 'bg-terracotta-900/70 text-terracotta-200 border-terracotta-600/60'
                }`}
                title={modelStatus?.service || 'Inference service status'}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${mlOnline ? 'bg-moss-300' : 'bg-terracotta-300'}`} />
                {mlOnline ? `XGBoost v${modelStatus.version || '2'}` : 'Physics'}
              </span>
            </div>
          </div>

          {/* Center pill navigation */}
          <nav className="flex items-center bg-earth-950/70 p-0.5 rounded-full border border-earth-800/80 shadow-inner overflow-x-auto">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-full text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-terracotta-500 text-white shadow-md font-bold'
                      : 'text-earth-300 hover:text-white hover:bg-earth-800/60'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span className="hidden md:inline">{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Right selector & controls */}
          <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0">
            {customLocation && (
              <button
                onClick={onClearCustom}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-earth-800 hover:bg-earth-700 text-terracotta-300 text-xs font-semibold border border-earth-700 transition cursor-pointer"
                title="Clear custom coordinate pin"
              >
                <X className="w-3 h-3" />
                <span className="hidden sm:inline">Reset</span>
              </button>
            )}

            <div className="relative hidden lg:block max-w-[165px]">
              <label htmlFor="village-select" className="sr-only">Select Sector</label>
              <select
                id="village-select"
                value={customLocation ? customLocation.id : selectedVillageId || ''}
                onChange={(e) => onSelectVillage(e.target.value)}
                className="w-full appearance-none bg-earth-950/70 text-earth-100 text-xs rounded-full pl-3 pr-6 py-1.5 border border-earth-800 focus:outline-none focus:ring-1 focus:ring-terracotta-500 shadow-inner font-medium cursor-pointer hover:border-earth-700 transition truncate"
              >
                {customLocation && (
                  <option value={customLocation.id} className="bg-earth-900 text-terracotta-300">
                    Pin ({customLocation.lat.toFixed(2)}°, {customLocation.lng.toFixed(2)}°)
                  </option>
                )}
                {villages.map((v) => (
                  <option key={v.id} value={v.id} className="bg-earth-900 text-earth-100">
                    {v.name} · L{v.avalancheRisk?.eawsLevel ?? 1}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3 h-3 text-earth-400 pointer-events-none absolute right-2 top-1/2 -translate-y-1/2" />
            </div>

            {onRefresh && (
              <button
                onClick={onRefresh}
                disabled={isRefreshing}
                className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-full bg-earth-800 hover:bg-earth-700 text-terracotta-300 border border-earth-700 text-xs font-semibold transition-all shadow-sm disabled:opacity-60 cursor-pointer whitespace-nowrap"
                title="Refresh live Open-Meteo telemetry"
              >
                <RefreshCw className={`w-3 h-3 ${isRefreshing ? 'animate-spin text-terracotta-400' : 'text-moss-400'}`} />
                <span className="hidden sm:inline">{isRefreshing ? 'Syncing' : 'Sync'}</span>
              </button>
            )}

            {alertCount > 0 && (
              <button
                onClick={() => setActiveTab('matrix')}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-clay-500/25 text-clay-200 border border-clay-500/45 text-xs font-bold cursor-pointer"
                title={`${alertCount} sectors at EAWS 3+ or High Flood`}
              >
                <ShieldAlert className="w-3 h-3 text-clay-300" />
                <span>{alertCount}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
