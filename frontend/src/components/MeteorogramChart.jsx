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
      <div className="bg-earth-50 rounded-2xl border border-earth-200 shadow-sm p-5 text-xs text-earth-700 text-center">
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
        backgroundColor: 'rgba(193, 140, 93, 0.55)',
        borderColor: '#a56f43',
        borderWidth: 1,
        borderRadius: 3,
        yAxisID: 'ySnow',
        order: 3,
      },
      {
        type: 'line',
        label: 'Temp (°C)',
        data: series.map((p) => p.tempC),
        borderColor: '#a85448',
        backgroundColor: '#a85448',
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
        borderColor: '#5d7052',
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
        labels: { boxWidth: 10, boxHeight: 10, font: { family: 'Inter', size: 11 }, color: '#26221c' },
      },
      tooltip: {
        backgroundColor: '#26221c',
        titleFont: { family: '"JetBrains Mono"', size: 11 },
        bodyFont: { family: '"JetBrains Mono"', size: 11 },
        padding: 10,
        cornerRadius: 8,
      },
    },
    scales: {
      x: {
        grid: { display: false },
        ticks: { maxTicksLimit: 7, font: { family: '"JetBrains Mono"', size: 10 }, color: '#7c6853' },
      },
      yTemp: {
        type: 'linear',
        position: 'left',
        grid: { color: '#e7e0d3' },
        ticks: { font: { family: '"JetBrains Mono"', size: 10 }, color: '#944237', callback: (v) => `${v}°` },
        title: { display: true, text: 'Temp (°C)', color: '#944237', font: { family: 'Inter', size: 10, weight: '600' } },
      },
      ySnow: {
        type: 'linear',
        position: 'right',
        beginAtZero: true,
        grid: { display: false },
        ticks: { font: { family: '"JetBrains Mono"', size: 10 }, color: '#47573e' },
        title: { display: true, text: 'Snow (cm) / Wind (m/s)', color: '#47573e', font: { family: 'Inter', size: 10, weight: '600' } },
      },
    },
  };

  return (
    <div className="bg-earth-50 rounded-2xl p-5 border border-earth-200 shadow-sm space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-earth-200">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-terracotta-700 font-heading inline-flex items-center gap-1.5">
            <Activity className="w-3.5 h-3.5" /> 72-Hour Rolling Meteorogram
          </span>
          <h3 className="font-heading text-lg font-bold text-earth-900">
            Temperature, Snowfall & Wind Trend
          </h3>
        </div>
        {obsTime && (
          <span className="text-[11px] font-mono text-earth-700 bg-white px-2.5 py-0.5 rounded-full border border-earth-200">
            Obs {String(obsTime).replace('T', ' ')}
          </span>
        )}
      </div>
      <div className="bg-white p-3 rounded-xl border border-earth-200/80 shadow-inner h-[220px]">
        <Chart type="bar" data={data} options={options} />
      </div>
    </div>
  );
}
