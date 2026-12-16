import React, { useState } from 'react';
import { Banknote, Gift, Trophy } from 'lucide-react';
import { ModalType, PlayerState } from '../types/app';
import { preloadModalAssets } from '../utils/imagePreloader';
import { formatGullakAmount, getScratchCardStatus } from '../utils/rewardsLogic';
import { soundFX } from '../utils/sound';
import { PresenceOverlay } from './SmoothTransition';

interface PromoStripProps {
  player: PlayerState;
  onOpenModal: (modal: ModalType) => void;
}

export const PromoStrip: React.FC<PromoStripProps> = ({ player, onOpenModal }) => {
  const [moreOpen, setMoreOpen] = useState(false);

  const activeCardEntries = Object.values(player.activeDailyCards || {}).filter(Boolean);
  const needsWeekRewardAction =
    activeCardEntries.length === 0 || activeCardEntries.some((c) => c && !c.claimedToday);
  const scratchStatus = getScratchCardStatus(player);
  const totalBonusValue = player.gullakBalance || 0;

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
      redDot: true,
    },
    {
      id: 'scratch_card',
      label: 'Scratch Card',
      sprite: '/assets/sprites/promo_scratch.png',
      redDot: scratchStatus.canScratchToday,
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
      badgeText: `₹${formatGullakAmount(totalBonusValue)}`,
    },
    {
      id: 'vip',
      label: 'VIP',
      sprite: '/assets/sprites/promo_vip.png',
      redDot: true,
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
      {moreOpen && (
        <div
          className="fixed inset-0 z-20"
          onClick={() => setMoreOpen(false)}
          aria-hidden="true"
        />
      )}

      <nav
        aria-label="Promotions and rewards"
        className="relative z-30 shrink-0 grid grid-cols-6 gap-1 min-[375px]:gap-1.5 sm:gap-2.5 px-1.5 min-[375px]:px-2.5 sm:px-4 pt-1 pb-1 select-none"
      >
        {items.map((item) => (
          <button
            key={item.label}
            type="button"
            onPointerEnter={() => item.id && preloadModalAssets(item.id)}
            onTouchStart={() => item.id && preloadModalAssets(item.id)}
            onClick={() => {
              soundFX.playClick();
              if (item.id === 'more') {
                setMoreOpen((v) => !v);
              } else {
                setMoreOpen(false);
                onOpenModal(item.id);
              }
            }}
            className="relative flex flex-col items-center justify-start group cursor-pointer active:scale-92 transition-transform focus-visible:outline-2 focus-visible:outline-amber-300 rounded-xl py-0.5 px-0 min-w-0"
          >
            <div className="relative w-full max-w-[46px] min-[375px]:max-w-[50px] sm:max-w-[56px] md:max-w-[58px] aspect-square shrink-0 rounded-full flex items-center justify-center bg-[#094730] ring-1 ring-emerald-200/20 shadow-[0_4px_10px_rgba(0,0,0,0.45)]">
              <img
                src={item.sprite}
                alt={item.label}
                loading="eager"
                decoding="async"
                fetchPriority="high"
                referrerPolicy="no-referrer"
                className={`w-full h-full rounded-full object-cover object-center group-hover:scale-105 transition-transform block ${
                  item.id === 'more' && moreOpen ? 'ring-2 ring-amber-300' : ''
                }`}
              />

              {/* Mask the partial baked speech-bubble corner on promo_bonus.png so the live ₹ badge sits cleanly */}
              {item.id === 'bonus_pot' && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-0 right-0 w-[40%] h-[42%] rounded-tr-full bg-[radial-gradient(circle_at_75%_25%,#0c563a_58%,transparent_100%)]"
                />
              )}

              {/* Top-right orange Gullak badge on Bonus */}
              {item.badgeText && (
                <span className="absolute -top-1 -right-1 z-10 px-1.5 py-[1.5px] rounded-full bg-gradient-to-b from-[#ff9f26] to-[#db5500] border border-[#ffe38a] text-[8.5px] min-[375px]:text-[9px] sm:text-[9.5px] font-black text-white shadow-[0_2px_4px_rgba(0,0,0,0.55)] tabular-nums leading-none whitespace-nowrap">
                  {item.badgeText}
                </span>
              )}

              {/* Pulsing red notification dot anchored on top-right edge */}
              {item.redDot && (
                <span className="notif-ring absolute top-0 right-0 z-10 w-2.5 h-2.5 rounded-full bg-red-500 border border-white/95 shadow" />
              )}
            </div>

            <span className="promo-label-shadow -mt-2 relative z-10 text-[8.5px] min-[375px]:text-[9.5px] sm:text-[10.5px] font-extrabold text-white leading-none text-center tracking-tighter whitespace-nowrap">
              {item.label}
            </span>
          </button>
        ))}

        {/* Vertical Right-Side More Drawer (anchored strictly to the right below More) */}
        <PresenceOverlay
          show={moreOpen}
          enterClass="anim-drawer-right-enter"
          exitClass="anim-drawer-right-exit"
          exitMs={150}
          className="absolute right-2 sm:right-3 top-full mt-0.5 z-40"
        >
          <div
            data-testid="more-drawer"
            className="w-[78px] sm:w-[84px] rounded-b-2xl rounded-t-xl bg-[#0b3326]/95 border border-emerald-200/30 py-2.5 px-1.5 flex flex-col items-center gap-3 shadow-[0_14px_34px_rgba(0,0,0,0.7)] origin-top-right"
          >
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
                      loading="eager"
                      decoding="async"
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
                      loading="eager"
                      decoding="async"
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
        </PresenceOverlay>
      </nav>
    </>
  );
};
