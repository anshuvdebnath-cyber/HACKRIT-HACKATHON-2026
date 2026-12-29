import React from 'react';
import {
  Thermometer,
  Wind,
  CloudSnow,
  CloudRain,
  Layers,
  Gauge,
  Mountain,
  Compass,
  ShieldAlert,
} from 'lucide-react';

function TelemetryCard({ icon: Icon, label, value, unit, sub, highlight = false }) {
  return (
    <div
      className={`bg-white p-3 rounded-xl border shadow-sm flex flex-col justify-between gap-1 ${
        highlight ? 'border-clay-300' : 'border-earth-200/90'
      }`}
    >
      <div className="flex items-center justify-between gap-1 text-earth-700">
        <span className="text-[11px] font-bold font-heading truncate">{label}</span>
        <Icon className="w-3.5 h-3.5 text-terracotta-600 flex-shrink-0" />
      </div>
      <div className="text-lg sm:text-xl font-heading font-extrabold font-mono tabular-nums text-earth-900 leading-tight">
        {value}
        {unit && <span className="text-[11px] font-normal text-earth-600 font-sans ml-1">{unit}</span>}
      </div>
      <div className="text-[10px] font-mono text-earth-600 pt-1 border-t border-earth-100 truncate">
        {sub}
      </div>
    </div>
  );
}

export default function WeatherTerrainCards({ village }) {
  if (!village) return null;
  const w = village.weather || {};
  const isLive = w.source === 'open-meteo-live';

  const leeAlign = village.avalancheRisk?.leewardAlignment;
  const leeLabel =
    leeAlign == null
      ? '—'
      : leeAlign >= 0.4
        ? 'Leeward (wind-loading)'
        : leeAlign <= -0.4
          ? 'Windward (scoured)'
          : 'Cross-loaded';

  const isCriticalSlope = village.slopeAngle >= 28 && village.slopeAngle <= 45;

  return (
    <div className="bg-earth-50 rounded-2xl p-5 border border-earth-200 shadow-sm space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between pb-3 border-b border-earth-200 gap-2">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-terracotta-700 font-heading">
            Real-Time Telemetry & Terrain
          </span>
          <h3 className="font-heading text-lg font-bold text-earth-900 mt-0.5">
            Meteorological (SI Units) & DEM Parameters
          </h3>
        </div>
        <span
          className={`text-[11px] font-mono px-2.5 py-0.5 rounded-full border font-semibold ${
            isLive
              ? 'bg-moss-100 text-moss-800 border-moss-300'
              : 'bg-terracotta-100 text-terracotta-800 border-terracotta-300'
          }`}
        >
          {w.source || 'unavailable'}
          {w.temperature_corrected ? ' · lapse-adj' : ''}
        </span>
      </div>

      {/* 6 Weather Tiles */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
        <TelemetryCard
          icon={Thermometer}
          label="Air Temp"
          value={w.temperature != null ? (w.temperature > 0 ? `+${w.temperature}` : w.temperature) : '—'}
          unit="°C"
          sub={`72h Δ ${w.temp_trend_72h_c >= 0 ? '+' : ''}${w.temp_trend_72h_c ?? 0}°C`}
        />
        <TelemetryCard
          icon={Wind}
          label="Wind Speed"
          value={w.wind_speed_ms ?? '—'}
          unit="m/s"
          sub={`${w.wind_speed_kmh ?? 0} km/h · ${w.wind_direction_compass || '—'}`}
        />
        <TelemetryCard
          icon={CloudSnow}
          label="Snowfall 24h"
          value={w.snowfall_24h_cm ?? 0}
          unit="cm"
          sub={`72h: ${w.snowfall_72h_cm ?? 0} · 7d: ${w.snowfall_7d_cm ?? 0}`}
          highlight={(w.snowfall_24h_cm ?? 0) >= 15}
        />
        <TelemetryCard
          icon={Layers}
          label="Snowpack"
          value={w.snow_depth_cm ?? 0}
          unit="cm"
          sub={`72h Δ ${w.snow_depth_chg_72h_cm >= 0 ? '+' : ''}${w.snow_depth_chg_72h_cm ?? 0} cm`}
        />
        <TelemetryCard
          icon={CloudRain}
          label="Rain 24h"
          value={w.rain_24h_mm ?? 0}
          unit="mm"
          sub={`72h: ${w.rain_72h_mm ?? 0} mm`}
        />
        <TelemetryCard
          icon={Gauge}
          label="Pressure / RH"
          value={w.pressure_hpa != null ? Math.round(w.pressure_hpa) : '—'}
          unit="hPa"
          sub={`RH ${w.humidity ?? '—'}% · Td ${w.dewpoint_c ?? '—'}°C`}
        />
      </div>

      {/* Terrain DEM Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <div
          className={`p-3 rounded-xl border flex items-start gap-2.5 ${
            isCriticalSlope
              ? 'bg-clay-50/80 border-clay-300 text-clay-900'
              : 'bg-white border-earth-200 text-earth-900'
          }`}
        >
          <div
            className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${
              isCriticalSlope ? 'bg-clay-500 text-white' : 'bg-earth-100 text-earth-800'
            }`}
          >
            <Mountain className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-[10px] uppercase font-bold tracking-wider opacity-80">
              Incline Gradient
            </div>
            <div className="text-sm font-heading font-extrabold font-mono">
              {village.slopeAngle ?? '—'}° Slope
            </div>
            <div className="text-[11px] opacity-90 truncate">
              {isCriticalSlope
                ? 'Prime slab band (28°–45°)'
                : village.slopeAngle > 45
                  ? 'Steep sluff zone'
                  : 'Outside prime release'}
            </div>
          </div>
        </div>

        <div className="bg-white p-3 rounded-xl border border-earth-200 flex items-start gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-earth-100 text-earth-800 flex items-center justify-center flex-shrink-0">
            <Compass className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-[10px] uppercase font-bold tracking-wider text-earth-600">
              Elevation & Aspect
            </div>
            <div className="text-sm font-heading font-extrabold font-mono text-earth-900">
              {village.elevation ?? '—'}m · {village.aspect || '—'}
            </div>
            <div className="text-[11px] text-earth-700 truncate">{leeLabel}</div>
          </div>
        </div>

        <div className="bg-white p-3 rounded-xl border border-earth-200 flex items-start gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-earth-100 text-earth-800 flex items-center justify-center flex-shrink-0">
            <ShieldAlert className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-[10px] uppercase font-bold tracking-wider text-earth-600">
              {village.isCustom ? 'DEM Source' : 'Verified HiAVALDB'}
            </div>
            <div className="text-sm font-heading font-extrabold font-mono text-earth-900 truncate">
              {village.isCustom
                ? `${village.demTile || 'GLO-90'}${village.reliefDelta != null ? ` · Δ${village.reliefDelta}m` : ''}`
                : `${village.hiAvalEvents50km ?? 0} ≤ 50 km`}
            </div>
            <div className="text-[11px] text-earth-700 truncate">
              {village.isCustom
                ? village.demGridSource || 'Copernicus DEM GLO-90'
                : `${village.hiAvalEvents10km ?? 0} ≤10km · ${village.hiAvalEvents25km ?? 0} ≤25km`}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
