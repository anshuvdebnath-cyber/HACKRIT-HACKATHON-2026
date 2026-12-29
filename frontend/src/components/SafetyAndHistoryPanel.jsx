import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  PhoneCall,
  CheckSquare,
  History,
  Compass,
  ShieldAlert,
  RefreshCw,
} from 'lucide-react';
import { fetchHistory, getEawsMeta } from '../services/riskService';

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

const DECISION_RULES = [
  { lvl: 1, action: 'Low: Generally safe conditions. Maintain standard winter awareness on extreme terrain.' },
  { lvl: 2, action: 'Moderate: Careful route-finding on steep (30°–45°) wind-loaded or sun-warmed slopes.' },
  { lvl: 3, action: 'Considerable: Dangerous conditions. Avoid steep leeward slopes & heavy storm loading.' },
  { lvl: 4, action: 'High: Stay off all avalanche terrain and runout zones. Natural releases likely.' },
  { lvl: 5, action: 'Very High: Suspend travel across exposed highways/villages; follow official evacuations.' },
];

export default function SafetyAndHistoryPanel() {
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadHistory = () => {
    setLoading(true);
    fetchHistory(null, 40)
      .then((rows) => setHistory(rows))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    let active = true;
    fetchHistory(null, 40)
      .then((rows) => { if (active) setHistory(rows); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  return (
    <div className="space-y-5">
      {/* Field Safety Guide */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-earth-50 rounded-2xl p-5 border border-earth-200 shadow-sm space-y-4">
          <div className="border-b border-earth-200 pb-3">
            <span className="text-xs font-bold uppercase tracking-wider text-terracotta-700 font-heading inline-flex items-center gap-1.5">
              <CheckSquare className="w-3.5 h-3.5" /> Field Preparedness
            </span>
            <h2 className="font-heading text-xl font-bold text-earth-900 mt-0.5">
              Himalayan Backcountry & Village Safety Checklist
            </h2>
          </div>

          <div className="space-y-2">
            {CHECKLIST.map((c, idx) => (
              <div
                key={idx}
                className="bg-white p-3 rounded-xl border border-earth-200/80 flex items-start justify-between gap-3 text-xs"
              >
                <div className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-moss-100 text-moss-800 border border-moss-300 font-mono text-[10px] font-bold flex items-center justify-center flex-shrink-0 mt-0.5">
                    {idx + 1}
                  </span>
                  <span className="text-earth-800 leading-relaxed font-medium">{c.item}</span>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-earth-100 text-earth-700 font-semibold text-[10px] flex-shrink-0">
                  {c.tag}
                </span>
              </div>
            ))}
          </div>

          <div className="bg-white rounded-xl border border-earth-200 p-4 space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-earth-800 font-heading">
              <Compass className="w-3.5 h-3.5 text-terracotta-600" />
              EAWS Travel Decision Matrix
            </div>
            <div className="space-y-1.5">
              {DECISION_RULES.map((r) => {
                const meta = getEawsMeta(r.lvl);
                return (
                  <div key={r.lvl} className="flex items-start gap-2.5 text-xs">
                    <span
                      className="w-5 h-5 rounded-full text-[10px] font-mono font-bold text-white flex items-center justify-center flex-shrink-0 mt-0.5"
                      style={{ backgroundColor: meta.color }}
                    >
                      {r.lvl}
                    </span>
                    <span className="text-earth-800 leading-snug">{r.action}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Emergency Helplines & Survival */}
        <div className="lg:col-span-5 space-y-5">
          <div className="bg-earth-50 rounded-2xl p-5 border border-earth-200 shadow-sm space-y-3">
            <div className="border-b border-earth-200 pb-3">
              <span className="text-xs font-bold uppercase tracking-wider text-clay-700 font-heading inline-flex items-center gap-1.5">
                <PhoneCall className="w-3.5 h-3.5" /> Emergency Response
              </span>
              <h3 className="font-heading text-lg font-bold text-earth-900 mt-0.5">
                Indian Himalayan Helplines
              </h3>
            </div>
            <div className="space-y-2">
              {HELPLINES.map((h) => (
                <div key={h.org} className="bg-white p-3 rounded-xl border border-earth-200 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-earth-900 font-heading">{h.org}</div>
                    <div className="text-[11px] text-earth-600">{h.note}</div>
                  </div>
                  <span className="font-mono font-extrabold text-sm text-clay-700 bg-clay-50 px-2.5 py-1 rounded-lg border border-clay-200 flex-shrink-0">
                    {h.num}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-clay-50/80 rounded-2xl p-5 border border-clay-200 space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-clay-900 font-heading">
              <ShieldAlert className="w-4 h-4 text-clay-700" />
              If Caught in a Slide
            </div>
            <ul className="list-disc list-inside text-xs text-clay-950 space-y-1 leading-relaxed">
              <li>Escape diagonally off the slab path toward ridges or sturdy trees if possible.</li>
              <li>Discard poles/skis; deploy airbag pack if equipped and fight to stay near the surface.</li>
              <li>Cup one hand tightly over your mouth/nose to create a breathing air pocket before snow sets.</li>
              <li>Companions must maintain visual tracking, call rescue, and perform immediate beacon search (first 15 min critical).</li>
            </ul>
          </div>
        </div>
      </div>

      {/* Live Evaluation Audit Log */}
      <div className="bg-earth-50 rounded-2xl p-5 border border-earth-200 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-earth-200 pb-3">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-terracotta-700 font-heading inline-flex items-center gap-1.5">
              <History className="w-3.5 h-3.5" /> Persistent Audit Trail
            </span>
            <h3 className="font-heading text-lg font-bold text-earth-900 mt-0.5">
              Recent Risk Evaluations Log
            </h3>
          </div>
          <button
            onClick={loadHistory}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-earth-100 border border-earth-300 text-xs font-semibold text-earth-800 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh Log
          </button>
        </div>

        {history.length === 0 ? (
          <div className="bg-white rounded-xl border border-dashed border-earth-300 p-6 text-center text-xs text-earth-600">
            <BookOpen className="w-5 h-5 mx-auto mb-1 text-earth-400" />
            No logged evaluations yet. Open the Risk Map or click a coordinate to record evaluations.
          </div>
        ) : (
          <div className="overflow-x-auto bg-white rounded-xl border border-earth-200">
            <table className="w-full text-left text-xs text-earth-800">
              <thead className="bg-earth-100/90 text-[10px] uppercase font-bold tracking-wider text-earth-700 border-b border-earth-200">
                <tr>
                  <th className="py-2.5 px-3">Timestamp</th>
                  <th className="py-2.5 px-3">Sector / Pin</th>
                  <th className="py-2.5 px-3">EAWS / Score</th>
                  <th className="py-2.5 px-3">Flood</th>
                  <th className="py-2.5 px-3">Snow / Rain / Temp</th>
                  <th className="py-2.5 px-3">Source</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-earth-100 font-mono">
                {history.map((h) => {
                  const meta = getEawsMeta(h.avalancheRisk?.eawsLevel ?? 1);
                  return (
                    <tr key={h.id} className="hover:bg-earth-50/60">
                      <td className="py-2 px-3 text-[11px] text-earth-600 whitespace-nowrap">
                        {String(h.timestamp || '').replace('T', ' ').slice(0, 19)}
                      </td>
                      <td className="py-2 px-3 font-sans font-semibold text-earth-900">
                        {h.villageName}
                      </td>
                      <td className="py-2 px-3 whitespace-nowrap">
                        <span
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold text-white"
                          style={{ backgroundColor: meta.color }}
                        >
                          L{meta.level} · {Number(h.avalancheRisk?.score ?? 0).toFixed(1)}
                        </span>
                      </td>
                      <td className="py-2 px-3">{Number(h.floodRisk?.score ?? 0).toFixed(0)}</td>
                      <td className="py-2 px-3 text-[11px]">
                        {h.weather?.snowDepthCm ?? 0}cm / {h.weather?.rain24hMm ?? 0}mm / {h.weather?.tempMeanC ?? 0}°C
                      </td>
                      <td className="py-2 px-3 text-[10px] text-earth-600">{h.source}</td>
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
