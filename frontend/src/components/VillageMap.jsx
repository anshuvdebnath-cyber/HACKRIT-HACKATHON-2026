import React, { useState, useEffect, useRef } from 'react';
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
import { Mountain, Crosshair, Loader2, Trash2, ExternalLink, AlertTriangle } from 'lucide-react';
import { getEawsMeta, predictCustomCoordinate } from '../services/riskService';

const BASEMAPS = [
  {
    id: 'dark',
    label: 'Dark',
    url: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
    attribution: '&copy; OpenStreetMap &copy; CARTO',
    maxZoom: 18,
  },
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
];

function createEawsMarkerIcon(eawsLevel, label, isSelected) {
  const meta = getEawsMeta(eawsLevel);
  const size = isSelected ? 32 : 26;
  const ring = isSelected
    ? `box-shadow: 0 0 0 3px ${meta.color}55, 0 0 20px ${meta.color}aa;`
    : `box-shadow: 0 0 14px ${meta.color}66;`;
  const pulse =
    eawsLevel >= 4 || isSelected
      ? `<span class="marker-pulse" style="position:absolute;inset:-2px;border-radius:9999px;background:${meta.color};"></span>`
      : '';

  return L.divIcon({
    className: 'himvigil-eaws-marker',
    html: `
      <div style="position:relative;display:flex;flex-direction:column;align-items:center;cursor:pointer;">
        <div style="position:relative;width:${size}px;height:${size}px;">
          ${pulse}
          <div style="
            position:relative;width:${size}px;height:${size}px;border-radius:9999px;
            background:#0c1110;color:${meta.color};border:2px solid ${meta.color};
            display:flex;align-items:center;justify-content:center;
            font-family:'JetBrains Mono',monospace;font-weight:700;font-size:${isSelected ? 12 : 10}px;
            ${ring}
          ">${meta.level}</div>
        </div>
        <div style="
          margin-top:3px;padding:1.5px 6px;border-radius:999px;
          background:rgba(8, 12, 11, 0.88);color:#f4f7f6;border:1px solid rgba(255,255,255,0.12);
          font-family:'Inter',sans-serif;font-size:9px;font-weight:600;
          white-space:nowrap;backdrop-filter:blur(6px);
        ">${label}</div>
      </div>
    `,
    iconSize: [size, size + 20],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -size / 2],
  });
}

function createCustomPinIcon(isLoading, eawsLevel) {
  const color = isLoading ? '#3B82F6' : getEawsMeta(eawsLevel).color;
  return L.divIcon({
    className: 'himvigil-custom-pin',
    html: `
      <div style="position:relative;width:30px;height:30px;">
        <span class="marker-pulse" style="position:absolute;inset:-2px;border-radius:9999px;background:${color};"></span>
        <div style="
          position:relative;width:30px;height:30px;border-radius:9999px;
          background:#0b100f;border:2px solid ${color};color:${color};
          display:flex;align-items:center;justify-content:center;
          font-family:'JetBrains Mono',monospace;font-size:11px;font-weight:700;
          box-shadow:0 0 0 2px #f4f7f6, 0 0 18px ${color}aa;
        ">${isLoading ? '·' : eawsLevel ?? '?'}</div>
      </div>
    `,
    iconSize: [30, 30],
    iconAnchor: [15, 15],
    popupAnchor: [0, -14],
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
  const prevIdRef = useRef(null);
  useEffect(() => {
    if (target && !target.isCustom && target.id !== prevIdRef.current) {
      prevIdRef.current = target.id;
      map.flyTo([target.lat, target.lng], 8, { duration: 1.0 });
    }
  }, [target, map]);
  return null;
}

export default function VillageMap({
  villages = [],
  selectedVillageId,
  customLocation,
  onSelect,
  onSelectCustom,
  onClearCustom,
  onEvaluatingCustom,
}) {
  const [basemapId, setBasemapId] = useState('dark');
  const [pendingPin, setPendingPin] = useState(null);
  const [pinError, setPinError] = useState(null);
  const activeBasemap = BASEMAPS.find((b) => b.id === basemapId) || BASEMAPS[0];
  const selectedVillage = customLocation || villages.find((v) => v.id === selectedVillageId);

  const pin = pendingPin?.loading
    ? pendingPin
    : customLocation
      ? { lat: customLocation.lat, lng: customLocation.lng, loading: false, data: customLocation }
      : pinError && pendingPin
        ? pendingPin
        : null;

  // Top 3 highest-risk sectors for Image 2's floating alert drawer
  const topAlerts = [...villages]
    .sort((a, b) => (b.avalancheRisk?.score ?? 0) - (a.avalancheRisk?.score ?? 0))
    .slice(0, 3);

  const handleMapClick = async (lat, lng) => {
    setPinError(null);
    setPendingPin({ lat, lng, loading: true, data: null });
    onEvaluatingCustom?.(true);

    try {
      const data = await predictCustomCoordinate(lat, lng);
      const customSector = {
        id: `custom-${lat.toFixed(4)}-${lng.toFixed(4)}`,
        name: `Pin ${lat.toFixed(2)}°N, ${lng.toFixed(2)}°E`,
        fullName: `Custom Sector (${lat.toFixed(4)}°N, ${lng.toFixed(4)}°E)`,
        region: 'Custom Coordinate',
        district: 'Horn 3×3 DEM',
        lat,
        lng,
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
      onSelectCustom?.(customSector);
    } catch (err) {
      setPendingPin({ lat, lng, loading: false, data: null });
      setPinError(err.message || 'Failed to evaluate coordinate');
      onEvaluatingCustom?.(false);
    }
  };

  return (
    <div className="relative isolate z-0 w-full h-[380px] sm:h-[420px] lg:h-[440px] overflow-hidden rounded-2xl border border-white/[0.12] bg-[#05070B]/70 shadow-2xl">
      {/* Subtle Glacier Blue rim overlay on dark map (purely visual, non-interactive) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[200]"
        style={{
          background:
            'radial-gradient(ellipse 75% 65% at 50% 50%, rgba(59,130,246,0.08) 0%, transparent 65%), linear-gradient(180deg, rgba(5,7,11,0.25) 0%, transparent 18%, transparent 82%, rgba(5,7,11,0.42) 100%)',
        }}
      />

      {/* Top-Left Compact Hint Pill */}
      <div className="absolute top-3 left-3 z-[400] hidden sm:flex items-center gap-2 pointer-events-none">
        <div className="hv-popover flex items-center gap-2 rounded-full px-3 py-1 text-[10px] font-medium hv-muted">
          <Mountain className="w-3 h-3 text-[#3B82F6]" />
          <span className="hv-ink">{villages.length} Sectors</span>
          <span className="opacity-30">|</span>
          <Crosshair className="w-3 h-3" />
          <span>Click anywhere to evaluate</span>
        </div>
      </div>

      {/* Top-Right Compact Peak Risk Drawer (Image 2 motif) */}
      {topAlerts.length > 0 && (
        <div className="absolute top-3 right-12 z-[400] hidden xl:flex flex-col gap-1.5 w-48 pointer-events-auto">
          {topAlerts.map((v) => {
            const meta = getEawsMeta(v.avalancheRisk?.eawsLevel ?? 1);
            const isSel = !customLocation && v.id === selectedVillageId;
            return (
              <button
                key={v.id}
                type="button"
                onClick={() => {
                  onClearCustom?.();
                  onSelect(v.id);
                }}
                className={`hv-popover flex items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 text-[10px] transition cursor-pointer ${
                  isSel ? 'border-white/30' : 'hover:border-white/25'
                }`}
              >
                <span className="inline-flex items-center gap-1.5 truncate hv-ink font-medium">
                  <AlertTriangle className="w-3 h-3 flex-shrink-0" style={{ color: meta.color }} />
                  <span className="truncate">{v.name}</span>
                </span>
                <span className="font-mono font-semibold flex-shrink-0" style={{ color: meta.color }}>
                  {Number(v.avalancheRisk?.score ?? 0).toFixed(0)}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {pinError && (
        <div className="absolute top-12 left-3 z-[400] rounded-full border border-[#3B82F6]/50 bg-[#05070B]/92 px-3 py-1 text-[11px] text-[#F4F7FB] shadow-md flex items-center gap-2">
          <span>{pinError}</span>
          <button type="button" onClick={() => setPinError(null)} className="font-bold cursor-pointer">×</button>
        </div>
      )}

      {/* Centered Bottom Floating Pill Toolbar (signature Image 2 map control dock) */}
      <div className="absolute bottom-3.5 left-1/2 -translate-x-1/2 z-[400] flex items-center gap-1 rounded-full hv-popover px-1.5 py-1 pointer-events-auto">
        {BASEMAPS.map((bm) => (
          <button
            key={bm.id}
            type="button"
            onClick={() => setBasemapId(bm.id)}
            className={`px-3 py-1 text-[11px] font-medium rounded-full transition cursor-pointer ${
              basemapId === bm.id
                ? 'hv-pill-white font-semibold'
                : 'text-[#a3b0ac] hover:text-[#f4f7f6]'
            }`}
          >
            {bm.label}
          </button>
        ))}
        {customLocation && (
          <button
            type="button"
            onClick={() => {
              setPendingPin(null);
              setPinError(null);
              onClearCustom?.();
            }}
            className="ml-1 inline-flex items-center gap-1 rounded-full border border-white/20 px-2.5 py-1 text-[10px] font-medium text-[#F4F7FB] hover:bg-[#3B82F6]/25 cursor-pointer"
          >
            <Trash2 className="w-3 h-3" />
            Clear
          </button>
        )}
      </div>

      <MapContainer
        center={[32.5, 77.0]}
        zoom={7}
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

        <CameraController target={selectedVillage} />
        <MapClickListener onMapClick={handleMapClick} />

        {pin && (
          <Marker
            position={[pin.lat, pin.lng]}
            icon={createCustomPinIcon(pin.loading, pin.data?.avalancheRisk?.eawsLevel)}
          >
            <Popup>
              <div className="min-w-[230px] text-xs space-y-2 hv-ink">
                {pin.loading ? (
                  <div className="py-3 flex items-center justify-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin text-[#3B82F6]" />
                    <span>Sampling Horn 3×3 DEM &amp; live weather…</span>
                  </div>
                ) : pin.data ? (
                  <>
                    <div className="flex items-start justify-between gap-2 border-b border-white/10 pb-1.5">
                      <div>
                        <div className="text-[10px] font-bold uppercase text-[#3B82F6]">
                          Custom Geolocation
                        </div>
                        <div className="font-mono text-[11px] font-semibold">
                          {pin.lat.toFixed(4)}°N, {pin.lng.toFixed(4)}°E
                        </div>
                      </div>
                      <span
                        className="px-2 py-0.5 rounded-full text-[10px] font-bold text-white"
                        style={{ backgroundColor: getEawsMeta(pin.data.avalancheRisk?.eawsLevel).color }}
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
                        <b>{pin.data.avalancheRisk?.score}/100</b>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setPendingPin(null);
                        setPinError(null);
                        onClearCustom?.();
                      }}
                      className="hv-pill-dark w-full py-1.5 rounded-full font-medium flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" /> Clear pin
                    </button>
                  </>
                ) : (
                  <div className="text-[#F4F7FB]/80">{pinError || 'Evaluation failed.'}</div>
                )}
              </div>
            </Popup>
          </Marker>
        )}

        {villages.map((v) => {
          const isSelected = !customLocation && v.id === selectedVillageId;
          const levelNum = v.avalancheRisk?.eawsLevel ?? 1;
          const meta = getEawsMeta(levelNum);
          return (
            <Marker
              key={v.id}
              position={[v.lat, v.lng]}
              icon={createEawsMarkerIcon(levelNum, v.name, isSelected)}
              eventHandlers={{
                click: () => {
                  onClearCustom?.();
                  onSelect(v.id);
                },
              }}
            >
              <Popup>
                <div className="min-w-[230px] text-xs space-y-2 hv-ink">
                  <div className="flex items-start justify-between gap-2 border-b border-white/10 pb-1.5">
                    <div>
                      <div className="font-display font-semibold text-sm leading-tight">{v.name}</div>
                      <div className="text-[11px] hv-muted">{v.region} · {v.district}</div>
                    </div>
                    <span
                      className="px-2 py-0.5 rounded-full text-[10px] font-bold text-white flex-shrink-0"
                      style={{ backgroundColor: meta.color }}
                    >
                      L{meta.level}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 font-mono text-[11px]">
                    <div className="hv-subtle rounded-lg p-1.5">
                      <span className="hv-dim block font-sans text-[10px]">Elev / Slope</span>
                      <b>{v.elevation}m · {v.slopeAngle}°</b>
                    </div>
                    <div className="hv-subtle rounded-lg p-1.5">
                      <span className="hv-dim block font-sans text-[10px]">Temp / Wind</span>
                      <b>{v.weather?.temperature ?? '—'}°C · {v.weather?.wind_speed_ms ?? 0} m/s</b>
                    </div>
                    <div className="hv-subtle rounded-lg p-1.5">
                      <span className="hv-dim block font-sans text-[10px]">Snowpack</span>
                      <b>{v.weather?.snow_depth_cm ?? 0} cm</b>
                    </div>
                    <div className="hv-subtle rounded-lg p-1.5">
                      <span className="hv-dim block font-sans text-[10px]">24h Snow</span>
                      <b>{v.weather?.snowfall_24h_cm ?? 0} cm</b>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onClearCustom?.();
                      onSelect(v.id);
                    }}
                    className="hv-pill-white w-full py-1.5 rounded-full font-semibold flex items-center justify-center gap-1 cursor-pointer"
                  >
                    Inspect Sector <ExternalLink className="w-3 h-3" />
                  </button>
                </div>
              </Popup>
            </Marker>
          );
        })}
      </MapContainer>
    </div>
  );
}
