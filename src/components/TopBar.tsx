import React from 'react';
import { Volume2 } from 'lucide-react';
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
    <header className="relative z-20 shrink-0 select-none">
      {/* Main dark-emerald top header strip */}
      <div className="flex items-center justify-between gap-1.5 bg-gradient-to-b from-[#0b4b34]/95 via-[#0f5e42]/90 to-[#0d5239]/80 px-2.5 pt-2.5 pb-2 shadow-[0_3px_12px_rgba(0,0,0,0.35)] border-b border-emerald-400/15">
        {/* Left: Avatar + Player Pill */}
        <button
          type="button"
          onClick={() => handlePress('settings')}
          className="relative flex items-center text-left group focus-visible:outline-2 focus-visible:outline-amber-300 rounded-full min-w-0 flex-1 max-w-[192px]"
          aria-label="Open player profile and settings"
        >
          {/* Silver ornate avatar frame */}
          <div className="relative z-10 w-[52px] h-[52px] shrink-0 rounded-full p-[3px] bg-gradient-to-b from-slate-100 via-slate-300 to-slate-500 shadow-[0_3px_8px_rgba(0,0,0,0.55)] ring-1 ring-white/50 group-active:scale-95 transition-transform">
            <img
              src="/assets/sprites/avatar.png"
              alt={player.playerName}
              referrerPolicy="no-referrer"
              className="w-full h-full rounded-full object-cover bg-emerald-950"
            />
            {/* VIP Level badge at bottom center of avatar */}
            <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 min-w-[20px] h-[17px] px-1 rounded-full bg-gradient-to-b from-slate-200 via-slate-400 to-slate-600 border border-white/80 text-[10px] font-extrabold text-slate-900 flex items-center justify-center shadow">
              {player.vipLevel}
            </span>
          </div>

          {/* Dark translucent info pill */}
          <div className="-ml-4 pl-6 pr-3 py-1.5 rounded-r-full bg-black/45 border border-emerald-300/15 shadow-inner min-w-0 flex-1">
            <div className="text-[12px] font-semibold text-white/95 leading-tight truncate tracking-tight">
              {player.playerName}
            </div>
            <div className="mt-0.5 flex items-center gap-1">
              <span className="inline-flex items-center justify-center w-[15px] h-[15px] rounded-full bg-gradient-to-b from-yellow-200 via-amber-400 to-amber-600 border border-amber-200 text-[9px] font-black text-amber-950 shadow-sm shrink-0">
                ₹
              </span>
              <span className="text-[13px] font-extrabold text-[#ffd541] leading-none tabular-nums tracking-tight drop-shadow-[0_1px_1px_rgba(0,0,0,0.85)]">
                {player.balance.toFixed(2)}
              </span>
            </div>
          </div>
        </button>

        {/* Right: WITHDRAW + ADD CASH */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => handlePress('withdraw')}
            className="btn-withdraw-3d h-[36px] px-2.5 rounded-[7px] text-[#0c4a04] text-[12px] font-black tracking-tight whitespace-nowrap active:translate-y-[1px] active:scale-[0.97] transition-transform cursor-pointer"
          >
            WITHDRAW
          </button>
          <button
            type="button"
            onClick={() => handlePress('add_cash')}
            className="btn-addcash-3d h-[42px] px-2.5 rounded-[8px] text-[#8a3200] text-[13px] font-black tracking-tight whitespace-nowrap active:translate-y-[1px] active:scale-[0.97] transition-transform cursor-pointer"
          >
            ADD CASH
          </button>
        </div>
      </div>

      {/* Scrolling Live Winner Ticker Strip */}
      <div className="px-6 pt-1.5 pb-1">
        <div className="relative h-[22px] rounded-full bg-black/55 border border-emerald-400/15 flex items-center overflow-hidden px-2">
          <div className="relative z-10 flex items-center pr-2 bg-gradient-to-r from-[#061d14] via-[#061d14] to-transparent">
            <Volume2 className="w-3.5 h-3.5 text-sky-300 shrink-0" strokeWidth={2.5} />
          </div>
          <div className="overflow-hidden flex-1">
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

      {/* Live VIP Entry Toast matching Screenshot 6 */}
      {vipToast && (
        <div className="pointer-events-none absolute right-2 top-[62px] z-40 flex items-center gap-2 rounded-l-full rounded-r-md bg-gradient-to-r from-[#5c1c12]/95 to-[#3d110a]/95 border border-amber-400/50 pl-1.5 pr-3 py-1 shadow-[0_4px_14px_rgba(0,0,0,0.55)] animate-fade-in">
          <div className="relative w-9 h-9 rounded-full p-0.5 bg-gradient-to-b from-sky-200 via-purple-400 to-indigo-600 shrink-0">
            <img
              src="/assets/sprites/avatar.png"
              alt="VIP player"
              referrerPolicy="no-referrer"
              className="w-full h-full rounded-full object-cover"
            />
            <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 px-1 rounded-full bg-purple-700 border border-amber-300 text-[8px] font-black text-amber-200">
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
