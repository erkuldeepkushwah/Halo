import React, { useState } from 'react';
import { Coins, FileText, Info, PiggyBank, X } from 'lucide-react';
import { PlayerState } from '../../types/app';
import { formatGullakAmount } from '../../utils/rewardsLogic';
import { soundFX } from '../../utils/sound';

interface BonusPotModalProps {
  player: PlayerState;
  onClose: () => void;
  onCollectGullak: () => void;
}

export const BonusPotModal: React.FC<BonusPotModalProps> = ({
  player,
  onClose,
  onCollectGullak,
}) => {
  const [subView, setSubView] = useState<'main' | 'rules' | 'details'>('main');

  const gullakBal = player.gullakBalance || 0;
  const canCollectGullak = gullakBal >= 0.01;

  return (
    <div
      className="fixed inset-0 z-[85] flex items-center justify-center bg-black/80 p-3"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-[366px] select-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Script Gold Title Overlapping Top Edge */}
        <div className="relative z-20 -mb-5 text-center pointer-events-none">
          <h2
            className="font-script-gold italic font-bold text-[36px] leading-none tracking-wide"
            style={{
              background: 'linear-gradient(180deg, #fffde4 0%, #ffe066 48%, #e59a1a 100%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              filter: 'drop-shadow(0 3px 0 #5b1b05) drop-shadow(0 5px 10px rgba(0,0,0,0.7))',
            }}
          >
            Gullak Bonus
          </h2>
        </div>

        {/* Gold X Close Button */}
        <button
          type="button"
          onClick={() => {
            soundFX.playClick();
            onClose();
          }}
          aria-label="Close Gullak Bonus"
          className="absolute right-0 top-3 z-30 w-8 h-8 rounded-full bg-gradient-to-b from-[#ffe47a] to-[#cc7d0a] border-2 border-[#fff6c2] text-[#5e2200] flex items-center justify-center shadow-lg active:scale-90 transition cursor-pointer"
        >
          <X className="w-5 h-5 stroke-[3]" />
        </button>

        {/* Maroon Ornate Card */}
        <div className="relative z-10 rounded-t-[12px] rounded-b-[8px] border-[2px] border-[#d99b38] bg-gradient-to-b from-[#7a1220] via-[#5e0b18] to-[#3f0711] px-3.5 pt-7 pb-5 shadow-[0_14px_32px_rgba(0,0,0,0.75)] max-h-[82dvh] overflow-y-auto modal-scroll">
          {/* Subtle ornate radial sheen */}
          <div
            className="pointer-events-none absolute inset-0 opacity-25"
            style={{
              backgroundImage:
                'radial-gradient(circle at 50% 42%, #ff9966 0%, transparent 58%)',
            }}
          />

          {/* Top Bar: Rules & Details */}
          <div className="relative z-10 flex items-center justify-between text-[#f5c28b] text-[12px] font-semibold">
            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                setSubView(subView === 'rules' ? 'main' : 'rules');
              }}
              className="flex items-center gap-1 hover:text-amber-200 cursor-pointer"
            >
              <Info className="w-4 h-4 fill-[#f5c28b] text-[#5e0b18]" />
              <span>Rules</span>
            </button>

            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                setSubView(subView === 'details' ? 'main' : 'details');
              }}
              className="flex items-center gap-1 hover:text-amber-200 cursor-pointer"
            >
              <FileText className="w-4 h-4 text-[#f5c28b]" />
              <span>Details</span>
            </button>
          </div>

          {subView === 'rules' && (
            <div className="relative z-10 my-3 rounded-lg bg-black/50 border border-amber-300/30 p-3 text-[11.5px] text-amber-100 space-y-2 leading-relaxed">
              <div className="font-bold text-amber-300">Gullak (Piggy Bank) Rules</div>
              <p>
                1. <strong>0.5% Auto-Cashback:</strong> Every time you place a bet in any game,
                0.5% of the bet amount is automatically calculated (including decimals) and added
                to your Gullak Piggy Bank in real time.
              </p>
              <p>
                2. Tap <strong>Collect Gullak</strong> anytime your Gullak reaches ₹0.01 or more to
                credit it directly to your main wallet. Fractional paisa remain safely saved!
              </p>
              <button
                type="button"
                onClick={() => setSubView('main')}
                className="mt-1 px-3 py-1 rounded bg-amber-500 text-amber-950 font-bold text-xs cursor-pointer"
              >
                Back to Gullak
              </button>
            </div>
          )}

          {subView === 'details' && (
            <div className="relative z-10 my-3 rounded-lg bg-black/50 border border-amber-300/30 p-3 text-[11.5px] text-amber-100 space-y-1.5">
              <div className="font-bold text-amber-300 mb-1">Gullak Cashback Ledger</div>
              <div className="flex justify-between">
                <span>Gullak Balance (0.5%):</span>
                <span className="font-bold text-pink-300 tabular-nums">
                  ₹{formatGullakAmount(gullakBal)}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Total Wagered (Tracked):</span>
                <span className="font-bold text-white tabular-nums">
                  ₹{(player.gullakTotalWagered || 0).toFixed(2)}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Gullak Collected Total:</span>
                <span className="font-bold text-emerald-300 tabular-nums">
                  ₹{(player.gullakTotalCollected || 0).toFixed(2)}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSubView('main')}
                className="mt-2 px-3 py-1 rounded bg-amber-500 text-amber-950 font-bold text-xs cursor-pointer"
              >
                Back to Gullak
              </button>
            </div>
          )}

          {subView === 'main' && (
            <div className="relative z-10 mt-3 rounded-xl bg-gradient-to-br from-[#2a0a18] via-[#450d25] to-[#1e0713] border-2 border-[#f49bc3]/70 p-3.5 shadow-[0_8px_20px_rgba(0,0,0,0.5)]">
              <div className="flex items-center gap-3">
                <div className="w-13 h-13 rounded-full bg-gradient-to-b from-[#ff9cc9] via-[#e84b92] to-[#9e1957] border-2 border-[#ffe2f0] shadow-[0_4px_12px_rgba(232,75,146,0.5)] flex items-center justify-center shrink-0">
                  <PiggyBank className="w-7 h-7 text-white" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="font-arcade text-[18px] text-[#ffd9ec] leading-none tracking-wide">
                      GULLAK
                    </span>
                    <span className="px-1.5 py-[2px] rounded bg-amber-400/20 border border-amber-300/60 text-[9.5px] font-black text-amber-200 whitespace-nowrap">
                      0.5% CASHBACK
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] font-semibold text-pink-100/85 leading-snug">
                    Auto-saves 0.5% of every bet in real time across all games.
                  </p>
                </div>
              </div>

              {/* Live Gullak Balance */}
              <div className="mt-3.5 rounded-lg bg-black/45 border border-pink-300/25 px-3.5 py-3 text-center">
                <div className="text-[10px] font-bold uppercase tracking-widest text-pink-200/80">
                  Piggy Bank Balance
                </div>
                <div
                  data-testid="gullak-balance"
                  className="mt-0.5 text-[28px] font-black text-[#ffe45e] leading-tight tabular-nums drop-shadow-[0_2px_4px_rgba(0,0,0,0.65)]"
                >
                  ₹{formatGullakAmount(gullakBal)}
                </div>
                <div className="mt-1 text-[10.5px] font-semibold text-emerald-300/90">
                  {canCollectGullak
                    ? 'Ready to transfer to your main wallet!'
                    : 'Place any bet to grow your Gullak balance'}
                </div>
              </div>

              <div className="mt-2.5 flex items-center justify-between text-[10.5px] text-pink-100/80 px-0.5 tabular-nums">
                <span>Total Bets Tracked: ₹{(player.gullakTotalWagered || 0).toFixed(2)}</span>
                <span>Collected: ₹{(player.gullakTotalCollected || 0).toFixed(2)}</span>
              </div>
            </div>
          )}
        </div>

        {/* Blue Gold-Trimmed Table Drape Base + Collect Gullak Button */}
        <div className="relative -mt-2 mx-3 h-[40px] rounded-b-lg bg-gradient-to-b from-[#2f6ec4] via-[#1f539e] to-[#133870] border-x border-b border-sky-300/40 shadow-[0_10px_20px_rgba(0,0,0,0.65)] flex items-center justify-between px-6">
          <div className="w-3 h-full border-x border-amber-300/60 opacity-75" />
          <div className="w-3 h-full border-x border-amber-300/60 opacity-75" />
        </div>

        <div className="-mt-6 relative z-20 flex justify-center">
          <button
            type="button"
            disabled={!canCollectGullak}
            onClick={() => {
              if (!canCollectGullak) return;
              soundFX.playCoin();
              onCollectGullak();
            }}
            className={`min-w-[168px] h-[40px] px-6 rounded-[6px] text-[15px] font-extrabold tracking-wide shadow-[0_6px_14px_rgba(0,0,0,0.55)] border flex items-center justify-center gap-1.5 transition active:scale-95 ${
              canCollectGullak
                ? 'btn-gold-pill-3d !text-amber-950 cursor-pointer'
                : 'bg-gradient-to-b from-[#8b8b8b] to-[#525252] border-slate-400/40 text-white/70 cursor-not-allowed'
            }`}
          >
            <Coins className="w-4 h-4" />
            <span>Collect Gullak</span>
          </button>
        </div>
      </div>
    </div>
  );
};
