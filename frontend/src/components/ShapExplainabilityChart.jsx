import React from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Tooltip,
} from 'chart.js';
import { Bar } from 'react-chartjs-2';
import { Brain, ArrowUpRight, ArrowDownRight } from 'lucide-react';

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip);

export default function ShapExplainabilityChart({
  drivers = [],
  source = 'physics-fallback',
  baseValue = 0,
  sectorName = '',
}) {
  const isRealShap = source === 'xgboost-v2-calibrated';
  const topDrivers = [...drivers].slice(0, 9);
  const hasNegative = topDrivers.some((d) => Number(d.shap ?? 0) < 0);
  const maxAbs = Math.max(0.25, ...topDrivers.map((d) => Math.abs(Number(d.shap ?? d.importance ?? 0))));
  const bound = Math.ceil(maxAbs * 1.15 * 10) / 10;

  const data = {
    labels: topDrivers.map((d) => d.name),
    datasets: [
      {
        label: isRealShap ? 'SHAP Log-Odds Impact' : 'Physics Contribution',
        data: topDrivers.map((d) => Number(d.shap ?? d.importance ?? 0)),
        backgroundColor: topDrivers.map((d) =>
          Number(d.shap ?? 0) >= 0 ? '#a85448' : '#5d7052'
        ),
        borderRadius: 5,
        barThickness: 14,
      },
    ],
  };

  const options = {
    indexAxis: 'y',
    responsive: true,
    maintainAspectRatio: false,
    animation: { duration: 450 },
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: '#26221c',
        titleFont: { family: 'Inter', size: 12, weight: 'bold' },
        bodyFont: { family: '"JetBrains Mono"', size: 11 },
        padding: 10,
        cornerRadius: 8,
        callbacks: {
          label: (ctx) => {
            const d = topDrivers[ctx.dataIndex];
            const valStr = d?.value != null ? ` (${d.value}${d.unit ? ' ' + d.unit : ''})` : '';
            const sign = ctx.raw >= 0 ? '+' : '';
            return ` ${sign}${Number(ctx.raw).toFixed(3)} log-odds${valStr}`;
          },
        },
      },
    },
    scales: {
      x: {
        min: hasNegative ? -bound : 0,
        max: bound,
        grid: {
          color: (ctx) => (ctx.tick?.value === 0 ? '#7c6853' : '#e7e0d3'),
          lineWidth: (ctx) => (ctx.tick?.value === 0 ? 1.5 : 1),
        },
        ticks: { font: { family: '"JetBrains Mono"', size: 10 }, color: '#7c6853' },
        title: {
          display: true,
          text: isRealShap ? '← stabilizes (moss)   |   SHAP log-odds   |   raises risk (clay) →' : 'Relative hazard contribution',
          font: { family: 'Inter', size: 10, weight: '600' },
          color: '#7c6853',
        },
      },
      y: {
        grid: { display: false },
        ticks: { font: { family: 'Inter', size: 11, weight: '600' }, color: '#26221c' },
      },
    },
  };

  return (
    <div className="bg-earth-50 rounded-2xl p-5 border border-earth-200 shadow-sm space-y-3.5 flex flex-col h-full">
      <div className="border-b border-earth-200 pb-3 flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-1.5">
            <Brain className="w-3.5 h-3.5 text-terracotta-600" />
            <span className="text-xs font-bold uppercase tracking-wider text-terracotta-700 font-heading">
              {isRealShap ? 'Model Explainability (Signed TreeSHAP)' : 'Physics Heuristic Attribution'}
            </span>
          </div>
          <h3 className="font-heading text-lg font-bold text-earth-900 mt-0.5">
            Key Contributing Drivers
          </h3>
          <p className="text-xs text-earth-700 font-medium">
            {isRealShap
              ? `Exact XGBoost pred_contribs values for ${sectorName}`
              : `Rule-based physics estimate for ${sectorName} (ML service offline)`}
          </p>
        </div>
        {isRealShap && (
          <span className="text-[10px] font-mono font-semibold text-earth-700 bg-white px-2 py-0.5 rounded-full border border-earth-200 flex-shrink-0">
            base {Number(baseValue).toFixed(2)}
          </span>
        )}
      </div>

      {topDrivers.length === 0 ? (
        <div className="flex-1 min-h-[250px] flex items-center justify-center bg-white rounded-xl border border-dashed border-earth-300 p-6 text-center text-xs text-earth-700">
          No active hazard drivers (flat terrain, marine surface, warm snow-free climate, or bare ground).
        </div>
      ) : (
        <>
          <div className="bg-white p-3.5 rounded-xl border border-earth-200/80 shadow-inner h-[270px]">
            <Bar data={data} options={options} />
          </div>

          <div className="space-y-1.5">
            {topDrivers.slice(0, 4).map((d) => {
              const inc = Number(d.shap ?? 0) >= 0;
              return (
                <div
                  key={d.feature}
                  className="bg-white px-3 py-2 rounded-xl border border-earth-200/80 text-xs flex items-center justify-between gap-2 shadow-sm"
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    {inc ? (
                      <ArrowUpRight className="w-3.5 h-3.5 text-clay-600 flex-shrink-0" />
                    ) : (
                      <ArrowDownRight className="w-3.5 h-3.5 text-moss-600 flex-shrink-0" />
                    )}
                    <span className="font-bold text-earth-900 font-heading truncate">{d.name}</span>
                    {d.value != null && (
                      <span className="font-mono text-[11px] text-earth-600 flex-shrink-0">
                        {d.value} {d.unit}
                      </span>
                    )}
                  </div>
                  <span
                    className={`font-mono font-bold tabular-nums flex-shrink-0 ${
                      inc ? 'text-clay-700' : 'text-moss-700'
                    }`}
                  >
                    {inc ? '+' : ''}
                    {Number(d.shap ?? 0).toFixed(3)}
                  </span>
                </div>
              );
            })}
          </div>
        </>
      )}

      <p className="text-[11px] text-earth-700 mt-auto leading-relaxed">
        {isRealShap
          ? 'Unmodified TreeSHAP log-odds from XGBoost v2. Clay bars increase release probability; moss bars stabilize.'
          : 'Physics fallback breakdown shown when the FastAPI XGBoost service is not connected.'}
      </p>
    </div>
  );
}
