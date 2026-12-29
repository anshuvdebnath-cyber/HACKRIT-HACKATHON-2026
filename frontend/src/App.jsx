import React, { useState, useEffect, useCallback } from 'react';
import Header from './components/Header';
import VillageMap from './components/VillageMap';
import DangerBulletin from './components/DangerBulletin';
import WeatherTerrainCards from './components/WeatherTerrainCards';
import MeteorogramChart from './components/MeteorogramChart';
import ShapExplainabilityChart from './components/ShapExplainabilityChart';
import ComparativeMatrix from './components/ComparativeMatrix';
import ScenarioSimulator from './components/ScenarioSimulator';
import SafetyAndHistoryPanel from './components/SafetyAndHistoryPanel';
import ModelCardPanel from './components/ModelCardPanel';
import { fetchVillages, fetchVillageRisk, fetchModelStatus } from './services/riskService';
import { Mountain, Loader2, ServerOff } from 'lucide-react';

export default function App() {
  const [villages, setVillages] = useState([]);
  const [selectedVillageId, setSelectedVillageId] = useState(null);
  const [selectedDetail, setSelectedDetail] = useState(null);
  const [customLocation, setCustomLocation] = useState(null);
  const [modelStatus, setModelStatus] = useState(null);
  const [apiOnline, setApiOnline] = useState(true);
  const [isEvaluatingCustom, setIsEvaluatingCustom] = useState(false);
  const [activeTab, setActiveTab] = useState('map');
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const loadAll = useCallback(async (force = false) => {
    const [vRes, mStatus] = await Promise.all([fetchVillages(force), fetchModelStatus()]);
    setVillages(vRes.data);
    setApiOnline(vRes.connected);
    setModelStatus(mStatus);
    if (vRes.data.length > 0) {
      setSelectedVillageId((prev) =>
        prev && vRes.data.some((x) => x.id === prev) ? prev : vRes.data[0].id
      );
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([fetchVillages(false), fetchModelStatus()])
      .then(([vRes, mStatus]) => {
        if (!active) return;
        setVillages(vRes.data);
        setApiOnline(vRes.connected);
        setModelStatus(mStatus);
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
    <div className="min-h-screen bg-[#f6f5f0] text-earth-900 flex flex-col font-sans selection:bg-terracotta-200">
      <Header
        activeTab={activeTab}
        setActiveTab={setActiveTab}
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

      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 lg:px-8 pt-6 pb-10 space-y-5">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-24 space-y-3">
            <Loader2 className="w-8 h-8 animate-spin text-terracotta-600" />
            <p className="font-heading text-sm text-earth-700">Connecting to HimVigil Telemetry & ML Engine…</p>
          </div>
        ) : !apiOnline && activeTab !== 'simulator' && activeTab !== 'safety' ? (
          <div className="bg-white rounded-2xl border border-terracotta-300 shadow-sm p-8 text-center space-y-3 max-w-xl mx-auto my-12">
            <ServerOff className="w-8 h-8 text-terracotta-600 mx-auto" />
            <h2 className="font-heading text-lg font-bold text-earth-900">API Service Unreachable</h2>
            <p className="text-xs text-earth-700 leading-relaxed">
              Could not reach the backend API. Locally run <code className="font-mono bg-earth-100 px-1.5 py-0.5 rounded">npm run dev:all</code>, or open <b>What-If</b> / <b>Safety & Log</b> while offline.
            </p>
            <div className="flex justify-center gap-2 pt-2">
              <button onClick={handleRefresh} className="px-4 py-2 bg-terracotta-500 text-white rounded-lg text-xs font-bold cursor-pointer">
                Retry
              </button>
              <button onClick={() => setActiveTab('simulator')} className="px-4 py-2 bg-earth-200 text-earth-900 rounded-lg text-xs font-bold cursor-pointer">
                Open What-If
              </button>
            </div>
          </div>
        ) : (
          <>
            {activeTab === 'map' && (
              <div className="space-y-5">
                {isEvaluatingCustom && (
                  <div className="bg-earth-900 text-earth-100 p-3 rounded-xl border border-earth-700 shadow-md flex items-center gap-2 text-xs">
                    <Loader2 className="w-4 h-4 animate-spin text-terracotta-400" />
                    <span>Computing Horn 3×3 DEM slope/aspect, 7-day rolling Open-Meteo history & live risk inference…</span>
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
                  <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
                    <div className="lg:col-span-7 space-y-5 flex flex-col">
                      <DangerBulletin village={activeSector} />
                      <WeatherTerrainCards village={activeSector} />
                    </div>
                    <div className="lg:col-span-5 flex flex-col gap-5">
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
              </div>
            )}

            {activeTab === 'matrix' && (
              <ComparativeMatrix
                villages={villages}
                onSelectVillage={(id) => {
                  setCustomLocation(null);
                  setSelectedVillageId(id);
                }}
                onSwitchToMap={() => setActiveTab('map')}
              />
            )}

            {activeTab === 'simulator' && <ScenarioSimulator baseVillage={activeSector} />}

            {activeTab === 'safety' && <SafetyAndHistoryPanel />}

            {activeTab === 'model' && <ModelCardPanel />}
          </>
        )}
      </main>

      <footer className="bg-earth-900 text-earth-400 text-xs py-5 border-t border-earth-800 mt-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-center justify-between gap-2">
          <div className="flex items-center space-x-2">
            <div className="w-6 h-6 rounded-lg bg-terracotta-500/20 text-terracotta-400 flex items-center justify-center">
              <Mountain className="w-3.5 h-3.5" />
            </div>
            <span className="font-heading font-bold text-earth-100 text-sm">HimVigil v2.0</span>
          </div>
          <p className="text-[11px] text-earth-400 text-center md:text-right">
            Prototype decision-support index · Data: Open-Meteo (ERA5-Land / Copernicus DEM GLO-90) & HiAVALDB · Not an official DGRE/NDMA/SLF warning.
          </p>
        </div>
      </footer>
    </div>
  );
}
