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
        backgroundColor: topDrivers.map((d) => (Number(d.shap ?? 0) >= 0 ? '#dc2626' : '#0284c7')),
        borderRadius: 6,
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
        backgroundColor: 'rgba(10, 22, 40, 0.94)',
        titleFont: { family: '"DM Sans"', size: 12, weight: '600' },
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
          color: (ctx) => (ctx.tick?.value === 0 ? 'rgba(100,116,139,0.65)' : 'rgba(100,116,139,0.16)'),
          lineWidth: (ctx) => (ctx.tick?.value === 0 ? 1.5 : 1),
        },
        ticks: { font: { family: '"JetBrains Mono"', size: 10 }, color: '#475569' },
        title: {
          display: true,
          text: isRealShap ? '← lowers risk   |   SHAP log-odds   |   raises risk →' : 'Relative hazard contribution',
          font: { family: '"DM Sans"', size: 10, weight: '500' },
          color: '#64748b',
        },
      },
      y: {
        grid: { display: false },
        ticks: { font: { family: '"DM Sans"', size: 11, weight: '500' }, color: '#334155' },
      },
    },
  };

  return (
    <div className="glass-box p-5 flex flex-col gap-4 h-full">
      <div className="pb-3 border-b border-current/10 flex items-start justify-between gap-2">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-widest ink-muted opacity-75">
            <Brain className="w-3.5 h-3.5" />
            {isRealShap ? 'Signed TreeSHAP' : 'Physics Attribution'}
          </span>
          <h3 className="font-display text-xl font-medium ink-primary mt-0.5">
            Feature Drivers
          </h3>
          <p className="text-xs ink-muted opacity-80">
            {isRealShap ? `Exact pred_contribs values for ${sectorName}` : `Baseline physics estimate for ${sectorName}`}
          </p>
        </div>
        {isRealShap && (
          <span className="glass-subtle rounded-full px-2.5 py-0.5 text-[10px] font-mono">
            base {Number(baseValue).toFixed(2)}
          </span>
        )}
      </div>

      {topDrivers.length === 0 ? (
        <div className="glass-subtle flex-1 min-h-[240px] rounded-2xl flex items-center justify-center p-6 text-center text-xs ink-muted">
          No active hazard drivers (flat terrain, marine surface, warm snow-free climate, or bare ground).
        </div>
      ) : (
        <>
          <div className="rounded-2xl bg-white/75 p-3.5 h-[270px] border border-white/60">
            <Bar data={data} options={options} />
          </div>

          <div className="space-y-1.5">
            {topDrivers.slice(0, 4).map((d) => {
              const inc = Number(d.shap ?? 0) >= 0;
              return (
                <div key={d.feature} className="glass-subtle rounded-xl px-3 py-2 text-xs flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    {inc ? (
                      <ArrowUpRight className="w-3.5 h-3.5 flex-shrink-0" style={{ color: '#dc2626' }} />
                    ) : (
                      <ArrowDownRight className="w-3.5 h-3.5 flex-shrink-0" style={{ color: '#0284c7' }} />
                    )}
                    <span className="font-medium ink-primary truncate">{d.name}</span>
                    {d.value != null && (
                      <span className="font-mono text-[11px] ink-muted opacity-75 flex-shrink-0">
                        {d.value} {d.unit}
                      </span>
                    )}
                  </div>
                  <span className="font-mono font-semibold tabular-nums flex-shrink-0" style={{ color: inc ? '#dc2626' : '#0284c7' }}>
                    {inc ? '+' : ''}
                    {Number(d.shap ?? 0).toFixed(3)}
                  </span>
                </div>
              );
            })}
          </div>
        </>
      )}

      <p className="text-[11px] ink-muted opacity-75 mt-auto leading-relaxed">
        {isRealShap
          ? 'Unmodified XGBoost v2 TreeSHAP log-odds. Red raises release probability; blue stabilizes.'
          : 'Physics fallback breakdown shown when the Python ML service is disconnected.'}
      </p>
    </div>
  );
}
