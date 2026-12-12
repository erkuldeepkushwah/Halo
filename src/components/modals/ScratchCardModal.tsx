import React, { useState } from 'react';
import { Sparkles, X } from 'lucide-react';
import { SCRATCH_PRIZE_SHELF } from '../../data/lobbyData';
import { PlayerState } from '../../types/app';
import { soundFX } from '../../utils/sound';

interface ScratchCardModalProps {
  player: PlayerState;
  onClose: () => void;
  onOpenAddCash: () => void;
  onScratchWin: (amount: number, prizeType: 'CASH' | 'BONUS') => void;
}

export const ScratchCardModal: React.FC<ScratchCardModalProps> = ({
  player,
  onClose,
  onOpenAddCash,
  onScratchWin,
}) => {
  const [showRules, setShowRules] = useState(false);
  const [lastResult, setLastResult] = useState<{ amount: number; type: 'CASH' | 'BONUS' } | null>(
    null
  );
  const [scratching, setScratching] = useState(false);

  const cardsRemaining = Math.max(0, player.scratchCardsUnlocked - player.scratchCardsUsed);
  const reloadPct = Math.min(100, (player.scratchReloadProgress / 100) * 100);

  const handleScratch = () => {
    if (scratching) return;
    setScratching(true);
    soundFX.playClick();
    setTimeout(() => {
      const rolls = [
        { amount: 2, type: 'CASH' as const },
        { amount: 5, type: 'BONUS' as const },
        { amount: 8, type: 'CASH' as const },
        { amount: 25, type: 'CASH' as const },
        { amount: 15, type: 'BONUS' as const },
        { amount: 50, type: 'CASH' as const },
      ];
      const pick = rolls[Math.floor(Math.random() * rolls.length)];
      setLastResult(pick);
      setScratching(false);
      soundFX.playWin();
      onScratchWin(pick.amount, pick.type);
    }, 450);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-[2px] p-3"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-[366px] select-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close Button */}
        <button
          type="button"
          onClick={() => {
            soundFX.playClick();
            onClose();
          }}
          aria-label="Close Scratch Card"
          className="absolute right-1 -top-7 z-30 w-8 h-8 rounded-full border-2 border-white/80 bg-black/50 text-white flex items-center justify-center active:scale-90 transition cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Top Title Overlapping Green Arch */}
        <div className="relative z-20 -mb-4 text-center pointer-events-none">
          <h2
            className="font-arcade text-[32px] leading-none tracking-wide"
            style={{
              background: 'linear-gradient(180deg, #fffdf0 0%, #ffe64d 50%, #ff9900 100%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              WebkitTextStroke: '1.6px #8f1404',
              filter: 'drop-shadow(0 3px 0 #5b0900) drop-shadow(0 5px 8px rgba(0,0,0,0.6))',
            }}
          >
            SCRATCH CARD
          </h2>
        </div>

        {/* Green Arched Panel */}
        <div className="relative z-10 rounded-t-[26px] bg-gradient-to-b from-[#2ca468] via-[#1f7d52] to-[#175e42] border-x-2 border-t-2 border-[#6ee09e] pt-5 px-3 pb-4 shadow-xl">
          {/* Dark green subtitle bar */}
          <div className="rounded bg-[#0d4a2d]/90 px-3 py-1.5 text-[11.5px] font-semibold text-white/95 mb-3">
            Logging in every day can get rewards......
          </div>

          {/* Center Tickets Area */}
          <div className="relative flex items-center gap-2">
            {/* Left Blue Box + 30 Cards Purple Badge */}
            <div className="w-[104px] shrink-0 flex flex-col items-center">
              <img
                src="/assets/sprites/modal_scratch_box.png"
                alt="30 Lucky Cards Box"
                referrerPolicy="no-referrer"
                className="w-[102px] aspect-[3/2] object-contain block"
              />
              <div className="-mt-1 px-3 py-1 rounded-md bg-gradient-to-b from-[#9c6dff] to-[#6832d9] border border-purple-200/80 text-[12px] leading-none font-extrabold text-white shadow tabular-nums">
                {cardsRemaining > 0 ? `${cardsRemaining} Left` : '30 Cards'}
              </div>
            </div>

            {/* Right Golden LUCKY Ticket Stub */}
            <div className="relative flex-1 rounded-lg bg-gradient-to-r from-[#f7cf86] via-[#f2be6b] to-[#c7eab8] border border-amber-200 p-2.5 pr-7 shadow-[0_6px_14px_rgba(0,0,0,0.35)] overflow-hidden">
              {/* Vertical ticket perforation */}
              <div className="absolute right-6 inset-y-0 border-r-2 border-dashed border-[#8a5118]/45" />
              <div className="absolute right-1 top-1/2 -translate-y-1/2 rotate-90 text-[10px] font-black tracking-widest text-[#b84c0b]">
                ★ LUCKY
              </div>

              {cardsRemaining > 0 ? (
                <div className="flex flex-col items-center text-center">
                  <div className="text-[11px] font-extrabold text-[#5e2904] mb-1">
                    {lastResult
                      ? `Won ₹${lastResult.amount} ${lastResult.type}!`
                      : 'Card Ready to Scratch!'}
                  </div>
                  <button
                    type="button"
                    onClick={handleScratch}
                    disabled={scratching}
                    className="btn-green-pill-3d w-full py-1.5 rounded-full text-[13px] font-black text-white flex items-center justify-center gap-1 active:scale-95 transition cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{scratching ? 'SCRATCHING...' : 'SCRATCH NOW'}</span>
                  </button>
                </div>
              ) : (
                <div className="flex flex-col items-center text-center">
                  <div className="text-[11.5px] font-extrabold text-[#5c2c06] mb-1.5">
                    Reload to activate 30 cards
                  </div>
                  <div className="relative w-full h-4 rounded-full bg-[#6d3812] overflow-hidden mb-2 border border-amber-200/50">
                    <div
                      className="h-full bg-gradient-to-r from-lime-400 to-emerald-400 transition-all"
                      style={{ width: `${reloadPct}%` }}
                    />
                    <span className="absolute inset-0 flex items-center justify-center text-[10px] font-extrabold text-white tabular-nums">
                      {player.scratchReloadProgress}/100
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 w-full">
                    <button
                      type="button"
                      onClick={() => {
                        soundFX.playClick();
                        onOpenAddCash();
                      }}
                      className="btn-green-pill-3d flex-1 py-1 rounded-full text-[12px] font-black text-white active:scale-95 transition cursor-pointer"
                    >
                      ADD
                    </button>
                    <button
                      type="button"
                      onClick={handleScratch}
                      className="px-2 py-1 rounded-full bg-amber-700/90 border border-amber-200 text-[10px] font-extrabold text-amber-100 active:scale-95 transition cursor-pointer"
                    >
                      FREE TRY
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Green REWARD RULES Speech Tag */}
          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              setShowRules((v) => !v);
            }}
            className="absolute right-1 -bottom-3 z-20 px-2.5 py-1 rounded-md bg-gradient-to-b from-[#9af02c] to-[#56b80d] border border-lime-200 text-[9px] font-black text-[#124d02] leading-tight text-center shadow cursor-pointer"
          >
            REWARD
            <br />
            RULES
          </button>
        </div>

        {/* Bottom Burgundy Prize Pedestal Shelf */}
        <div className="relative z-10 rounded-b-xl bg-gradient-to-b from-[#a83853] via-[#7c1f3a] to-[#5a1228] border-x-2 border-b-2 border-[#cf5b77] px-2 pt-4 pb-3 shadow-[0_14px_30px_rgba(0,0,0,0.8)]">
          {showRules && (
            <div className="mb-2.5 rounded bg-black/50 border border-amber-300/35 px-2.5 py-1.5 text-[10.5px] text-amber-100">
              Recharge ₹100 in Add Cash to unlock 30 Lucky Scratch Cards, or use FREE TRY to test your luck for instant ₹ cash or bonus rewards!
            </div>
          )}

          {/* 7 Prize Pedestals */}
          <div className="grid grid-cols-7 gap-1 items-end">
            {SCRATCH_PRIZE_SHELF.map((item, idx) => (
              <div key={idx} className="flex flex-col items-center text-center">
                <div className="text-[20px] leading-none mb-1 drop-shadow">{item.icon}</div>
                <div className="w-full py-0.5 rounded-full bg-gradient-to-b from-[#692116] to-[#3d0e08] border border-amber-400/50 text-[7.5px] font-black text-amber-200">
                  {item.type}
                </div>
                <div className="mt-1.5 text-[9px] font-extrabold text-amber-100 tabular-nums whitespace-nowrap">
                  {item.range}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
