import React from 'react';
import { Lock, Volume2 } from 'lucide-react';
import { TICKER_ANNOUNCEMENTS } from '../data/lobbyData';
import { ModalType, PlayerState } from '../types/app';
import { soundFX } from '../utils/sound';

interface TopBarProps {
  player: PlayerState;
  onOpenModal: (modal: ModalType) => void;
  vipToast: { name: string; vip: number; text: string } | null;
}

export const TopBar: React.FC<TopBarProps> = ({ player, onOpenModal, vipToast }) => {
  const handlePress = (modal: ModalType) => {
    soundFX.playClick();
    onOpenModal(modal);
  };

  return (
    <header className="relative z-[35] shrink-0 select-none">
      {/* Main dark-emerald top header strip */}
      <div className="flex items-center justify-between gap-2 bg-gradient-to-b from-[#0b4b34]/95 via-[#0f5e42]/90 to-[#0d5239]/80 px-3 sm:px-5 pt-2.5 pb-2.5 shadow-[0_3px_12px_rgba(0,0,0,0.35)] border-b border-emerald-400/15">
        {/* Left: Clickable Avatar + Player Pill -> Opens "My" Profile Page */}
        <button
          type="button"
          onClick={() => handlePress('profile')}
          aria-label="Open My Profile"
          className="relative flex items-center text-left rounded-full min-w-0 flex-1 max-w-[184px] sm:max-w-[230px] md:max-w-[260px] active:scale-[0.98] transition cursor-pointer select-none"
        >
          {/* Silver ornate avatar frame */}
          <div className="relative z-10 w-[46px] h-[46px] sm:w-[52px] sm:h-[52px] aspect-square shrink-0 rounded-full p-[2.5px] bg-gradient-to-b from-slate-100 via-slate-300 to-slate-500 shadow-[0_3px_8px_rgba(0,0,0,0.55)] ring-1 ring-white/50">
            <img
              src={player.avatarUrl || '/assets/sprites/avatar.png'}
              alt={player.playerName}
              loading="eager"
              decoding="async"
              fetchPriority="high"
              referrerPolicy="no-referrer"
              className="w-full h-full rounded-full object-cover object-center bg-emerald-950 block"
            />
            {/* VIP Level badge centered cleanly at bottom rim of avatar */}
            <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 min-w-[20px] h-[16px] px-1.5 rounded-full bg-gradient-to-b from-slate-100 via-slate-300 to-slate-500 border border-white/90 text-[9.5px] leading-none font-extrabold text-slate-900 flex items-center justify-center shadow tabular-nums">
              {player.vipLevel}
            </span>
          </div>

          {/* Dark translucent info pill */}
          <div className="-ml-4 pl-6 pr-3 py-1.5 rounded-r-full bg-black/45 border border-emerald-300/15 shadow-inner min-w-0 flex-1">
            <div className="text-[11.5px] sm:text-[12.5px] font-semibold text-white/95 leading-tight truncate tracking-tight">
              {player.playerName}
            </div>
            <div className="mt-0.5 flex items-center gap-1 min-w-0">
              <span className="inline-flex items-center justify-center w-[15px] h-[15px] rounded-full bg-gradient-to-b from-yellow-200 via-amber-400 to-amber-600 border border-amber-200 text-[9px] font-black text-amber-950 shadow-sm shrink-0 leading-none">
                ₹
              </span>
              <span className="text-[12.5px] sm:text-[13.5px] font-extrabold text-[#ffd541] leading-none tabular-nums tracking-tight truncate drop-shadow-[0_1px_1px_rgba(0,0,0,0.85)]">
                {player.balance.toFixed(2)}
              </span>
            </div>
          </div>
        </button>

        {/* Right: Matched-height WITHDRAW + ADD CASH */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => handlePress('withdraw')}
            className="btn-withdraw-3d h-[36px] sm:h-[38px] px-2.5 sm:px-3.5 rounded-[8px] flex items-center justify-center text-[#0c4a04] text-[11.5px] sm:text-[12.5px] font-black leading-none tracking-tight whitespace-nowrap active:translate-y-[1px] active:scale-[0.97] transition-transform cursor-pointer"
          >
            WITHDRAW
          </button>
          <button
            type="button"
            disabled
            aria-label="Add Cash locked"
            title="Adding balance is disabled"
            className="btn-addcash-3d h-[36px] sm:h-[38px] px-2.5 sm:px-3.5 rounded-[8px] flex items-center justify-center gap-1 text-[#8a3200] text-[11.5px] sm:text-[12.5px] font-black leading-none tracking-tight whitespace-nowrap opacity-60 grayscale cursor-not-allowed"
          >
            <Lock size={12} aria-hidden="true" /> ADD CASH
          </button>
        </div>
      </div>

      {/* Scrolling Live Winner Ticker Strip */}
      <div className="px-3 sm:px-6 pt-1.5 pb-1">
        <div className="relative h-[24px] rounded-full bg-black/55 border border-emerald-400/15 flex items-center overflow-hidden px-2.5">
          <div className="relative z-10 flex items-center pr-2 bg-gradient-to-r from-[#061d14] via-[#061d14] to-transparent">
            <Volume2 className="w-3.5 h-3.5 text-sky-300 shrink-0" strokeWidth={2.5} />
          </div>
          <div className="overflow-hidden flex-1 min-w-0">
            <div className="animate-marquee text-[11px] font-semibold tracking-tight">
              {[...TICKER_ANNOUNCEMENTS, ...TICKER_ANNOUNCEMENTS].map((item, idx) => (
                <span key={idx} className="inline-flex items-center mr-10">
                  <span className="text-[#8ae3ff] font-bold">{item.vip}</span>
                  <span className="mx-1 text-white/90">Won</span>
                  <span className="text-[#ffd23f] font-extrabold tabular-nums">{item.amount}</span>
                  <span className="mx-1 text-white/90">in</span>
                  <span className="text-[#ff5947] font-bold">{item.game}</span>
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Live VIP Entry Toast positioned cleanly below the ticker strip */}
      {vipToast && (
        <div className="pointer-events-none absolute right-2.5 sm:right-4 top-[96px] sm:top-[102px] z-40 flex items-center gap-2 rounded-l-full rounded-r-lg bg-gradient-to-r from-[#5c1c12]/95 to-[#3d110a]/95 border border-amber-400/50 pl-1.5 pr-3 py-1 shadow-[0_4px_14px_rgba(0,0,0,0.55)] animate-fade-in">
          <div className="relative w-9 h-9 aspect-square rounded-full p-0.5 bg-gradient-to-b from-sky-200 via-purple-400 to-indigo-600 shrink-0">
            <img
              src="/assets/sprites/avatar.png"
              alt="VIP player"
              loading="eager"
              decoding="async"
              referrerPolicy="no-referrer"
              className="w-full h-full rounded-full object-cover object-center block"
            />
            <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 px-1 rounded-full bg-purple-700 border border-amber-300 text-[8px] leading-tight font-black text-amber-200 tabular-nums">
              {vipToast.vip}
            </span>
          </div>
          <div className="leading-tight">
            <div className="text-[10px] font-bold text-amber-200">
              VIP{vipToast.vip} {vipToast.name}
            </div>
            <div className="text-[10px] text-amber-300/95 font-medium">{vipToast.text}</div>
          </div>
        </div>
      )}
    </header>
  );
};
