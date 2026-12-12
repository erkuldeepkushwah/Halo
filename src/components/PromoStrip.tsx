import React, { useState } from 'react';
import { Banknote, Gift, Trophy } from 'lucide-react';
import { ModalType, PlayerState } from '../types/app';
import { soundFX } from '../utils/sound';

interface PromoStripProps {
  player: PlayerState;
  onOpenModal: (modal: ModalType) => void;
}

export const PromoStrip: React.FC<PromoStripProps> = ({ player, onOpenModal }) => {
  const [moreOpen, setMoreOpen] = useState(false);

  const activeCardEntries = Object.values(player.activeDailyCards || {}).filter(Boolean);
  const needsWeekRewardAction =
    activeCardEntries.length === 0 || activeCardEntries.some((c) => c && !c.claimedToday);

  const items: Array<{
    id: ModalType;
    label: string;
    sprite: string;
    redDot?: boolean;
    badgeText?: string;
  }> = [
    {
      id: 'free_gift',
      label: 'Free Gift',
      sprite: '/assets/sprites/promo_free_gift.png',
    },
    {
      id: 'scratch_card',
      label: 'Scratch Card',
      sprite: '/assets/sprites/promo_scratch.png',
    },
    {
      id: 'daily_bonus',
      label: 'Week Reward',
      sprite: '/assets/sprites/promo_week.png',
      redDot: needsWeekRewardAction,
    },
    {
      id: 'bonus_pot',
      label: 'Bonus',
      sprite: '/assets/sprites/promo_bonus.png',
      badgeText: `₹${player.bonusPotAvailable.toFixed(2)}`,
    },
    {
      id: 'vip',
      label: 'VIP',
      sprite: '/assets/sprites/promo_vip.png',
    },
    {
      id: 'more',
      label: 'More',
      sprite: '/assets/sprites/promo_more.png',
      redDot: true,
    },
  ];

  const openFromDrawer = (modal: ModalType) => {
    soundFX.playClick();
    setMoreOpen(false);
    onOpenModal(modal);
  };

  return (
    <>
      <nav
        aria-label="Promotions and rewards"
        className="relative z-30 shrink-0 grid grid-cols-6 gap-1 sm:gap-2.5 px-2 sm:px-4 pt-1 pb-1.5 select-none"
      >
        {items.map((item) => (
          <button
            key={item.label}
            type="button"
            onClick={() => {
              soundFX.playClick();
              if (item.id === 'more') {
                setMoreOpen((v) => !v);
              } else {
                setMoreOpen(false);
                onOpenModal(item.id);
              }
            }}
            className="relative flex flex-col items-center justify-start group cursor-pointer active:scale-92 transition-transform focus-visible:outline-2 focus-visible:outline-amber-300 rounded-xl py-0.5 px-0.5 min-w-0"
          >
            <div
              className={`relative w-[46px] h-[46px] sm:w-[54px] sm:h-[54px] md:w-[58px] md:h-[58px] aspect-square shrink-0 rounded-full p-[2px] bg-gradient-to-b from-[#0b4731]/75 to-[#06291c]/90 border shadow-[0_4px_8px_rgba(0,0,0,0.4)] flex items-center justify-center overflow-visible ${
                item.id === 'more' && moreOpen
                  ? 'border-amber-300 ring-2 ring-amber-300/60'
                  : 'border-emerald-300/25'
              }`}
            >
              <div className="w-full h-full rounded-full overflow-hidden">
                <img
                  src={item.sprite}
                  alt={item.label}
                  referrerPolicy="no-referrer"
                  className="w-full h-full rounded-full object-cover object-center group-hover:scale-105 transition-transform block"
                />
              </div>

              {/* Bottom-centered orange ₹0.25 badge on Bonus Pot so it never collides with adjacent icons */}
              {item.badgeText && (
                <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 z-10 px-1.5 py-[1px] rounded-full bg-gradient-to-b from-[#ff9824] to-[#d95300] border border-amber-200/90 text-[8.5px] sm:text-[9.5px] font-black text-white shadow-[0_2px_4px_rgba(0,0,0,0.55)] tabular-nums leading-none whitespace-nowrap">
                  {item.badgeText}
                </span>
              )}

              {/* Pulsing red notification dot anchored cleanly on top-right edge */}
              {item.redDot && (
                <span className="notif-ring absolute top-0 right-0 z-10 w-2.5 h-2.5 rounded-full bg-red-500 border border-white/95 shadow" />
              )}
            </div>

            <span className="promo-label-shadow mt-1.5 text-[9.5px] sm:text-[10.5px] font-extrabold text-white leading-[1.15] text-center tracking-tight w-full break-words">
              {item.label}
            </span>
          </button>
        ))}

        {/* Vertical Right-Side More Drawer */}
        {moreOpen && (
          <>
            <div
              className="fixed inset-0 z-20"
              onClick={() => setMoreOpen(false)}
              aria-hidden="true"
            />
            <div className="absolute right-2 sm:right-3 top-[100%] mt-0.5 z-40 w-[78px] sm:w-[84px] rounded-b-2xl rounded-t-xl bg-[#0b3326]/95 backdrop-blur-md border border-emerald-200/25 py-2.5 px-1.5 flex flex-col items-center gap-3 shadow-[0_14px_34px_rgba(0,0,0,0.7)]">
              {/* 1. GET ₹10000 (Tiger King Ranking) */}
              <button
                type="button"
                onClick={() => openFromDrawer('tiger_king')}
                className="flex flex-col items-center w-full active:scale-90 transition cursor-pointer"
              >
                <div className="w-[44px] h-[44px] aspect-square shrink-0 rounded-full p-[2px] bg-amber-300/35 border border-amber-300/65 shadow overflow-hidden">
                  <img
                    src="/assets/sprites/events/more_tiger.jpg"
                    alt="GET ₹10000"
                    referrerPolicy="no-referrer"
                    className="w-full h-full rounded-full object-cover object-center block"
                  />
                </div>
                <span className="promo-label-shadow mt-1 text-[8.5px] sm:text-[9px] font-black text-[#ffe466] leading-tight text-center whitespace-nowrap">
                  GET ₹10000
                </span>
              </button>

              {/* 2. Lucky Spin */}
              <button
                type="button"
                onClick={() => openFromDrawer('lucky_spin')}
                className="flex flex-col items-center w-full active:scale-90 transition cursor-pointer"
              >
                <div className="w-[44px] h-[44px] aspect-square shrink-0 rounded-full p-[2px] bg-purple-300/35 border border-purple-300/70 shadow overflow-hidden">
                  <img
                    src="/assets/sprites/events/more_spin.jpg"
                    alt="Lucky Spin"
                    referrerPolicy="no-referrer"
                    className="w-full h-full rounded-full object-cover object-center block"
                  />
                </div>
                <span className="promo-label-shadow mt-1 text-[9px] font-extrabold text-white leading-tight text-center whitespace-nowrap">
                  Lucky Spin
                </span>
              </button>

              {/* 3. Free Cash */}
              <button
                type="button"
                onClick={() => openFromDrawer('free_cash')}
                className="flex flex-col items-center w-full active:scale-90 transition cursor-pointer"
              >
                <div className="relative w-[44px] h-[44px] aspect-square shrink-0 rounded-full bg-gradient-to-b from-[#25c95b] via-[#139c3e] to-[#0a6b29] border border-lime-200/80 shadow flex items-center justify-center">
                  <Banknote className="w-5 h-5 text-[#fff176]" />
                  <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 px-1.5 py-[1px] rounded-full bg-pink-600 border border-pink-200/70 text-[7.5px] leading-none font-black text-white shadow">
                    ₹200
                  </span>
                </div>
                <span className="promo-label-shadow mt-1.5 text-[9px] font-extrabold text-white leading-tight text-center whitespace-nowrap">
                  Free Cash
                </span>
              </button>

              {/* 4. Ranking */}
              <button
                type="button"
                onClick={() => openFromDrawer('ranking')}
                className="flex flex-col items-center w-full active:scale-90 transition cursor-pointer"
              >
                <div className="w-[44px] h-[44px] aspect-square shrink-0 rounded-full bg-gradient-to-b from-[#9c32a8] via-[#6e1c7a] to-[#470f52] border border-amber-300/80 shadow flex items-center justify-center">
                  <Trophy className="w-5 h-5 text-[#ffe047]" />
                </div>
                <span className="promo-label-shadow mt-1 text-[9px] font-extrabold text-white leading-tight text-center whitespace-nowrap">
                  Ranking
                </span>
              </button>

              {/* 5. Gift Code */}
              <button
                type="button"
                onClick={() => openFromDrawer('gift_code')}
                className="flex flex-col items-center w-full active:scale-90 transition cursor-pointer"
              >
                <div className="w-[44px] h-[44px] aspect-square shrink-0 rounded-full bg-gradient-to-b from-[#e6392e] via-[#b81d14] to-[#7a0e09] border border-amber-200/80 shadow flex items-center justify-center">
                  <Gift className="w-5 h-5 text-[#ffdf61]" />
                </div>
                <span className="promo-label-shadow mt-1 text-[9px] font-extrabold text-white leading-tight text-center whitespace-nowrap">
                  Gift Code
                </span>
              </button>
            </div>
          </>
        )}
      </nav>
    </>
  );
};
