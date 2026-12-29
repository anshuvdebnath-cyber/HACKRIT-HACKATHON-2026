import React, { useEffect, useState } from 'react';
import { ShieldCheck, AlertCircle, Database, BarChart3, Info } from 'lucide-react';
import { fetchModelCard } from '../services/riskService';

export default function ModelCardPanel() {
  const [card, setCard] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchModelCard()
      .then((c) => {
        if (c) setCard(c);
        else
          setError(
            'Python ML service is offline. Locally run `npm run dev:ml`. On Vercel, optionally set `ML_SERVICE_URL` (see DEPLOYMENT.md).'
          );
      })
      .catch((err) => setError(err.message));
  }, []);

  if (error) {
    return (
      <div className="hv-panel p-8 text-center space-y-2">
        <AlertCircle className="w-8 h-8 mx-auto hv-muted" />
        <h2 className="font-display text-xl font-semibold hv-ink">Live ML Model Card Unavailable</h2>
        <p className="text-xs hv-muted max-w-lg mx-auto leading-relaxed">{error}</p>
      </div>
    );
  }

  if (!card) {
    return <div className="hv-panel p-8 text-center text-xs hv-muted">Loading verified model metadata…</div>;
  }

  const ds = card.dataset_summary || {};
  const cv = card.cv_benchmark_group_kfold || {};
  const cal = card.test_metrics_calibrated || {};
  const raw = card.test_metrics_raw_050 || {};
  const hima = card.test_metrics_himalaya_subset;

  return (
    <div className="space-y-5">
      <div className="hv-panel p-6 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.14em] hv-dim">
            <ShieldCheck className="w-4 h-4 text-[#3B82F6]" /> Model Transparency
          </span>
          <span className="hv-subtle rounded-full px-3 py-0.5 text-[11px] font-mono hv-muted">
            v{card.version} · {card.model_family}
          </span>
        </div>
        <h2 className="font-display text-2xl sm:text-3xl font-semibold hv-ink">{card.name}</h2>
        <p className="text-xs hv-muted leading-relaxed">
          <b className="hv-ink">Data:</b> {card.data_source}. <br />
          <b className="hv-ink">Negative Sampling:</b> {card.negative_sampling}. <br />
          <b className="hv-ink">Split:</b> {card.split_strategy}.
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="hv-card hv-glow-low p-4">
          <div className="text-[11px] hv-dim font-medium">Rows / Positives</div>
          <div className="text-2xl font-mono font-semibold hv-ink mt-1">
            {ds.total_rows?.toLocaleString()}{' '}
            <span className="text-sm font-normal hv-muted">({ds.total_positives})</span>
          </div>
          <div className="text-[11px] font-mono hv-dim">
            train {ds.train_positives} · test {ds.test_positives}
          </div>
        </div>
        <div className="hv-card hv-glow-mid p-4">
          <div className="text-[11px] hv-dim font-medium">Held-Out ROC-AUC</div>
          <div className="text-2xl font-mono font-semibold hv-ink mt-1">{cal.roc_auc ?? '—'}</div>
          <div className="text-[11px] font-mono hv-dim">
            PR-AUC {cal.pr_auc ?? '—'} · Brier {cal.brier_score ?? '—'}
          </div>
        </div>
        <div className="hv-card hv-glow-high p-4">
          <div className="text-[11px] hv-dim font-medium">Calibrated Recall / F1</div>
          <div className="text-2xl font-mono font-semibold hv-ink mt-1">
            {cal.recall ?? '—'} <span className="text-sm font-normal hv-muted">/ {cal.f1 ?? '—'}</span>
          </div>
          <div className="text-[11px] font-mono hv-dim">
            t={cal.threshold} (raw t=0.50 recall {raw.recall})
          </div>
        </div>
        <div className="hv-card p-4">
          <div className="text-[11px] hv-dim font-medium">Balanced Accuracy</div>
          <div className="text-2xl font-mono font-semibold hv-ink mt-1">{cal.balanced_accuracy ?? '—'}</div>
          <div className="text-[11px] font-mono hv-dim">
            {hima ? `Himalaya AUC ${hima.roc_auc} (n=${hima.n})` : 'Subset too small'}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-6 hv-panel p-5 space-y-3">
          <div className="flex items-center gap-1.5 text-[11px] font-mono font-semibold uppercase tracking-wider hv-ink">
            <BarChart3 className="w-4 h-4 text-[#3B82F6]" /> Leave-Season-Out Group CV
          </div>
          <div className="overflow-x-auto rounded-2xl border border-white/[0.10] bg-[#05070B]/55">
            <table className="w-full text-xs text-left">
              <thead className="text-[10px] font-mono uppercase tracking-wider font-semibold hv-dim border-b border-white/[0.08]">
                <tr>
                  <th className="py-2.5 px-3">Model Family</th>
                  <th className="py-2.5 px-3">OOF ROC-AUC</th>
                  <th className="py-2.5 px-3">OOF PR-AUC</th>
                  <th className="py-2.5 px-3">Brier</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06] font-mono">
                {Object.entries(cv).map(([name, m]) => (
                  <tr key={name} className={name === 'xgboost_v2' ? 'font-bold bg-white/[0.04]' : ''}>
                    <td className="py-2.5 px-3 font-sans hv-ink">
                      {name}
                      {name === card.best_cv_family && (
                        <span className="hv-pill-white ml-1.5 rounded-full px-2 py-0.5 text-[9px] font-bold">
                          best CV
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
          {cal.confusion_matrix && (
            <div className="hv-card rounded-xl p-2.5 text-[11px] font-mono hv-muted">
              Confusion Matrix (calibrated): TN={cal.confusion_matrix[0][0]}, FP={cal.confusion_matrix[0][1]}, FN={cal.confusion_matrix[1][0]}, TP={cal.confusion_matrix[1][1]}
            </div>
          )}
        </div>

        <div className="lg:col-span-6 hv-panel p-5 space-y-3">
          <div className="flex items-center gap-1.5 text-[11px] font-mono font-semibold uppercase tracking-wider hv-ink">
            <Database className="w-4 h-4 text-[#3B82F6]" /> Top Global Mean |TreeSHAP|
          </div>
          <div className="hv-card rounded-2xl p-4 space-y-2.5">
            {(card.top_features_mean_abs_shap || []).slice(0, 8).map((f) => {
              const maxS = card.top_features_mean_abs_shap[0]?.mean_abs_shap || 1;
              const pct = Math.max(4, Math.round((f.mean_abs_shap / maxS) * 100));
              return (
                <div key={f.feature} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-medium hv-ink">{f.label}</span>
                    <span className="font-mono hv-muted font-semibold">{f.mean_abs_shap}</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-white/[0.08] overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${pct}%`,
                        background: 'linear-gradient(90deg, rgba(59,130,246,0.65), #F4F7FB)',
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
        <div className="flex items-center gap-1.5 text-[11px] font-mono font-semibold uppercase tracking-wider hv-ink">
          <Info className="w-4 h-4 text-[#3B82F6]" /> Known Limitations &amp; Disclaimer
        </div>
        <ul className="list-disc list-inside text-xs hv-muted space-y-1 leading-relaxed">
          {(card.known_limitations || []).map((note, idx) => (
            <li key={idx}>{note}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}
