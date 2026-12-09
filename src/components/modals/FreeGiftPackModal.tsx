import React, { useState } from 'react';
import { HelpCircle, X } from 'lucide-react';
import { FREE_GIFT_PACKS } from '../../data/lobbyData';
import { PlayerState } from '../../types/app';
import { soundFX } from '../../utils/sound';

interface FreeGiftPackModalProps {
  player: PlayerState;
  onClose: () => void;
  onShareInvite: () => void;
  onBuyPack: (packId: string, price: number, cash: number, vip: number) => void;
}

export const FreeGiftPackModal: React.FC<FreeGiftPackModalProps> = ({
  player,
  onClose,
  onShareInvite,
  onBuyPack,
}) => {
  const [showHelp, setShowHelp] = useState(false);
  const boughtCount = player.freeGiftPacksBought.length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-[2px] p-3"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-[366px] select-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Red Ribbon Header Banner */}
        <div className="relative z-20 -mb-4 flex items-center justify-center">
          <div className="px-8 py-1.5 rounded-t-xl rounded-b-md bg-gradient-to-b from-[#d93622] via-[#b0160f] to-[#7c0a06] border-2 border-[#f6c453] shadow-[0_6px_14px_rgba(0,0,0,0.6)]">
            <h2
              className="font-arcade italic text-[22px] leading-none text-[#ffe87a] tracking-wide"
              style={{ textShadow: '0 2px 0 #5b0904' }}
            >
              Free Gift Pack
            </h2>
          </div>
        </div>

        {/* Main Crimson Modal Frame */}
        <div className="relative z-10 rounded-xl border-[2px] border-[#e8a441] bg-gradient-to-b from-[#960b14] via-[#7c0710] to-[#5a040a] p-2.5 pt-6 shadow-[0_18px_40px_rgba(0,0,0,0.85)]">
          {/* Top-left Help & Top-right Close */}
          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              setShowHelp((v) => !v);
            }}
            aria-label="Free gift pack rules"
            className="absolute left-2.5 top-2 text-amber-200 hover:text-white cursor-pointer"
          >
            <HelpCircle className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              onClose();
            }}
            aria-label="Close Free Gift Pack"
            className="absolute right-2.5 top-2 text-amber-200 hover:text-white cursor-pointer"
          >
            <X className="w-6 h-6 stroke-[3]" />
          </button>

          {showHelp && (
            <div className="mb-2 rounded-lg bg-black/55 border border-amber-300/35 p-2 text-[11px] text-amber-100">
              Invite friends or recharge all 5 Gift Packages to unlock the grand ₹2399 bonus chest!
            </div>
          )}

          {/* Top Orange Invite Banner Card */}
          <div className="rounded-lg bg-gradient-to-b from-[#ff9838] via-[#d95b12] to-[#a13108] p-2 border border-amber-300/45 shadow-inner">
            <div className="grid grid-cols-[132px_1fr] gap-2 items-center">
              {/* Left: Suitcase + ₹50 + Green SHARE button */}
              <div className="flex flex-col items-center">
                <div className="relative w-full">
                  <img
                    src="/assets/sprites/modal_gift_suitcase.png"
                    alt="Coin Suitcase"
                    referrerPolicy="no-referrer"
                    className="w-full h-[76px] object-cover rounded-md"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    soundFX.playCoin();
                    onShareInvite();
                  }}
                  className="btn-green-pill-3d -mt-2 w-full py-1 rounded-full text-[13px] font-black text-white tracking-wide active:scale-95 transition cursor-pointer"
                >
                  SHARE({Math.min(3, player.freeGiftShares)}/3)
                </button>
              </div>

              {/* Right: White Speech Bubble */}
              <div className="rounded-lg bg-[#fff7e8] p-2 text-[10.5px] leading-[1.35] text-[#9e3f16] font-semibold shadow">
                If you successfully invite friends to recharge, you will get ₹50.
                Successfully invite the second friend to recharge and you will get
                ₹100. If you successfully invite three friends, you will receive ₹150.
              </div>
            </div>
            <div className="mt-1.5 text-[10px] font-semibold text-amber-100/95">
              Share thr highest reward of <span className="text-yellow-300 font-extrabold">₹300</span>
            </div>
          </div>

          {/* 4-Step Progress Track to ₹2399 Chest */}
          <div className="mt-3 mb-2 px-1">
            <div className="relative flex items-center justify-between">
              <div className="absolute left-3 right-12 top-1/2 -translate-y-1/2 h-2 rounded-full bg-black/65 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-amber-400 to-yellow-300 transition-all duration-300"
                  style={{ width: `${Math.min(100, (boughtCount / 5) * 100)}%` }}
                />
              </div>

              {[1, 2, 3, 4].map((step) => {
                const reached = boughtCount >= step;
                const isBig = step === 4;
                return (
                  <div
                    key={step}
                    className={`relative z-10 rounded-full border-2 border-[#ffe259] flex items-center justify-center font-black text-white shadow ${
                      isBig ? 'w-9 h-9 text-[18px]' : 'w-6 h-6 text-[12px]'
                    } ${
                      reached
                        ? 'bg-gradient-to-b from-emerald-400 to-emerald-700'
                        : 'bg-gradient-to-b from-[#ff7714] to-[#c72f06]'
                    }`}
                  >
                    {step}
                  </div>
                );
              })}

              {/* Chest ₹2399 */}
              <div className="relative z-10 flex flex-col items-center">
                <img
                  src="/assets/sprites/modal_gift_chest.png"
                  alt="₹2399 Treasure Chest"
                  referrerPolicy="no-referrer"
                  className="w-14 h-10 object-contain"
                />
                <span className="-mt-2 px-1.5 py-0.2 rounded bg-black/80 text-[11px] font-black text-[#ffe45e] tabular-nums">
                  ₹2399
                </span>
              </div>
            </div>
            <p className="mt-1.5 text-center text-[10.5px] text-rose-100/90 font-medium">
              After all 5 gift packages are recharged,the reward will be{' '}
              <span className="text-[#ffe45e] font-extrabold">₹2399</span>
            </p>
          </div>

          {/* Scrollable Gift Pack Rows */}
          <div className="modal-scroll space-y-2 max-h-[250px] overflow-y-auto pr-1">
            {FREE_GIFT_PACKS.map((pack) => {
              const bought = player.freeGiftPacksBought.includes(pack.id);
              return (
                <div
                  key={pack.id}
                  className="relative rounded-lg bg-gradient-to-b from-[#fffef6] to-[#f8ebd2] px-2 py-2 border border-amber-300/70 shadow flex items-center justify-between gap-1.5"
                >
                  {/* Left: Coin suitcase + % Red Tag */}
                  <div className="relative w-[76px] shrink-0">
                    <img
                      src="/assets/sprites/modal_gift_suitcase.png"
                      alt={`Pack ₹${pack.price}`}
                      referrerPolicy="no-referrer"
                      className="w-[62px] h-[44px] object-cover rounded"
                    />
                    <span className="absolute -top-1.5 right-0 px-1.5 py-0.5 rounded bg-red-600 text-[9px] font-black text-white shadow -rotate-6">
                      {pack.bonusPct}
                    </span>
                    <span className="absolute bottom-0 left-1 text-[11px] font-black text-white drop-shadow-[0_1.5px_1px_#7a1004] tabular-nums">
                      ₹{pack.price}
                    </span>
                  </div>

                  {/* Middle: Cash bundle + VIP crown */}
                  <div className="flex items-center gap-1.5">
                    <div className="relative w-[48px] h-[46px] rounded bg-[#ffe2c4] border border-amber-300/60 flex flex-col items-center justify-center overflow-hidden">
                      <img
                        src="/assets/sprites/modal_gift_cash.png"
                        alt="Bonus cash"
                        referrerPolicy="no-referrer"
                        className="w-10 h-8 object-contain"
                      />
                      <span className="-mt-1.5 text-[9.5px] font-black text-[#8f1805] tabular-nums">
                        +₹{pack.cash}
                      </span>
                    </div>

                    <div className="relative w-[48px] h-[46px] rounded bg-[#ffe2c4] border border-amber-300/60 flex flex-col items-center justify-center overflow-hidden">
                      <img
                        src="/assets/sprites/modal_gift_vip.png"
                        alt="VIP points"
                        referrerPolicy="no-referrer"
                        className="w-10 h-8 object-contain"
                      />
                      <span className="-mt-1.5 text-[9.5px] font-black text-[#8f1805] tabular-nums">
                        +{pack.vip}
                      </span>
                    </div>
                  </div>

                  {/* Right: Glossy Green Buy Button with strikethrough original */}
                  <button
                    type="button"
                    onClick={() => {
                      soundFX.playCoin();
                      onBuyPack(pack.id, pack.price, pack.cash, pack.vip);
                    }}
                    className={`min-w-[84px] py-1 px-2 rounded-full flex flex-col items-center justify-center leading-tight active:scale-95 transition cursor-pointer ${
                      bought
                        ? 'bg-emerald-700/85 border border-emerald-300 text-white'
                        : 'btn-green-pill-3d text-white'
                    }`}
                  >
                    <span className="text-[9.5px] font-bold text-emerald-950 line-through decoration-red-600 decoration-2 tabular-nums">
                      ₹{pack.original}
                    </span>
                    <span className="text-[14px] font-black text-white tabular-nums">
                      {bought ? 'BOUGHT' : `₹${pack.price}`}
                    </span>
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
