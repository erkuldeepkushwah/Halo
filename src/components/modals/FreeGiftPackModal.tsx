import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, HelpCircle, X } from 'lucide-react';
import { FREE_GIFT_PACKS } from '../../data/lobbyData';
import { PlayerState } from '../../types/app';
import { soundFX } from '../../utils/sound';
import { ShareModal } from './ShareModal';

interface FreeGiftPackModalProps {
  player: PlayerState;
  onClose: () => void;
  onShareInvite: () => void;
  onBuyPack: (
    packId: string,
    price: number,
    cash: number,
    vip: number
  ) => { ok: boolean; message: string };
}

export const FreeGiftPackModal: React.FC<FreeGiftPackModalProps> = ({
  player,
  onClose,
  onShareInvite,
  onBuyPack,
}) => {
  const [showHelp, setShowHelp] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [alertState, setAlertState] = useState<{
    type: 'error' | 'success';
    text: string;
  } | null>(null);

  const boughtCount = player.freeGiftPacksBought.length;

  const handlePurchaseClick = (pack: (typeof FREE_GIFT_PACKS)[number]) => {
    const res = onBuyPack(pack.id, pack.price, pack.cash, pack.vip);
    if (res.ok) {
      soundFX.playCoin();
      setAlertState({ type: 'success', text: res.message });
    } else {
      soundFX.playLoss();
      setAlertState({ type: 'error', text: res.message });
    }
  };

  return (
    <div
      className="fixed inset-0 z-[85] flex items-center justify-center bg-black/80 p-3"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-[372px] select-none"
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

          {/* Real-Time Wallet Balance Header */}
          <div className="flex items-center justify-between gap-2 rounded-lg bg-black/40 border border-amber-300/35 px-3 py-1.5 mb-2">
            <span className="text-[11px] font-bold text-amber-100/90">Wallet Balance</span>
            <span
              data-testid="gift-pack-wallet-balance"
              className="text-[14px] font-black text-[#ffe45e] tabular-nums"
            >
              ₹{player.balance.toFixed(2)}
            </span>
          </div>

          {/* Inline Insufficient Balance / Purchase Success Alert */}
          {alertState && (
            <div
              role="alert"
              className={`mb-2 flex items-start gap-2 rounded-lg border px-2.5 py-2 text-[11px] font-bold leading-snug shadow-md ${
                alertState.type === 'error'
                  ? 'bg-rose-950/95 border-rose-400/80 text-rose-100'
                  : 'bg-emerald-950/95 border-emerald-400/80 text-emerald-100'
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

          {showHelp && (
            <div className="mb-2 rounded-lg bg-black/55 border border-amber-300/35 p-2 text-[11px] text-amber-100">
              Pack price is deducted directly from your main wallet balance. Purchase all 5 Gift
              Card packs to unlock the ₹2399 grand bonus chest!
            </div>
          )}

          {/* Top Orange Invite Banner Card */}
          <div className="rounded-lg bg-gradient-to-b from-[#ff9838] via-[#d95b12] to-[#a13108] p-2 border border-amber-300/45 shadow-inner">
            <div className="grid grid-cols-[132px_1fr] gap-2 items-center">
              {/* Left: Suitcase + Green SHARE button */}
              <div className="flex flex-col items-center gap-1.5">
                <div className="relative w-full aspect-[430/225] rounded-md overflow-hidden flex items-center justify-center">
                  <img
                    src="/assets/sprites/modal_gift_suitcase.png"
                    alt="Coin Suitcase"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain object-center block"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    soundFX.playClick();
                    setShowShareModal(true);
                  }}
                  className="btn-green-pill-3d w-full py-1 rounded-full text-[12.5px] font-black text-white tracking-wide active:scale-95 transition cursor-pointer"
                >
                  SHARE({Math.min(3, player.freeGiftShares)}/3)
                </button>
              </div>

              {/* Right: White Speech Bubble */}
              <div className="rounded-lg bg-[#fff7e8] p-2 text-[10.5px] leading-[1.35] text-[#9e3f16] font-semibold shadow">
                If you successfully invite friends to recharge, you will get ₹50. Successfully
                invite the second friend to recharge and you will get ₹100. If you successfully
                invite three friends, you will receive ₹150.
              </div>
            </div>
            <div className="mt-1.5 text-[10px] font-semibold text-amber-100/95">
              Share highest reward of <span className="text-yellow-300 font-extrabold">₹300</span>
            </div>
          </div>

          {/* 4-Step Progress Track to ₹2399 Chest */}
          <div className="mt-2.5 mb-2 px-1">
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
                  className="w-14 aspect-[3/2] object-contain block"
                />
                <span className="mt-0.5 px-1.5 py-[1px] rounded bg-black/80 text-[10.5px] leading-none font-black text-[#ffe45e] tabular-nums">
                  ₹2399
                </span>
              </div>
            </div>
            <p className="mt-1.5 text-center text-[10.5px] text-rose-100/90 font-medium">
              After all 5 gift packs are purchased, the bonus reward will be{' '}
              <span className="text-[#ffe45e] font-extrabold">₹2399</span>
            </p>
          </div>

          {/* Scrollable Gift Pack Rows */}
          <div className="modal-scroll space-y-2 max-h-[220px] overflow-y-auto pr-1">
            {FREE_GIFT_PACKS.map((pack) => {
              const bought = player.freeGiftPacksBought.includes(pack.id);
              const canAfford = player.balance >= pack.price;
              return (
                <div
                  key={pack.id}
                  className="relative rounded-lg bg-gradient-to-b from-[#fffef6] to-[#f8ebd2] px-2 py-2 border border-amber-300/70 shadow flex items-center justify-between gap-1.5"
                >
                  {/* Left: Coin suitcase + % Red Tag */}
                  <div className="relative w-[80px] shrink-0 flex flex-col items-center">
                    <div className="w-[72px] aspect-[430/225] rounded overflow-hidden flex items-center justify-center">
                      <img
                        src="/assets/sprites/modal_gift_suitcase.png"
                        alt={`Pack ₹${pack.price}`}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-contain block"
                      />
                    </div>
                    <span className="absolute -top-1.5 right-0 px-1.5 py-0.5 rounded bg-red-600 text-[8.5px] leading-none font-black text-white shadow -rotate-6">
                      {pack.bonusPct}
                    </span>
                    <span className="mt-0.5 text-[10.5px] leading-none font-black text-[#8f1805] tabular-nums">
                      ₹{pack.price}
                    </span>
                  </div>

                  {/* Middle: Bonus voucher + VIP crown */}
                  <div className="flex items-center gap-1.5">
                    <div className="relative w-[54px] h-[52px] p-1 rounded bg-[#ffe2c4] border border-amber-300/60 flex flex-col items-center justify-center gap-0.5 overflow-hidden">
                      <img
                        src="/assets/sprites/modal_gift_cash.png"
                        alt="Bonus gift"
                        referrerPolicy="no-referrer"
                        className="w-6 h-6 aspect-square object-contain block"
                      />
                      <span className="text-[9px] leading-none font-black text-[#8f1805] tabular-nums">
                        +₹{pack.cash}
                      </span>
                    </div>

                    <div className="relative w-[54px] h-[52px] p-1 rounded bg-[#ffe2c4] border border-amber-300/60 flex flex-col items-center justify-center gap-0.5 overflow-hidden">
                      <img
                        src="/assets/sprites/modal_gift_vip.png"
                        alt="VIP points"
                        referrerPolicy="no-referrer"
                        className="w-6 h-6 aspect-square object-contain block"
                      />
                      <span className="text-[9px] leading-none font-black text-[#8f1805] tabular-nums">
                        +{pack.vip}
                      </span>
                    </div>
                  </div>

                  {/* Right: Buy Button with Balance Check */}
                  <div className="flex flex-col items-end gap-0.5">
                    <button
                      type="button"
                      disabled={bought}
                      aria-label={
                        bought
                          ? `Gift pack ₹${pack.price} already bought`
                          : `Buy Gift Pack ₹${pack.price}`
                      }
                      onClick={() => handlePurchaseClick(pack)}
                      className={`min-w-[84px] py-1 px-2 rounded-full flex flex-col items-center justify-center leading-tight active:scale-95 transition ${
                        bought
                          ? 'bg-emerald-700/85 border border-emerald-300 text-white cursor-not-allowed'
                          : canAfford
                          ? 'btn-green-pill-3d text-white cursor-pointer'
                          : 'bg-gradient-to-b from-slate-500 to-slate-700 border border-rose-300/80 text-white/95 cursor-pointer'
                      }`}
                    >
                      <span className="text-[9.5px] font-bold text-slate-950/75 line-through decoration-red-600 decoration-2 tabular-nums">
                        ₹{pack.original}
                      </span>
                      <span className="text-[13.5px] font-black text-white tabular-nums">
                        {bought ? 'BOUGHT' : `₹${pack.price}`}
                      </span>
                    </button>
                    {!bought && !canAfford && (
                      <span className="text-[8.5px] font-extrabold text-rose-700 leading-none">
                        Low Balance
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {showShareModal && (
        <ShareModal
          earnLink="https://rumy.top/oRiExy"
          onClose={() => setShowShareModal(false)}
          onShared={() => {
            onShareInvite();
          }}
        />
      )}
    </div>
  );
};
