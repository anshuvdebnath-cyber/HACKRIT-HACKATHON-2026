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
    <div className="hv-card rounded-2xl p-3 sm:p-3.5 flex min-w-0 flex-col justify-between gap-1.5">
      <div className="flex items-center justify-between gap-1 hv-dim min-w-0">
        <span className="text-[11px] font-medium truncate">{label}</span>
        <Icon className="w-3.5 h-3.5 flex-shrink-0 text-[#3B82F6]" />
      </div>
      <div className="text-base sm:text-lg font-mono font-semibold tabular-nums hv-ink leading-tight truncate">
        {value}
        {unit && <span className="text-[11px] font-normal font-sans hv-dim ml-1">{unit}</span>}
      </div>
      <div className="text-[10px] font-mono hv-dim pt-1.5 border-t border-white/[0.06] truncate">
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
    <div className="hv-panel p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/[0.08]">
        <div>
          <span className="text-[10px] font-mono uppercase tracking-[0.14em] hv-dim">
            Live Telemetry &amp; Terrain
          </span>
          <h3 className="font-display text-lg sm:text-xl font-semibold hv-ink mt-0.5">
            Meteorological (SI) &amp; DEM Geometry
          </h3>
        </div>
        <span className="hv-subtle rounded-full px-3 py-1 text-[10px] font-mono inline-flex items-center gap-1.5 hv-muted">
          <span
            className="w-1.5 h-1.5 rounded-full"
            style={{ backgroundColor: isLive ? '#3B82F6' : 'rgba(244,247,251,0.45)' }}
          />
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
        <div className="hv-card rounded-2xl p-3 flex items-start gap-2.5">
          <div className="hv-subtle w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 text-[#3B82F6]">
            <Mountain className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-[10px] font-mono uppercase tracking-wider hv-dim">
              Incline Gradient
            </div>
            <div className="text-sm font-mono font-semibold hv-ink">
              {village.slopeAngle ?? '—'}° Slope
            </div>
            <div className="text-[11px] hv-muted truncate">
              {isCriticalSlope
                ? 'Prime slab band (28°–45°)'
                : village.slopeAngle > 45
                  ? 'Steep sluff zone'
                  : 'Below prime release'}
            </div>
          </div>
        </div>

        <div className="hv-card rounded-2xl p-3 flex items-start gap-2.5">
          <div className="hv-subtle w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 text-[#3B82F6]">
            <Compass className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-[10px] font-mono uppercase tracking-wider hv-dim">
              Elevation &amp; Aspect
            </div>
            <div className="text-sm font-mono font-semibold hv-ink">
              {village.elevation ?? '—'}m · {village.aspect || '—'}
            </div>
            <div className="text-[11px] hv-muted truncate">{leeLabel}</div>
          </div>
        </div>

        <div className="hv-card rounded-2xl p-3 flex items-start gap-2.5">
          <div className="hv-subtle w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 text-[#3B82F6]">
            <ShieldAlert className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-[10px] font-mono uppercase tracking-wider hv-dim">
              {village.isCustom ? 'DEM Source' : 'Verified HiAVALDB'}
            </div>
            <div className="text-sm font-mono font-semibold hv-ink truncate">
              {village.isCustom
                ? `${village.demTile || 'GLO-90'}${village.reliefDelta != null ? ` · Δ${village.reliefDelta}m` : ''}`
                : `${village.hiAvalEvents50km ?? 0} ≤ 50 km`}
            </div>
            <div className="text-[11px] hv-muted truncate">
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
