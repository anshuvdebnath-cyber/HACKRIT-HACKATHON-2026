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

function TelemetryCard({ icon: Icon, label, value, unit, sub }) {
  return (
    <div className="glass-subtle rounded-2xl p-3.5 flex flex-col justify-between gap-1.5">
      <div className="flex items-center justify-between gap-1 ink-muted opacity-80">
        <span className="text-[11px] font-medium truncate">{label}</span>
        <Icon className="w-3.5 h-3.5 flex-shrink-0" />
      </div>
      <div className="text-lg font-mono font-semibold tabular-nums ink-primary leading-tight">
        {value}
        {unit && <span className="text-[11px] font-normal font-sans ink-muted opacity-75 ml-1">{unit}</span>}
      </div>
      <div className="text-[10px] font-mono ink-muted opacity-75 pt-1 border-t border-current/10 truncate">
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
        ? 'Leeward (loading)'
        : leeAlign <= -0.4
          ? 'Windward (scoured)'
          : 'Cross-loaded';
  const isCriticalSlope = village.slopeAngle >= 28 && village.slopeAngle <= 45;

  return (
    <div className="glass-box p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-current/10">
        <div>
          <span className="text-[11px] font-medium uppercase tracking-widest ink-muted opacity-75">
            Live Telemetry & Terrain
          </span>
          <h3 className="font-display text-xl font-medium ink-primary mt-0.5">
            Meteorological (SI) &amp; DEM Geometry
          </h3>
        </div>
        <span className="glass-subtle rounded-full px-3 py-1 text-[11px] font-mono inline-flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: isLive ? '#16a34a' : '#d97706' }} />
          {w.source || 'unavailable'}
          {w.temperature_corrected ? ' · lapse-adj' : ''}
        </span>
      </div>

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

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <div className="glass-subtle rounded-2xl p-3 flex items-start gap-2.5">
          <div className="glass-subtle w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0">
            <Mountain className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-[10px] uppercase font-medium tracking-wider ink-muted opacity-75">
              Incline Gradient
            </div>
            <div className="text-sm font-mono font-semibold ink-primary">
              {village.slopeAngle ?? '—'}° Slope
            </div>
            <div className="text-[11px] ink-muted opacity-80 truncate">
              {isCriticalSlope
                ? 'Prime slab band (28°–45°)'
                : village.slopeAngle > 45
                  ? 'Steep sluff zone'
                  : 'Below prime release'}
            </div>
          </div>
        </div>

        <div className="glass-subtle rounded-2xl p-3 flex items-start gap-2.5">
          <div className="glass-subtle w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0">
            <Compass className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-[10px] uppercase font-medium tracking-wider ink-muted opacity-75">
              Elevation &amp; Aspect
            </div>
            <div className="text-sm font-mono font-semibold ink-primary">
              {village.elevation ?? '—'}m · {village.aspect || '—'}
            </div>
            <div className="text-[11px] ink-muted opacity-80 truncate">{leeLabel}</div>
          </div>
        </div>

        <div className="glass-subtle rounded-2xl p-3 flex items-start gap-2.5">
          <div className="glass-subtle w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0">
            <ShieldAlert className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-[10px] uppercase font-medium tracking-wider ink-muted opacity-75">
              {village.isCustom ? 'DEM Source' : 'Verified HiAVALDB'}
            </div>
            <div className="text-sm font-mono font-semibold ink-primary truncate">
              {village.isCustom
                ? `${village.demTile || 'GLO-90'}${village.reliefDelta != null ? ` · Δ${village.reliefDelta}m` : ''}`
                : `${village.hiAvalEvents50km ?? 0} ≤ 50 km`}
            </div>
            <div className="text-[11px] ink-muted opacity-80 truncate">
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
