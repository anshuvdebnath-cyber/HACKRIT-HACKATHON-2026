import React, { useState, useEffect } from 'react';
import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  useMap,
  useMapEvents,
  ZoomControl,
} from 'react-leaflet';
import L from 'leaflet';
import { Crosshair, Loader2 } from 'lucide-react';
import { getEawsMeta, predictCustomCoordinate } from '../services/riskService';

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

function createPinIcon(isLoading, eawsLevel) {
  const color = isLoading ? '#3B82F6' : getEawsMeta(eawsLevel).color;
  return L.divIcon({
    className: 'himvigil-active-pin',
    html: `
      <div style="position:relative;width:36px;height:36px;">
        <span class="marker-pulse" style="position:absolute;inset:-4px;border-radius:9999px;background:${color};"></span>
        <div style="
          position:relative;width:36px;height:36px;border-radius:9999px;
          background:#05070B;border:2.5px solid ${color};color:${color};
          display:flex;align-items:center;justify-content:center;
          font-family:'JetBrains Mono',monospace;font-size:13px;font-weight:700;
          box-shadow:0 0 0 2px #F4F7FB, 0 0 24px ${color};
          transition:all 0.45s ease;
        ">${isLoading ? '·' : eawsLevel ?? '?'}</div>
      </div>
    `,
    iconSize: [36, 36],
    iconAnchor: [18, 18],
    popupAnchor: [0, -18],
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
      map.flyTo([target.lat, target.lng], Math.max(map.getZoom(), 8), { duration: 0.9 });
    }
  }, [target, map]);
  return null;
}

export default function VillageMap({
  activeLocation,
  onSelectLocation,
  onEvaluating,
}) {
  const [basemapId, setBasemapId] = useState('topo');
  const [pendingPin, setPendingPin] = useState(null);
  const [pinError, setPinError] = useState(null);
  const activeBasemap = BASEMAPS.find((b) => b.id === basemapId) || BASEMAPS[0];

  const pin = pendingPin?.loading
    ? pendingPin
    : activeLocation
      ? { lat: activeLocation.lat, lng: activeLocation.lng, loading: false, data: activeLocation }
      : null;

  const evaluatePoint = async (lat, lng) => {
    setPinError(null);
    setPendingPin({ lat, lng, loading: true, data: null });
    onEvaluating?.(true);

    try {
      const data = await predictCustomCoordinate(lat, lng);
      const isSnowZone = (data.weather?.snow_depth_cm ?? 0) >= 3 || (data.weather?.snowfall_24h_cm ?? 0) >= 1;
      const sector = {
        id: `coord-${lat.toFixed(3)}-${lng.toFixed(3)}`,
        name: `${lat.toFixed(2)}°N, ${lng.toFixed(2)}°E`,
        fullName: `Himalayan Terrain (${lat.toFixed(3)}°N, ${lng.toFixed(3)}°E)`,
        region: isSnowZone ? 'Active Snow Zone' : 'Snow-Free Terrain',
        district: data.elevation != null ? `${data.elevation}m elevation` : 'Terrain point',
        lat,
        lng,
        isHighSupport: isSnowZone && (data.elevation ?? 0) >= 2000,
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
    <div className="relative isolate z-0 w-full h-[320px] sm:h-[420px] lg:h-[470px] overflow-hidden rounded-2xl border border-white/[0.14] bg-[#05070B]/70 shadow-2xl">
      {/* Clean minimal instruction pill */}
      <div className="absolute top-2.5 left-2.5 sm:top-3 sm:left-3 z-[400] flex items-center gap-2 pointer-events-none max-w-[calc(100%-4rem)]">
        <div className="hv-popover flex items-center gap-1.5 rounded-full px-2.5 sm:px-3 py-1 text-[10px] font-medium hv-muted">
          <Crosshair className="w-3 h-3 sm:w-3.5 sm:h-3.5 flex-shrink-0 text-[#3B82F6]" />
          <span className="hv-ink sm:hidden truncate">Tap peak to predict</span>
          <span className="hv-ink hidden sm:inline">Click any Himalayan peak or slope for live prediction</span>
        </div>
      </div>

      {pinError && (
        <div className="absolute top-12 left-2.5 right-14 sm:right-auto sm:left-3 z-[400] rounded-full border border-[#EF4444]/55 bg-[#05070B]/92 px-3 py-1 text-[11px] text-[#F4F7FB] shadow-md flex items-center justify-between gap-2">
          <span className="truncate">{pinError}</span>
          <button type="button" onClick={() => setPinError(null)} className="font-bold cursor-pointer flex-shrink-0">×</button>
        </div>
      )}

      {/* Centered Bottom Basemap Switcher (Topo default) */}
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-[400] flex items-center gap-0.5 sm:gap-1 rounded-full hv-popover px-1 sm:px-1.5 py-1 pointer-events-auto max-w-[calc(100%-1.5rem)]">
        {BASEMAPS.map((bm) => (
          <button
            key={bm.id}
            type="button"
            onClick={() => setBasemapId(bm.id)}
            className={`px-2.5 sm:px-3 py-1 text-[11px] font-medium rounded-full hv-color-smooth cursor-pointer whitespace-nowrap ${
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
        center={[31.8, 78.6]}
        zoom={6}
        minZoom={5}
        maxBounds={[[25.5, 70.0], [37.5, 95.5]]}
        maxBoundsViscosity={0.8}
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
        <MapClickListener onMapClick={evaluatePoint} />

        {pin && (
          <Marker
            position={[pin.lat, pin.lng]}
            icon={createPinIcon(pin.loading, pin.data?.avalancheRisk?.eawsLevel)}
          >
            <Popup>
              <div className="min-w-[180px] max-w-[240px] text-xs space-y-2 hv-ink">
                {pin.loading ? (
                  <div className="py-3 flex items-center justify-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin text-[#3B82F6]" />
                    <span>Evaluating ECMWF IFS &amp; DEM…</span>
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
                        <span className="hv-dim block font-sans text-[10px]">Danger</span>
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
