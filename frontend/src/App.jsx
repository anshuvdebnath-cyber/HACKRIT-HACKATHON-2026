import React, { useState, useEffect, useCallback, useRef } from 'react';
import Header from './components/Header';
import { NAV_ITEMS } from './components/navItems';
import ShaderBackground from './components/ShaderBackground';
import LandingPage from './components/LandingPage';
import VillageMap from './components/VillageMap';
import DangerBulletin from './components/DangerBulletin';
import WeatherTerrainCards from './components/WeatherTerrainCards';
import MeteorogramChart from './components/MeteorogramChart';
import ShapExplainabilityChart from './components/ShapExplainabilityChart';
import ComparativeMatrix from './components/ComparativeMatrix';
import ScenarioSimulator from './components/ScenarioSimulator';
import SafetyAndHistoryPanel from './components/SafetyAndHistoryPanel';
import ModelCardPanel from './components/ModelCardPanel';
import {
  fetchVillages,
  fetchVillageRisk,
  fetchModelStatus,
  fetchModelCard,
} from './services/riskService';
import { Mountain, Loader2, ServerOff } from 'lucide-react';

export default function App() {
  const [isDark, setIsDark] = useState(() => {
    try {
      return localStorage.getItem('himvigil-theme') === 'dark';
    } catch {
      return false;
    }
  });
  const [villages, setVillages] = useState([]);
  const [selectedVillageId, setSelectedVillageId] = useState(null);
  const [selectedDetail, setSelectedDetail] = useState(null);
  const [customLocation, setCustomLocation] = useState(null);
  const [modelStatus, setModelStatus] = useState(null);
  const [modelCard, setModelCard] = useState(null);
  const [apiOnline, setApiOnline] = useState(true);
  const [isEvaluatingCustom, setIsEvaluatingCustom] = useState(false);
  const [activeTab, setActiveTab] = useState('home');
  const [slideDir, setSlideDir] = useState('right');
  const prevIdxRef = useRef(0);
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Sync dark mode class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    try {
      localStorage.setItem('himvigil-theme', isDark ? 'dark' : 'light');
    } catch {
      // ignore
    }
  }, [isDark]);

  const navigateTab = useCallback((nextTab) => {
    const nextIdx = Math.max(0, NAV_ITEMS.findIndex((n) => n.id === nextTab));
    setSlideDir(nextIdx >= prevIdxRef.current ? 'right' : 'left');
    prevIdxRef.current = nextIdx;
    setActiveTab(nextTab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const loadAll = useCallback(async (force = false) => {
    const [vRes, mStatus, mCard] = await Promise.all([
      fetchVillages(force),
      fetchModelStatus(),
      fetchModelCard().catch(() => null),
    ]);
    setVillages(vRes.data);
    setApiOnline(vRes.connected);
    setModelStatus(mStatus);
    if (mCard) setModelCard(mCard);
    if (vRes.data.length > 0) {
      setSelectedVillageId((prev) =>
        prev && vRes.data.some((x) => x.id === prev) ? prev : vRes.data[0].id
      );
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetchVillages(false),
      fetchModelStatus(),
      fetchModelCard().catch(() => null),
    ])
      .then(([vRes, mStatus, mCard]) => {
        if (!active) return;
        setVillages(vRes.data);
        setApiOnline(vRes.connected);
        setModelStatus(mStatus);
        if (mCard) setModelCard(mCard);
        if (vRes.data.length > 0) {
          setSelectedVillageId((prev) =>
            prev && vRes.data.some((x) => x.id === prev) ? prev : vRes.data[0].id
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const id = setInterval(() => { loadAll(false); }, 5 * 60 * 1000);
    return () => clearInterval(id);
  }, [loadAll]);

  useEffect(() => {
    if (!selectedVillageId || customLocation) return;
    let active = true;
    fetchVillageRisk(selectedVillageId)
      .then((d) => { if (active && d) setSelectedDetail(d); })
      .catch(() => {});
    return () => { active = false; };
  }, [selectedVillageId, customLocation]);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await loadAll(true);
    if (selectedVillageId && !customLocation) {
      const fresh = await fetchVillageRisk(selectedVillageId, true).catch(() => null);
      if (fresh) setSelectedDetail(fresh);
    }
    setIsRefreshing(false);
  };

  const alertCount = villages.filter(
    (v) => (v.avalancheRisk?.eawsLevel ?? 1) >= 3 || v.floodRisk?.level === 'High'
  ).length;

  const activeSector =
    customLocation ||
    (selectedDetail && selectedDetail.id === selectedVillageId ? selectedDetail : null) ||
    villages.find((v) => v.id === selectedVillageId) ||
    villages[0] ||
    null;

  return (
    <div className="relative flex min-h-dvh flex-col">
      <ShaderBackground isDark={isDark} />

      <Header
        activeTab={activeTab}
        setActiveTab={navigateTab}
        villages={villages}
        selectedVillageId={selectedVillageId}
        customLocation={customLocation}
        onClearCustom={() => {
          setCustomLocation(null);
          setIsEvaluatingCustom(false);
        }}
        onSelectVillage={(id) => {
          setCustomLocation(null);
          setSelectedVillageId(id);
        }}
        alertCount={alertCount}
        modelStatus={modelStatus}
        isRefreshing={isRefreshing}
        onRefresh={handleRefresh}
        isDark={isDark}
        onToggleTheme={() => setIsDark((d) => !d)}
      />

      <main className="mx-auto w-full max-w-7xl flex-1 overflow-x-clip px-4 pb-24 pt-7 sm:px-6 lg:px-8 lg:pb-10 lg:pt-9">
        <div
          key={activeTab}
          className={slideDir === 'right' ? 'animate-slide-right' : 'animate-slide-left'}
        >
          {activeTab === 'home' ? (
            <LandingPage
              villages={villages}
              modelCard={modelCard}
              modelStatus={modelStatus}
              onNavigate={navigateTab}
              onSelectSector={(id) => {
                setCustomLocation(null);
                setSelectedVillageId(id);
              }}
            />
          ) : loading ? (
            <div className="glass-box flex flex-col items-center justify-center gap-3 py-24">
              <Loader2 className="w-7 h-7 animate-spin ink-primary" />
              <p className="text-sm font-medium ink-muted">Connecting to HimVigil telemetry & ML service…</p>
            </div>
          ) : !apiOnline && activeTab !== 'simulator' && activeTab !== 'safety' ? (
            <div className="glass-box mx-auto my-12 max-w-xl p-8 text-center space-y-3">
              <ServerOff className="w-8 h-8 mx-auto ink-muted" />
              <h2 className="font-display text-xl font-medium ink-primary">API Service Unreachable</h2>
              <p className="text-xs leading-relaxed ink-muted">
                Could not reach the backend API. Run <code className="font-mono px-1.5 py-0.5 rounded bg-black/10">npm run dev:all</code> locally, or explore <b>What-If</b> / <b>Safety</b> offline.
              </p>
              <div className="flex justify-center gap-2 pt-2">
                <button type="button" onClick={handleRefresh} className="btn-accent rounded-full px-5 py-2 text-xs font-medium cursor-pointer">
                  Retry
                </button>
                <button type="button" onClick={() => navigateTab('simulator')} className="glass-subtle rounded-full px-5 py-2 text-xs font-medium cursor-pointer">
                  Open What-If
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              {activeTab === 'map' && (
                <>
                  {isEvaluatingCustom && (
                    <div className="glass-pill flex items-center gap-2 rounded-2xl px-4 py-2.5 text-xs font-medium">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Computing Horn 3×3 DEM slope/aspect, 7-day rolling Open-Meteo history & live inference…</span>
                    </div>
                  )}

                  <VillageMap
                    villages={villages}
                    selectedVillageId={selectedVillageId}
                    customLocation={customLocation}
                    onSelect={(id) => {
                      setCustomLocation(null);
                      setSelectedVillageId(id);
                    }}
                    onSelectCustom={(custom) => {
                      setCustomLocation(custom);
                      setIsEvaluatingCustom(false);
                    }}
                    onClearCustom={() => {
                      setCustomLocation(null);
                      setIsEvaluatingCustom(false);
                    }}
                    onEvaluatingCustom={(flag) => setIsEvaluatingCustom(Boolean(flag))}
                  />

                  {activeSector && (
                    <section className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-stretch">
                      <div className="lg:col-span-7 flex flex-col gap-5">
                        <DangerBulletin village={activeSector} />
                        <WeatherTerrainCards village={activeSector} />
                      </div>
                      <div className="lg:col-span-5">
                        <ShapExplainabilityChart
                          drivers={activeSector.shapDrivers || activeSector.topFactors || []}
                          source={activeSector.source}
                          baseValue={activeSector.shapBaseValue ?? 0}
                          sectorName={activeSector.name}
                        />
                      </div>
                    </section>
                  )}

                  {activeSector && (
                    <MeteorogramChart
                      series={activeSector.weather?.series72h || []}
                      obsTime={activeSector.weather?.observationTime}
                    />
                  )}
                </>
              )}

              {activeTab === 'matrix' && (
                <ComparativeMatrix
                  villages={villages}
                  onSelectVillage={(id) => {
                    setCustomLocation(null);
                    setSelectedVillageId(id);
                  }}
                  onSwitchToMap={() => navigateTab('map')}
                />
              )}

              {activeTab === 'simulator' && <ScenarioSimulator baseVillage={activeSector} />}

              {activeTab === 'safety' && <SafetyAndHistoryPanel />}

              {activeTab === 'model' && <ModelCardPanel />}
            </div>
          )}
        </div>
      </main>

      {/* Glass footer matching OUTPOST-HACKATHON */}
      <footer className="mx-auto w-full max-w-7xl px-4 pb-24 sm:px-6 lg:px-8 lg:pb-8">
        <div className="glass-subtle flex flex-col items-center justify-between gap-2 rounded-2xl px-5 py-3.5 text-xs ink-muted sm:flex-row">
          <div className="flex items-center gap-2 font-display text-sm font-medium ink-primary">
            <Mountain className="w-4 h-4" />
            HimVigil v2.0
          </div>
          <p className="text-center text-[11px] sm:text-right opacity-85">
            Prototype decision-support index · Open-Meteo (ERA5-Land / Copernicus DEM GLO-90) &amp; HiAVALDB · Not an official DGRE/NDMA/SLF warning.
          </p>
        </div>
      </footer>
    </div>
  );
}
