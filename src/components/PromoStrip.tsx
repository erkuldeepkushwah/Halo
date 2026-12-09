import React from 'react';
import { ModalType, PlayerState } from '../types/app';
import { soundFX } from '../utils/sound';

interface PromoStripProps {
  player: PlayerState;
  onOpenModal: (modal: ModalType) => void;
}

export const PromoStrip: React.FC<PromoStripProps> = ({ player, onOpenModal }) => {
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
      label: 'Weenk Reward',
      sprite: '/assets/sprites/promo_week.png',
      redDot: !player.activeDailyCard || !player.dailyCardClaimedToday,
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

  return (
    <nav
      aria-label="Promotions and rewards"
      className="relative z-20 shrink-0 grid grid-cols-6 gap-0.5 px-1.5 pt-1 pb-1 select-none"
    >
      {items.map((item) => (
        <button
          key={item.label}
          type="button"
          onClick={() => {
            soundFX.playClick();
            onOpenModal(item.id);
          }}
          className="relative flex flex-col items-center justify-start group cursor-pointer active:scale-92 transition-transform focus-visible:outline-2 focus-visible:outline-amber-300 rounded-xl py-0.5"
        >
          <div className="relative w-[48px] h-[48px] sm:w-[52px] sm:h-[52px] rounded-full bg-gradient-to-b from-[#0b4731]/70 to-[#06291c]/85 border border-emerald-300/20 shadow-[0_4px_8px_rgba(0,0,0,0.4)] flex items-center justify-center overflow-visible">
            <img
              src={item.sprite}
              alt={item.label}
              referrerPolicy="no-referrer"
              className="w-[44px] h-[44px] sm:w-[48px] sm:h-[48px] rounded-full object-cover group-hover:scale-105 transition-transform"
            />

            {/* Floating orange ₹0.25 badge on Bonus Pot */}
            {item.badgeText && (
              <span className="absolute -top-1.5 -right-2.5 z-10 px-1.5 py-[1px] rounded-md bg-gradient-to-b from-[#ff9824] to-[#d95300] border border-amber-200/90 text-[9px] font-black text-white shadow-[0_2px_4px_rgba(0,0,0,0.5)] tabular-nums leading-tight">
                {item.badgeText}
              </span>
            )}

            {/* Pulsing red notification dot matching screenshots */}
            {item.redDot && (
              <span className="notif-ring absolute top-0 right-0 z-10 w-2.5 h-2.5 rounded-full bg-red-500 border border-white/90 shadow" />
            )}
          </div>

          <span className="promo-label-shadow mt-0.5 text-[10px] font-extrabold text-white leading-tight text-center tracking-tight whitespace-nowrap">
            {item.label}
          </span>
        </button>
      ))}
    </nav>
  );
};
