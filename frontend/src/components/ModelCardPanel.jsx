import React, { useEffect, useState } from 'react';
import { AlertCircle, Database, BarChart3, Info } from 'lucide-react';
import { fetchModelCard } from '../services/riskService';
import { AnimatedNumber } from './SmoothValue';

export default function ModelCardPanel() {
  const [card, setCard] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchModelCard()
      .then((c) => {
        if (c) setCard(c);
        else setError('Model metadata is currently unavailable.');
      })
      .catch((err) => setError(err.message));
  }, []);

  if (error) {
    return (
      <div className="hv-panel p-8 text-center space-y-2">
        <AlertCircle className="w-8 h-8 mx-auto hv-muted" />
        <h2 className="font-display text-xl font-semibold hv-ink">Model Card Unavailable</h2>
        <p className="text-xs hv-muted max-w-md mx-auto leading-relaxed">{error}</p>
      </div>
    );
  }

  if (!card) {
    return <div className="hv-panel p-8 text-center text-xs hv-muted">Loading model summary…</div>;
  }

  const ds = card.dataset_summary || {};
  const mc = card.test_metrics_multiclass || {};
  const bench = card.benchmark_comparison || {};
  const hima = card.external_himalaya_validation;

  return (
    <div className="space-y-5">
      <div className="hv-panel p-4 sm:p-6 space-y-2">
        <h2 className="font-display text-2xl sm:text-3xl font-semibold hv-ink">
          {card.name}
        </h2>
        <p className="text-sm hv-muted max-w-2xl leading-relaxed">
          Trained on 36,467 peer-reviewed high-alpine snowpack and weather records from SLF Davos (Switzerland) and NORA3 (Norway), then validated zero-shot on real Himalayan avalanches.
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3.5">
        <div className="hv-card hv-glow-low p-3.5 sm:p-5 space-y-1 min-w-0">
          <div className="text-[11px] sm:text-xs hv-dim font-medium">Training Records</div>
          <div className="text-2xl sm:text-3xl font-mono font-semibold hv-ink">
            <AnimatedNumber value={ds.total_rows} />
          </div>
          <div className="text-[10px] sm:text-[11px] hv-muted">Alpine snowpack days</div>
        </div>

        <div className="hv-card hv-glow-mid p-3.5 sm:p-5 space-y-1 min-w-0">
          <div className="text-[11px] sm:text-xs hv-dim font-medium">Considerable+ AUC</div>
          <div className="text-2xl sm:text-3xl font-mono font-semibold text-[#3B82F6]">
            <AnimatedNumber value={mc.roc_auc_l3_plus != null ? mc.roc_auc_l3_plus * 100 : null} decimals={1} suffix="%" />
          </div>
          <div className="text-[10px] sm:text-[11px] hv-muted">High danger AUC {mc.roc_auc_l4_plus != null ? `${(mc.roc_auc_l4_plus * 100).toFixed(1)}%` : '—'}</div>
        </div>

        <div className="hv-card hv-glow-high p-3.5 sm:p-5 space-y-1 min-w-0">
          <div className="text-[11px] sm:text-xs hv-dim font-medium">Within ±1 EAWS Level</div>
          <div className="text-2xl sm:text-3xl font-mono font-semibold hv-ink">
            <AnimatedNumber value={mc.within_one_eaws_level != null ? mc.within_one_eaws_level * 100 : null} decimals={1} suffix="%" />
          </div>
          <div className="text-[10px] sm:text-[11px] hv-muted">Unseen future seasons</div>
        </div>

        <div className="hv-card hv-glow-peak p-3.5 sm:p-5 space-y-1 min-w-0">
          <div className="text-[11px] sm:text-xs hv-dim font-medium">Zero-Shot Himalaya AUC</div>
          <div className="text-2xl sm:text-3xl font-mono font-semibold text-[#EF4444]">
            <AnimatedNumber value={hima?.zero_shot_roc_auc_expected_level != null ? hima.zero_shot_roc_auc_expected_level * 100 : null} decimals={1} suffix="%" />
          </div>
          <div className="text-[10px] sm:text-[11px] hv-muted">Unseen India/Nepal/Bhutan</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-6 hv-panel p-5 space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold hv-ink">
            <BarChart3 className="w-4 h-4 text-[#3B82F6]" /> Model Comparison
          </div>
          <div className="hv-scroll-x rounded-2xl border border-white/[0.10] bg-[#05070B]/55">
            <table className="w-full min-w-[380px] text-xs text-left">
              <thead className="text-[10px] font-mono uppercase tracking-wider hv-dim border-b border-white/[0.08] whitespace-nowrap">
                <tr>
                  <th className="py-2.5 px-3">Model</th>
                  <th className="py-2.5 px-3">Accuracy</th>
                  <th className="py-2.5 px-3">QWK</th>
                  <th className="py-2.5 px-3">L3+ AUC</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06] font-mono">
                {Object.entries(bench).map(([name, m]) => (
                  <tr key={name} className={name === 'xgboost_v3' ? 'bg-white/[0.05]' : ''}>
                    <td className="py-2.5 px-3 font-sans hv-ink font-medium">
                      {name.replace(/_/g, ' ')}
                      {name === 'xgboost_v3' && (
                        <span className="ml-2 rounded-full bg-[#3B82F6] px-2 py-0.5 text-[9px] font-bold text-[#F4F7FB]">
                          active
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 hv-ink">{m.accuracy}</td>
                    <td className="py-2.5 px-3 hv-muted">{m.qwk}</td>
                    <td className="py-2.5 px-3 hv-muted">{m.roc_auc_l3_plus}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-6 hv-panel p-5 space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold hv-ink">
            <Database className="w-4 h-4 text-[#3B82F6]" /> Strongest Weather Drivers
          </div>
          <div className="hv-card rounded-2xl p-4 space-y-2.5">
            {(card.top_features_mean_abs_shap || []).slice(0, 6).map((f) => {
              const maxS = card.top_features_mean_abs_shap[0]?.mean_abs_shap || 1;
              const pct = Math.max(6, Math.round((f.mean_abs_shap / maxS) * 100));
              return (
                <div key={f.feature} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-medium hv-ink">{f.label}</span>
                    <span className="font-mono hv-muted">{f.mean_abs_shap}</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-white/[0.10] overflow-hidden">
                    <div
                      className="h-full rounded-full hv-color-smooth"
                      style={{
                        width: `${pct}%`,
                        background: 'linear-gradient(90deg, #3B82F6, #F4F7FB)',
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="hv-panel p-5 space-y-2">
        <div className="flex items-center gap-2 text-xs font-semibold hv-ink">
          <Info className="w-4 h-4 text-[#EF4444]" /> Key Limitations
        </div>
        <ul className="list-disc list-inside text-xs hv-muted space-y-1.5 leading-relaxed">
          {(card.known_limitations || []).map((note, idx) => (
            <li key={idx}>{note}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}
