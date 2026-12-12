import React, { useState } from 'react';
import {
  Check,
  Copy,
  Gamepad2,
  Gift,
  Headphones,
  MailOpen,
  ReceiptText,
  Share2,
  Volume2,
  VolumeX,
  Wallet,
  X,
} from 'lucide-react';
import { ModalType, PlayerState, TransactionRecord } from '../../types/app';
import { soundFX } from '../../utils/sound';

interface UtilityModalsProps {
  modal: ModalType;
  player: PlayerState;
  onClose: () => void;
  onAddCash: (amount: number, bonus: number) => void;
  onWithdraw: (amount: number, upiId: string) => boolean;
  onClaimMail: (mailId: string) => void;
  onMarkMailRead: (mailId: string) => void;
  onToggleSound: () => void;
  onUpdateName: (name: string) => void;
  onOpenModal: (modal: ModalType) => void;
  onReferBonus: () => void;
}

const TX_TYPE_LABELS: Record<TransactionRecord['type'], string> = {
  win: 'Game Win',
  bet: 'Wallet Bet',
  recharge: 'Add Cash',
  withdraw: 'Withdraw',
  bonus: 'Bonus',
  purchase: 'Reward Purchase',
};

const Shell: React.FC<{
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}> = ({ title, onClose, children }) => (
  <div
    className="fixed inset-0 z-[80] flex items-center justify-center bg-black/75 backdrop-blur-[2px] p-3"
    onClick={onClose}
  >
    <div
      className="relative w-full max-w-[366px] rounded-xl border-2 border-[#e5b34b] bg-gradient-to-b from-[#0f5c41] via-[#0a4330] to-[#06291d] shadow-[0_20px_44px_rgba(0,0,0,0.85)] overflow-hidden select-none"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between px-4 py-3 bg-gradient-to-b from-[#147451] to-[#0b4b34] border-b border-amber-300/35">
        <h2 className="font-arcade text-[21px] tracking-wide text-[#ffe87a] drop-shadow-[0_2px_0_#05261a]">
          {title}
        </h2>
        <button
          type="button"
          onClick={() => {
            soundFX.playClick();
            onClose();
          }}
          aria-label={`Close ${title}`}
          className="w-8 h-8 rounded-full bg-gradient-to-b from-[#ffe27a] to-[#c77508] border border-amber-100 text-[#5e2200] flex items-center justify-center active:scale-90 transition cursor-pointer"
        >
          <X className="w-5 h-5 stroke-[3]" />
        </button>
      </div>
      <div className="p-3.5 max-h-[75vh] overflow-y-auto modal-scroll">{children}</div>
    </div>
  </div>
);

export const UtilityModals: React.FC<UtilityModalsProps> = ({
  modal,
  player,
  onClose,
  onAddCash,
  onWithdraw,
  onClaimMail,
  onMarkMailRead,
  onToggleSound,
  onUpdateName,
  onOpenModal,
  onReferBonus,
}) => {
  const [selectedTopup, setSelectedTopup] = useState(100);
  const [withdrawAmt, setWithdrawAmt] = useState('100');
  const [upiId, setUpiId] = useState('player44068@upi');
  const [withdrawMsg, setWithdrawMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [nameInput, setNameInput] = useState(player.playerName);
  const [supportSent, setSupportSent] = useState(false);
  const [supportMsg, setSupportMsg] = useState('');

  if (modal === 'add_cash') {
    const packs = [
      { amount: 100, bonus: 15, tag: 'HOT' },
      { amount: 300, bonus: 55, tag: '+18%' },
      { amount: 500, bonus: 110, tag: '+22%' },
      { amount: 1000, bonus: 250, tag: 'BEST' },
      { amount: 3000, bonus: 800, tag: '+26%' },
      { amount: 5000, bonus: 1500, tag: 'VIP+' },
    ];
    const current = packs.find((p) => p.amount === selectedTopup) || packs[0];

    return (
      <Shell title="ADD CASH" onClose={onClose}>
        <div className="flex items-center justify-between rounded-lg bg-black/35 border border-emerald-300/20 px-3 py-2 mb-3">
          <span className="text-xs text-emerald-100/90 font-semibold">Current Wallet</span>
          <span className="text-base font-black text-[#ffd541] tabular-nums">
            ₹{player.balance.toFixed(2)}
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2 mb-3">
          {packs.map((p) => {
            const active = p.amount === selectedTopup;
            return (
              <button
                key={p.amount}
                type="button"
                onClick={() => {
                  soundFX.playClick();
                  setSelectedTopup(p.amount);
                }}
                className={`relative rounded-lg p-2.5 border text-center transition cursor-pointer ${
                  active
                    ? 'bg-gradient-to-b from-amber-300 to-amber-500 border-white text-amber-950 shadow-lg scale-[1.03]'
                    : 'bg-[#083827] border-emerald-400/30 text-white hover:border-amber-300/60'
                }`}
              >
                <span className="absolute -top-2 right-1 px-1.5 py-0.5 rounded bg-red-600 text-[8px] font-black text-white">
                  {p.tag}
                </span>
                <div className="text-[16px] font-black tabular-nums">₹{p.amount}</div>
                <div
                  className={`text-[10px] font-bold tabular-nums ${
                    active ? 'text-amber-950/90' : 'text-amber-300'
                  }`}
                >
                  +₹{p.bonus} Bonus
                </div>
              </button>
            );
          })}
        </div>

        <p className="text-[11px] text-emerald-100/80 mb-3 text-center">
          Virtual demo top-up instantly adds chips, VIP upgrade points, and unlocks Scratch Cards.
        </p>

        <button
          type="button"
          onClick={() => {
            soundFX.playCoin();
            onAddCash(current.amount, current.bonus);
            onClose();
          }}
          className="btn-addcash-3d w-full py-3 rounded-xl text-[16px] font-black text-[#7a2900] active:scale-97 transition cursor-pointer tabular-nums"
        >
          ADD ₹{current.amount} (+₹{current.bonus} FREE)
        </button>
      </Shell>
    );
  }

  if (modal === 'withdraw') {
    return (
      <Shell title="WITHDRAW" onClose={onClose}>
        <div className="rounded-lg bg-black/35 border border-emerald-300/20 p-3 mb-3 flex items-center justify-between">
          <div>
            <div className="text-[11px] text-emerald-200/80 font-semibold">Withdrawable Balance</div>
            <div className="text-[22px] font-black text-[#ffd541] tabular-nums">
              ₹{player.balance.toFixed(2)}
            </div>
          </div>
          <Wallet className="w-8 h-8 text-amber-300" />
        </div>

        <div className="space-y-2.5 mb-3">
          <div>
            <label className="block text-[11px] font-bold text-emerald-100 mb-1">
              UPI / Bank Account ID (Demo)
            </label>
            <input
              type="text"
              value={upiId}
              onChange={(e) => setUpiId(e.target.value)}
              className="w-full rounded-lg bg-black/40 border border-emerald-400/35 px-3 py-2 text-sm text-white focus:outline-none focus:border-amber-300"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-emerald-100 mb-1">
              Amount (₹)
            </label>
            <input
              type="number"
              min="1"
              value={withdrawAmt}
              onChange={(e) => setWithdrawAmt(e.target.value)}
              className="w-full rounded-lg bg-black/40 border border-emerald-400/35 px-3 py-2 text-sm text-white font-bold tabular-nums focus:outline-none focus:border-amber-300"
            />
          </div>
        </div>

        {withdrawMsg && (
          <div className="mb-3 rounded-lg bg-black/45 border border-amber-300/40 px-3 py-2 text-xs text-amber-200 font-semibold">
            {withdrawMsg}
          </div>
        )}

        <button
          type="button"
          onClick={() => {
            const val = Number(withdrawAmt);
            if (!val || val <= 0) {
              setWithdrawMsg('Enter a valid amount.');
              return;
            }
            const ok = onWithdraw(val, upiId.trim() || 'demo@upi');
            if (ok) {
              soundFX.playCoin();
              setWithdrawMsg(`Demo withdrawal of ₹${val.toFixed(2)} recorded!`);
            } else {
              soundFX.playLoss();
              setWithdrawMsg('Insufficient wallet balance. Try Add Cash or win a game first!');
            }
          }}
          className="btn-withdraw-3d w-full py-2.5 rounded-xl text-[15px] font-black text-[#0b4403] active:scale-97 transition cursor-pointer"
        >
          CONFIRM WITHDRAW
        </button>
      </Shell>
    );
  }

  if (modal === 'refer') {
    const inviteCode = `LUDO${player.playerId.slice(0, 5)}`;
    return (
      <Shell title="REFER & EARN" onClose={onClose}>
        <div className="rounded-xl bg-gradient-to-b from-amber-500/20 to-emerald-950/60 border border-amber-300/40 p-3.5 text-center mb-3">
          <div className="text-[12px] font-bold text-amber-200 mb-1">
            Invite Friends &amp; Earn Instant Commission
          </div>
          <div className="font-arcade text-[34px] text-[#ffe259] leading-none mb-2">
            ₹50 – ₹300
          </div>
          <p className="text-[11px] text-emerald-100/85">
            Share your invite code. Every friend who joins rewards your wallet with ₹50 bonus chips!
          </p>
        </div>

        <div className="flex items-center justify-between rounded-lg bg-black/45 border border-emerald-400/30 px-3 py-2 mb-3">
          <div>
            <div className="text-[10px] text-emerald-200/70">Your Referral Code</div>
            <div className="text-base font-black text-amber-300 tracking-wider">{inviteCode}</div>
          </div>
          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              navigator.clipboard?.writeText(inviteCode).catch(() => {});
              setCopied(true);
              setTimeout(() => setCopied(false), 1800);
            }}
            className="px-3 py-1.5 rounded-lg bg-emerald-700 border border-emerald-300/40 text-xs font-bold text-white flex items-center gap-1 cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            soundFX.playWin();
            onReferBonus();
          }}
          className="btn-green-pill-3d w-full py-2.5 rounded-xl text-sm font-black text-white flex items-center justify-center gap-2 active:scale-95 transition cursor-pointer"
        >
          <Share2 className="w-4 h-4" />
          <span>SHARE &amp; CLAIM ₹25 DEMO REFERRAL BONUS</span>
        </button>
      </Shell>
    );
  }

  if (modal === 'mail') {
    return (
      <Shell title="MAILBOX" onClose={onClose}>
        <div className="space-y-2.5">
          {player.mails.map((m) => (
            <div
              key={m.id}
              onClick={() => onMarkMailRead(m.id)}
              className={`rounded-lg border p-3 transition ${
                m.read
                  ? 'bg-black/25 border-emerald-400/20'
                  : 'bg-emerald-900/50 border-amber-300/45'
              }`}
            >
              <div className="flex items-start justify-between gap-2 mb-1">
                <div className="flex items-center gap-1.5 font-bold text-xs text-amber-200">
                  <MailOpen className="w-3.5 h-3.5 shrink-0" />
                  <span>{m.title}</span>
                </div>
                <span className="text-[10px] text-emerald-200/70 whitespace-nowrap">{m.date}</span>
              </div>
              <p className="text-[11px] text-emerald-100/85 leading-relaxed">{m.body}</p>
              {m.reward && (
                <div className="mt-2 flex justify-end">
                  <button
                    type="button"
                    disabled={m.claimed}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (m.claimed) return;
                      soundFX.playCoin();
                      onClaimMail(m.id);
                    }}
                    className={`px-3 py-1 rounded-full text-[11px] font-black cursor-pointer ${
                      m.claimed
                        ? 'bg-slate-600/60 text-slate-300 cursor-not-allowed'
                        : 'btn-gold-pill-3d !text-amber-950'
                    }`}
                  >
                    {m.claimed ? 'Claimed' : `Claim ₹${m.reward.toFixed(2)}`}
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </Shell>
    );
  }

  if (modal === 'records') {
    return (
      <Shell title="RECORDS" onClose={onClose}>
        {player.transactions.length === 0 ? (
          <p className="text-center text-xs text-emerald-200/75 py-8">No transactions yet.</p>
        ) : (
          <div className="space-y-2">
            {player.transactions.map((tx) => {
              const positive = tx.amount >= 0;
              return (
                <div
                  key={tx.id}
                  className="flex items-center justify-between rounded-lg bg-black/30 border border-emerald-400/20 px-3 py-2"
                >
                  <div>
                    <div className="text-xs font-bold text-white">{tx.title}</div>
                    <div className="text-[10px] text-emerald-200/70">{tx.timestamp}</div>
                  </div>
                  <div
                    className={`text-sm font-black tabular-nums ${
                      positive ? 'text-lime-300' : 'text-rose-400'
                    }`}
                  >
                    {positive ? '+' : '-'}₹{Math.abs(tx.amount).toFixed(2)}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Shell>
    );
  }

  if (modal === 'support') {
    return (
      <Shell title="CUSTOMER SUPPORT" onClose={onClose}>
        <div className="flex items-center gap-2.5 rounded-lg bg-black/30 border border-emerald-400/25 p-3 mb-3">
          <Headphones className="w-7 h-7 text-amber-300 shrink-0" />
          <div className="text-xs text-emerald-100">
            <div className="font-bold text-amber-200">24x7 Player Help Desk</div>
            <div>Account ID: {player.playerId} · VIP{player.vipLevel}</div>
          </div>
        </div>

        {supportSent ? (
          <div className="rounded-lg bg-emerald-800/50 border border-emerald-300/40 p-3 text-center text-xs text-emerald-100">
            Your ticket has been submitted! Our support team will reply in your Mailbox shortly.
          </div>
        ) : (
          <div className="space-y-2.5">
            <textarea
              rows={3}
              value={supportMsg}
              onChange={(e) => setSupportMsg(e.target.value)}
              placeholder="Describe your question about Ludo, VIP, Bonus Pot, or games..."
              className="w-full rounded-lg bg-black/40 border border-emerald-400/35 p-2.5 text-xs text-white placeholder:text-emerald-200/50 focus:outline-none focus:border-amber-300"
            />
            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                setSupportSent(true);
              }}
              className="btn-green-pill-3d w-full py-2 rounded-xl text-xs font-black text-white cursor-pointer"
            >
              SEND MESSAGE
            </button>
          </div>
        )}
      </Shell>
    );
  }

  if (modal === 'settings') {
    const gameHistory = player.gameHistory || [];
    const transactions = player.transactions || [];

    return (
      <Shell title="SETTINGS" onClose={onClose}>
        <div className="flex items-center gap-3 rounded-lg bg-black/35 border border-emerald-400/25 p-3 mb-3">
          <img
            src="/assets/sprites/avatar.png"
            alt={player.playerName}
            referrerPolicy="no-referrer"
            className="w-12 h-12 rounded-full border-2 border-amber-300 object-cover object-center shrink-0"
          />
          <div className="flex-1 min-w-0">
            <div className="text-xs text-emerald-200/75">ID: {player.playerId}</div>
            <div className="flex items-center gap-1.5 mt-1">
              <input
                type="text"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                maxLength={18}
                className="flex-1 min-w-0 rounded bg-black/45 border border-emerald-400/30 px-2 py-1 text-xs font-bold text-white"
              />
              <button
                type="button"
                onClick={() => {
                  soundFX.playClick();
                  if (nameInput.trim()) onUpdateName(nameInput.trim());
                }}
                className="px-2.5 py-1 rounded bg-amber-400 text-amber-950 text-xs font-black cursor-pointer"
              >
                Save
              </button>
            </div>
          </div>
        </div>

        {/* Player Match Stats: Total / Win / Lose */}
        <div className="grid grid-cols-3 gap-2 mb-3">
          <div className="rounded-lg bg-black/35 border border-emerald-400/25 py-2 px-2 text-center">
            <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-200/80">
              Total
            </div>
            <div className="mt-0.5 text-lg font-black text-white tabular-nums">
              {player.totalMatches || 0}
            </div>
          </div>
          <div className="rounded-lg bg-emerald-950/70 border border-emerald-400/40 py-2 px-2 text-center">
            <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-300">
              Win
            </div>
            <div className="mt-0.5 text-lg font-black text-lime-300 tabular-nums">
              {player.totalWins || 0}
            </div>
          </div>
          <div className="rounded-lg bg-rose-950/60 border border-rose-400/35 py-2 px-2 text-center">
            <div className="text-[10px] font-bold uppercase tracking-wider text-rose-300">
              Lose
            </div>
            <div className="mt-0.5 text-lg font-black text-rose-300 tabular-nums">
              {player.totalLosses || 0}
            </div>
          </div>
        </div>

        {/* Sound Effects Toggle */}
        <div className="mb-3.5">
          <button
            type="button"
            onClick={() => {
              onToggleSound();
            }}
            className="w-full flex items-center justify-between rounded-lg bg-black/30 border border-emerald-400/25 px-3 py-2.5 text-xs font-bold text-white cursor-pointer"
          >
            <span className="flex items-center gap-2">
              {player.soundEnabled ? (
                <Volume2 className="w-4 h-4 text-lime-300" />
              ) : (
                <VolumeX className="w-4 h-4 text-rose-400" />
              )}
              Sound Effects
            </span>
            <span
              className={`px-2 py-0.5 rounded text-[10px] font-black ${
                player.soundEnabled ? 'bg-emerald-500 text-emerald-950' : 'bg-slate-600 text-white'
              }`}
            >
              {player.soundEnabled ? 'ON' : 'OFF'}
            </span>
          </button>
        </div>

        {/* Section 1: Game Play History */}
        <section aria-label="Game Play History" className="mb-3.5">
          <div className="flex items-center justify-between mb-1.5 px-0.5">
            <h3 className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wide text-amber-300">
              <Gamepad2 className="w-3.5 h-3.5" />
              <span>Game Play History</span>
            </h3>
            <span className="text-[10px] font-bold text-emerald-200/70 tabular-nums">
              {gameHistory.length} {gameHistory.length === 1 ? 'record' : 'records'}
            </span>
          </div>

          <div className="rounded-lg bg-black/35 border border-emerald-400/25 p-2 max-h-[168px] overflow-y-auto modal-scroll space-y-1.5">
            {gameHistory.length === 0 ? (
              <p className="text-center text-[11px] text-emerald-200/70 py-4">
                No matches played yet. Play any game to view results here.
              </p>
            ) : (
              gameHistory.map((item) => {
                const isWin = item.result === 'win';
                return (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 rounded-md bg-black/35 border border-emerald-400/15 px-2.5 py-1.5"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-[11.5px] font-bold text-white truncate">
                        {item.gameName}
                      </div>
                      <div className="text-[10px] text-emerald-200/75 truncate tabular-nums">
                        {item.betAmount > 0 ? `Bet ₹${item.betAmount.toFixed(2)} · ` : ''}
                        {item.timestamp}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div
                        className={`text-[9.5px] font-black uppercase tracking-wider ${
                          isWin ? 'text-lime-300' : 'text-rose-400'
                        }`}
                      >
                        {isWin ? 'WIN' : 'LOSS'}
                      </div>
                      <div
                        className={`text-[12px] font-black tabular-nums ${
                          isWin ? 'text-lime-300' : 'text-rose-400'
                        }`}
                      >
                        {item.netAmount >= 0 ? '+' : '-'}₹{Math.abs(item.netAmount).toFixed(2)}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* Section 2: Transaction History */}
        <section aria-label="Transaction History">
          <div className="flex items-center justify-between mb-1.5 px-0.5">
            <h3 className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wide text-amber-300">
              <ReceiptText className="w-3.5 h-3.5" />
              <span>Transaction History</span>
            </h3>
            <span className="text-[10px] font-bold text-emerald-200/70 tabular-nums">
              {transactions.length} {transactions.length === 1 ? 'entry' : 'entries'}
            </span>
          </div>

          <div className="rounded-lg bg-black/35 border border-emerald-400/25 p-2 max-h-[168px] overflow-y-auto modal-scroll space-y-1.5">
            {transactions.length === 0 ? (
              <p className="text-center text-[11px] text-emerald-200/70 py-4">
                No wallet transactions yet.
              </p>
            ) : (
              transactions.map((tx) => {
                const positive = tx.amount >= 0;
                return (
                  <div
                    key={tx.id}
                    className="flex items-center justify-between gap-2 rounded-md bg-black/35 border border-emerald-400/15 px-2.5 py-1.5"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-[11.5px] font-bold text-white truncate">{tx.title}</div>
                      <div className="text-[10px] text-emerald-200/75 truncate">
                        {TX_TYPE_LABELS[tx.type] || 'Balance Update'} · {tx.timestamp}
                      </div>
                    </div>
                    <div
                      className={`text-[12px] font-black tabular-nums shrink-0 ${
                        positive ? 'text-lime-300' : 'text-rose-400'
                      }`}
                    >
                      {positive ? '+' : '-'}₹{Math.abs(tx.amount).toFixed(2)}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </Shell>
    );
  }

  if (modal === 'more') {
    const shortcuts: Array<{ label: string; desc: string; target: ModalType }> = [
      { label: 'Lucky Spin', desc: 'Daily free spin & win ₹200 or iPhone', target: 'lucky_spin' },
      { label: 'Bonus Pot', desc: 'Collect your golden welcome pot', target: 'bonus_pot' },
      { label: 'Free Gift Pack', desc: 'Share & claim ₹2399 chest', target: 'free_gift' },
      { label: 'Scratch Card', desc: 'Scratch lucky tickets up to ₹10,000', target: 'scratch_card' },
      { label: 'Daily Bonus Card', desc: 'Silver, Gold & Diamond 7-day cards', target: 'daily_bonus' },
      { label: 'VIP Club', desc: 'Daily coin rewards & cashback vault', target: 'vip' },
      { label: 'Refer & Earn', desc: 'Invite friends & claim bonus chips', target: 'refer' },
    ];
    return (
      <Shell title="MORE EVENTS" onClose={onClose}>
        <div className="grid grid-cols-2 gap-2">
          {shortcuts.map((s) => (
            <button
              key={s.label}
              type="button"
              onClick={() => {
                soundFX.playClick();
                onOpenModal(s.target);
              }}
              className="rounded-lg bg-black/35 border border-amber-300/30 p-3 text-left hover:border-amber-300 active:scale-95 transition cursor-pointer"
            >
              <div className="flex items-center gap-1.5 text-xs font-black text-amber-300 mb-1">
                <Gift className="w-3.5 h-3.5" />
                <span>{s.label}</span>
              </div>
              <div className="text-[10.5px] text-emerald-100/80 leading-snug">{s.desc}</div>
            </button>
          ))}
        </div>
      </Shell>
    );
  }

  return null;
};
