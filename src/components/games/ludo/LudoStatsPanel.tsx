import React, { useEffect, useState } from 'react';
import { subscribeLudoStats, type LudoStats } from './ludoStatsStore';

export function LudoStatsPanel({ uid }: { uid?: string }) {
  const [result, setResult] = useState<{ uid: string; stats?: LudoStats; failed?: boolean } | null>(null);
  useEffect(() => {
    if (!uid) return;
    return subscribeLudoStats(uid, stats => setResult({ uid, stats }),
      () => setResult({ uid, failed: true }));
  }, [uid]);

  if (!uid) return <p className="mt-3 text-xs text-sky-200">Sign in to save Ludo stats.</p>;
  if (result?.uid !== uid) return <p className="mt-3 text-xs text-sky-200">Loading match stats…</p>;
  if (result.failed || !result.stats) return <p className="mt-3 text-xs text-amber-200">Match stats unavailable. Please try again.</p>;

  const stats = result.stats;
  const winRate = stats.total ? Math.round(stats.win / stats.total * 100) : 0;
  return (
    <>
      <div className="mt-3 grid grid-cols-3 gap-2">
        {[
          ['Played', stats.total, 'text-white'],
          ['Won', stats.win, 'text-lime-300'],
          ['Lost', stats.lose, 'text-rose-300'],
        ].map(([label, value, color]) => (
          <div key={label} className="rounded-xl bg-black/35 border border-indigo-300/30 py-2 px-1 text-center">
            <div className="text-[10px] font-bold uppercase text-indigo-200">{label}</div>
            <div className={'text-xl font-black tabular-nums ' + color}>{value}</div>
          </div>
        ))}
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2 text-center">
        <div className="rounded-lg bg-black/30 p-2"><div className="text-[10px] text-indigo-200">Total score</div><div className="text-sm font-black text-amber-300 tabular-nums">{stats.score}</div></div>
        <div className="rounded-lg bg-black/30 p-2"><div className="text-[10px] text-indigo-200">Best score</div><div className="text-sm font-black text-amber-300 tabular-nums">{stats.best}</div></div>
      </div>
      <div className="mt-3 rounded-xl bg-black/30 border border-indigo-400/20 p-2.5">
        <div className="flex justify-between text-[11px] font-bold mb-1"><span className="text-indigo-200">Win Rate</span><span className="text-amber-300">{winRate}%</span></div>
        <div className="h-2 rounded-full bg-indigo-950 overflow-hidden"><div className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-lime-300" style={{ width: winRate + '%' }} /></div>
        <div className="mt-2 space-y-1 text-[10px] text-indigo-200">
          <div>Online: {stats.online.total} played · {stats.online.win} W · {stats.online.lose} L</div>
          <div>Bot: {stats.practice.total} played · {stats.practice.win} W · {stats.practice.lose} L</div>
        </div>
      </div>
    </>
  );
}
