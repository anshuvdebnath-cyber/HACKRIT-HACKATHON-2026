import React, { useEffect, useState } from 'react';
import { BookOpen, PhoneCall, CheckSquare, History, Compass, ShieldAlert, RefreshCw } from 'lucide-react';
import { fetchHistory, getEawsMeta, EAWS_SCALE } from '../services/riskService';

const CHECKLIST = [
  { item: 'Carry avalanche transceiver (457 kHz), probe, and metal shovel on every tour above treeline.', tag: 'Gear' },
  { item: 'Cross suspected starting zones or gullies one person at a time; regroup on safe ridges.', tag: 'Travel' },
  { item: 'Avoid slopes between 28° and 45° during EAWS Level 3+ or immediately after >20 cm snowfall.', tag: 'Terrain' },
  { item: 'Watch for red flags: recent avalanches, "whumpfing" collapse sounds, shooting cracks, rapid warming.', tag: 'Snowpack' },
  { item: 'Account for leeward wind-loading on slopes opposite the prevailing wind direction.', tag: 'Wind' },
  { item: 'Register route itinerary with local checkposts / village council before entering high passes.', tag: 'Comms' },
];

const HELPLINES = [
  { org: 'NDMA National Disaster Helpline', num: '1078', note: '24×7 emergency coordination (India)' },
  { org: 'Emergency Response Support System', num: '112', note: 'Police, Fire & Rescue nationwide' },
  { org: 'Himachal Pradesh SDMA', num: '1070 / 1077', note: 'State / District Emergency Ops Center' },
  { org: 'Uttarakhand SDMA', num: '1070 / 9557444486', note: 'Chamoli, Rudraprayag & Garhwal ops' },
  { org: 'J&K / Ladakh Emergency Control', num: '1077', note: 'Gulmarg, Zojila, Dras highway closures' },
];

export default function SafetyAndHistoryPanel() {
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadHistory = () => {
    setLoading(true);
    fetchHistory(null, 40).then((rows) => setHistory(rows)).finally(() => setLoading(false));
  };

  useEffect(() => {
    let active = true;
    fetchHistory(null, 40)
      .then((rows) => {
        if (active) setHistory(rows);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 hv-panel p-4 sm:p-6 space-y-4">
          <div className="pb-3 border-b border-white/[0.08]">
            <span className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.14em] hv-dim">
              <CheckSquare className="w-3.5 h-3.5 text-[#3B82F6]" /> Field Preparedness
            </span>
            <h2 className="font-display text-2xl font-semibold hv-ink mt-0.5">
              Safety Checklist &amp; Decision Guide
            </h2>
          </div>

          <div className="space-y-2">
            {CHECKLIST.map((c, idx) => (
              <div key={idx} className="hv-card rounded-2xl p-3.5 flex items-start justify-between gap-3 text-xs">
                <div className="flex items-start gap-2.5">
                  <span className="hv-pill-white w-5 h-5 rounded-full font-mono text-[10px] font-bold flex items-center justify-center flex-shrink-0 mt-0.5">
                    {idx + 1}
                  </span>
                  <span className="hv-ink leading-relaxed">{c.item}</span>
                </div>
                <span className="hv-subtle rounded-full px-2.5 py-0.5 text-[10px] font-mono hv-muted flex-shrink-0">
                  {c.tag}
                </span>
              </div>
            ))}
          </div>

          <div className="hv-card rounded-2xl p-4 space-y-2.5">
            <div className="flex items-center gap-1.5 text-[11px] font-mono font-semibold uppercase tracking-wider hv-ink">
              <Compass className="w-3.5 h-3.5 text-[#3B82F6]" /> EAWS Travel Decision Matrix
            </div>
            <div className="space-y-2">
              {EAWS_SCALE.map((t) => (
                <div key={t.level} className="flex items-start gap-2.5 text-xs">
                  <span
                    className="w-5 h-5 rounded-full text-[10px] font-mono font-bold text-white flex items-center justify-center flex-shrink-0 mt-0.5"
                    style={{ backgroundColor: t.color }}
                  >
                    {t.level}
                  </span>
                  <span className="hv-muted">
                    <b className="hv-ink">{t.label}:</b> {t.brief}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 space-y-5">
          <div className="hv-panel hv-glow-peak p-4 sm:p-6 space-y-3">
            <div className="pb-3 border-b border-white/[0.08]">
              <span className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.14em] hv-dim">
                <PhoneCall className="w-3.5 h-3.5 text-[#EF4444]" /> Emergency Response
              </span>
              <h3 className="font-display text-xl font-semibold hv-ink mt-0.5">
                Indian Himalayan Helplines
              </h3>
            </div>
            <div className="space-y-2">
              {HELPLINES.map((h) => (
                <div key={h.org} className="hv-card rounded-2xl p-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold hv-ink">{h.org}</div>
                    <div className="text-[11px] hv-dim">{h.note}</div>
                  </div>
                  <span className="font-mono font-bold text-[11px] px-2.5 py-1 rounded-full self-start sm:self-auto flex-shrink-0 border border-[#EF4444]/55 bg-[#EF4444]/20 text-[#F4F7FB]">
                    {h.num}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="hv-panel p-4 sm:p-6 space-y-2">
            <div className="flex items-center gap-1.5 text-[11px] font-mono font-semibold uppercase tracking-wider hv-ink">
              <ShieldAlert className="w-4 h-4 text-[#EF4444]" /> If Caught in a Slide
            </div>
            <ul className="list-disc list-inside text-xs hv-muted space-y-1.5 leading-relaxed">
              <li>Escape diagonally off the slab path toward ridges or sturdy trees if possible.</li>
              <li>Discard poles/skis; deploy airbag pack if equipped and stay near the surface.</li>
              <li>Cup one hand tightly over your mouth and nose to form an air pocket before snow sets.</li>
              <li>Companions must keep visual tracking, call rescue, and start beacon search immediately.</li>
            </ul>
          </div>
        </div>
      </div>

      <div className="hv-panel p-4 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/[0.08]">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.14em] hv-dim">
              <History className="w-3.5 h-3.5 text-[#3B82F6]" /> Audit Trail
            </span>
            <h3 className="font-display text-xl font-semibold hv-ink mt-0.5">
              Recent Risk Evaluations Log
            </h3>
          </div>
          <button
            type="button"
            onClick={loadHistory}
            className="hv-pill-dark inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>

        {history.length === 0 ? (
          <div className="hv-card rounded-2xl p-6 text-center text-xs hv-muted">
            <BookOpen className="w-5 h-5 mx-auto mb-1 opacity-60" />
            No logged evaluations yet. Visit the Risk Map to record live evaluations.
          </div>
        ) : (
          <div className="hv-scroll-x rounded-2xl border border-white/[0.10] bg-[#05070B]/55">
            <table className="w-full min-w-[600px] text-left text-xs">
              <thead className="text-[10px] font-mono uppercase font-semibold tracking-wider hv-dim border-b border-white/[0.08] whitespace-nowrap">
                <tr>
                  <th className="py-2.5 px-3">Timestamp</th>
                  <th className="py-2.5 px-3">Sector / Pin</th>
                  <th className="py-2.5 px-3">EAWS / Score</th>
                  <th className="py-2.5 px-3">Flood</th>
                  <th className="py-2.5 px-3">Snow / Rain / Temp</th>
                  <th className="py-2.5 px-3">Source</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06] font-mono">
                {history.map((h) => {
                  const meta = getEawsMeta(h.avalancheRisk?.eawsLevel ?? 1);
                  return (
                    <tr key={h.id} className="hover:bg-white/[0.035]">
                      <td className="py-2 px-3 text-[11px] hv-dim whitespace-nowrap">
                        {String(h.timestamp || '').replace('T', ' ').slice(0, 19)}
                      </td>
                      <td className="py-2 px-3 font-sans font-medium hv-ink">{h.villageName}</td>
                      <td className="py-2 px-3 whitespace-nowrap">
                        <span
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold text-white"
                          style={{ backgroundColor: meta.color }}
                        >
                          L{meta.level} · {Number(h.avalancheRisk?.score ?? 0).toFixed(1)}
                        </span>
                      </td>
                      <td className="py-2 px-3 hv-ink">{Number(h.floodRisk?.score ?? 0).toFixed(0)}</td>
                      <td className="py-2 px-3 text-[11px] hv-muted">
                        {h.weather?.snowDepthCm ?? 0}cm / {h.weather?.rain24hMm ?? 0}mm / {h.weather?.tempMeanC ?? 0}°C
                      </td>
                      <td className="py-2 px-3 text-[10px] hv-dim">{h.source}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
