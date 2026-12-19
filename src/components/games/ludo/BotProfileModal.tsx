import React from 'react';
import { X } from 'lucide-react';
import { getBotStats, type BotMode, type BotProfile } from './botProfiles';

export function BotProfileModal({ profile, mode, score, onClose }: {
  profile: BotProfile;
  mode: BotMode;
  score: number;
  onClose: () => void;
}) {
  const stats = getBotStats(profile, mode);
  return (
    <div className="absolute inset-0 z-[60] bg-black/75 flex items-center justify-center p-4" onClick={onClose}>
      <div role="dialog" aria-label={profile.name + ' bot profile'} className="w-full max-w-[336px] rounded-2xl bg-gradient-to-b from-[#1e2d8f] via-[#15206b] to-[#0b1240] border-2 border-sky-400/70 p-4 text-white shadow-xl" onClick={event => event.stopPropagation()}>
        <div className="flex items-center justify-between mb-3">
          <span className="text-xs font-black uppercase tracking-wider text-sky-200">Player Profile</span>
          <button type="button" className="w-8 h-8 rounded-full bg-white/15 flex items-center justify-center" aria-label="Close profile" onClick={onClose}><X className="w-5 h-5" /></button>
        </div>
        <div className="flex items-center gap-3 pb-3 border-b border-indigo-400/40">
          <img src={profile.avatarUrl} alt={profile.name} className="w-16 h-16 rounded-full object-cover border-2 border-amber-300" />
          <div className="min-w-0 flex-1">
            <div className="font-black text-lg truncate">{profile.name}</div>
            <div className="text-xs text-sky-200">Bot · simulated profile</div>
            <div className="mt-1 text-xs font-bold text-amber-300">VIP {profile.vipLevel} · Score {score}</div>
          </div>
        </div>
        <div className="my-3 rounded-xl bg-black/35 p-2.5 flex justify-between items-center">
          <span className="text-xs font-bold text-sky-200">Demo balance</span>
          <span className="font-black text-amber-300">₹{stats.balance.toLocaleString('en-IN')}</span>
        </div>
        <div className="text-[11px] font-bold text-indigo-200 mb-2">{mode}</div>
        <div className="grid grid-cols-3 gap-2 text-center">
          {[
            ['Played', stats.total, 'text-white'], ['Won', stats.win, 'text-lime-300'], ['Lost', stats.lose, 'text-rose-300']
          ].map(([label, value, color]) => (
            <div key={label} className="rounded-xl bg-black/30 border border-indigo-300/30 p-2">
              <div className="text-[10px] font-bold text-sky-200">{label}</div>
              <div className={`text-lg font-black tabular-nums ${color}`}>{value}</div>
            </div>
          ))}
        </div>
        <div className="mt-3 rounded-xl bg-black/30 p-2.5">
          <div className="flex justify-between text-xs font-bold mb-1"><span>Win rate</span><span className="text-amber-300">{stats.winRate}%</span></div>
          <div className="h-2 rounded-full bg-indigo-950 overflow-hidden"><div className="h-full bg-gradient-to-r from-emerald-400 to-lime-300" style={{ width: `${stats.winRate}%` }} /></div>
        </div>
      </div>
    </div>
  );
}
