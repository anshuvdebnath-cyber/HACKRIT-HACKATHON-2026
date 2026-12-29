import React, { useState, useEffect } from 'react';
import {
  MapContainer,
  TileLayer,
  Marker,
  Circle,
  Popup,
  useMap,
  useMapEvents,
  ZoomControl,
} from 'react-leaflet';
import L from 'leaflet';
import { Crosshair, Loader2, ShieldCheck } from 'lucide-react';
import { getEawsMeta, predictCustomCoordinate } from '../services/riskService';
import verifiedData from '../data/verifiedZones.json';

const BASEMAPS = [
  {
    id: 'topo',
    label: 'Topo',
    url: 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenTopoMap (CC-BY-SA)',
    maxZoom: 16,
  },
  {
    id: 'sat',
    label: 'Satellite',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: '&copy; Esri World Imagery',
    maxZoom: 17,
  },
  {
    id: 'dark',
    label: 'Dark',
    url: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
    attribution: '&copy; OpenStreetMap &copy; CARTO',
    maxZoom: 18,
  },
];

// Only verified training clusters with real HiAVALDB event support (events >= 2)
const VERIFIED_CLUSTERS = verifiedData.clusters || [];

function getClusterColor(events) {
  if (events >= 10) return '#EF4444';
  if (events >= 5) return '#F4F7FB';
  return '#3B82F6';
}

function getNearestSupport(lat, lng) {
  let best = null;
  let minDist = Infinity;
  for (const c of VERIFIED_CLUSTERS) {
    const dLat = c.lat - lat;
    const dLng = c.lng - lng;
    const distKm = Math.sqrt(dLat * dLat + dLng * dLng) * 111;
    if (distKm < minDist) {
      minDist = distKm;
      best = c;
    }
  }
  return { nearest: best, distanceKm: Math.round(minDist) };
}

function createPinIcon(isLoading, eawsLevel) {
  const color = isLoading ? '#3B82F6' : getEawsMeta(eawsLevel).color;
  return L.divIcon({
    className: 'himvigil-active-pin',
    html: `
      <div style="position:relative;width:34px;height:34px;">
        <span class="marker-pulse" style="position:absolute;inset:-3px;border-radius:9999px;background:${color};"></span>
        <div style="
          position:relative;width:34px;height:34px;border-radius:9999px;
          background:#05070B;border:2.5px solid ${color};color:${color};
          display:flex;align-items:center;justify-content:center;
          font-family:'JetBrains Mono',monospace;font-size:12px;font-weight:700;
          box-shadow:0 0 0 2px #F4F7FB, 0 0 22px ${color};
          transition:all 0.45s ease;
        ">${isLoading ? '·' : eawsLevel ?? '?'}</div>
      </div>
    `,
    iconSize: [34, 34],
    iconAnchor: [17, 17],
    popupAnchor: [0, -16],
  });
}

function MapClickListener({ onMapClick }) {
  useMapEvents({
    click(e) {
      onMapClick(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
}

function CameraController({ target }) {
  const map = useMap();
  useEffect(() => {
    if (target && Number.isFinite(target.lat) && Number.isFinite(target.lng)) {
      map.flyTo([target.lat, target.lng], Math.max(map.getZoom(), 7), { duration: 0.9 });
    }
  }, [target, map]);
  return null;
}

export default function VillageMap({
  activeLocation,
  onSelectLocation,
  onEvaluating,
}) {
  // Default view mode is Topological ('topo') as requested
  const [basemapId, setBasemapId] = useState('topo');
  const [pendingPin, setPendingPin] = useState(null);
  const [pinError, setPinError] = useState(null);
  const activeBasemap = BASEMAPS.find((b) => b.id === basemapId) || BASEMAPS[0];

  const pin = pendingPin?.loading
    ? pendingPin
    : activeLocation
      ? { lat: activeLocation.lat, lng: activeLocation.lng, loading: false, data: activeLocation }
      : null;

  const evaluatePoint = async (lat, lng, labelHint = null, clusterEvents = null) => {
    const support = getNearestSupport(lat, lng);
    setPinError(null);
    setPendingPin({ lat, lng, loading: true, data: null });
    onEvaluating?.(true);

    try {
      const data = await predictCustomCoordinate(lat, lng);
      const eventsCount = clusterEvents ?? (support.distanceKm <= 35 ? support.nearest?.events : 0);
      const regionName = labelHint || support.nearest?.country || 'Validated Zone';
      const sector = {
        id: `coord-${lat.toFixed(3)}-${lng.toFixed(3)}`,
        name: `${lat.toFixed(2)}°N, ${lng.toFixed(2)}°E`,
        fullName: `${regionName} (${lat.toFixed(3)}°N, ${lng.toFixed(3)}°E)`,
        region: regionName,
        district:
          support.distanceKm <= 35
            ? `${eventsCount || support.nearest?.events || 0} verified nearby events`
            : `${support.distanceKm} km from nearest verified cluster`,
        lat,
        lng,
        verifiedEvents: eventsCount || 0,
        nearestSupportKm: support.distanceKm,
        isHighSupport: support.distanceKm <= 45,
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
      };
      setPendingPin(null);
      onSelectLocation?.(sector);
    } catch (err) {
      setPendingPin(null);
      setPinError(err.message || 'Failed to evaluate coordinate');
      onEvaluating?.(false);
    }
  };

  return (
    <div className="relative isolate z-0 w-full h-[400px] sm:h-[440px] lg:h-[470px] overflow-hidden rounded-2xl border border-white/[0.14] bg-[#05070B]/70 shadow-2xl">
      {/* Compact top-left coverage hint */}
      <div className="absolute top-3 left-3 z-[400] hidden sm:flex items-center gap-2 pointer-events-none">
        <div className="hv-popover flex items-center gap-2 rounded-full px-3 py-1 text-[10px] font-medium hv-muted">
          <ShieldCheck className="w-3.5 h-3.5 text-[#3B82F6]" />
          <span className="hv-ink">{VERIFIED_CLUSTERS.length} verified zones</span>
          <span className="opacity-30">|</span>
          <Crosshair className="w-3 h-3" />
          <span>Click any highlighted zone to inspect</span>
        </div>
      </div>

      {/* Density legend (Blue → White → Red) */}
      <div className="absolute top-3 right-12 z-[400] hidden md:flex items-center gap-3 hv-popover rounded-full px-3 py-1 text-[10px] font-mono hv-muted pointer-events-none">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-[#3B82F6]" /> 2–4 events
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-[#F4F7FB]" /> 5–9
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-[#EF4444]" /> 10+
        </span>
      </div>

      {pinError && (
        <div className="absolute top-12 left-3 z-[400] rounded-full border border-[#EF4444]/55 bg-[#05070B]/92 px-3 py-1 text-[11px] text-[#F4F7FB] shadow-md flex items-center gap-2">
          <span>{pinError}</span>
          <button type="button" onClick={() => setPinError(null)} className="font-bold cursor-pointer">×</button>
        </div>
      )}

      {/* Centered Bottom Basemap Switcher (Topo default) */}
      <div className="absolute bottom-3.5 left-1/2 -translate-x-1/2 z-[400] flex items-center gap-1 rounded-full hv-popover px-1.5 py-1 pointer-events-auto">
        {BASEMAPS.map((bm) => (
          <button
            key={bm.id}
            type="button"
            onClick={() => setBasemapId(bm.id)}
            className={`px-3 py-1 text-[11px] font-medium rounded-full hv-color-smooth cursor-pointer ${
              basemapId === bm.id
                ? 'hv-pill-white font-semibold'
                : 'text-[#F4F7FB]/70 hover:text-[#F4F7FB]'
            }`}
          >
            {bm.label}
          </button>
        ))}
      </div>

      <MapContainer
        center={[37.7, 71.4]}
        zoom={7}
        minZoom={5}
        maxBounds={[[26.5, 64.0], [45.0, 89.5]]}
        maxBoundsViscosity={0.75}
        scrollWheelZoom={true}
        zoomControl={false}
        style={{ width: '100%', height: '100%' }}
      >
        <ZoomControl position="topright" />
        <TileLayer
          key={activeBasemap.id}
          url={activeBasemap.url}
          maxZoom={activeBasemap.maxZoom}
          attribution={activeBasemap.attribution}
        />

        <CameraController target={activeLocation} />
        <MapClickListener onMapClick={(lat, lng) => evaluatePoint(lat, lng)} />

        {/* Verified empirical training clusters ONLY (zero hardcoded dummy village names) */}
        {VERIFIED_CLUSTERS.map((c) => {
          const col = getClusterColor(c.events);
          const radiusMeters = 7500 + Math.sqrt(c.events) * 4800;
          return (
            <Circle
              key={c.id}
              center={[c.lat, c.lng]}
              radius={radiusMeters}
              pathOptions={{
                color: col,
                weight: 1.5,
                opacity: 0.9,
                fillColor: col,
                fillOpacity: c.events >= 10 ? 0.30 : 0.20,
              }}
              eventHandlers={{
                click: () => evaluatePoint(c.lat, c.lng, c.country, c.events),
              }}
            >
              <Popup>
                <div className="min-w-[190px] text-xs space-y-1.5 hv-ink">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display font-semibold">{c.country}</span>
                    <span
                      className="rounded-full px-2 py-0.5 font-mono text-[10px] font-bold"
                      style={{
                        backgroundColor: col,
                        color: col === '#F4F7FB' ? '#05070B' : '#F4F7FB',
                      }}
                    >
                      {c.events} events
                    </span>
                  </div>
                  <div className="font-mono text-[10px] hv-muted">
                    {c.lat.toFixed(1)}°N, {c.lng.toFixed(1)}°E · {c.elevation}m avg
                  </div>
                  <button
                    type="button"
                    onClick={() => evaluatePoint(c.lat, c.lng, c.country, c.events)}
                    className="hv-pill-white mt-1 w-full rounded-full py-1 text-[11px] font-semibold cursor-pointer"
                  >
                    Evaluate Live Risk
                  </button>
                </div>
              </Popup>
            </Circle>
          );
        })}

        {pin && (
          <Marker
            position={[pin.lat, pin.lng]}
            icon={createPinIcon(pin.loading, pin.data?.avalancheRisk?.eawsLevel)}
          >
            <Popup>
              <div className="min-w-[220px] text-xs space-y-2 hv-ink">
                {pin.loading ? (
                  <div className="py-3 flex items-center justify-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin text-[#3B82F6]" />
                    <span>Evaluating terrain &amp; live weather…</span>
                  </div>
                ) : pin.data ? (
                  <>
                    <div className="flex items-start justify-between gap-2 border-b border-white/10 pb-1.5">
                      <div>
                        <div className="text-[10px] font-mono uppercase hv-dim">{pin.data.region}</div>
                        <div className="font-mono text-[11px] font-semibold">
                          {pin.lat.toFixed(3)}°N, {pin.lng.toFixed(3)}°E
                        </div>
                      </div>
                      <span
                        className="px-2 py-0.5 rounded-full text-[10px] font-bold"
                        style={{
                          backgroundColor: getEawsMeta(pin.data.avalancheRisk?.eawsLevel).color,
                          color: pin.data.avalancheRisk?.eawsLevel === 3 ? '#05070B' : '#F4F7FB',
                        }}
                      >
                        L{pin.data.avalancheRisk?.eawsLevel}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5 font-mono text-[11px]">
                      <div className="hv-subtle rounded-lg p-1.5">
                        <span className="hv-dim block font-sans text-[10px]">Elevation</span>
                        <b>{pin.data.elevation} m</b>
                      </div>
                      <div className="hv-subtle rounded-lg p-1.5">
                        <span className="hv-dim block font-sans text-[10px]">Slope / Aspect</span>
                        <b>{pin.data.slopeAngle}° {pin.data.aspect}</b>
                      </div>
                      <div className="hv-subtle rounded-lg p-1.5">
                        <span className="hv-dim block font-sans text-[10px]">Snowpack</span>
                        <b>{pin.data.weather?.snow_depth_cm ?? 0} cm</b>
                      </div>
                      <div className="hv-subtle rounded-lg p-1.5">
                        <span className="hv-dim block font-sans text-[10px]">Score</span>
                        <b>{Number(pin.data.avalancheRisk?.score ?? 0).toFixed(1)}/100</b>
                      </div>
                    </div>
                  </>
                ) : null}
              </div>
            </Popup>
          </Marker>
        )}
      </MapContainer>
    </div>
  );
}
