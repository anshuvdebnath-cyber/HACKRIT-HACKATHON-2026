import React from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Tooltip,
  Legend,
} from 'chart.js';
import { Chart } from 'react-chartjs-2';
import { Activity } from 'lucide-react';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, BarElement, Tooltip, Legend);

function fmtLabel(iso) {
  if (!iso) return '';
  const parts = String(iso).split('T');
  return `${(parts[0] || '').slice(5)} ${(parts[1] || '').slice(0, 5)}`;
}

export default function MeteorogramChart({ series = [], obsTime = null }) {
  if (!Array.isArray(series) || series.length === 0) {
    return (
      <div className="glass-box p-5 text-xs ink-muted text-center">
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
        backgroundColor: 'rgba(2, 132, 199, 0.45)',
        borderColor: '#0284c7',
        borderWidth: 1,
        borderRadius: 3,
        yAxisID: 'ySnow',
        order: 3,
      },
      {
        type: 'line',
        label: 'Temp (°C)',
        data: series.map((p) => p.tempC),
        borderColor: '#dc2626',
        backgroundColor: '#dc2626',
        borderWidth: 2,
        pointRadius: 1.5,
        tension: 0.3,
        yAxisID: 'yTemp',
        order: 1,
      },
      {
        type: 'line',
        label: 'Wind (m/s)',
        data: series.map((p) => p.windMs ?? 0),
        borderColor: '#1e293b',
        borderDash: [4, 3],
        borderWidth: 1.75,
        pointRadius: 0,
        tension: 0.3,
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
        labels: { boxWidth: 10, boxHeight: 10, font: { family: '"DM Sans"', size: 11 }, color: '#1e293b' },
      },
      tooltip: {
        backgroundColor: 'rgba(10, 22, 40, 0.94)',
        titleFont: { family: '"JetBrains Mono"', size: 11 },
        bodyFont: { family: '"JetBrains Mono"', size: 11 },
        padding: 10,
        cornerRadius: 8,
      },
    },
    scales: {
      x: { grid: { display: false }, ticks: { maxTicksLimit: 7, font: { family: '"JetBrains Mono"', size: 10 }, color: '#475569' } },
      yTemp: {
        type: 'linear', position: 'left',
        grid: { color: 'rgba(100,116,139,0.16)' },
        ticks: { font: { family: '"JetBrains Mono"', size: 10 }, color: '#b91c1c', callback: (v) => `${v}°` },
        title: { display: true, text: 'Temp (°C)', color: '#b91c1c', font: { family: '"DM Sans"', size: 10, weight: '600' } },
      },
      ySnow: {
        type: 'linear', position: 'right', beginAtZero: true,
        grid: { display: false },
        ticks: { font: { family: '"JetBrains Mono"', size: 10 }, color: '#0369a1' },
        title: { display: true, text: 'Snow (cm) / Wind (m/s)', color: '#0369a1', font: { family: '"DM Sans"', size: 10, weight: '600' } },
      },
    },
  };

  return (
    <div className="glass-box p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-current/10">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-widest ink-muted opacity-75">
            <Activity className="w-3.5 h-3.5" /> 72-Hour Rolling Meteorogram
          </span>
          <h3 className="font-display text-xl font-medium ink-primary">
            Temperature, Snowfall &amp; Wind Trend
          </h3>
        </div>
        {obsTime && (
          <span className="glass-subtle rounded-full px-3 py-1 text-[11px] font-mono">
            Obs {String(obsTime).replace('T', ' ')}
          </span>
        )}
      </div>
      <div className="rounded-2xl bg-white/75 p-3.5 h-[220px] border border-white/60">
        <Chart type="bar" data={data} options={options} />
      </div>
    </div>
  );
}
