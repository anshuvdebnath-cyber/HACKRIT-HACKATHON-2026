import React, { useState, useEffect, useCallback, useRef } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import Header from './components/Header';
import ShaderBackground from './components/ShaderBackground';
import LandingPage from './components/LandingPage';
import CommandOverview from './components/CommandOverview';
import VillageMap from './components/VillageMap';
import LiveFeedGraph from './components/LiveFeedGraph';
import DangerBulletin from './components/DangerBulletin';
import WeatherTerrainCards from './components/WeatherTerrainCards';
import MeteorogramChart from './components/MeteorogramChart';
import ShapExplainabilityChart from './components/ShapExplainabilityChart';
import ComparativeMatrix from './components/ComparativeMatrix';
import ScenarioSimulator from './components/ScenarioSimulator';
import SafetyAndHistoryPanel from './components/SafetyAndHistoryPanel';
import ModelCardPanel from './components/ModelCardPanel';
import {
  predictCustomCoordinate,
  fetchModelCard,
} from './services/riskService';
import verifiedData from './data/verifiedZones.json';
import { Loader2, ServerOff } from 'lucide-react';

gsap.registerPlugin(useGSAP);

// Highest-support empirically verified cluster from HiAVALDB (no hardcoded village list)
const TOP_VERIFIED = verifiedData.clusters?.[0] || {
  lat: 38.4,
  lng: 71.1,
  country: 'Afghanistan',
  events: 16,
  elevation: 3500,
};

export default function App() {
  const [activeSector, setActiveSector] = useState(null);
  const [modelCard, setModelCard] = useState(null);
  const [apiOnline, setApiOnline] = useState(true);
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [activeTab, setActiveTab] = useState('home');
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const bulletinRef = useRef(null);
  const pageContainerRef = useRef(null);

  useEffect(() => {
    document.documentElement.classList.add('dark');
  }, []);

  // Silky GSAP cross-fade + micro-lift on tab navigation (replaces glitchy slide)
  useGSAP(
    () => {
      if (!pageContainerRef.current) return;
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.fromTo(
          pageContainerRef.current,
          { autoAlpha: 0, y: 14 },
          { autoAlpha: 1, y: 0, duration: 0.48, ease: 'power3.out', clearProps: 'transform' }
        );
      });
      return () => mm.revert();
    },
    { scope: pageContainerRef, dependencies: [activeTab] }
  );

  const navigateTab = useCallback((nextTab) => {
    setActiveTab(nextTab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const loadDefaultVerified = useCallback(async (lat = TOP_VERIFIED.lat, lng = TOP_VERIFIED.lng, country = TOP_VERIFIED.country, events = TOP_VERIFIED.events) => {
    try {
      const [data, mCard] = await Promise.all([
        predictCustomCoordinate(lat, lng),
        fetchModelCard().catch(() => null),
      ]);
      if (mCard) setModelCard(mCard);
      setApiOnline(true);
      setActiveSector({
        id: `coord-${lat.toFixed(3)}-${lng.toFixed(3)}`,
        name: `${lat.toFixed(2)}°N, ${lng.toFixed(2)}°E`,
        fullName: `${country} (${lat.toFixed(3)}°N, ${lng.toFixed(3)}°E)`,
        region: country,
        district: `${events} verified nearby events`,
        lat,
        lng,
        verifiedEvents: events,
        isHighSupport: true,
        elevation: data.elevation,
        slopeAngle: data.slopeAngle,
        aspect: data.aspect,
        aspectDeg: data.aspectDeg,
        reliefDelta: data.reliefDelta,
        curvature: data.curvature,
        demTile: data.demTile,
        demGridSource: data.demGridSource,
        isOcean: data.isOcean,
        isGlacialBasin: false,
        avalancheRisk: data.avalancheRisk,
        floodRisk: data.floodRisk,
        weather: data.weather,
        shapBaseValue: data.shapBaseValue,
        shapDrivers: data.shapDrivers,
        topFactors: data.topFactors,
        terrainNote: data.terrainNote,
        explanation: data.explanation,
        source: data.source,
        modelVersion: data.modelVersion,
        isCustom: true,
      });
    } catch {
      setApiOnline(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      predictCustomCoordinate(TOP_VERIFIED.lat, TOP_VERIFIED.lng),
      fetchModelCard().catch(() => null),
    ])
      .then(([data, mCard]) => {
        if (!active) return;
        if (mCard) setModelCard(mCard);
        setApiOnline(true);
        setActiveSector({
          id: `coord-${TOP_VERIFIED.lat.toFixed(3)}-${TOP_VERIFIED.lng.toFixed(3)}`,
          name: `${TOP_VERIFIED.lat.toFixed(2)}°N, ${TOP_VERIFIED.lng.toFixed(2)}°E`,
          fullName: `${TOP_VERIFIED.country} (${TOP_VERIFIED.lat.toFixed(3)}°N, ${TOP_VERIFIED.lng.toFixed(3)}°E)`,
          region: TOP_VERIFIED.country,
          district: `${TOP_VERIFIED.events} verified nearby events`,
          lat: TOP_VERIFIED.lat,
          lng: TOP_VERIFIED.lng,
          verifiedEvents: TOP_VERIFIED.events,
          isHighSupport: true,
          elevation: data.elevation,
          slopeAngle: data.slopeAngle,
          aspect: data.aspect,
          aspectDeg: data.aspectDeg,
          reliefDelta: data.reliefDelta,
          curvature: data.curvature,
          demTile: data.demTile,
          demGridSource: data.demGridSource,
          isOcean: data.isOcean,
          isGlacialBasin: false,
          avalancheRisk: data.avalancheRisk,
          floodRisk: data.floodRisk,
          weather: data.weather,
          shapBaseValue: data.shapBaseValue,
          shapDrivers: data.shapDrivers,
          topFactors: data.topFactors,
          terrainNote: data.terrainNote,
          explanation: data.explanation,
          source: data.source,
          modelVersion: data.modelVersion,
          isCustom: true,
        });
      })
      .catch(() => {
        if (active) setApiOnline(false);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  // Unified 15-minute background refresh matching Open-Meteo cadence
  useEffect(() => {
    const id = setInterval(() => {
      if (activeSector) {
        loadDefaultVerified(
          activeSector.lat,
          activeSector.lng,
          activeSector.region,
          activeSector.verifiedEvents || 0
        );
      }
    }, 15 * 60 * 1000);
    return () => clearInterval(id);
  }, [activeSector, loadDefaultVerified]);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    if (activeSector) {
      await loadDefaultVerified(
        activeSector.lat,
        activeSector.lng,
        activeSector.region,
        activeSector.verifiedEvents || 0
      );
    } else {
      await loadDefaultVerified();
    }
    setIsRefreshing(false);
  };

  const alertCount = (activeSector?.avalancheRisk?.eawsLevel ?? 1) >= 4 ? 1 : 0;

  return (
    <div className="relative isolate flex min-h-dvh flex-col bg-[#05070B]">
      {/* Unified live-animated WebGL shader persistent across every page */}
      <ShaderBackground />

      <Header
        activeTab={activeTab}
        setActiveTab={navigateTab}
        customLocation={null}
        onClearCustom={() => {}}
        alertCount={alertCount}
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
        <div ref={pageContainerRef}>
          {activeTab === 'home' ? (
            <LandingPage modelCard={modelCard} onNavigate={navigateTab} />
          ) : loading ? (
            <div className="hv-panel flex flex-col items-center justify-center gap-3 py-24">
              <Loader2 className="w-7 h-7 animate-spin text-[#3B82F6]" />
              <p className="text-sm font-medium hv-muted">
                Connecting to HimVigil telemetry…
              </p>
            </div>
          ) : !apiOnline && activeTab !== 'simulator' && activeTab !== 'safety' && activeTab !== 'matrix' ? (
            <div className="hv-panel mx-auto my-12 max-w-xl p-8 text-center space-y-3">
              <ServerOff className="w-8 h-8 mx-auto hv-muted" />
              <h2 className="font-display text-xl font-semibold hv-ink">API Service Unreachable</h2>
              <p className="text-xs leading-relaxed hv-muted">
                Run <code className="font-mono px-1.5 py-0.5 rounded bg-white/10 text-[#F4F7FB]">npm run dev:all</code> locally, or explore <b>What-If</b> / <b>Sectors</b> / <b>Safety</b>.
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
                  {isEvaluating && (
                    <div className="hv-panel flex items-center gap-2.5 rounded-2xl px-4 py-2.5 text-xs font-medium hv-ink">
                      <Loader2 className="w-4 h-4 animate-spin text-[#3B82F6]" />
                      <span>Evaluating Horn 3×3 DEM &amp; live Open-Meteo telemetry…</span>
                    </div>
                  )}

                  <CommandOverview
                    activeSector={activeSector}
                    onNavigate={navigateTab}
                    onScrollToBulletin={() => {
                      bulletinRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }}
                    mapSlot={
                      <VillageMap
                        activeLocation={activeSector}
                        onSelectLocation={(loc) => {
                          setActiveSector(loc);
                          setIsEvaluating(false);
                        }}
                        onEvaluating={(flag) => setIsEvaluating(Boolean(flag))}
                      />
                    }
                  />

                  {activeSector && <LiveFeedGraph activeSector={activeSector} />}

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
                  onInspectCluster={async (cluster) => {
                    navigateTab('map');
                    setIsEvaluating(true);
                    await loadDefaultVerified(cluster.lat, cluster.lng, cluster.country, cluster.events);
                    setIsEvaluating(false);
                  }}
                />
              )}

              {activeTab === 'simulator' && <ScenarioSimulator baseVillage={activeSector} />}

              {activeTab === 'safety' && <SafetyAndHistoryPanel />}

              {activeTab === 'model' && <ModelCardPanel />}
            </div>
          )}
        </div>
      </main>

      {/* Clean minimal footer: HimVigil only */}
      <footer className="relative z-10 mx-auto w-full max-w-[1480px] px-4 pb-24 sm:px-6 lg:px-8 lg:pb-8">
        <div className="flex items-center border-t border-white/[0.10] pt-4">
          <span className="font-display text-sm font-semibold hv-ink tracking-tight">
            HimVigil
          </span>
        </div>
      </footer>
    </div>
  );
}
