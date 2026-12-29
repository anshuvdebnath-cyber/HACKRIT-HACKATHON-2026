import React from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  LineController,
  BarController,
  Tooltip,
  Legend,
} from 'chart.js';
import { Chart } from 'react-chartjs-2';
import { Activity } from 'lucide-react';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  LineController,
  BarController,
  Tooltip,
  Legend
);

function fmtLabel(iso) {
  if (!iso) return '';
  const parts = String(iso).split('T');
  return `${(parts[0] || '').slice(5)} ${(parts[1] || '').slice(0, 5)}`;
}

export default function MeteorogramChart({ series = [], obsTime = null }) {
  if (!Array.isArray(series) || series.length === 0) {
    return (
      <div className="hv-panel p-5 text-xs hv-muted text-center">
        72-hour rolling meteorogram unavailable for this response.
      </div>
    );
  }

  const data = {
    labels: series.map((p) => fmtLabel(p.time)),
    datasets: [
      {
        type: 'bar',
        label: 'Snowfall (cm/h)',
        data: series.map((p) => p.snowfallCm ?? 0),
        backgroundColor: 'rgba(59, 130, 246, 0.42)',
        borderColor: '#3B82F6',
        borderWidth: 1,
        borderRadius: 2,
        yAxisID: 'ySnow',
        order: 3,
      },
      {
        type: 'line',
        label: 'Temp (°C)',
        data: series.map((p) => p.tempC),
        borderColor: '#EF4444',
        backgroundColor: '#EF4444',
        borderWidth: 1.8,
        pointRadius: 1.2,
        tension: 0.32,
        yAxisID: 'yTemp',
        order: 1,
      },
      {
        type: 'line',
        label: 'Wind (m/s)',
        data: series.map((p) => p.windMs ?? 0),
        borderColor: '#F4F7FB',
        borderDash: [4, 3],
        borderWidth: 1.5,
        pointRadius: 0,
        tension: 0.32,
        yAxisID: 'ySnow',
        order: 2,
      },
    ],
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: 'index', intersect: false },
    plugins: {
      legend: {
        display: true,
        position: 'top',
        align: 'end',
        labels: {
          boxWidth: 10,
          boxHeight: 10,
          font: { family: 'Inter', size: 11 },
          color: '#b4c0bc',
        },
      },
      tooltip: {
        backgroundColor: 'rgba(8, 12, 11, 0.96)',
        borderColor: 'rgba(255,255,255,0.14)',
        borderWidth: 1,
        titleColor: '#f4f7f6',
        bodyColor: '#cfd8d5',
        titleFont: { family: '"JetBrains Mono"', size: 11 },
        bodyFont: { family: '"JetBrains Mono"', size: 11 },
        padding: 10,
        cornerRadius: 10,
      },
    },
    scales: {
      x: {
        grid: { display: false },
        ticks: { maxTicksLimit: 7, font: { family: '"JetBrains Mono"', size: 10 }, color: '#6e7c78' },
      },
      yTemp: {
        type: 'linear',
        position: 'left',
        grid: { color: 'rgba(255,255,255,0.06)' },
        ticks: { font: { family: '"JetBrains Mono"', size: 10 }, color: '#EF4444', callback: (v) => `${v}°` },
        title: { display: true, text: 'Temp (°C)', color: '#EF4444', font: { family: 'Inter', size: 10, weight: '600' } },
      },
      ySnow: {
        type: 'linear',
        position: 'right',
        beginAtZero: true,
        grid: { display: false },
        ticks: { font: { family: '"JetBrains Mono"', size: 10 }, color: '#3B82F6' },
        title: { display: true, text: 'Snow (cm) / Wind (m/s)', color: '#3B82F6', font: { family: 'Inter', size: 10, weight: '600' } },
      },
    },
  };

  return (
    <div className="hv-panel p-4 sm:p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-white/[0.08]">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.14em] hv-dim">
            <Activity className="w-3.5 h-3.5 text-[#3B82F6]" /> 72-Hour Rolling Meteorogram
          </span>
          <h3 className="font-display text-base sm:text-xl font-semibold hv-ink mt-0.5">
            Temperature, Snowfall &amp; Wind Trend
          </h3>
        </div>
        {obsTime && (
          <span className="hv-subtle rounded-full px-3 py-1 text-[10px] font-mono hv-muted">
            Obs {String(obsTime).replace('T', ' ')}
          </span>
        )}
      </div>
      <div className="rounded-2xl border border-white/[0.10] bg-[#05070B]/65 p-2 sm:p-3.5 h-[200px] sm:h-[230px]">
        <Chart type="bar" data={data} options={options} />
      </div>
    </div>
  );
}
