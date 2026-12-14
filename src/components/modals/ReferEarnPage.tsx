import React, { useState } from 'react';
import {
  Check,
  ChevronLeft,
  Copy,
  Download,
  Headphones,
  HelpCircle,
  Send,
  ShoppingCart,
  Volume2,
  X,
} from 'lucide-react';
import { ModalType, PlayerState } from '../../types/app';
import { soundFX } from '../../utils/sound';
import { APK_URL, REFERRAL_BONUS, copyShareText, referralShareText, shareOnPlatform, type ReferralClaim } from '../../referrals';

interface ReferEarnPageProps {
  player: PlayerState;
  onClose: () => void;
  onOpenModal: (modal: ModalType) => void;
  code: string | null;
  claims: Record<string, ReferralClaim>;
  guest: boolean;
  error: boolean;
  onRetry: () => void;
}

export const ReferEarnPage: React.FC<ReferEarnPageProps> = ({
  player,
  onClose,
  onOpenModal,
  code,
  claims,
  guest,
  error,
  onRetry,
}) => {
  const [activeTab, setActiveTab] = useState<'rules' | 'commission' | 'affiliates'>('rules');
  const entries = Object.entries(claims).sort((a, b) => b[1].createdAt - a[1].createdAt);
  const referrals = entries.length;
  const lifetimeIncome = entries.reduce((total, [, entry]) => total + entry.amount, 0);
  const [copied, setCopied] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [termsOpen, setTermsOpen] = useState(false);

  const earnLink = APK_URL;

  const flash = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((c) => (c === msg ? null : c));
    }, 2400);
  };

  const handleCopy = async () => {
    soundFX.playClick();
    try {
      await copyShareText(referralShareText(code));
      setCopied(true);
      flash(code ? 'Invite link and code copied!' : 'APK link copied!');
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      flash('Unable to copy. Select the link manually.');
    }
  };

  const handleCopyCode = async () => {
    if (!code) return;
    soundFX.playClick();
    try {
      await copyShareText(code);
      flash('Referral code copied!');
    } catch {
      flash('Unable to copy. Select the code manually.');
    }
  };

  const handleShare = (platform: string) => {
    soundFX.playClick();
    shareOnPlatform(platform, code);
  };

  const handleWallet = () => {
    soundFX.playClick();
    flash('Referral bonuses are credited to your game wallet automatically.');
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

        {/* Referral announcement */}
        <div className="bg-[#8c070a] px-3 py-1 flex items-center gap-2 text-[11px] font-semibold text-amber-100 overflow-hidden whitespace-nowrap">
          <Volume2 className="w-3.5 h-3.5 text-amber-300 shrink-0" />
          <span className="truncate">
            Invite friends and earn ₹{REFERRAL_BONUS} for every successful new signup.
          </span>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-2 pt-1.5 pb-3 space-y-2 modal-scroll">
          {/* Cream Player Summary Card */}
          <div className="rounded-xl bg-[#fff8dc] border border-amber-300/70 shadow-lg overflow-hidden">
            {/* Player Name + Rookie Star Badge */}
            <div className="px-3 py-2 flex items-center justify-between gap-2 border-b border-amber-800/15">
              <span className="text-[14px] font-semibold text-[#5a2210] truncate">
                {player.playerName}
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
                ['Lifetime referrals', error ? '—' : String(referrals)],
                ['Effective player', error ? '—' : String(referrals)],
                ['Subsidiaries', '0'],
                ['lifetime income', error ? '—' : `₹${lifetimeIncome}`],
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

            {/* Game wallet + existing action buttons */}
            <div className="p-3 flex items-center justify-between gap-2">
              <div className="flex-1">
                <div className="text-[12px] text-[#9e7640] font-medium">Game Wallet Balance</div>
                <div className="text-[26px] font-black text-black leading-tight tabular-nums">
                  ₹{player.balance.toFixed(2)}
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
                    onClick={handleWallet}
                    className="px-3 py-1.5 rounded-md bg-gradient-to-b from-[#ffad3b] via-[#f27112] to-[#c94a04] border border-amber-200/70 text-[11.5px] font-black text-white shadow active:scale-95 cursor-pointer"
                  >
                    GAME WALLET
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

          {/* Personal referral code, using the original cream card style */}
          <div className="rounded-xl bg-[#fff8dc] border border-amber-300/70 shadow-lg px-3 py-2">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0 flex-1">
                <div className="text-[10.5px] font-bold text-[#8f6736]">Your Referral Code</div>
                {code ? (
                  <div className="text-[22px] leading-tight font-black tracking-[.15em] text-[#5a2210] select-all">{code}</div>
                ) : (
                  <div role="status" className="text-[12px] font-semibold text-[#5a2210]">
                    {guest ? 'Login or sign up to get your code.' : error ? 'Referral service unavailable.' : 'Loading your referral code…'}
                  </div>
                )}
              </div>
              {code && (
                <button type="button" onClick={() => void handleCopyCode()} className="flex items-center gap-1 shrink-0 rounded bg-gradient-to-b from-[#ffe259] to-[#f4b83c] px-2.5 py-1.5 text-[11px] font-black text-[#5e1702] shadow active:scale-95">
                  <Copy className="w-3.5 h-3.5" />Copy Code
                </button>
              )}
              {error && !guest && (
                <button type="button" onClick={onRetry} className="rounded bg-amber-200 px-2 py-1.5 text-[11px] font-black text-[#5e1702]">Retry</button>
              )}
            </div>
            {error && code && <div role="status" className="text-[10px] text-[#9e0808] mt-1">Some referral details could not load. Retry to refresh.</div>}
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
                      Invite and Earn
                      <br />
                      From Each Friend
                    </div>
                    <div className="text-[36px] font-black text-[#fff500] leading-none drop-shadow-[0_2px_2px_rgba(120,0,20,0.6)]">
                      ₹{REFERRAL_BONUS}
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
                        title: 'Sign Up',
                        sub: 'with your referral code',
                        img: '/assets/sprites/refer/step_2.png',
                      },
                      {
                        num: 3,
                        title: `Get ₹${REFERRAL_BONUS}`,
                        sub: 'directly in your wallet',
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
                          className={`w-full aspect-[266/176] object-contain mt-1 block ${card.num === 3 ? "[clip-path:inset(6%_0_0_0)]" : ""}`}
                        />
                      </div>
                    ))}
                  </div>
                </div>

                {/* Original yellow banner artwork with an updated APK download offer */}
                <a href={APK_URL} download="Halo Ludo.apk" className="relative block rounded-xl overflow-hidden shadow bg-gradient-to-r from-[#ffd25a] via-[#ffbe32] to-[#ffdd65] aspect-[1004/632]" aria-label="Download Halo APK">
                  <div className="absolute inset-y-0 left-0 w-[49%] overflow-hidden">
                    <img src="/assets/sprites/refer/discount_banner.jpg" alt="" className="h-full w-[205%] max-w-none object-cover object-left" />
                  </div>
                  <div className="absolute top-[4%] right-[2%] w-[53%] aspect-square rounded-full bg-gradient-to-b from-[#ff164f] to-[#ed0086] shadow-lg flex flex-col items-center justify-center text-center text-[#fff500] px-3">
                    <Download className="w-7 h-7 mb-1 text-white" />
                    <div className="text-[clamp(16px,4.5vw,23px)] font-black leading-tight">Download<br />Halo APK</div>
                    <div className="mt-1 text-[11px] font-bold text-white">Install &amp; invite friends</div>
                  </div>
                </a>
              </>
            )}

            {activeTab === 'commission' && (
              <div className="p-3 text-center space-y-2">
                <div className="text-sm font-black text-[#8f0b0d]">Commission Summary</div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-lg bg-amber-100/80 border border-amber-300 p-2.5">
                    <div className="text-[10px] text-amber-900/70 font-bold">Total Commission</div>
                    <div className="text-lg font-black text-amber-950">{error ? '—' : `₹${lifetimeIncome}`}</div>
                  </div>
                  <div className="rounded-lg bg-amber-100/80 border border-amber-300 p-2.5">
                    <div className="text-[10px] text-amber-900/70 font-bold">Bonus per Signup</div>
                    <div className="text-lg font-black text-emerald-700">₹{REFERRAL_BONUS}</div>
                  </div>
                </div>
                <p className="text-[11px] text-amber-900/75">
                  ₹{REFERRAL_BONUS} is credited automatically when a new Firebase user signs up using your code.
                </p>
              </div>
            )}

            {activeTab === 'affiliates' && (
              <div className="p-4 text-center space-y-2">
                <div className="text-sm font-black text-[#8f0b0d]">
                  My Affiliates ({error ? "—" : referrals})
                </div>
                {error ? (
                  <p role="status" className="text-xs text-amber-900/70 py-4">Referral details are unavailable. Tap Retry to reload.</p>
                ) : referrals === 0 ? (
                  <p className="text-xs text-amber-900/70 py-4">
                    No invited friends yet. Tap Telegram, Facebook, or WhatsApp below to invite!
                  </p>
                ) : (
                  <div className="space-y-1.5 text-left">
                    {entries.map(([uid, entry], i) => (
                      <div
                        key={uid}
                        className="flex items-center justify-between rounded-lg bg-amber-100/80 px-3 py-2 text-xs"
                      >
                        <div><span className="font-bold text-amber-950">Invited Friend #{referrals - i}</span><div className="text-[10px] text-amber-800/80 mt-0.5">{new Date(entry.createdAt).toLocaleDateString('en-IN')}</div></div>
                        <span className="font-black text-emerald-700">+₹{entry.amount.toFixed(2)}</span>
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
            <a href={earnLink} download="Halo Ludo.apk" title={earnLink} className="flex items-center gap-1 min-w-0 text-[12px] font-medium text-amber-100">
              <Download className="w-3.5 h-3.5 shrink-0 text-[#ffe259]" />
              <span className="truncate">APK Link: {earnLink}</span>
            </a>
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
              onClick={() => handleShare('WhatsApp')}
              className="flex flex-col items-center gap-1 cursor-pointer active:scale-90 transition"
            >
              <span className="w-11 h-11 rounded-full bg-[#25d366] border-2 border-emerald-100 flex items-center justify-center text-white text-[18px] font-black shadow-lg">
                ✆
              </span>
              <span className="text-[11px] font-semibold text-amber-100">WhatsApp</span>
            </button>
          </div>
        </div>

        {/* Toast */}
        {toast && (
          <div role="status" className="pointer-events-none absolute top-14 left-1/2 -translate-x-1/2 z-50 px-3.5 py-1.5 rounded-xl bg-black/85 border border-amber-300 text-[11px] font-bold text-amber-200 w-max max-w-[90%] text-center shadow-xl">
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
                1. Share the APK link and your unique referral code with friends.
                <br />
                2. Each new Firebase account may enter one valid code during signup. Existing users and guests do not qualify.
                <br />
                3. ₹{REFERRAL_BONUS} is credited directly to the code owner’s game wallet once per eligible signup. Self-referrals are not allowed.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
