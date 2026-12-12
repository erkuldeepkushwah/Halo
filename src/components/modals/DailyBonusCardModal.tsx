import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, Sparkles, X } from 'lucide-react';
import { DAILY_BONUS_CARDS } from '../../data/lobbyData';
import { DailyCardId, PlayerState } from '../../types/app';
import { soundFX } from '../../utils/sound';

interface DailyBonusCardModalProps {
  player: PlayerState;
  onClose: () => void;
  onBuyCard: (cardId: DailyCardId) => { ok: boolean; message: string };
  onBuyAllCards: () => { ok: boolean; message: string };
  onClaimDailyCard: (cardId: DailyCardId) => void;
}

export const DailyBonusCardModal: React.FC<DailyBonusCardModalProps> = ({
  player,
  onClose,
  onBuyCard,
  onBuyAllCards,
  onClaimDailyCard,
}) => {
  const [alertState, setAlertState] = useState<{
    type: 'error' | 'success';
    text: string;
  } | null>(null);

  const activeCards = player.activeDailyCards || {
    silver: null,
    gold: null,
    diamond: null,
  };

  const unownedCards = DAILY_BONUS_CARDS.filter((c) => !activeCards[c.id]);
  const combinedUnownedPrice = unownedCards.reduce((sum, c) => sum + c.price, 0);
  const allActive = unownedCards.length === 0;

  const handleBuySingle = (cardId: DailyCardId) => {
    const res = onBuyCard(cardId);
    if (res.ok) {
      soundFX.playCoin();
      setAlertState({ type: 'success', text: res.message });
    } else {
      soundFX.playLoss();
      setAlertState({ type: 'error', text: res.message });
    }
  };

  const handleBuyAll = () => {
    const res = onBuyAllCards();
    if (res.ok) {
      soundFX.playWin();
      setAlertState({ type: 'success', text: res.message });
    } else {
      soundFX.playLoss();
      setAlertState({ type: 'error', text: res.message });
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-[2px] p-3"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-[380px] select-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Overlapping Title */}
        <div className="relative z-20 -mb-4 text-center pointer-events-none">
          <h2
            className="font-arcade text-[28px] sm:text-[30px] leading-none tracking-wide"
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
        <div className="relative z-10 rounded-xl border-[2px] border-[#f4d47c] bg-gradient-to-b from-[#b4146a] via-[#83157e] to-[#5b178a] px-2.5 pt-6 pb-3 shadow-[0_18px_40px_rgba(0,0,0,0.8)] max-h-[84dvh] overflow-y-auto modal-scroll">
          <div className="flex items-center justify-between gap-2 rounded-lg bg-black/35 border border-amber-200/30 px-3 py-1.5 mb-2">
            <span className="text-[11px] font-bold text-amber-100/90">Wallet Balance</span>
            <span className="text-[14px] font-black text-[#ffe45e] tabular-nums">
              ₹{player.balance.toFixed(2)}
            </span>
          </div>

          <p className="text-center text-[11px] font-semibold text-[#ffe89e] leading-snug mb-2.5 px-1">
            Activate individual cards or buy all 3 simultaneously.
            <br />
            Card price is deducted directly from your wallet.
          </p>

          {/* Inline Insufficient Balance / Purchase Alert */}
          {alertState && (
            <div
              role="alert"
              className={`mb-2.5 flex items-start gap-2 rounded-lg border px-2.5 py-2 text-[11px] font-bold leading-snug shadow-md ${
                alertState.type === 'error'
                  ? 'bg-rose-950/90 border-rose-400/75 text-rose-100'
                  : 'bg-emerald-950/90 border-emerald-400/75 text-emerald-100'
              }`}
            >
              {alertState.type === 'error' ? (
                <AlertCircle className="w-4 h-4 text-rose-300 shrink-0 mt-0.5" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5" />
              )}
              <span className="flex-1">{alertState.text}</span>
            </div>
          )}

          {/* Simultaneous Purchase All 3 Cards Action */}
          <div className="mb-2.5">
            {allActive ? (
              <div className="w-full rounded-lg bg-emerald-950/65 border border-emerald-300/45 py-2 px-3 text-center text-[11.5px] font-black text-emerald-200 flex items-center justify-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-300" />
                <span>All 3 Reward Cards Active Simultaneously</span>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleBuyAll}
                className="btn-gold-pill-3d w-full h-[38px] rounded-lg px-3 flex items-center justify-center gap-1.5 text-[12.5px] font-black text-amber-950 shadow-lg active:scale-[0.98] transition cursor-pointer tabular-nums"
              >
                <Sparkles className="w-4 h-4 shrink-0" />
                <span>
                  {unownedCards.length === 3
                    ? `BUY ALL 3 CARDS · ₹${combinedUnownedPrice.toLocaleString('en-IN')}`
                    : `BUY REMAINING ${unownedCards.length} CARDS · ₹${combinedUnownedPrice.toLocaleString('en-IN')}`}
                </span>
              </button>
            )}
          </div>

          <div className="space-y-2.5">
            {DAILY_BONUS_CARDS.map((card) => {
              const cardStatus = activeCards[card.id];
              const isActive = Boolean(cardStatus && cardStatus.daysLeft > 0);
              const claimedToday = Boolean(cardStatus?.claimedToday);

              return (
                <div
                  key={card.id}
                  className={`relative rounded-lg border ${card.borderClass} bg-gradient-to-r ${card.bgClass} p-2.5 shadow-[0_6px_14px_rgba(0,0,0,0.4)]`}
                >
                  {/* Card Title */}
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <div
                      className="font-arcade text-[15px] tracking-wide text-white"
                      style={{ textShadow: '0 1.5px 0 rgba(0,0,0,0.75)' }}
                    >
                      {card.name}
                    </div>
                    {isActive && (
                      <span className="px-2 py-0.5 rounded bg-emerald-950/70 border border-emerald-300/50 text-[9.5px] font-black text-emerald-200 tabular-nums">
                        ACTIVE · {cardStatus?.daysLeft}D LEFT
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-[90px_1fr] gap-2.5 items-center">
                    {/* Left: Card graphic + total coin value */}
                    <div className="flex flex-col items-center">
                      <div className="w-[88px] aspect-[260/198] rounded-md overflow-hidden flex items-center justify-center">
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
                          className="text-[16px] font-black text-[#ffe45e] leading-none tabular-nums"
                          style={{ textShadow: '0 1.5px 0 #3a1800' }}
                        >
                          {card.totalValue}
                        </span>
                      </div>
                    </div>

                    {/* Right: Status + Perks + Action Button */}
                    <div className="flex flex-col justify-between">
                      <div className="flex items-start justify-between gap-1.5">
                        <div className="text-[10px] text-white/90 font-semibold leading-tight mt-1">
                          {isActive ? (
                            <span className="text-emerald-200 font-bold">
                              Active
                              <br />
                              (Days Left: {cardStatus?.daysLeft})
                            </span>
                          ) : (
                            <>
                              Not active
                              <br />
                              (7-Day Pass)
                            </>
                          )}
                        </div>

                        <ul className="text-[10px] font-semibold text-white/95 space-y-0.5 leading-tight">
                          <li>◆ Price: ₹{card.price.toLocaleString('en-IN')}</li>
                          <li>◆ ₹{card.dailyBonus} Bonus ×7 days</li>
                          <li>◆ VIP Frame ×7 days</li>
                        </ul>
                      </div>

                      <div className="mt-2 flex justify-end">
                        {isActive ? (
                          <button
                            type="button"
                            disabled={claimedToday}
                            onClick={() => {
                              if (claimedToday) return;
                              soundFX.playCoin();
                              onClaimDailyCard(card.id);
                              setAlertState({
                                type: 'success',
                                text: `Claimed ₹${card.dailyBonus} daily bonus from ${card.name}!`,
                              });
                            }}
                            className={`h-[32px] min-w-[116px] px-4 rounded-md text-[12.5px] font-black transition active:scale-95 ${
                              claimedToday
                                ? 'bg-slate-600/80 border border-white/25 text-white/80 cursor-not-allowed'
                                : 'btn-gold-pill-3d !text-amber-950 cursor-pointer'
                            }`}
                          >
                            {claimedToday ? 'Claimed Today' : `Claim ₹${card.dailyBonus}`}
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleBuySingle(card.id)}
                            className="btn-green-pill-3d h-[32px] min-w-[116px] px-4 rounded-md text-[14.5px] font-black text-white tabular-nums active:scale-95 transition cursor-pointer"
                          >
                            Buy ₹{card.price.toLocaleString('en-IN')}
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
