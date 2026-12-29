import React, { useState, useMemo, useEffect } from 'react';
import { SlidersHorizontal, RotateCcw, Droplets, Cpu } from 'lucide-react';
import { calculateLocalPhysics, simulateScenarioApi, getEawsMeta } from '../services/riskService';
import ShapExplainabilityChart from './ShapExplainabilityChart';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const PRESETS = [
  { id: 'storm', label: 'Storm Slab', params: { snow_depth_cm: 120, snowfall_24h_cm: 35, snowfall_72h_cm: 65, wind_max_ms: 14, temp_mean_c: -6, rain_24h_mm: 0, slope_angle: 39, aspect_deg: 45, wind_direction_deg: 225, month: 2 } },
  { id: 'wind', label: 'Wind Slab', params: { snow_depth_cm: 95, snowfall_24h_cm: 18, snowfall_72h_cm: 30, wind_max_ms: 18, temp_mean_c: -9, rain_24h_mm: 0, slope_angle: 38, aspect_deg: 90, wind_direction_deg: 270, month: 1 } },
  { id: 'ros', label: 'Rain-on-Snow', params: { snow_depth_cm: 80, snowfall_24h_cm: 0, snowfall_72h_cm: 12, wind_max_ms: 8, temp_mean_c: 2.5, rain_24h_mm: 28, slope_angle: 36, aspect_deg: 180, wind_direction_deg: 225, month: 3 } },
  { id: 'dry', label: 'Dry Summer', params: { snow_depth_cm: 0, snowfall_24h_cm: 0, snowfall_72h_cm: 0, wind_max_ms: 5, temp_mean_c: 28, rain_24h_mm: 0, slope_angle: 38, aspect_deg: 180, wind_direction_deg: 180, month: 7 } },
  { id: 'stable', label: 'Stable', params: { snow_depth_cm: 45, snowfall_24h_cm: 0, snowfall_72h_cm: 0, wind_max_ms: 3, temp_mean_c: -8, rain_24h_mm: 0, slope_angle: 22, aspect_deg: 45, wind_direction_deg: 45, month: 1 } },
];

function SliderRow({ label, value, display, min, max, step = 1, onChange, hint }) {
  return (
    <div className="space-y-1">
      <div className="flex justify-between items-center text-xs">
        <span className="font-medium ink-primary">{label}</span>
        <span className="glass-subtle rounded-full px-2.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums">
          {display}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full glass-slider cursor-pointer"
      />
      {hint && <div className="text-[10px] ink-muted opacity-70">{hint}</div>}
    </div>
  );
}

export default function ScenarioSimulator({ baseVillage }) {
  const initFromBase = () => {
    const obsDate = baseVillage?.weather?.observationTime ? new Date(baseVillage.weather.observationTime) : new Date();
    const obsMonth = Number.isNaN(obsDate.getTime()) ? new Date().getMonth() + 1 : obsDate.getMonth() + 1;
    return {
      snow_depth_cm: Math.round(baseVillage?.weather?.snow_depth_cm ?? 0),
      snowfall_24h_cm: Math.round(baseVillage?.weather?.snowfall_24h_cm ?? 0),
      snowfall_72h_cm: Math.round(baseVillage?.weather?.snowfall_72h_cm ?? 0),
      wind_max_ms: Math.round(baseVillage?.weather?.wind_max_ms ?? 0),
      temp_mean_c: Math.round(baseVillage?.weather?.temp_mean_c ?? 0),
      rain_24h_mm: Math.round(baseVillage?.weather?.rain_24h_mm ?? 0),
      slope_angle: Math.round(baseVillage?.slopeAngle ?? 0),
      aspect_deg: Math.round(baseVillage?.aspectDeg ?? 0),
      wind_direction_deg: Math.round(baseVillage?.weather?.wind_direction_deg ?? 0),
      month: obsMonth,
    };
  };

  const [params, setParams] = useState(initFromBase);
  const [activePreset, setActivePreset] = useState(null);
  const [apiResult, setApiResult] = useState(null);
  const [syncing, setSyncing] = useState(false);

  const update = (key, val) => {
    setActivePreset(null);
    setParams((prev) => {
      const next = { ...prev, [key]: val };
      if (key === 'snowfall_24h_cm' && next.snowfall_72h_cm < val) next.snowfall_72h_cm = val;
      if (key === 'snowfall_72h_cm' && next.snowfall_24h_cm > val) next.snowfall_24h_cm = val;
      return next;
    });
  };

  useEffect(() => {
    let active = true;
    const t = setTimeout(async () => {
      setSyncing(true);
      const res = await simulateScenarioApi({
        ...params,
        temp_max_c: params.temp_mean_c + 3,
        temp_min_c: params.temp_mean_c - 3.5,
        wind_72h_max_ms: Math.max(params.wind_max_ms, params.wind_max_ms * 1.1),
      });
      if (active) { setApiResult(res); setSyncing(false); }
    }, 240);
    return () => { active = false; clearTimeout(t); };
  }, [params]);

  const localPreview = useMemo(
    () => calculateLocalPhysics({ ...params, temp_max_c: params.temp_mean_c + 3, wind_72h_max_ms: Math.max(params.wind_max_ms, params.wind_max_ms * 1.1) }),
    [params]
  );

  const res = apiResult || localPreview;
  const aval = res.avalancheRisk || {};
  const flood = res.floodRisk || {};
  const eaws = getEawsMeta(aval.eawsLevel ?? 1);
  const isMl = res.source === 'xgboost-v2-calibrated';

  return (
    <div className="space-y-5">
      <div className="glass-box p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-widest ink-muted opacity-75">
              <SlidersHorizontal className="w-3.5 h-3.5" /> Interactive Lab
            </span>
            <span className="glass-subtle rounded-full px-2.5 py-0.5 text-[10px] font-mono inline-flex items-center gap-1">
              <Cpu className={`w-3 h-3 ${syncing ? 'animate-spin' : ''}`} />
              {syncing ? 'Evaluating…' : isMl ? 'XGBoost v2 (live)' : 'Physics Preview'}
            </span>
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-normal ink-primary mt-0.5">
            What-If Scenario Simulator
          </h2>
          <p className="text-xs ink-muted opacity-80">
            Exact SI snowpack, storm, wind-aspect &amp; slope triggers synced live with XGBoost v2.
          </p>
        </div>

        <div className="glass-subtle rounded-full p-1 inline-flex flex-wrap items-center gap-1">
          {PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => { setActivePreset(p.id); setParams(p.params); }}
              className={`rounded-full px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                activePreset === p.id ? 'btn-accent' : 'ink-muted hover:ink-primary'
              }`}
            >
              {p.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => { setActivePreset(null); setParams(initFromBase()); }}
            className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium ink-muted cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" /> Reset
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-5 glass-box p-5 space-y-4">
          <SliderRow label="Total Snowpack Depth" value={params.snow_depth_cm} display={`${params.snow_depth_cm} cm`} min={0} max={250} onChange={(v) => update('snow_depth_cm', v)} hint="0 cm = bare ground (forces danger to 0)" />
          <SliderRow label="24h Fresh Snowfall" value={params.snowfall_24h_cm} display={`${params.snowfall_24h_cm} cm`} min={0} max={80} onChange={(v) => update('snowfall_24h_cm', v)} />
          <SliderRow label="72h Storm Loading" value={params.snowfall_72h_cm} display={`${params.snowfall_72h_cm} cm`} min={0} max={150} onChange={(v) => update('snowfall_72h_cm', v)} />
          <SliderRow label="Max Wind (10m)" value={params.wind_max_ms} display={`${params.wind_max_ms} m/s (${Math.round(params.wind_max_ms * 3.6)} km/h)`} min={0} max={30} onChange={(v) => update('wind_max_ms', v)} />
          <SliderRow label="Mean Air Temperature" value={params.temp_mean_c} display={`${params.temp_mean_c > 0 ? '+' : ''}${params.temp_mean_c}°C`} min={-25} max={35} step={0.5} onChange={(v) => update('temp_mean_c', v)} />
          <SliderRow label="24h Liquid Rainfall" value={params.rain_24h_mm} display={`${params.rain_24h_mm} mm`} min={0} max={80} onChange={(v) => update('rain_24h_mm', v)} />
          <SliderRow label="Slope Incline" value={params.slope_angle} display={`${params.slope_angle}°`} min={0} max={75} onChange={(v) => update('slope_angle', v)} hint="0° flat · 28°–45° prime slab · >70° cliff sluff" />
          <div className="grid grid-cols-2 gap-3">
            <SliderRow label="Aspect" value={params.aspect_deg} display={`${params.aspect_deg}°`} min={0} max={355} step={5} onChange={(v) => update('aspect_deg', v)} />
            <SliderRow label="Wind From" value={params.wind_direction_deg} display={`${params.wind_direction_deg}°`} min={0} max={355} step={5} onChange={(v) => update('wind_direction_deg', v)} />
          </div>
          <div className="flex items-center justify-between text-xs pt-2 border-t border-current/10">
            <span className="font-medium ink-primary">Season Month</span>
            <select
              value={params.month}
              onChange={(e) => update('month', Number(e.target.value))}
              className="glass-input rounded-full px-3 py-1 font-mono text-xs cursor-pointer"
            >
              {MONTHS.map((m, idx) => <option key={m} value={idx + 1} className="text-slate-900">{m}</option>)}
            </select>
          </div>
        </div>

        <div className="lg:col-span-7 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="glass-box p-5 flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl flex flex-col items-center justify-center text-white flex-shrink-0" style={{ backgroundColor: eaws.color }}>
                <span className="text-[9px] uppercase font-semibold opacity-90">EAWS</span>
                <span className="text-2xl font-mono font-bold leading-none">{eaws.level}</span>
              </div>
              <div>
                <div className="text-[11px] font-medium uppercase tracking-wider ink-muted opacity-75">Avalanche Risk</div>
                <div className="flex items-baseline gap-2">
                  <span className="text-2xl font-mono font-semibold ink-primary">{Number(aval.score ?? 0).toFixed(1)}</span>
                  <span className="text-sm font-display font-medium" style={{ color: eaws.color }}>{eaws.label}</span>
                </div>
                <div className="text-[11px] font-mono ink-muted opacity-80">
                  {Math.round((aval.calibratedProbability ?? 0) * 100)}% · {Number(aval.terrainMultiplier ?? 0).toFixed(2)}× terrain
                </div>
              </div>
            </div>

            <div className="glass-box p-5 flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl flex items-center justify-center text-white flex-shrink-0" style={{ backgroundColor: flood.color || '#16a34a' }}>
                <Droplets className="w-6 h-6" />
              </div>
              <div>
                <div className="text-[11px] font-medium uppercase tracking-wider ink-muted opacity-75">Runoff / Flood</div>
                <div className="flex items-baseline gap-2">
                  <span className="text-2xl font-mono font-semibold ink-primary">{Number(flood.score ?? 0).toFixed(0)}</span>
                  <span className="text-sm font-display font-medium" style={{ color: flood.color || '#16a34a' }}>{flood.level}</span>
                </div>
                <div className="text-[11px] font-mono ink-muted opacity-80">
                  {Number(flood.effectiveWaterMm ?? 0).toFixed(1)} mm eff. ({Number(flood.snowmeltMm ?? 0).toFixed(1)} mm melt)
                </div>
              </div>
            </div>
          </div>

          <div className="glass-box p-4 text-xs leading-relaxed ink-primary">
            {res.explanation}
          </div>

          <ShapExplainabilityChart
            drivers={res.shapDrivers || res.topFactors || []}
            source={res.source}
            baseValue={res.shapBaseValue ?? 0}
            sectorName="Simulated Scenario"
          />
        </div>
      </div>
    </div>
  );
}
