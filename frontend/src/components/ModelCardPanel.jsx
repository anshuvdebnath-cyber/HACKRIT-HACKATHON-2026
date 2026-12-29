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
  const cv = card.cv_benchmark_group_kfold || {};
  const cal = card.test_metrics_calibrated || {};
  const hima = card.test_metrics_himalaya_subset;

  return (
    <div className="space-y-5">
      {/* Clean heading — removed Model Transparency eyebrow, version pill & dense technical block */}
      <div className="hv-panel p-6 space-y-2">
        <h2 className="font-display text-2xl sm:text-3xl font-semibold hv-ink">
          {card.name}
        </h2>
        <p className="text-sm hv-muted max-w-2xl leading-relaxed">
          Trained on verified historical snow avalanches and tested strictly on future winter seasons to measure real-world accuracy.
        </p>
      </div>

      {/* Simple, readable metric cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="hv-card hv-glow-low p-5 space-y-1">
          <div className="text-xs hv-dim font-medium">Training Samples</div>
          <div className="text-3xl font-mono font-semibold hv-ink">
            <AnimatedNumber value={ds.total_rows} />
          </div>
          <div className="text-[11px] hv-muted">{ds.total_positives} confirmed avalanches</div>
        </div>

        <div className="hv-card hv-glow-mid p-5 space-y-1">
          <div className="text-xs hv-dim font-medium">Future-Season Accuracy</div>
          <div className="text-3xl font-mono font-semibold text-[#3B82F6]">
            <AnimatedNumber value={cal.roc_auc != null ? cal.roc_auc * 100 : null} decimals={1} suffix="%" />
          </div>
          <div className="text-[11px] hv-muted">ROC-AUC on unseen years</div>
        </div>

        <div className="hv-card hv-glow-high p-5 space-y-1">
          <div className="text-xs hv-dim font-medium">Detection Rate (Recall)</div>
          <div className="text-3xl font-mono font-semibold hv-ink">
            <AnimatedNumber value={cal.recall != null ? cal.recall * 100 : null} decimals={0} suffix="%" />
          </div>
          <div className="text-[11px] hv-muted">F1 score {cal.f1 ?? '—'}</div>
        </div>

        <div className="hv-card hv-glow-peak p-5 space-y-1">
          <div className="text-xs hv-dim font-medium">Balanced Accuracy</div>
          <div className="text-3xl font-mono font-semibold text-[#EF4444]">
            <AnimatedNumber value={cal.balanced_accuracy != null ? cal.balanced_accuracy * 100 : null} decimals={1} suffix="%" />
          </div>
          <div className="text-[11px] hv-muted">
            {hima ? `Himalaya AUC ${(hima.roc_auc * 100).toFixed(0)}%` : 'Across all test regions'}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-6 hv-panel p-5 space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold hv-ink">
            <BarChart3 className="w-4 h-4 text-[#3B82F6]" /> Model Comparison
          </div>
          <div className="overflow-x-auto rounded-2xl border border-white/[0.10] bg-[#05070B]/55">
            <table className="w-full text-xs text-left">
              <thead className="text-[10px] font-mono uppercase tracking-wider hv-dim border-b border-white/[0.08]">
                <tr>
                  <th className="py-2.5 px-3">Model</th>
                  <th className="py-2.5 px-3">ROC-AUC</th>
                  <th className="py-2.5 px-3">PR-AUC</th>
                  <th className="py-2.5 px-3">Error (Brier)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06] font-mono">
                {Object.entries(cv).map(([name, m]) => (
                  <tr key={name} className={name === card.best_cv_family ? 'bg-white/[0.05]' : ''}>
                    <td className="py-2.5 px-3 font-sans hv-ink font-medium">
                      {name.replace(/_/g, ' ')}
                      {name === card.best_cv_family && (
                        <span className="ml-2 rounded-full bg-[#3B82F6] px-2 py-0.5 text-[9px] font-bold text-[#F4F7FB]">
                          best
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 hv-ink">{m.oof_roc_auc}</td>
                    <td className="py-2.5 px-3 hv-muted">{m.oof_pr_auc}</td>
                    <td className="py-2.5 px-3 hv-muted">{m.oof_brier}</td>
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
