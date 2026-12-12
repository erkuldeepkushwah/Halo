import React, { useState } from 'react';
import { FileText, HelpCircle, Info, X } from 'lucide-react';
import { PlayerState } from '../../types/app';
import { soundFX } from '../../utils/sound';

interface BonusPotModalProps {
  player: PlayerState;
  onClose: () => void;
  onCollect: () => void;
}

export const BonusPotModal: React.FC<BonusPotModalProps> = ({
  player,
  onClose,
  onCollect,
}) => {
  const [subView, setSubView] = useState<'main' | 'rules' | 'details'>('main');
  const [showTooltip, setShowTooltip] = useState(false);

  const pct = Math.min(100, (player.bonusPotProgress / player.bonusPotGoal) * 100);
  const canCollect = player.bonusPotAvailable > 0;

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/75 backdrop-blur-[2px] p-4"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-[350px] select-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Script Gold Title Overlapping Top Edge */}
        <div className="relative z-20 -mb-5 text-center pointer-events-none">
          <h2
            className="font-script-gold italic font-bold text-[38px] leading-none tracking-wide"
            style={{
              background: 'linear-gradient(180deg, #fffde4 0%, #ffe066 48%, #e59a1a 100%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              filter: 'drop-shadow(0 3px 0 #5b1b05) drop-shadow(0 5px 10px rgba(0,0,0,0.7))',
            }}
          >
            Bonus Pot
          </h2>
        </div>

        {/* Gold X Close Button */}
        <button
          type="button"
          onClick={() => {
            soundFX.playClick();
            onClose();
          }}
          aria-label="Close Bonus Pot"
          className="absolute right-0 top-3 z-30 w-8 h-8 rounded-full bg-gradient-to-b from-[#ffe47a] to-[#cc7d0a] border-2 border-[#fff6c2] text-[#5e2200] flex items-center justify-center shadow-lg active:scale-90 transition cursor-pointer"
        >
          <X className="w-5 h-5 stroke-[3]" />
        </button>

        {/* Maroon Ornate Card */}
        <div className="relative z-10 rounded-t-[10px] rounded-b-[6px] border-[2px] border-[#d99b38] bg-gradient-to-b from-[#7a1220] via-[#5e0b18] to-[#3f0711] px-4 pt-7 pb-5 shadow-[0_14px_32px_rgba(0,0,0,0.75)] overflow-hidden">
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
            <div className="relative z-10 my-4 rounded-lg bg-black/50 border border-amber-300/30 p-3 text-[12px] text-amber-100 space-y-2 leading-relaxed">
              <div className="font-bold text-amber-300">Bonus Pot Rules</div>
              <p>1. Play any Ludo, Multiplayer, Slots, Competition, or Lottery game to fill the pot progress bar.</p>
              <p>2. Each match adds wager progress toward your ₹{player.bonusPotWelcomeTotal} Total Welcome Bonus.</p>
              <p>3. Tap Collect anytime your pot holds ₹0.25 or more to move it into your main cash wallet.</p>
              <button
                type="button"
                onClick={() => setSubView('main')}
                className="mt-1 px-3 py-1 rounded bg-amber-500 text-amber-950 font-bold text-xs cursor-pointer"
              >
                Back to Pot
              </button>
            </div>
          )}

          {subView === 'details' && (
            <div className="relative z-10 my-4 rounded-lg bg-black/50 border border-amber-300/30 p-3 text-[12px] text-amber-100 space-y-1.5">
              <div className="font-bold text-amber-300 mb-1">Collection Details</div>
              <div className="flex justify-between">
                <span>Available in Pot:</span>
                <span className="font-bold text-amber-300 tabular-nums">
                  ₹{player.bonusPotAvailable.toFixed(2)}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Already Collected:</span>
                <span className="font-bold text-emerald-300 tabular-nums">
                  ₹{player.bonusPotCollected.toFixed(2)}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Remaining Welcome Pool:</span>
                <span className="font-bold text-white tabular-nums">
                  ₹{Math.max(0, player.bonusPotWelcomeTotal - player.bonusPotCollected).toFixed(2)}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSubView('main')}
                className="mt-2 px-3 py-1 rounded bg-amber-500 text-amber-950 font-bold text-xs cursor-pointer"
              >
                Back to Pot
              </button>
            </div>
          )}

          {subView === 'main' && (
            <>
              {/* Center Golden Kalash Pot */}
              <div className="relative z-10 flex flex-col items-center my-2">
                <div className="relative w-[150px] aspect-[390/465] flex items-center justify-center">
                  <img
                    src="/assets/sprites/modal_bonus_pot.png"
                    alt="Golden Bonus Pot"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain drop-shadow-[0_10px_18px_rgba(0,0,0,0.65)] block"
                  />
                  {/* Dynamic amount pill over pot label */}
                  <div className="absolute bottom-[20px] left-1/2 -translate-x-1/2 px-3 py-0.5 rounded-md bg-[#7c2e04]/95 border border-amber-400/50 text-[15px] font-extrabold text-[#ffe478] tabular-nums shadow">
                    ₹{player.bonusPotAvailable.toFixed(2)}
                  </div>
                </div>
              </div>

              {/* Dark Navy Stats Box */}
              <div className="relative z-10 mt-1 rounded-lg bg-[#080d20]/95 border border-[#4a62a8]/60 px-3.5 py-2.5 shadow-inner">
                {/* Progress Bar */}
                <div className="relative h-4 rounded-full bg-[#1a1829] border border-[#c99e44] overflow-hidden mb-2">
                  <div
                    className="h-full bg-gradient-to-r from-amber-500 to-yellow-300 transition-all duration-300"
                    style={{ width: `${pct}%` }}
                  />
                  <span className="absolute inset-0 flex items-center justify-center text-[11px] font-bold text-white tabular-nums">
                    {player.bonusPotProgress.toFixed(0)}/{player.bonusPotGoal}
                  </span>
                </div>

                <div className="space-y-1 text-[12px]">
                  <div className="flex items-center justify-between px-4">
                    <span className="text-[#78a6f0] font-semibold">Already Collected:</span>
                    <span className="text-[#ffd23f] font-extrabold tabular-nums">
                      ₹{player.bonusPotCollected.toFixed(player.bonusPotCollected % 1 === 0 ? 0 : 2)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between px-4">
                    <span className="text-[#78a6f0] font-semibold">Total Welcome Bonus:</span>
                    <span className="flex items-center gap-1 text-[#ffd23f] font-extrabold tabular-nums">
                      ₹{player.bonusPotWelcomeTotal}
                      <button
                        type="button"
                        onClick={() => setShowTooltip((v) => !v)}
                        aria-label="Welcome bonus info"
                        className="text-slate-300 hover:text-white cursor-pointer"
                      >
                        <HelpCircle className="w-3.5 h-3.5" />
                      </button>
                    </span>
                  </div>
                </div>

                {showTooltip && (
                  <p className="mt-2 text-[10px] text-center text-sky-200 bg-sky-950/70 rounded p-1.5 border border-sky-400/20">
                    Play games or recharge to refill your Bonus Pot up to ₹{player.bonusPotWelcomeTotal} total welcome bonus!
                  </p>
                )}
              </div>
            </>
          )}
        </div>

        {/* Blue Gold-Trimmed Table Drape Base + Collect Button */}
        <div className="relative -mt-2 mx-3 h-[42px] rounded-b-lg bg-gradient-to-b from-[#2f6ec4] via-[#1f539e] to-[#133870] border-x border-b border-sky-300/40 shadow-[0_10px_20px_rgba(0,0,0,0.65)] flex items-center justify-between px-6">
          <div className="w-3 h-full border-x border-amber-300/60 opacity-75" />
          <div className="w-3 h-full border-x border-amber-300/60 opacity-75" />
        </div>

        <div className="-mt-6 relative z-20 flex justify-center">
          <button
            type="button"
            onClick={() => {
              if (!canCollect) return;
              soundFX.playCoin();
              onCollect();
            }}
            className={`min-w-[144px] h-[42px] px-6 rounded-[6px] text-[18px] font-extrabold tracking-wide shadow-[0_6px_14px_rgba(0,0,0,0.55)] border transition active:scale-95 cursor-pointer ${
              canCollect
                ? 'bg-gradient-to-b from-[#a7a7a7] via-[#767676] to-[#4f4f4f] hover:from-[#8cf23b] hover:via-[#4ac612] hover:to-[#228b06] border-white/50 text-white'
                : 'bg-gradient-to-b from-[#8b8b8b] to-[#525252] border-slate-400/40 text-white/70 cursor-not-allowed'
            }`}
          >
            Collect
          </button>
        </div>
      </div>
    </div>
  );
};
