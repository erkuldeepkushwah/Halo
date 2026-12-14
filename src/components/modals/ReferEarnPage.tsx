import React, { useState } from 'react';
import { ChevronLeft, Copy, Download, Headphones, Send, X } from 'lucide-react';
import type { ModalType, PlayerState } from '../../types/app';
import { APK_URL, REFERRAL_BONUS, copyShareText, referralShareText, shareOnPlatform, type ReferralClaim } from '../../referrals';

interface ReferEarnPageProps {
  player: PlayerState;
  code: string | null;
  claims: Record<string, ReferralClaim>;
  guest: boolean;
  error: boolean;
  onRetry: () => void;
  onClose: () => void;
  onOpenModal: (modal: ModalType) => void;
}

export const ReferEarnPage: React.FC<ReferEarnPageProps> = ({ player, code, claims, guest, error, onRetry, onClose, onOpenModal }) => {
  const [tab, setTab] = useState<'rules' | 'commission' | 'affiliates'>('rules');
  const [feedback, setFeedback] = useState('');
  const [terms, setTerms] = useState(false);
  const entries = Object.entries(claims).sort((a, b) => b[1].createdAt - a[1].createdAt);
  const total = entries.reduce((sum, [, entry]) => sum + entry.amount, 0);
  const copy = async (value: string, label: string) => {
    try { await copyShareText(value); setFeedback(label); }
    catch { setFeedback('Copy unavailable. Select the link or code manually.'); }
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/80">
      <div className="relative w-full sm:max-w-[420px] h-[100dvh] sm:h-[850px] sm:max-h-[94dvh] bg-[#a30b0d] flex flex-col overflow-hidden sm:rounded-[22px] sm:border-2 sm:border-amber-400/50 shadow-2xl">
        <header className="bg-gradient-to-b from-[#a8080c] to-[#7d0407] px-3 py-3 flex items-center justify-between text-[#fff26b]">
          <div className="flex items-center gap-1.5"><button type="button" aria-label="Back" onClick={onClose} className="p-1 cursor-pointer"><ChevronLeft className="w-6 h-6" /></button><h1 className="text-[21px] font-black italic">Refer &amp; Earn</h1></div>
          <div className="flex items-center gap-3"><button type="button" onClick={() => setTerms(true)} className="border border-amber-300 rounded-lg px-2 py-1 font-black text-xs">T&amp;C</button><button type="button" aria-label="Support" onClick={() => { onClose(); onOpenModal('support'); }}><Headphones className="w-6 h-6" /></button></div>
        </header>
        <div className="flex-1 overflow-y-auto px-3 py-3 space-y-3 modal-scroll">
          <div className="rounded-xl bg-[#fff8dc] border border-amber-300/70 shadow-lg p-3 text-[#5a2210]">
            <div className="font-bold text-sm truncate">{player.playerName}</div>
            <div className="grid grid-cols-2 mt-3 gap-2 text-center">
              <div className="bg-amber-100 border border-amber-300 rounded-lg p-2"><p className="text-[11px]">Successful Referrals</p><strong className="text-2xl tabular-nums">{entries.length}</strong></div>
              <div className="bg-amber-100 border border-amber-300 rounded-lg p-2"><p className="text-[11px]">Lifetime Referral Bonus</p><strong className="text-2xl tabular-nums text-emerald-800">₹{total}</strong></div>
            </div>
            <div className="mt-3 border-t border-amber-800/20 pt-3 flex justify-between items-center gap-2">
              <div><p className="text-xs">Wallet Balance</p><p className="text-2xl font-black tabular-nums">₹{player.balance.toFixed(2)}</p></div>
              <p className="text-[11px] max-w-[135px] text-right">Bonus credited directly to game wallet.</p>
            </div>
          </div>
          <div className="rounded-xl bg-[#fff8dc] border border-amber-300 p-3 text-[#5a2210] space-y-2">
            <p className="text-xs font-bold">Your Referral Code</p>
            {code ? <div className="flex items-center justify-between gap-2"><strong className="text-3xl tracking-[.18em] font-black select-all">{code}</strong><button type="button" onClick={() => void copy(code, 'Referral code copied!')} className="rounded-lg bg-[#f3c84a] px-3 py-2 text-xs font-black flex items-center gap-1"><Copy className="w-4 h-4" /> Copy</button></div> : <div role="status" className="text-sm">{guest ? 'Sign up or log in to get your referral code.' : error ? 'Referral service is unavailable.' : 'Loading your referral code…'}{error && !guest && <button type="button" onClick={onRetry} className="ml-2 underline font-bold">Retry</button>}</div>}
          </div>
          <nav className="grid grid-cols-3 gap-1" aria-label="Referral details">
            {([['rules', 'Rules'], ['commission', 'My Commission'], ['affiliates', 'My Affiliates']] as const).map(([key, label]) => <button key={key} type="button" onClick={() => setTab(key)} className={`py-2 rounded-lg text-xs font-black ${tab === key ? 'bg-[#fff200] text-[#9e0808]' : 'bg-[#6b0608] text-[#ffe2aa]'}`}>{label}</button>)}
          </nav>
          <div className="rounded-xl bg-[#fff8dc] p-3 text-[#5a2210] space-y-3 shadow-lg">
            {tab === 'rules' && <><div className="rounded-xl bg-gradient-to-b from-[#ff165d] to-[#d90070] text-amber-100 p-4 text-center"><p className="text-sm font-bold">Invite a new player</p><p className="text-4xl font-black text-[#fff500]">₹{REFERRAL_BONUS}</p><p className="text-sm font-bold">for each successful referral</p></div><ol className="list-decimal pl-5 text-sm space-y-2"><li>Share the APK download link and your code.</li><li>Your friend enters your code during a new Sign Up.</li><li>₹100 bonus goes directly to your game wallet.</li></ol></>}
            {tab === 'commission' && <div className="text-center py-3"><p className="text-sm font-bold">Total credited</p><p className="text-3xl font-black text-emerald-800">₹{total}</p><p className="text-xs mt-2">₹100 per successful signup.</p></div>}
            {tab === 'affiliates' && <><h2 className="font-black text-sm">Successful Referrals ({entries.length})</h2>{entries.length === 0 ? <p className="text-xs py-3 text-center">No successful referrals yet.</p> : entries.map(([uid, entry], i) => <div key={uid} className="rounded-lg bg-amber-100 p-2 flex justify-between items-center text-xs"><div><strong>Invited Friend #{entries.length - i}</strong><p className="mt-1">{new Date(entry.createdAt).toLocaleDateString('en-IN')}</p></div><strong className="text-emerald-700">+₹{entry.amount.toFixed(2)}</strong></div>)}</>}
          </div>
        </div>
        <footer className="bg-gradient-to-b from-[#9c0b0c] to-[#630305] border-t border-amber-400/35 px-3 pt-3 pb-4 space-y-2 text-amber-100">
          <a href={APK_URL} download="Halo Ludo.apk" className="flex items-center justify-center gap-2 rounded-lg bg-gradient-to-b from-[#fff276] to-[#e6a527] text-[#5e1702] py-2.5 font-black"><Download className="w-5 h-5" /> Download Halo APK</a>
          <p className="text-xs break-all select-all">{APK_URL}</p>
          <button type="button" onClick={() => void copy(referralShareText(code), 'Download link and referral code copied!')} className="w-full rounded-lg bg-[#6e0507] border border-amber-300/50 py-2 flex items-center justify-center gap-2 text-sm font-bold"><Copy className="w-4 h-4" /> Copy Invite Link</button>
          <div className="grid grid-cols-3 gap-2">{[['Telegram','#2ca5e0'], ['Facebook','#3b5998'], ['WhatsApp','#25d366']].map(([platform, color]) => <button key={platform} type="button" onClick={() => shareOnPlatform(platform, code)} className="flex flex-col items-center gap-1 text-[11px] font-bold"><span style={{ backgroundColor: color }} className="w-10 h-10 rounded-full border border-white/60 flex items-center justify-center text-white"><Send className="w-5 h-5" /></span>{platform}</button>)}</div>
          {feedback && <p role="status" className="text-center text-xs">{feedback}</p>}
        </footer>
        {terms && <div className="absolute inset-0 bg-black/75 flex items-center justify-center p-4"><div className="rounded-xl bg-[#fff8dc] p-4 max-w-[330px] space-y-3 text-[#5a2210]"><div className="flex justify-between font-black">Referral Rules <button type="button" aria-label="Close rules" onClick={() => setTerms(false)}><X className="w-5 h-5" /></button></div><p className="text-sm">Each new Firebase account may use one valid referral code. Existing accounts and guest accounts do not qualify. A user cannot refer their own account. ₹100 game bonus is credited once per eligible signup.</p></div></div>}
      </div>
    </div>
  );
};
