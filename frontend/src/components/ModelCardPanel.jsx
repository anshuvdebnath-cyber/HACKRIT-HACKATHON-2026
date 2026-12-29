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
        else setError('Python ML service is offline. Locally run `npm run dev:ml`. On Vercel, optionally set `ML_SERVICE_URL` (see DEPLOYMENT.md).');
      })
      .catch((err) => setError(err.message));
  }, []);

  if (error) {
    return (
      <div className="glass-box p-8 text-center space-y-2">
        <AlertCircle className="w-8 h-8 mx-auto ink-muted" />
        <h2 className="font-display text-xl font-medium ink-primary">Live ML Model Card Unavailable</h2>
        <p className="text-xs ink-muted max-w-lg mx-auto leading-relaxed">{error}</p>
      </div>
    );
  }

  if (!card) {
    return <div className="glass-box p-8 text-center text-xs ink-muted">Loading verified model metadata…</div>;
  }

  const ds = card.dataset_summary || {};
  const cv = card.cv_benchmark_group_kfold || {};
  const cal = card.test_metrics_calibrated || {};
  const raw = card.test_metrics_raw_050 || {};
  const hima = card.test_metrics_himalaya_subset;

  return (
    <div className="space-y-5">
      <div className="glass-box p-6 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-widest ink-muted opacity-75">
            <ShieldCheck className="w-4 h-4" /> Model Transparency
          </span>
          <span className="glass-subtle rounded-full px-3 py-0.5 text-[11px] font-mono">
            v{card.version} · {card.model_family}
          </span>
        </div>
        <h2 className="font-display text-2xl sm:text-3xl font-normal ink-primary">{card.name}</h2>
        <p className="text-xs ink-muted opacity-85 leading-relaxed">
          <b>Data:</b> {card.data_source}. <br />
          <b>Negative Sampling:</b> {card.negative_sampling}. <br />
          <b>Split:</b> {card.split_strategy}.
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="glass-box p-4">
          <div className="text-[11px] ink-muted opacity-75 font-medium">Rows / Positives</div>
          <div className="text-2xl font-mono font-semibold ink-primary mt-1">
            {ds.total_rows?.toLocaleString()} <span className="text-sm font-normal ink-muted">({ds.total_positives})</span>
          </div>
          <div className="text-[11px] font-mono ink-muted opacity-75">train {ds.train_positives} · test {ds.test_positives}</div>
        </div>
        <div className="glass-box p-4">
          <div className="text-[11px] ink-muted opacity-75 font-medium">Held-Out ROC-AUC</div>
          <div className="text-2xl font-mono font-semibold ink-primary mt-1">{cal.roc_auc ?? '—'}</div>
          <div className="text-[11px] font-mono ink-muted opacity-75">PR-AUC {cal.pr_auc ?? '—'} · Brier {cal.brier_score ?? '—'}</div>
        </div>
        <div className="glass-box p-4">
          <div className="text-[11px] ink-muted opacity-75 font-medium">Calibrated Recall / F1</div>
          <div className="text-2xl font-mono font-semibold ink-primary mt-1">
            {cal.recall ?? '—'} <span className="text-sm font-normal ink-muted">/ {cal.f1 ?? '—'}</span>
          </div>
          <div className="text-[11px] font-mono ink-muted opacity-75">t={cal.threshold} (raw t=0.50 recall {raw.recall})</div>
        </div>
        <div className="glass-box p-4">
          <div className="text-[11px] ink-muted opacity-75 font-medium">Balanced Accuracy</div>
          <div className="text-2xl font-mono font-semibold ink-primary mt-1">{cal.balanced_accuracy ?? '—'}</div>
          <div className="text-[11px] font-mono ink-muted opacity-75">
            {hima ? `Himalaya AUC ${hima.roc_auc} (n=${hima.n})` : 'Subset too small'}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-6 glass-box p-5 space-y-3">
          <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider ink-primary">
            <BarChart3 className="w-4 h-4" /> Leave-Season-Out Group CV
          </div>
          <div className="overflow-x-auto glass-subtle rounded-2xl">
            <table className="w-full text-xs text-left">
              <thead className="text-[10px] uppercase tracking-wider font-semibold ink-muted border-b border-current/10">
                <tr>
                  <th className="py-2.5 px-3">Model Family</th>
                  <th className="py-2.5 px-3">OOF ROC-AUC</th>
                  <th className="py-2.5 px-3">OOF PR-AUC</th>
                  <th className="py-2.5 px-3">Brier</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-current/10 font-mono">
                {Object.entries(cv).map(([name, m]) => (
                  <tr key={name} className={name === 'xgboost_v2' ? 'font-bold bg-white/15' : ''}>
                    <td className="py-2.5 px-3 font-sans ink-primary">
                      {name}
                      {name === card.best_cv_family && (
                        <span className="btn-accent ml-1.5 rounded-full px-2 py-0.5 text-[10px] font-semibold">best CV</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3">{m.oof_roc_auc}</td>
                    <td className="py-2.5 px-3">{m.oof_pr_auc}</td>
                    <td className="py-2.5 px-3">{m.oof_brier}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {cal.confusion_matrix && (
            <div className="glass-subtle rounded-xl p-2.5 text-[11px] font-mono ink-muted">
              Confusion Matrix (calibrated): TN={cal.confusion_matrix[0][0]}, FP={cal.confusion_matrix[0][1]}, FN={cal.confusion_matrix[1][0]}, TP={cal.confusion_matrix[1][1]}
            </div>
          )}
        </div>

        <div className="lg:col-span-6 glass-box p-5 space-y-3">
          <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider ink-primary">
            <Database className="w-4 h-4" /> Top Global Mean |TreeSHAP|
          </div>
          <div className="glass-subtle rounded-2xl p-4 space-y-2.5">
            {(card.top_features_mean_abs_shap || []).slice(0, 8).map((f) => {
              const maxS = card.top_features_mean_abs_shap[0]?.mean_abs_shap || 1;
              const pct = Math.max(4, Math.round((f.mean_abs_shap / maxS) * 100));
              return (
                <div key={f.feature} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-medium ink-primary">{f.label}</span>
                    <span className="font-mono ink-muted font-semibold">{f.mean_abs_shap}</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-current/10 overflow-hidden">
                    <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: 'rgb(var(--color-accent))' }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="glass-box p-5 space-y-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider ink-primary">
          <Info className="w-4 h-4" /> Known Limitations &amp; Disclaimer
        </div>
        <ul className="list-disc list-inside text-xs ink-muted space-y-1 leading-relaxed">
          {(card.known_limitations || []).map((note, idx) => <li key={idx}>{note}</li>)}
        </ul>
      </div>
    </div>
  );
}
