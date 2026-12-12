import React, { useState } from 'react';
import { ChevronRight, Info, X } from 'lucide-react';
import { VIP_TIERS } from '../../data/lobbyData';
import { PlayerState } from '../../types/app';
import { soundFX } from '../../utils/sound';

interface VipModalProps {
  player: PlayerState;
  onClose: () => void;
  onOpenAddCash: () => void;
  onClaimVipDay: (day: number, reward: number) => void;
  onClaimCashback: () => void;
}

export const VipModal: React.FC<VipModalProps> = ({
  player,
  onClose,
  onOpenAddCash,
  onClaimVipDay,
  onClaimCashback,
}) => {
  const [viewingTierIdx, setViewingTierIdx] = useState(
    Math.min(VIP_TIERS.length - 1, Math.max(0, player.vipLevel))
  );
  const [showInfo, setShowInfo] = useState(false);

  const tier = VIP_TIERS[viewingTierIdx];
  const nextRequired = tier.required;
  const progressPct = Math.min(100, (player.totalRecharged / nextRequired) * 100);
  const days = Array.from({ length: 15 }, (_, i) => i + 1);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-[2px] p-3"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-[368px] select-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Golden VIP Emblem Banner at Top */}
        <div className="relative z-20 -mb-4 flex items-center justify-center pointer-events-none">
          <div className="relative px-8 py-1">
            <div className="font-arcade text-[42px] leading-none italic tracking-wider bg-gradient-to-b from-[#fffbd1] via-[#ffd336] to-[#d97400] bg-clip-text text-transparent drop-shadow-[0_3px_0_#7c1306]">
              VIP
            </div>
            <span className="absolute left-2 top-3 w-2.5 h-2.5 rounded-full bg-amber-300 shadow-[0_0_8px_#ffd700]" />
            <span className="absolute right-2 top-4 w-3 h-3 rounded-full bg-amber-300 shadow-[0_0_8px_#ffd700]" />
          </div>
        </div>

        {/* Close Button */}
        <button
          type="button"
          onClick={() => {
            soundFX.playClick();
            onClose();
          }}
          aria-label="Close VIP modal"
          className="absolute right-1 top-3 z-30 w-8 h-8 rounded-full bg-gradient-to-b from-[#ffe27a] to-[#c77508] border-2 border-[#fff4bf] text-[#5e2200] flex items-center justify-center shadow-lg active:scale-90 transition cursor-pointer"
        >
          <X className="w-5 h-5 stroke-[3]" />
        </button>

        {/* Main Ornate Crimson VIP Panel */}
        <div className="relative z-10 rounded-lg border-[2px] border-[#e6a944] bg-gradient-to-b from-[#8f1c23] via-[#6d1018] to-[#540910] p-2.5 pt-4 shadow-[0_16px_38px_rgba(0,0,0,0.8)]">
          {/* Top Status Row */}
          <div className="flex items-center gap-2 mb-2.5">
            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                setShowInfo((v) => !v);
              }}
              aria-label="VIP benefits info"
              className="w-6 h-6 rounded-full bg-[#f4c392] text-[#6d1018] flex items-center justify-center shrink-0 cursor-pointer"
            >
              <Info className="w-4 h-4 stroke-[2.5]" />
            </button>

            {/* VIP Crown + Clean Level Pill */}
            <div className="relative w-12 shrink-0 flex flex-col items-center justify-center">
              <div className="w-11 aspect-[138/92] rounded-t-md overflow-hidden flex items-center justify-center">
                <img
                  src="/assets/sprites/modal_vip_crown.png"
                  alt={`VIP ${player.vipLevel}`}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-top block"
                />
              </div>
              <span className="-mt-1 px-1.5 py-[1px] rounded-full bg-[#3d080d] border border-amber-300/80 text-[9.5px] leading-none font-black text-amber-200 drop-shadow-[0_1px_1px_#200306] tabular-nums">
                VIP{player.vipLevel}
              </span>
            </div>

            {/* Progress Bar */}
            <div className="flex-1 min-w-0">
              <div className="relative h-4 rounded-full bg-[#36070b] border border-[#e39b48]/70 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#ff9800] to-[#ffe65c] transition-all duration-300"
                  style={{ width: `${progressPct}%` }}
                />
                <span className="absolute inset-0 flex items-center justify-center text-[10px] font-bold text-white tabular-nums">
                  {player.totalRecharged}/{nextRequired}
                </span>
              </div>
              <div className="mt-0.5 text-[9.5px] text-[#f19797] font-semibold truncate">
                Recharge ₹{Math.max(0, nextRequired - player.totalRecharged)} to upgrade to VIP{tier.level}
              </div>
            </div>

            {/* Gold Upgrade Button */}
            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                onOpenAddCash();
              }}
              className="btn-gold-pill-3d px-3 py-1.5 rounded-full text-[13px] font-extrabold text-[#4a1c00] whitespace-nowrap shrink-0 active:scale-95 transition cursor-pointer"
            >
              Upgrade
            </button>
          </div>

          {showInfo && (
            <div className="mb-2 rounded bg-black/45 border border-amber-300/35 px-2.5 py-2 text-[11px] text-amber-100">
              Add virtual cash to climb VIP1–VIP6. Higher VIP tiers unlock bigger daily coin rewards and permanent loss-back vault returns!
            </div>
          )}

          {/* Dark Banner: VIP Daily Reward */}
          <div className="bg-gradient-to-r from-[#2c120b] via-[#1c0c07] to-[#2c120b] border-y border-[#c78b36]/70 py-1 text-center mb-2">
            <span className="text-[14px] font-extrabold text-[#ffdf75] tracking-wide">
              VIP{tier.level} Daily Reward
            </span>
          </div>

          {/* 5-Column Scrollable Day Grid */}
          <div className="modal-scroll grid grid-cols-5 gap-1.5 max-h-[196px] overflow-y-auto pr-1 pb-1">
            {days.map((day) => {
              const claimed = player.vipClaimedDays.includes(day);
              const unlocked = player.vipLevel >= tier.level;
              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => {
                    if (claimed) return;
                    if (!unlocked) {
                      soundFX.playClick();
                      onOpenAddCash();
                      return;
                    }
                    soundFX.playCoin();
                    onClaimVipDay(day, tier.dailyReward);
                  }}
                  className={`relative rounded-[4px] overflow-hidden border flex flex-col items-center transition active:scale-95 cursor-pointer ${
                    claimed
                      ? 'bg-[#6b5a3c] border-emerald-400/70 opacity-75'
                      : 'bg-gradient-to-b from-[#d8b77e] via-[#c79d5a] to-[#a97936] border-[#ffe3a3]/60 hover:brightness-105'
                  }`}
                >
                  <div className="w-full py-0.5 text-center text-[10px] font-bold text-[#3f1c05]">
                    DAY{day}
                  </div>
                  <div className="px-1.5 py-1 flex items-center justify-center">
                    <img
                      src="/assets/sprites/modal_vip_coins.png"
                      alt={`Day ${day} coins`}
                      referrerPolicy="no-referrer"
                      className="w-10 aspect-[142/104] object-contain block"
                    />
                  </div>
                  <div className="w-full py-0.5 bg-gradient-to-b from-[#ffde59] to-[#f2a81d] text-center text-[12px] font-black text-[#8f1805] tabular-nums">
                    {claimed ? '✓' : `₹${tier.dailyReward}`}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Bottom Cashback Vault Panel */}
          <div className="relative mt-2.5 rounded-md border border-[#d67a5c]/50 bg-gradient-to-r from-[#570d16] via-[#6b1520] to-[#520a13] p-2.5 flex items-center gap-3">
            {/* Left Vault Image */}
            <div className="relative w-[108px] shrink-0 rounded overflow-hidden border border-amber-400/35 bg-[#29090c]">
              <img
                src="/assets/sprites/modal_vip_vault.png"
                alt="VIP Cashback Vault"
                referrerPolicy="no-referrer"
                className="w-full aspect-[336/245] object-contain bg-[#29090c] block"
              />
              <div className="bg-black/80 py-0.5 text-center leading-tight">
                <div className="text-[10px] font-bold text-white">git it tomorrow</div>
                <div className="text-[11px] font-extrabold text-amber-300 tabular-nums">
                  ₹{player.vipCashbackAvailable.toFixed(0)}
                </div>
              </div>
            </div>

            {/* Right Description & Green GET Button */}
            <div className="flex-1 flex flex-col items-center text-center">
              <p className="text-[11px] font-bold text-[#e68a8a] leading-snug mb-2.5">
                Upgrade to VIP4,you can get lose back by playing cash game permanently.
              </p>
              <button
                type="button"
                onClick={() => {
                  soundFX.playCoin();
                  onClaimCashback();
                }}
                className="btn-green-pill-3d px-6 py-1.5 rounded-full text-[15px] font-black text-white tracking-wide active:scale-95 transition cursor-pointer tabular-nums"
              >
                GET ₹{player.vipCashbackAvailable.toFixed(0)}
              </button>
            </div>

            {/* Right Gold Chevron to cycle VIP1-VIP6 */}
            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                setViewingTierIdx((i) => (i + 1) % VIP_TIERS.length);
              }}
              aria-label="View next VIP tier"
              className="absolute -right-3 top-1/2 -translate-y-1/2 w-7 h-10 flex items-center justify-center text-[#ffe159] drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)] hover:scale-110 active:scale-95 transition cursor-pointer"
            >
              <ChevronRight className="w-8 h-8 stroke-[3.5]" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
