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
import { Mountain, Crosshair, Loader2, Layers, Trash2, ExternalLink } from 'lucide-react';
import { EAWS_SCALE, getEawsMeta, predictCustomCoordinate } from '../services/riskService';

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
    id: 'light',
    label: 'Light',
    url: 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png',
    attribution: '&copy; OpenStreetMap &copy; CARTO',
    maxZoom: 18,
  },
];

function createEawsMarkerIcon(eawsLevel, label, isSelected) {
  const meta = getEawsMeta(eawsLevel);
  const size = isSelected ? 36 : 30;
  const ring = isSelected
    ? 'box-shadow: 0 0 0 3px rgba(193, 140, 93, 0.75), 0 4px 12px rgba(38, 34, 28, 0.35);'
    : 'box-shadow: 0 3px 10px rgba(38, 34, 28, 0.32);';
  const pulse =
    eawsLevel >= 4 || isSelected
      ? `<span class="marker-pulse" style="position:absolute;inset:0;border-radius:9999px;background:${meta.color};"></span>`
      : '';

  return L.divIcon({
    className: 'himvigil-eaws-marker',
    html: `
      <div style="position:relative;display:flex;flex-direction:column;align-items:center;cursor:pointer;">
        <div style="position:relative;width:${size}px;height:${size}px;">
          ${pulse}
          <div style="
            position:relative;width:${size}px;height:${size}px;border-radius:9999px;
            background:${meta.color};color:#fff;border:2.5px solid #fff;
            display:flex;align-items:center;justify-content:center;
            font-family:'JetBrains Mono',monospace;font-weight:700;font-size:${isSelected ? 14 : 12}px;
            ${ring}
          ">${meta.level}</div>
        </div>
        <div style="
          margin-top:3px;padding:2px 6px;border-radius:4px;
          background:rgba(38, 34, 28, 0.88);color:#faf8f5;
          font-family:'Inter',sans-serif;font-size:10px;font-weight:600;
          white-space:nowrap;box-shadow:0 2px 5px rgba(0,0,0,0.28);
        ">${label}</div>
      </div>
    `,
    iconSize: [size, size + 22],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -size / 2],
  });
}

function createCustomPinIcon(isLoading, eawsLevel) {
  const color = isLoading ? '#c18c5d' : getEawsMeta(eawsLevel).color;
  return L.divIcon({
    className: 'himvigil-custom-pin',
    html: `
      <div style="position:relative;width:32px;height:32px;">
        <span class="marker-pulse" style="position:absolute;inset:0;border-radius:9999px;background:${color};"></span>
        <div style="
          position:relative;width:32px;height:32px;border-radius:9999px;
          background:${color};border:2.5px solid #fff;color:#fff;
          display:flex;align-items:center;justify-content:center;
          font-family:'JetBrains Mono',monospace;font-size:12px;font-weight:700;
          box-shadow:0 0 0 2px #26221c, 0 4px 12px rgba(0,0,0,0.35);
        ">${isLoading ? '·' : eawsLevel ?? '?'}</div>
      </div>
    `,
    iconSize: [32, 32],
    iconAnchor: [16, 16],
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
  const [basemapId, setBasemapId] = useState('topo');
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
    <div className="relative isolate z-0 w-full h-[410px] sm:h-[430px] lg:h-[450px] rounded-2xl overflow-hidden border border-earth-300/80 shadow-lg bg-earth-200">
      {/* Top Toolbar */}
      <div className="absolute top-3 left-3 z-[400] flex flex-wrap items-center gap-2 pointer-events-auto">
        <div
          className="backdrop-blur-sm px-3 py-1.5 rounded-xl shadow-md flex items-center gap-2 text-xs"
          style={{ backgroundColor: 'rgba(28, 24, 19, 0.92)', color: '#faf8f5', border: '1px solid #4a3f34' }}
        >
          <span className="font-medium inline-flex items-center gap-1.5">
            <Mountain className="w-3.5 h-3.5" style={{ color: '#deb898' }} />
            {villages.length} Sectors
          </span>
          <span style={{ color: '#665546' }}>|</span>
          <span className="inline-flex items-center gap-1.5" style={{ color: '#e7e0d3' }}>
            <Crosshair className="w-3.5 h-3.5" style={{ color: '#deb898' }} />
            Click map to evaluate point
          </span>
        </div>

        <div
          className="backdrop-blur-md rounded-xl p-0.5 shadow-md flex items-center"
          style={{ backgroundColor: 'rgba(250, 248, 245, 0.96)', border: '1px solid #d6cbb8' }}
        >
          <Layers className="w-3.5 h-3.5 mx-1.5" style={{ color: '#665546' }} />
          {BASEMAPS.map((bm) => (
            <button
              key={bm.id}
              onClick={() => setBasemapId(bm.id)}
              className="px-2.5 py-1 text-[11px] font-semibold rounded-lg transition cursor-pointer"
              style={
                basemapId === bm.id
                  ? { backgroundColor: '#c18c5d', color: '#ffffff' }
                  : { color: '#5f5042' }
              }
            >
              {bm.label}
            </button>
          ))}
        </div>
      </div>

      {pinError && (
        <div
          className="absolute top-14 left-3 z-[400] px-3 py-1.5 rounded-lg text-xs shadow-md flex items-center gap-2"
          style={{ backgroundColor: '#562a24', color: '#f7e6e4', border: '1px solid #944237' }}
        >
          <span>{pinError}</span>
          <button onClick={() => setPinError(null)} className="font-bold cursor-pointer">×</button>
        </div>
      )}

      {/* Bottom Legend (Earth dark glass) */}
      <div
        className="absolute bottom-3.5 left-3.5 z-[400] backdrop-blur-md px-3.5 py-2.5 rounded-xl shadow-xl pointer-events-auto select-none"
        style={{ backgroundColor: 'rgba(28, 24, 19, 0.94)', color: '#faf8f5', border: '1px solid #4a3f34' }}
      >
        <div className="text-[10px] font-bold uppercase tracking-wider mb-1.5 font-heading" style={{ color: '#c2b098' }}>
          EAWS Danger Scale
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {EAWS_SCALE.map((t) => {
            const count = villages.filter((v) => v.avalancheRisk?.eawsLevel === t.level).length;
            return (
              <div key={t.level} className="flex items-center gap-1.5 text-[11px]">
                <span
                  className="w-4 h-4 rounded-full text-[10px] font-mono font-bold text-white flex items-center justify-center"
                  style={{ backgroundColor: t.color }}
                >
                  {t.level}
                </span>
                <span className="hidden sm:inline font-medium" style={{ color: '#faf8f5' }}>{t.label}</span>
                {count > 0 && <span className="text-[10px] font-mono" style={{ color: '#c2b098' }}>({count})</span>}
              </div>
            );
          })}
        </div>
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
              <div className="min-w-[235px] text-xs space-y-2 text-earth-900">
                {pin.loading ? (
                  <div className="py-3 flex items-center justify-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin text-terracotta-600" />
                    <span>Sampling Horn 3×3 DEM & live weather…</span>
                  </div>
                ) : pin.data ? (
                  <>
                    <div className="flex items-start justify-between gap-2 border-b border-earth-200 pb-1.5">
                      <div>
                        <div className="text-[10px] font-bold uppercase text-terracotta-700">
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
                        L{pin.data.avalancheRisk?.eawsLevel} {pin.data.avalancheRisk?.level}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5 font-mono text-[11px]">
                      <div className="bg-earth-100/90 rounded-lg p-1.5">
                        <span className="text-earth-600 block font-sans text-[10px]">Elevation</span>
                        <b>{pin.data.elevation} m</b>
                      </div>
                      <div className="bg-earth-100/90 rounded-lg p-1.5">
                        <span className="text-earth-600 block font-sans text-[10px]">Slope / Aspect</span>
                        <b>{pin.data.slopeAngle}° {pin.data.aspect}</b>
                      </div>
                      <div className="bg-earth-100/90 rounded-lg p-1.5">
                        <span className="text-earth-600 block font-sans text-[10px]">Snowpack</span>
                        <b>{pin.data.weather?.snow_depth_cm ?? 0} cm</b>
                      </div>
                      <div className="bg-earth-100/90 rounded-lg p-1.5">
                        <span className="text-earth-600 block font-sans text-[10px]">Danger Score</span>
                        <b>{pin.data.avalancheRisk?.score}/100</b>
                      </div>
                    </div>
                    <button
                      onClick={() => {
                        setPendingPin(null);
                        setPinError(null);
                        onClearCustom?.();
                      }}
                      className="w-full py-1.5 bg-earth-200 hover:bg-earth-300 text-earth-900 rounded-lg font-semibold flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" /> Clear pin & reset
                    </button>
                  </>
                ) : (
                  <div className="text-clay-700">{pinError || 'Evaluation failed.'}</div>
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
                <div className="min-w-[235px] text-xs space-y-2 text-earth-900">
                  <div className="flex items-start justify-between gap-2 border-b border-earth-200 pb-1.5">
                    <div>
                      <div className="font-heading font-bold text-sm leading-tight">{v.name}</div>
                      <div className="text-[11px] text-earth-600">{v.region} · {v.district}</div>
                    </div>
                    <span
                      className="px-2 py-0.5 rounded-full text-[10px] font-bold text-white flex-shrink-0"
                      style={{ backgroundColor: meta.color }}
                    >
                      L{meta.level}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 font-mono text-[11px]">
                    <div className="bg-earth-100/90 rounded-lg p-1.5">
                      <span className="text-earth-600 block font-sans text-[10px]">Elev / Slope</span>
                      <b>{v.elevation}m · {v.slopeAngle}°</b>
                    </div>
                    <div className="bg-earth-100/90 rounded-lg p-1.5">
                      <span className="text-earth-600 block font-sans text-[10px]">Temp / Wind</span>
                      <b>{v.weather?.temperature ?? '—'}°C · {v.weather?.wind_speed_ms ?? 0} m/s</b>
                    </div>
                    <div className="bg-earth-100/90 rounded-lg p-1.5">
                      <span className="text-earth-600 block font-sans text-[10px]">Snowpack</span>
                      <b>{v.weather?.snow_depth_cm ?? 0} cm</b>
                    </div>
                    <div className="bg-earth-100/90 rounded-lg p-1.5">
                      <span className="text-earth-600 block font-sans text-[10px]">24h Snow</span>
                      <b>{v.weather?.snowfall_24h_cm ?? 0} cm</b>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      onClearCustom?.();
                      onSelect(v.id);
                    }}
                    className="w-full py-1.5 bg-terracotta-500 hover:bg-terracotta-600 text-white rounded-lg font-bold flex items-center justify-center gap-1 cursor-pointer"
                  >
                    Inspect Breakdown <ExternalLink className="w-3 h-3" />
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
