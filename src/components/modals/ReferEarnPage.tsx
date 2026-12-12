import React, { useState } from 'react';
import {
  Check,
  ChevronLeft,
  Copy,
  Headphones,
  HelpCircle,
  Send,
  ShoppingCart,
  Volume2,
  X,
} from 'lucide-react';
import { ModalType, PlayerState } from '../../types/app';
import { soundFX } from '../../utils/sound';

interface ReferEarnPageProps {
  player: PlayerState;
  onClose: () => void;
  onOpenModal: (modal: ModalType) => void;
  onConvertToWallet: (amount: number) => void;
}

export const ReferEarnPage: React.FC<ReferEarnPageProps> = ({
  player,
  onClose,
  onOpenModal,
  onConvertToWallet,
}) => {
  const [activeTab, setActiveTab] = useState<'rules' | 'commission' | 'affiliates'>('rules');
  const [referBalance, setReferBalance] = useState(0);
  const [referrals, setReferrals] = useState(0);
  const [lifetimeIncome, setLifetimeIncome] = useState(0);
  const [copied, setCopied] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [termsOpen, setTermsOpen] = useState(false);

  const earnLink = 'https://rumy.top/oRiExy';

  const flash = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((c) => (c === msg ? null : c));
    }, 2400);
  };

  const handleCopy = () => {
    soundFX.playClick();
    navigator.clipboard?.writeText(earnLink).catch(() => {});
    setCopied(true);
    flash('Earn Link copied to clipboard!');
    window.setTimeout(() => setCopied(false), 1800);
  };

  const handleShare = (platform: string) => {
    soundFX.playWin();
    navigator.clipboard?.writeText(earnLink).catch(() => {});
    setReferrals((r) => r + 1);
    setReferBalance((b) => b + 45);
    setLifetimeIncome((i) => i + 45);
    flash(`Shared on ${platform}! +₹45 demo referral bonus added.`);
  };

  const handleConvert = () => {
    if (referBalance <= 0) {
      soundFX.playLoss();
      flash('Share your link first to earn commission balance!');
      return;
    }
    const amt = referBalance;
    soundFX.playCoin();
    setReferBalance(0);
    onConvertToWallet(amt);
    flash(`Converted ₹${amt} to Game Wallet!`);
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/80">
      <div className="relative w-full sm:max-w-[420px] h-[100dvh] max-h-[100dvh] sm:h-[850px] sm:max-h-[94dvh] bg-[#a30b0d] flex flex-col overflow-hidden select-none sm:rounded-[22px] sm:border-2 sm:border-amber-400/50 shadow-2xl">
        {/* Top Crimson Header */}
        <div className="bg-gradient-to-b from-[#a8080c] to-[#7d0407] px-3 py-2.5 flex items-center justify-between border-b border-red-950/60">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                onClose();
              }}
              className="p-1 text-[#ffe97d] active:scale-90 cursor-pointer"
            >
              <ChevronLeft className="w-6 h-6 stroke-[2.5]" />
            </button>
            <h1 className="text-[21px] font-black italic text-[#fff26b] tracking-tight drop-shadow">
              Refer &amp; Earn
            </h1>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                setTermsOpen(true);
              }}
              className="px-2 py-0.5 rounded-lg border-2 border-[#ffe259] text-[12px] font-black text-[#ffe259] cursor-pointer active:scale-90"
            >
              T&amp;C
            </button>
            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                onClose();
                onOpenModal('support');
              }}
              className="text-[#ffe259] cursor-pointer active:scale-90"
            >
              <Headphones className="w-6 h-6" />
            </button>
          </div>
        </div>

        {/* Live Withdrawal Ticker */}
        <div className="bg-[#8c070a] px-3 py-1 flex items-center gap-2 text-[11px] font-semibold text-amber-100 overflow-hidden whitespace-nowrap">
          <Volume2 className="w-3.5 h-3.5 text-amber-300 shrink-0" />
          <span className="truncate">
            Rahul_902 just withdrawn 500Rs. &nbsp;&nbsp; Sanket7071 just withdrawn 1000Rs.
          </span>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-2 pt-1.5 pb-3 space-y-2 modal-scroll">
          {/* Cream Player Summary Card */}
          <div className="rounded-xl bg-[#fff8dc] border border-amber-300/70 shadow-lg overflow-hidden">
            {/* Player Name + Rookie Star Badge */}
            <div className="px-3 py-2 flex items-center justify-between gap-2 border-b border-amber-800/15">
              <span className="text-[14px] font-semibold text-[#5a2210] truncate">
                Player_{player.playerId.slice(0, 7)}
              </span>

              <div className="flex items-center gap-1.5 flex-1 max-w-[195px]">
                <img
                  src="/assets/sprites/refer/rookie_medal.png"
                  alt="Rookie Star"
                  referrerPolicy="no-referrer"
                  className="w-7 aspect-[81/101] object-contain shrink-0 block"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between text-[9.5px] font-bold text-[#6e3a1e]">
                    <span>Rookie Star</span>
                    <span className="text-amber-700/70">{Math.min(100, referrals * 20)}%</span>
                    <span className="text-amber-700/60">▸ Rookie Star</span>
                  </div>
                  <div className="h-1.5 mt-0.5 rounded-full bg-amber-900/15 overflow-hidden">
                    <div
                      className="h-full bg-amber-500 rounded-full transition-all"
                      style={{ width: `${Math.min(100, referrals * 20)}%` }}
                    />
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setTermsOpen(true)}
                className="text-amber-800/60 cursor-pointer"
              >
                <HelpCircle className="w-5 h-5" />
              </button>
            </div>

            {/* 4-Column Stat Table */}
            <div className="grid grid-cols-4 divide-x divide-amber-800/20 border-b border-amber-800/20 text-center">
              {[
                ['Lifetime referrals', String(referrals)],
                ['Effective player', String(referrals)],
                ['Subsidiaries', '0'],
                ['lifetime income', `₹${lifetimeIncome}`],
              ].map(([label, val]) => (
                <div key={label} className="py-1.5 px-1 flex flex-col justify-between">
                  <span className="text-[10.5px] leading-tight text-[#8f6736] font-medium">
                    {label}
                  </span>
                  <span className="text-[13px] font-bold text-[#4a2b13] mt-1 pt-1 border-t border-amber-800/15 tabular-nums">
                    {val}
                  </span>
                </div>
              ))}
            </div>

            {/* Balance + WITHDRAW + CONVERT GAME + Big Orange Shop Button */}
            <div className="p-3 flex items-center justify-between gap-2">
              <div className="flex-1">
                <div className="text-[12px] text-[#9e7640] font-medium">Current Balance</div>
                <div className="text-[26px] font-black text-black leading-tight tabular-nums">
                  ₹{referBalance}
                </div>
                <div className="flex items-center gap-2 mt-2">
                  <button
                    type="button"
                    onClick={() => {
                      soundFX.playClick();
                      onClose();
                      onOpenModal('withdraw');
                    }}
                    className="px-3.5 py-1.5 rounded-md bg-gradient-to-b from-[#6ce02b] via-[#3cb814] to-[#1e7a06] border border-lime-200/70 text-[12px] font-black text-[#083002] shadow active:scale-95 cursor-pointer"
                  >
                    WITHDRAW
                  </button>
                  <button
                    type="button"
                    onClick={handleConvert}
                    className="px-3 py-1.5 rounded-md bg-gradient-to-b from-[#ffad3b] via-[#f27112] to-[#c94a04] border border-amber-200/70 text-[11.5px] font-black text-white shadow active:scale-95 cursor-pointer"
                  >
                    CONVERT GAME
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  soundFX.playClick();
                  onClose();
                  onOpenModal('add_cash');
                }}
                className="w-[82px] h-[82px] rounded-2xl bg-gradient-to-b from-[#ff981a] via-[#f25c05] to-[#d93800] border-2 border-yellow-300 shadow-lg flex flex-col items-center justify-center active:scale-92 transition cursor-pointer shrink-0"
              >
                <ShoppingCart className="w-10 h-10 text-[#fff394] stroke-[2.2]" />
                <span className="text-[12px] font-black text-[#fff394] -mt-1">Shop</span>
              </button>
            </div>
          </div>

          {/* 3 Folder Tabs: Rules | My Commission | My Affiliates */}
          <div className="grid grid-cols-3 gap-1 pt-1">
            {[
              { id: 'rules' as const, label: 'Rules' },
              { id: 'commission' as const, label: 'My Commission' },
              { id: 'affiliates' as const, label: 'My Affiliates' },
            ].map((t) => {
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    soundFX.playClick();
                    setActiveTab(t.id);
                  }}
                  className={`py-2 rounded-t-lg text-[12.5px] font-black cursor-pointer transition ${
                    active
                      ? 'bg-[#fff200] text-[#9e0808] shadow'
                      : 'bg-[#6b0608] text-[#e0936d] hover:bg-[#7d0a0c]'
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </div>

          {/* Active Tab Panel */}
          <div className="rounded-b-xl bg-[#fff8dc] p-2 space-y-2.5 shadow-lg">
            {activeTab === 'rules' && (
              <>
                {/* Pink-Magenta Invite & Earn Banner */}
                <div className="rounded-xl bg-gradient-to-b from-[#ff165d] via-[#ff0c6c] to-[#f00894] p-2.5 shadow">
                  <div className="flex items-center justify-between gap-1 mb-2.5 px-1">
                    <div className="text-[15px] font-black text-[#fff5c2] leading-tight drop-shadow-[0_2px_1px_rgba(120,0,20,0.75)]">
                      Invite and Earn up to
                      <br />
                      From Each Friend
                    </div>
                    <div className="text-[36px] font-black text-[#fff500] leading-none drop-shadow-[0_2px_2px_rgba(120,0,20,0.6)]">
                      ₹3000
                    </div>
                  </div>

                  {/* 3 Numbered White Step Cards */}
                  <div className="grid grid-cols-3 gap-1.5">
                    {[
                      {
                        num: 1,
                        title: 'Share the Game',
                        sub: 'to Your Friends',
                        img: '/assets/sprites/refer/step_1.png',
                      },
                      {
                        num: 2,
                        title: 'Get ₹45',
                        sub: "after Friend's Installation",
                        img: '/assets/sprites/refer/step_2.png',
                      },
                      {
                        num: 3,
                        title: 'Get up to 30%',
                        sub: "Commission after Friend's Recharge",
                        img: '/assets/sprites/refer/step_3.png',
                      },
                    ].map((card) => (
                      <div
                        key={card.num}
                        className="relative rounded-lg bg-white p-1.5 flex flex-col justify-between overflow-hidden shadow"
                      >
                        <span className="absolute top-0 right-0 w-6 h-6 rounded-bl-xl bg-[#ff8c1a] text-white text-[11px] font-black flex items-center justify-center">
                          {card.num}
                        </span>
                        <div className="pr-4">
                          <div className="text-[11px] font-black text-slate-900 leading-tight">
                            {card.title}
                          </div>
                          <div className="text-[9px] font-medium text-slate-600 leading-tight mt-0.5">
                            {card.sub}
                          </div>
                        </div>
                        <img
                          src={card.img}
                          alt={card.title}
                          referrerPolicy="no-referrer"
                          className="w-full aspect-[266/176] object-contain mt-1 block"
                        />
                      </div>
                    ))}
                  </div>
                </div>

                {/* Yellow Discounts up to 25% Banner */}
                <div className="rounded-xl overflow-hidden shadow">
                  <img
                    src="/assets/sprites/refer/discount_banner.jpg"
                    alt="Discounts up to 25%"
                    className="w-full h-auto object-cover"
                  />
                </div>
              </>
            )}

            {activeTab === 'commission' && (
              <div className="p-3 text-center space-y-2">
                <div className="text-sm font-black text-[#8f0b0d]">Commission Summary</div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-lg bg-amber-100/80 border border-amber-300 p-2.5">
                    <div className="text-[10px] text-amber-900/70 font-bold">Total Commission</div>
                    <div className="text-lg font-black text-amber-950">₹{lifetimeIncome}</div>
                  </div>
                  <div className="rounded-lg bg-amber-100/80 border border-amber-300 p-2.5">
                    <div className="text-[10px] text-amber-900/70 font-bold">Commission Tier</div>
                    <div className="text-lg font-black text-emerald-700">30% Max</div>
                  </div>
                </div>
                <p className="text-[11px] text-amber-900/75">
                  Share your link via Telegram, Facebook, or WhatsApp below to earn instant ₹45
                  install rewards!
                </p>
              </div>
            )}

            {activeTab === 'affiliates' && (
              <div className="p-4 text-center space-y-2">
                <div className="text-sm font-black text-[#8f0b0d]">
                  My Affiliates ({referrals})
                </div>
                {referrals === 0 ? (
                  <p className="text-xs text-amber-900/70 py-4">
                    No invited friends yet. Tap Telegram, Facebook, or WhatsApp below to invite!
                  </p>
                ) : (
                  <div className="space-y-1.5 text-left">
                    {Array.from({ length: Math.min(5, referrals) }).map((_, i) => (
                      <div
                        key={i}
                        className="flex items-center justify-between rounded-lg bg-amber-100/80 px-3 py-2 text-xs"
                      >
                        <span className="font-bold text-amber-950">Invited Friend #{i + 1}</span>
                        <span className="font-black text-emerald-700">+₹45.00</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Fixed Bottom Crimson Share Bar */}
        <div className="bg-gradient-to-b from-[#9c0b0c] to-[#630305] border-t border-amber-400/35 px-3 pt-2 pb-2.5 space-y-2">
          {/* Earn Link + Copy Link */}
          <div className="rounded-lg bg-[#6e0507] border border-red-950/60 px-2.5 py-1.5 flex items-center justify-between gap-2">
            <span className="text-[12px] font-medium text-amber-100 truncate">
              Earn Link: &nbsp;{earnLink}
            </span>
            <button
              type="button"
              onClick={handleCopy}
              className="px-2 py-1 rounded bg-[#ffe259] text-[#5e1702] text-[10px] font-black leading-none flex items-center gap-1 shrink-0 active:scale-90 cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied' : 'Copy Link'}</span>
            </button>
          </div>

          {/* Telegram | Facebook | Whatsapp */}
          <div className="grid grid-cols-3 gap-2 pt-0.5">
            <button
              type="button"
              onClick={() => handleShare('Telegram')}
              className="flex flex-col items-center gap-1 cursor-pointer active:scale-90 transition"
            >
              <span className="w-11 h-11 rounded-full bg-[#2ca5e0] border-2 border-sky-200 flex items-center justify-center text-white shadow-lg">
                <Send className="w-5 h-5 -ml-0.5" />
              </span>
              <span className="text-[11px] font-semibold text-amber-100">Telegram</span>
            </button>

            <button
              type="button"
              onClick={() => handleShare('Facebook')}
              className="flex flex-col items-center gap-1 cursor-pointer active:scale-90 transition"
            >
              <span className="w-11 h-11 rounded-full bg-[#3b5998] border-2 border-blue-200 flex items-center justify-center text-white text-[22px] font-black shadow-lg">
                f
              </span>
              <span className="text-[11px] font-semibold text-amber-100">Facebook</span>
            </button>

            <button
              type="button"
              onClick={() => handleShare('Whatsapp')}
              className="flex flex-col items-center gap-1 cursor-pointer active:scale-90 transition"
            >
              <span className="w-11 h-11 rounded-full bg-[#25d366] border-2 border-emerald-100 flex items-center justify-center text-white text-[18px] font-black shadow-lg">
                ✆
              </span>
              <span className="text-[11px] font-semibold text-amber-100">Whatsapp</span>
            </button>
          </div>
        </div>

        {/* Toast */}
        {toast && (
          <div className="pointer-events-none absolute top-14 left-1/2 -translate-x-1/2 z-50 px-3.5 py-1.5 rounded-full bg-black/85 border border-amber-300 text-[11px] font-bold text-amber-200 whitespace-nowrap shadow-xl">
            {toast}
          </div>
        )}

        {/* T&C Info Modal */}
        {termsOpen && (
          <div
            className="absolute inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
            onClick={() => setTermsOpen(false)}
          >
            <div
              className="w-full max-w-[330px] rounded-2xl bg-[#fff8dc] border-2 border-amber-500 p-4 text-[#4a1c0b] space-y-2"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-amber-800/20 pb-2">
                <span className="text-sm font-black text-[#9e0808]">Referral Terms &amp; Rules</span>
                <button
                  type="button"
                  onClick={() => setTermsOpen(false)}
                  className="text-amber-900 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <p className="text-xs leading-relaxed">
                1. Share your personal Earn Link with friends.
                <br />
                2. Earn ₹45 bonus on every friend install and up to 30% commission on their games.
                <br />
                3. Tap CONVERT GAME anytime to transfer referral balance to your main wallet.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
