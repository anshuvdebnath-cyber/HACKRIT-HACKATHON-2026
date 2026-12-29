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
        else setError('Python ML service is offline. Locally, run `npm run dev:ml`. On Vercel, optionally set `ML_SERVICE_URL` (see DEPLOYMENT.md).');
      })
      .catch((err) => setError(err.message));
  }, []);

  if (error) {
    return (
      <div className="bg-earth-50 rounded-2xl border border-earth-200 shadow-sm p-8 text-center space-y-2">
        <AlertCircle className="w-8 h-8 text-terracotta-600 mx-auto" />
        <h2 className="font-heading text-lg font-bold text-earth-900">Live ML Model Card Unavailable</h2>
        <p className="text-xs text-earth-700 max-w-lg mx-auto leading-relaxed">{error}</p>
      </div>
    );
  }

  if (!card) {
    return (
      <div className="bg-earth-50 rounded-2xl border border-earth-200 p-8 text-center text-xs text-earth-700">
        Loading verified model metadata…
      </div>
    );
  }

  const ds = card.dataset_summary || {};
  const cv = card.cv_benchmark_group_kfold || {};
  const cal = card.test_metrics_calibrated || {};
  const raw = card.test_metrics_raw_050 || {};
  const hima = card.test_metrics_himalaya_subset;

  return (
    <div className="space-y-4">
      <div className="bg-earth-50 rounded-2xl border border-earth-200 shadow-sm p-5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-moss-700 font-heading">
            <ShieldCheck className="w-4 h-4" /> Verified Model Card & Validation Transparency
          </span>
          <span className="text-[11px] font-mono text-earth-700 bg-white px-2.5 py-0.5 rounded-full border border-earth-200">
            v{card.version} · {card.model_family}
          </span>
        </div>
        <h2 className="font-heading text-xl font-bold text-earth-900">{card.name}</h2>
        <p className="text-xs text-earth-700 leading-relaxed">
          <b>Data:</b> {card.data_source}. <br />
          <b>Negative Sampling:</b> {card.negative_sampling}. <br />
          <b>Split:</b> {card.split_strategy}.
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white rounded-xl border border-earth-200 shadow-sm p-4">
          <div className="text-[11px] text-earth-600 font-semibold">Rows / Positives</div>
          <div className="text-2xl font-bold font-mono text-earth-900 mt-1">
            {ds.total_rows?.toLocaleString()} <span className="text-sm font-normal text-earth-600">({ds.total_positives})</span>
          </div>
          <div className="text-[11px] font-mono text-earth-600">train {ds.train_positives} · test {ds.test_positives}</div>
        </div>
        <div className="bg-white rounded-xl border border-earth-200 shadow-sm p-4">
          <div className="text-[11px] text-earth-600 font-semibold">Held-Out ROC-AUC</div>
          <div className="text-2xl font-bold font-mono text-earth-900 mt-1">{cal.roc_auc ?? '—'}</div>
          <div className="text-[11px] font-mono text-earth-600">PR-AUC {cal.pr_auc ?? '—'} · Brier {cal.brier_score ?? '—'}</div>
        </div>
        <div className="bg-white rounded-xl border border-earth-200 shadow-sm p-4">
          <div className="text-[11px] text-earth-600 font-semibold">Calibrated Recall / F1</div>
          <div className="text-2xl font-bold font-mono text-earth-900 mt-1">
            {cal.recall ?? '—'} <span className="text-sm font-normal text-earth-600">/ {cal.f1 ?? '—'}</span>
          </div>
          <div className="text-[11px] font-mono text-earth-600">t={cal.threshold} (raw t=0.50 recall {raw.recall})</div>
        </div>
        <div className="bg-white rounded-xl border border-earth-200 shadow-sm p-4">
          <div className="text-[11px] text-earth-600 font-semibold">Balanced Accuracy</div>
          <div className="text-2xl font-bold font-mono text-earth-900 mt-1">{cal.balanced_accuracy ?? '—'}</div>
          <div className="text-[11px] font-mono text-earth-600">
            {hima ? `Himalaya AUC ${hima.roc_auc} (n=${hima.n})` : 'Subset too small'}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-6 bg-earth-50 rounded-2xl border border-earth-200 shadow-sm p-5 space-y-3">
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-earth-800 font-heading">
            <BarChart3 className="w-4 h-4 text-terracotta-600" />
            Leave-Season-Out Group CV Benchmark
          </div>
          <div className="overflow-x-auto bg-white border border-earth-200 rounded-xl">
            <table className="w-full text-xs text-left">
              <thead className="bg-earth-100/90 text-[10px] uppercase tracking-wider font-bold text-earth-700 border-b border-earth-200">
                <tr>
                  <th className="py-2 px-3">Model Family</th>
                  <th className="py-2 px-3">OOF ROC-AUC</th>
                  <th className="py-2 px-3">OOF PR-AUC</th>
                  <th className="py-2 px-3">Brier</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-earth-100 font-mono">
                {Object.entries(cv).map(([name, m]) => (
                  <tr key={name} className={name === 'xgboost_v2' ? 'bg-terracotta-50/70 font-bold' : ''}>
                    <td className="py-2 px-3 font-sans text-earth-900">
                      {name}
                      {name === card.best_cv_family && (
                        <span className="ml-1.5 text-[10px] px-1.5 py-0.5 rounded-full bg-moss-100 text-moss-800 font-semibold">
                          best CV
                        </span>
                      )}
                    </td>
                    <td className="py-2 px-3">{m.oof_roc_auc}</td>
                    <td className="py-2 px-3">{m.oof_pr_auc}</td>
                    <td className="py-2 px-3">{m.oof_brier}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {cal.confusion_matrix && (
            <div className="text-[11px] font-mono text-earth-700 bg-white rounded-lg p-2.5 border border-earth-200">
              Confusion Matrix (calibrated test): TN={cal.confusion_matrix[0][0]}, FP={cal.confusion_matrix[0][1]}, FN={cal.confusion_matrix[1][0]}, TP={cal.confusion_matrix[1][1]}
            </div>
          )}
        </div>

        <div className="lg:col-span-6 bg-earth-50 rounded-2xl border border-earth-200 shadow-sm p-5 space-y-3">
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-earth-800 font-heading">
            <Database className="w-4 h-4 text-terracotta-600" />
            Top Global Mean |TreeSHAP| Features
          </div>
          <div className="bg-white rounded-xl border border-earth-200 p-4 space-y-2">
            {(card.top_features_mean_abs_shap || []).slice(0, 8).map((f) => {
              const maxS = card.top_features_mean_abs_shap[0]?.mean_abs_shap || 1;
              const pct = Math.max(4, Math.round((f.mean_abs_shap / maxS) * 100));
              return (
                <div key={f.feature} className="space-y-0.5">
                  <div className="flex justify-between text-xs">
                    <span className="font-semibold text-earth-900">{f.label}</span>
                    <span className="font-mono text-terracotta-700 font-bold">{f.mean_abs_shap}</span>
                  </div>
                  <div className="h-1.5 bg-earth-100 rounded-full overflow-hidden">
                    <div className="h-full bg-terracotta-500 rounded-full" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="bg-terracotta-50 rounded-2xl border border-terracotta-200 p-5 space-y-2">
        <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-terracotta-900 font-heading">
          <Info className="w-4 h-4" /> Known Limitations & Disclaimer
        </div>
        <ul className="list-disc list-inside text-xs text-earth-800 space-y-1 leading-relaxed">
          {(card.known_limitations || []).map((note, idx) => (
            <li key={idx}>{note}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}
