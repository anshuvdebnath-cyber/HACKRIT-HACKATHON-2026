import React, { useState, useEffect, useCallback, useRef } from 'react';
import Header from './components/Header';
import { NAV_ITEMS } from './components/navItems';
import ShaderBackground from './components/ShaderBackground';
import LandingPage from './components/LandingPage';
import CommandOverview from './components/CommandOverview';
import LiveFeedGraph from './components/LiveFeedGraph';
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
import { Loader2, ServerOff } from 'lucide-react';

export default function App() {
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
  const bulletinRef = useRef(null);
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Enforce dark obsidian theme on <html>
  useEffect(() => {
    document.documentElement.classList.add('dark');
  }, []);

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
    <div className="relative isolate flex min-h-dvh flex-col bg-[#05070B]">
      {/* Unified live-animated grainy ambient-orb WebGL shader (persistent across all pages) */}
      <ShaderBackground />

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
      />

      <main
        className={`relative z-10 mx-auto w-full flex-1 overflow-x-clip px-4 sm:px-6 lg:px-8 ${
          activeTab === 'home'
            ? 'max-w-[1440px] pb-16 pt-2'
            : 'max-w-[1480px] pb-24 pt-5 lg:pb-10 lg:pt-6'
        }`}
      >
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
            <div className="hv-panel flex flex-col items-center justify-center gap-3 py-24">
              <Loader2 className="w-7 h-7 animate-spin text-[#3B82F6]" />
              <p className="text-sm font-medium hv-muted">
                Connecting to HimVigil telemetry &amp; ML service…
              </p>
            </div>
          ) : !apiOnline && activeTab !== 'simulator' && activeTab !== 'safety' ? (
            <div className="hv-panel mx-auto my-12 max-w-xl p-8 text-center space-y-3">
              <ServerOff className="w-8 h-8 mx-auto hv-muted" />
              <h2 className="font-display text-xl font-semibold hv-ink">API Service Unreachable</h2>
              <p className="text-xs leading-relaxed hv-muted">
                Could not reach the backend API. Run{' '}
                <code className="font-mono px-1.5 py-0.5 rounded bg-white/10 text-[#f4f7f6]">
                  npm run dev:all
                </code>{' '}
                locally, or explore <b>What-If</b> / <b>Safety</b> offline.
              </p>
              <div className="flex justify-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={handleRefresh}
                  className="hv-pill-white rounded-full px-5 py-2 text-xs font-semibold cursor-pointer"
                >
                  Retry
                </button>
                <button
                  type="button"
                  onClick={() => navigateTab('simulator')}
                  className="hv-pill-dark rounded-full px-5 py-2 text-xs font-medium cursor-pointer"
                >
                  Open What-If
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              {activeTab === 'map' && (
                <>
                  {isEvaluatingCustom && (
                    <div className="hv-panel flex items-center gap-2.5 rounded-2xl px-4 py-2.5 text-xs font-medium hv-ink">
                      <Loader2 className="w-4 h-4 animate-spin text-[#3B82F6]" />
                      <span>
                        Computing Horn 3×3 DEM slope/aspect, 7-day rolling Open-Meteo history &amp; live inference…
                      </span>
                    </div>
                  )}

                  {/* Image 2 Splunk 3-Column Command Center + Bottom 360 Dot Grid & 4 Top-Glow Status Cards */}
                  <CommandOverview
                    villages={villages}
                    activeSector={activeSector}
                    onSelectSector={(id) => {
                      setCustomLocation(null);
                      setSelectedVillageId(id);
                    }}
                    onNavigate={navigateTab}
                    onScrollToBulletin={() => {
                      bulletinRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }}
                    mapSlot={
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
                    }
                  />

                  {activeSector && (
                    <LiveFeedGraph sectorId={activeSector.isCustom ? null : activeSector.id} />
                  )}

                  {activeSector && (
                    <section
                      ref={bulletinRef}
                      className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-stretch scroll-mt-20"
                    >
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

      <footer className="relative z-10 mx-auto w-full max-w-[1480px] px-4 pb-24 sm:px-6 lg:px-8 lg:pb-8">
        <div className="flex flex-col items-center justify-between gap-2 border-t border-white/[0.08] pt-4 text-xs hv-dim sm:flex-row">
          <div className="font-display text-sm font-semibold hv-ink tracking-tight">
            HimVigil <span className="font-mono text-[11px] font-normal hv-dim">v2.0</span>
          </div>
          <p className="text-center text-[11px] sm:text-right">
            Prototype decision-support index · Open-Meteo (ERA5-Land / Copernicus DEM GLO-90) &amp; HiAVALDB · Not an official DGRE/NDMA/SLF warning.
          </p>
        </div>
      </footer>
    </div>
  );
}
