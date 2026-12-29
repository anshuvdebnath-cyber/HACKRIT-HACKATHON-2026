import React from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  BarController,
  Tooltip,
} from 'chart.js';
import { Bar } from 'react-chartjs-2';
import { Brain, ArrowUpRight, ArrowDownRight } from 'lucide-react';

ChartJS.register(CategoryScale, LinearScale, BarElement, BarController, Tooltip);

export default function ShapExplainabilityChart({
  drivers = [],
  source = 'physics-fallback',
  baseValue = 0,
  sectorName = '',
}) {
  const isRealShap = String(source || '').startsWith('xgboost-');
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
          Number(d.shap ?? 0) >= 0 ? 'rgba(239, 68, 68, 0.88)' : 'rgba(59, 130, 246, 0.82)'
        ),
        borderRadius: 5,
        barThickness: 13,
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
        backgroundColor: 'rgba(8, 12, 11, 0.96)',
        borderColor: 'rgba(255,255,255,0.14)',
        borderWidth: 1,
        titleColor: '#f4f7f6',
        bodyColor: '#cfd8d5',
        titleFont: { family: 'Inter', size: 12, weight: '600' },
        bodyFont: { family: '"JetBrains Mono"', size: 11 },
        padding: 10,
        cornerRadius: 10,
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
          color: (ctx) =>
            ctx.tick?.value === 0 ? 'rgba(255,255,255,0.28)' : 'rgba(255,255,255,0.06)',
          lineWidth: (ctx) => (ctx.tick?.value === 0 ? 1.5 : 1),
        },
        ticks: { font: { family: '"JetBrains Mono"', size: 10 }, color: '#7a8783' },
        title: {
          display: true,
          text: isRealShap
            ? '← lowers risk   |   SHAP log-odds   |   raises risk →'
            : 'Relative hazard contribution',
          font: { family: 'Inter', size: 10, weight: '500' },
          color: '#7a8783',
        },
      },
      y: {
        grid: { display: false },
        ticks: { font: { family: 'Inter', size: 11, weight: '500' }, color: '#c8d2cf' },
      },
    },
  };

  return (
    <div className="hv-panel p-4 sm:p-5 flex flex-col gap-4 h-full">
      <div className="pb-3 border-b border-white/[0.08] flex items-start justify-between gap-2">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.14em] hv-dim">
            <Brain className="w-3.5 h-3.5 text-[#3B82F6]" />
            {isRealShap ? 'Signed TreeSHAP' : 'Physics Attribution'}
          </span>
          <h3 className="font-display text-lg sm:text-xl font-semibold hv-ink mt-0.5">
            Feature Drivers
          </h3>
          <p className="text-xs hv-muted">
            {isRealShap
              ? `Exact pred_contribs values for ${sectorName}`
              : `Baseline physics estimate for ${sectorName}`}
          </p>
        </div>
        {isRealShap && (
          <span className="hv-subtle rounded-full px-2.5 py-0.5 text-[10px] font-mono hv-muted">
            base {Number(baseValue).toFixed(2)}
          </span>
        )}
      </div>

      {topDrivers.length === 0 ? (
        <div className="hv-card flex-1 min-h-[240px] rounded-2xl flex items-center justify-center p-6 text-center text-xs hv-muted">
          No active hazard drivers (flat terrain, marine surface, warm snow-free climate, or bare ground).
        </div>
      ) : (
        <>
          <div className="rounded-2xl border border-white/[0.10] bg-[#05070B]/65 p-2 sm:p-3.5 h-[240px] sm:h-[270px]">
            <Bar data={data} options={options} />
          </div>

          <div className="space-y-1.5">
            {topDrivers.slice(0, 4).map((d) => {
              const inc = Number(d.shap ?? 0) >= 0;
              return (
                <div
                  key={d.feature}
                  className="hv-card rounded-xl px-3 py-2 text-xs flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    {inc ? (
                      <ArrowUpRight className="w-3.5 h-3.5 flex-shrink-0 text-[#EF4444]" />
                    ) : (
                      <ArrowDownRight className="w-3.5 h-3.5 flex-shrink-0 text-[#3B82F6]" />
                    )}
                    <span className="font-medium hv-ink truncate">{d.name}</span>
                    {d.value != null && (
                      <span className="font-mono text-[11px] hv-dim flex-shrink-0">
                        {d.value} {d.unit}
                      </span>
                    )}
                  </div>
                  <span
                    className="font-mono font-semibold tabular-nums flex-shrink-0"
                    style={{ color: inc ? '#EF4444' : '#3B82F6' }}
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

      <p className="text-[11px] hv-dim mt-auto leading-relaxed">
        {isRealShap
          ? 'Unmodified XGBoost v2 TreeSHAP log-odds. Red raises release probability; Blue stabilizes.'
          : 'Physics fallback breakdown shown when the Python ML service is disconnected.'}
      </p>
    </div>
  );
}
