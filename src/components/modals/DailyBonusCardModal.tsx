import React from 'react';
import { X } from 'lucide-react';
import { DAILY_BONUS_CARDS } from '../../data/lobbyData';
import { PlayerState } from '../../types/app';
import { soundFX } from '../../utils/sound';

interface DailyBonusCardModalProps {
  player: PlayerState;
  onClose: () => void;
  onBuyCard: (cardId: 'silver' | 'gold' | 'diamond', price: number, dailyBonus: number) => void;
  onClaimDailyCard: () => void;
}

export const DailyBonusCardModal: React.FC<DailyBonusCardModalProps> = ({
  player,
  onClose,
  onBuyCard,
  onClaimDailyCard,
}) => {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-[2px] p-3"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-[366px] select-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Overlapping Title */}
        <div className="relative z-20 -mb-4 text-center pointer-events-none">
          <h2
            className="font-arcade text-[30px] leading-none tracking-wide"
            style={{
              background: 'linear-gradient(180deg, #fffdf0 0%, #ffe65c 55%, #f4a418 100%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              WebkitTextStroke: '1.5px #6e158a',
              filter: 'drop-shadow(0 3px 0 #460b5c) drop-shadow(0 5px 8px rgba(0,0,0,0.65))',
            }}
          >
            Daily Bonus Card
          </h2>
        </div>

        {/* Purple-Gold Close Button */}
        <button
          type="button"
          onClick={() => {
            soundFX.playClick();
            onClose();
          }}
          aria-label="Close Daily Bonus Card"
          className="absolute right-0 -top-2 z-30 w-8 h-8 rounded-full bg-gradient-to-b from-[#a81a9e] to-[#630c66] border-2 border-[#ffe27a] text-[#ffe27a] flex items-center justify-center shadow-lg active:scale-90 transition cursor-pointer"
        >
          <X className="w-5 h-5 stroke-[3]" />
        </button>

        {/* Main Magenta-Purple Card Container */}
        <div className="relative z-10 rounded-xl border-[2px] border-[#f4d47c] bg-gradient-to-b from-[#b4146a] via-[#83157e] to-[#5b178a] px-2.5 pt-6 pb-3 shadow-[0_18px_40px_rgba(0,0,0,0.8)]">
          <p className="text-center text-[11px] font-semibold text-[#ffe89e] leading-snug mb-3 px-2">
            Choose 1 Daily Bonus Card to purchase each time.
            <br />
            You can select other card after expiration.
          </p>

          <div className="space-y-2.5">
            {DAILY_BONUS_CARDS.map((card) => {
              const isActive = player.activeDailyCard === card.id;
              return (
                <div
                  key={card.id}
                  className={`relative rounded-lg border ${card.borderClass} bg-gradient-to-r ${card.bgClass} p-2.5 shadow-[0_6px_14px_rgba(0,0,0,0.4)]`}
                >
                  {/* Card Title */}
                  <div
                    className="font-arcade text-[15px] tracking-wide text-white mb-1"
                    style={{ textShadow: '0 1.5px 0 rgba(0,0,0,0.75)' }}
                  >
                    {card.name}
                  </div>

                  <div className="grid grid-cols-[94px_1fr] gap-2.5 items-center">
                    {/* Left: Card graphic + total coin value */}
                    <div className="flex flex-col items-center">
                      <div className="w-[90px] aspect-[260/198] rounded-md overflow-hidden flex items-center justify-center">
                        <img
                          src={card.sprite}
                          alt={card.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-contain object-center drop-shadow-[0_4px_6px_rgba(0,0,0,0.45)] block"
                        />
                      </div>
                      <div className="mt-1.5 flex items-center justify-center gap-1">
                        <span className="w-4 h-4 rounded-full bg-gradient-to-b from-yellow-200 to-amber-500 border border-amber-100 text-[9px] leading-none font-black text-amber-950 flex items-center justify-center shrink-0">
                          ₹
                        </span>
                        <span
                          className="text-[17px] font-black text-[#ffe45e] leading-none tabular-nums"
                          style={{ textShadow: '0 1.5px 0 #3a1800' }}
                        >
                          {card.totalValue}
                        </span>
                      </div>
                    </div>

                    {/* Right: Status + Perks + Green Price Button */}
                    <div className="flex flex-col justify-between">
                      <div className="flex items-start justify-between gap-1.5">
                        <div className="text-[10px] text-white/90 font-semibold leading-tight mt-2">
                          {isActive ? (
                            <span className="text-emerald-200 font-bold">
                              Active
                              <br />
                              (Days Left: {player.dailyCardDaysLeft})
                            </span>
                          ) : (
                            <>
                              Not active
                              <br />
                              (Time Remaining:0)
                            </>
                          )}
                        </div>

                        <ul className="text-[10px] font-semibold text-white/95 space-y-0.5 leading-tight">
                          <li>◆ Get ₹{card.price} right now.</li>
                          <li>◆ {card.dailyBonus} Bonus x7 days.</li>
                          <li>◆ Frames x7 days</li>
                        </ul>
                      </div>

                      <div className="mt-2 flex justify-end">
                        {isActive ? (
                          <button
                            type="button"
                            onClick={() => {
                              if (player.dailyCardClaimedToday) return;
                              soundFX.playCoin();
                              onClaimDailyCard();
                            }}
                            className={`h-[32px] min-w-[116px] px-4 rounded-md text-[13px] font-black text-white transition active:scale-95 cursor-pointer ${
                              player.dailyCardClaimedToday
                                ? 'bg-slate-600/80 border border-white/25 cursor-not-allowed'
                                : 'btn-gold-pill-3d !text-amber-950'
                            }`}
                          >
                            {player.dailyCardClaimedToday
                              ? 'Claimed Today'
                              : `Claim ₹${card.dailyBonus}`}
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              soundFX.playCoin();
                              onBuyCard(card.id, card.price, card.dailyBonus);
                            }}
                            className="btn-green-pill-3d h-[32px] min-w-[116px] px-4 rounded-md text-[15px] font-black text-white tabular-nums active:scale-95 transition cursor-pointer"
                          >
                            ₹ {card.price}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
