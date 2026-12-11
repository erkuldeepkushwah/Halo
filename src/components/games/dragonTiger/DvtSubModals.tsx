import React, { useEffect, useState } from 'react';
import { History, MapPin, ScrollText, Trophy, Users, Volume2, VolumeX, X } from 'lucide-react';
import {
  ALL_DVT_CHIPS,
  CasinoChip,
  DVT_EMOTES,
  DvtOutcome,
  MAGIC_GIFTS,
  ONLINE_PLAYERS,
  OnlinePlayerEntry,
  PlayingCard,
  QUICK_CHAT_LINES,
  ResultOctagon,
  TOP_WINNERS,
  drawRandomCard,
} from './dvtData';
import { soundFX } from '../../../utils/sound';

/* =========================================================
   1. TREND MODAL (Exact copy of Screenshot 21-22-50)
   ========================================================= */
export const TrendModal: React.FC<{
  history: DvtOutcome[];
  onClose: () => void;
}> = ({ history, onClose }) => {
  const last50 = history.slice(-50);
  const dCount = last50.filter((h) => h === 'D').length;
  const tCount = last50.filter((h) => h === 'T').length;
  const tieCount = last50.filter((h) => h === 'Tie').length;
  const total = last50.length || 1;
  const dPct = Math.round((dCount / total) * 100);
  const tPct = Math.round((tCount / total) * 100);

  const recent12 = last50.slice(-12);

  // Build Bead Road (10 columns x 5 rows, filled column-by-column like authentic baccarat/DVT)
  const beadGrid: (DvtOutcome | null)[][] = Array.from({ length: 5 }, () =>
    Array(10).fill(null)
  );
  last50.forEach((item, idx) => {
    const col = Math.floor(idx / 5);
    const row = idx % 5;
    if (col < 10) beadGrid[row][col] = item;
  });

  // Build Big Road streaks (consecutive columns, max 14 columns x 6 rows)
  const streakCols: DvtOutcome[][] = [];
  last50.forEach((item) => {
    const lastCol = streakCols[streakCols.length - 1];
    if (!lastCol || lastCol[0] !== item || lastCol.length >= 6) {
      streakCols.push([item]);
    } else {
      lastCol.push(item);
    }
  });
  const displayStreaks = streakCols.slice(-14);

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/75 backdrop-blur-[2px] p-3"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-[366px] rounded-xl bg-[#182032] border border-slate-500/40 shadow-[0_20px_50px_rgba(0,0,0,0.85)] overflow-hidden select-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="relative flex items-center justify-center py-3 bg-[#141b2b] border-b border-slate-700/70">
          <h3 className="text-[20px] font-extrabold text-white tracking-wide">Trend</h3>
          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              onClose();
            }}
            aria-label="Close Trend"
            className="absolute right-3 w-8 h-8 rounded-full border-2 border-white/80 text-white flex items-center justify-center active:scale-90 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-3 space-y-2.5">
          {/* Dragon vs Tiger % Split Bar */}
          <div className="relative h-12 rounded-lg overflow-hidden border border-indigo-400/50 flex items-center shadow-inner">
            <div
              className="h-full bg-gradient-to-r from-[#3b4de0] via-[#5469f2] to-[#7487ff] flex items-center pl-2"
              style={{ width: `${Math.max(25, Math.min(75, dPct))}%` }}
            />
            <div className="h-full flex-1 bg-gradient-to-r from-[#df9c4f] via-[#d08234] to-[#b8671c]" />

            {/* Overlay icons & percentages */}
            <div className="absolute inset-0 flex items-center justify-between px-2">
              <div className="flex items-center gap-2">
                <img
                  src="/assets/sprites/dvt/trend_dragon.png"
                  alt="Dragon"
                  referrerPolicy="no-referrer"
                  className="w-9 h-9 rounded-full border border-sky-200/70 object-cover"
                />
                <span className="text-[17px] font-black text-white tabular-nums drop-shadow">
                  {dPct}%
                </span>
              </div>
              <span className="text-[13px] font-extrabold text-white drop-shadow">
                Last {last50.length} rounds
              </span>
              <div className="flex items-center gap-2">
                <span className="text-[17px] font-black text-white tabular-nums drop-shadow">
                  {tPct}%
                </span>
                <img
                  src="/assets/sprites/dvt/trend_tiger.png"
                  alt="Tiger"
                  referrerPolicy="no-referrer"
                  className="w-9 h-9 rounded-full border border-amber-200/70 object-cover"
                />
              </div>
            </div>
          </div>

          {/* Recent 12 Strip */}
          <div className="rounded-lg bg-[#1d273b] border border-slate-600/40 px-2 py-2 flex items-center justify-between gap-0.5">
            {recent12.map((item, idx) => (
              <ResultOctagon
                key={idx}
                outcome={item}
                size="sm"
                isNew={idx === recent12.length - 1}
              />
            ))}
          </div>

          {/* Road Header */}
          <div className="text-center text-[17px] font-extrabold text-[#ffe37d] tracking-wide">
            Road
          </div>

          {/* Upper 10x5 Bead Road Grid */}
          <div className="rounded-lg bg-[#1e2940] border border-slate-600/40 p-2">
            <div className="grid grid-cols-10 gap-1.5">
              {beadGrid.map((row, rIdx) =>
                row.map((cell, cIdx) => {
                  const linearIdx = cIdx * 5 + rIdx;
                  const isNewest = linearIdx === last50.length - 1;
                  return (
                    <div key={`${rIdx}-${cIdx}`} className="flex items-center justify-center h-6">
                      {cell ? (
                        <ResultOctagon outcome={cell} size="sm" isNew={isNewest} />
                      ) : (
                        <span className="w-4 h-4 rounded-full bg-slate-800/70" />
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Lower Big Road Streak Grid (14 cols x 6 rows) */}
          <div className="rounded-lg bg-[#1c2438] border border-slate-600/40 p-2">
            <div className="grid grid-cols-14 gap-1">
              {Array.from({ length: 6 }, (_, rowIdx) =>
                Array.from({ length: 14 }, (_, colIdx) => {
                  const val = displayStreaks[colIdx]?.[rowIdx] || null;
                  return (
                    <div
                      key={`${rowIdx}-${colIdx}`}
                      className="flex items-center justify-center h-[19px]"
                    >
                      {val ? (
                        <ResultOctagon outcome={val} size="xs" />
                      ) : (
                        <span
                          className="w-[15px] h-[15px] bg-[#131926]"
                          style={{
                            clipPath:
                              'polygon(30% 0%, 70% 0%, 100% 30%, 100% 70%, 70% 100%, 30% 100%, 0% 70%, 0% 30%)',
                          }}
                        />
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Bottom Summary Bar */}
          <div className="grid grid-cols-4 gap-1.5 pt-1 text-[13px] font-black tabular-nums">
            <div className="rounded bg-[#131a29] py-1.5 px-2 flex items-center justify-center gap-1.5">
              <ResultOctagon outcome="D" size="xs" />
              <span className="text-[#87a2ff]">{dCount}</span>
            </div>
            <div className="rounded bg-[#131a29] py-1.5 px-2 flex items-center justify-center gap-1.5">
              <ResultOctagon outcome="T" size="xs" />
              <span className="text-[#f5b461]">{tCount}</span>
            </div>
            <div className="rounded bg-[#131a29] py-1.5 px-2 flex items-center justify-center gap-1.5">
              <span className="text-[#4fe34f] text-[12px]">TIE</span>
              <span className="text-[#4fe34f]">{tieCount}</span>
            </div>
            <div className="rounded bg-[#131a29] py-1.5 px-2 flex items-center justify-center gap-1">
              <span className="text-[#e89d8b] text-[11px]">Count</span>
              <span className="text-[#e89d8b]">{last50.length}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

/* =========================================================
   2. BET CHIPS SELECTOR (Exact copy of Screenshot 21-22-01)
   ========================================================= */
export const BetChipsModal: React.FC<{
  selectedChips: number[];
  onConfirm: (chips: number[]) => void;
  onClose: () => void;
}> = ({ selectedChips, onConfirm, onClose }) => {
  const [draft, setDraft] = useState<number[]>(selectedChips);

  const toggleChip = (val: number) => {
    soundFX.playClick();
    setDraft((prev) => {
      if (prev.includes(val)) {
        return prev.filter((v) => v !== val);
      }
      if (prev.length >= 4) {
        return [...prev.slice(1), val];
      }
      return [...prev, val];
    });
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/75 backdrop-blur-[2px] p-4"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-[348px] rounded-xl bg-[#182032] border border-slate-500/40 shadow-[0_20px_50px_rgba(0,0,0,0.85)] overflow-hidden select-none"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative flex items-center justify-center py-3 bg-[#141b2b] border-b border-slate-700/70">
          <h3 className="text-[20px] font-extrabold text-white">Bet chips</h3>
          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              onClose();
            }}
            aria-label="Close Bet chips"
            className="absolute right-3 w-8 h-8 rounded-full border-2 border-white/80 text-white flex items-center justify-center active:scale-90 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4">
          <p className="text-center text-[13px] font-semibold text-white/90 mb-4">
            Please select <span className="text-amber-300 font-black">4</span> bet chips
          </p>

          {/* 4 + 4 + 2 Centered Grid */}
          <div className="grid grid-cols-4 gap-2.5 mb-3">
            {ALL_DVT_CHIPS.slice(0, 8).map((c) => {
              const active = draft.includes(c.value);
              return (
                <button
                  key={c.value}
                  type="button"
                  onClick={() => toggleChip(c.value)}
                  className={`p-1.5 rounded-lg border-2 flex items-center justify-center transition cursor-pointer ${
                    active
                      ? 'border-amber-400 bg-amber-400/15 shadow-[0_0_12px_rgba(251,191,36,0.35)]'
                      : 'border-amber-700/45 bg-slate-900/50 hover:border-amber-500/70'
                  }`}
                >
                  <CasinoChip value={c.value} size="md" />
                </button>
              );
            })}
          </div>
          <div className="flex items-center justify-center gap-2.5 mb-5">
            {ALL_DVT_CHIPS.slice(8).map((c) => {
              const active = draft.includes(c.value);
              return (
                <button
                  key={c.value}
                  type="button"
                  onClick={() => toggleChip(c.value)}
                  className={`p-1.5 rounded-lg border-2 flex items-center justify-center transition cursor-pointer ${
                    active
                      ? 'border-amber-400 bg-amber-400/15 shadow-[0_0_12px_rgba(251,191,36,0.35)]'
                      : 'border-amber-700/45 bg-slate-900/50 hover:border-amber-500/70'
                  }`}
                >
                  <CasinoChip value={c.value} size="md" />
                </button>
              );
            })}
          </div>

          <div className="flex justify-center">
            <button
              type="button"
              disabled={draft.length !== 4}
              onClick={() => {
                soundFX.playCoin();
                onConfirm([...draft].sort((a, b) => a - b));
                onClose();
              }}
              className="w-[156px] py-2.5 rounded-md bg-gradient-to-b from-slate-100 to-slate-300 text-slate-900 font-extrabold text-[17px] shadow active:scale-95 disabled:opacity-40 transition cursor-pointer"
            >
              Confirm
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

/* =========================================================
   3. EMOTE & QUICK CHAT DRAWER (Exact copy of Screenshot 21-21-54)
   ========================================================= */
export const EmoteDrawer: React.FC<{
  onSendEmote: (content: string) => void;
  onClose: () => void;
}> = ({ onSendEmote, onClose }) => {
  const [tab, setTab] = useState<'emote' | 'text'>('emote');

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-black/65"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[420px] bg-gradient-to-b from-black/90 via-[#12121a]/95 to-black border-t border-white/15 px-4 pt-4 pb-5 select-none"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="text-center text-[15px] font-black tracking-wider text-white mb-4">
          {tab === 'emote' ? 'EMOTE' : 'QUICK CHAT'}
        </div>

        {tab === 'emote' ? (
          <div className="grid grid-cols-5 gap-y-4 gap-x-2 mb-6">
            {DVT_EMOTES.map((e) => (
              <button
                key={e.id}
                type="button"
                onClick={() => {
                  soundFX.playClick();
                  onSendEmote(e.emoji);
                  onClose();
                }}
                className="flex flex-col items-center justify-center text-[36px] leading-none hover:scale-115 active:scale-90 transition cursor-pointer"
                aria-label={e.label}
              >
                {e.emoji}
              </button>
            ))}
          </div>
        ) : (
          <div className="space-y-2 mb-6 max-h-[210px] overflow-y-auto modal-scroll">
            {QUICK_CHAT_LINES.map((line) => (
              <button
                key={line}
                type="button"
                onClick={() => {
                  soundFX.playClick();
                  onSendEmote(line);
                  onClose();
                }}
                className="w-full text-left px-3.5 py-2.5 rounded-lg bg-white/10 hover:bg-amber-400/25 border border-white/10 text-xs font-bold text-white transition cursor-pointer"
              >
                {line}
              </button>
            ))}
          </div>
        )}

        {/* Bottom 2 Tab Buttons: Orange Smiley | Grey T */}
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              setTab('emote');
            }}
            className={`h-11 rounded-md flex items-center justify-center text-2xl font-black transition cursor-pointer ${
              tab === 'emote'
                ? 'bg-gradient-to-b from-[#ffba24] to-[#e67700] text-white shadow-lg'
                : 'bg-[#7d7474] text-white/85'
            }`}
          >
            ☺
          </button>
          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              setTab('text');
            }}
            className={`h-11 rounded-md flex items-center justify-center text-xl font-black transition cursor-pointer ${
              tab === 'text'
                ? 'bg-gradient-to-b from-[#ffba24] to-[#e67700] text-white shadow-lg'
                : 'bg-[#7d7474] text-white/85'
            }`}
          >
            <span className="w-7 h-7 rounded-full bg-white text-[#524b4b] flex items-center justify-center text-sm font-black">
              T
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};

/* =========================================================
   4. LUCKY 3PATTI JACKPOT MODAL (Exact copy of Screenshot 21-21-39)
   ========================================================= */
type PattiHand = 'SET' | 'PURE SEQ' | 'SEQ' | 'COLOR' | 'PAIR' | 'HIGH';

function evaluate3Patti(cards: PlayingCard[]): PattiHand {
  const ranks = cards.map((c) => c.rank).sort((a, b) => a - b);
  const suits = new Set(cards.map((c) => c.suit));
  const sameSuit = suits.size === 1;
  const isSeq =
    (ranks[1] === ranks[0] + 1 && ranks[2] === ranks[1] + 1) ||
    (ranks[0] === 1 && ranks[1] === 12 && ranks[2] === 13);

  if (ranks[0] === ranks[1] && ranks[1] === ranks[2]) return 'SET';
  if (sameSuit && isSeq) return 'PURE SEQ';
  if (isSeq) return 'SEQ';
  if (sameSuit) return 'COLOR';
  if (ranks[0] === ranks[1] || ranks[1] === ranks[2]) return 'PAIR';
  return 'HIGH';
}

export const Lucky3PattiModal: React.FC<{
  balance: number;
  onAdjustBalance: (delta: number, label: string, wagered: number) => void;
  onOpenAddCash: () => void;
  onClose: () => void;
}> = ({ balance, onAdjustBalance, onOpenAddCash, onClose }) => {
  const [jackpotPool, setJackpotPool] = useState(123870);
  const [countdown, setCountdown] = useState(9);
  const [phase, setPhase] = useState<'betting' | 'reveal'>('betting');
  const [selectedChip, setSelectedChip] = useState(10);
  const [bets, setBets] = useState<Record<PattiHand, number>>({
    SET: 0,
    'PURE SEQ': 0,
    SEQ: 0,
    COLOR: 0,
    PAIR: 0,
    HIGH: 0,
  });
  const [cards, setCards] = useState<PlayingCard[] | null>(null);
  const [winningHand, setWinningHand] = useState<PattiHand | null>(null);
  const [history, setHistory] = useState<PattiHand[]>([
    'HIGH',
    'SEQ',
    'HIGH',
    'PAIR',
    'HIGH',
    'SET',
  ]);

  const betsRef = React.useRef(bets);
  betsRef.current = bets;

  useEffect(() => {
    const timer = setInterval(() => {
      setJackpotPool((p) => p + Math.floor(Math.random() * 18) + 4);
      setCountdown((prev) => {
        if (prev > 1) return prev - 1;
        if (phase === 'betting') {
          const dealt = [drawRandomCard(), drawRandomCard(), drawRandomCard()];
          const hand = evaluate3Patti(dealt);
          setCards(dealt);
          setWinningHand(hand);
          setHistory((h) => [...h.slice(-5), hand]);
          setPhase('reveal');

          const multMap: Record<PattiHand, number> = {
            SET: 25,
            'PURE SEQ': 10,
            SEQ: 6,
            COLOR: 5,
            PAIR: 4,
            HIGH: 3,
          };
          const wonBet = betsRef.current[hand] || 0;
          if (wonBet > 0) {
            const win = Number((wonBet * multMap[hand]).toFixed(2));
            soundFX.playWin();
            onAdjustBalance(win, `Lucky 3Patti (${hand})`, 0);
          }
          return 4;
        } else {
          setPhase('betting');
          setCards(null);
          setWinningHand(null);
          setBets({ SET: 0, 'PURE SEQ': 0, SEQ: 0, COLOR: 0, PAIR: 0, HIGH: 0 });
          return 10;
        }
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [phase, onAdjustBalance]);

  const placeHandBet = (hand: PattiHand) => {
    if (phase !== 'betting') return;
    if (balance < selectedChip) {
      soundFX.playLoss();
      onOpenAddCash();
      return;
    }
    soundFX.playClick();
    onAdjustBalance(-selectedChip, `Lucky 3Patti Bet (${hand})`, selectedChip);
    setBets((prev) => ({ ...prev, [hand]: prev[hand] + selectedChip }));
  };

  const boxes: Array<{ key: PattiHand; title: string; payout: string }> = [
    { key: 'SET', title: 'SET', payout: 'Jackpot 20%' },
    { key: 'PURE SEQ', title: 'PURE SEQ', payout: '10X' },
    { key: 'SEQ', title: 'SEQ', payout: '6X' },
    { key: 'COLOR', title: 'COLOR', payout: '5X' },
    { key: 'PAIR', title: 'PAIR', payout: '4X' },
    { key: 'HIGH', title: 'HIGH CARD', payout: '3X' },
  ];

  const pillColor = (h: PattiHand) => {
    if (h === 'SET') return 'bg-amber-400 text-slate-950';
    if (h === 'SEQ' || h === 'PURE SEQ') return 'bg-orange-400 text-slate-950';
    if (h === 'PAIR') return 'bg-cyan-300 text-slate-950';
    if (h === 'COLOR') return 'bg-emerald-400 text-slate-950';
    return 'bg-indigo-200 text-slate-950';
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/75 backdrop-blur-[2px] p-3"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-[366px] rounded-2xl border-2 border-[#a894ff] bg-gradient-to-b from-[#49439e] via-[#3d3787] to-[#2c2769] p-2.5 shadow-[0_20px_50px_rgba(0,0,0,0.85)] select-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close X */}
        <button
          type="button"
          onClick={() => {
            soundFX.playClick();
            onClose();
          }}
          aria-label="Close Lucky 3Patti Jackpot"
          className="absolute -right-2 -top-2 z-30 w-8 h-8 rounded-full bg-[#5b3ec4] border-2 border-amber-200 text-white flex items-center justify-center shadow-lg cursor-pointer"
        >
          <X className="w-4 h-4 stroke-[3]" />
        </button>

        {/* Top Row: JACKPOT + BIG WINNER */}
        <div className="grid grid-cols-2 gap-2 mb-2">
          <div className="rounded-xl bg-[#27225c] border border-indigo-400/40 p-2 text-center">
            <div className="flex items-center justify-between text-[12px] font-extrabold text-[#ffd53b] px-1">
              <span>JACKPOT</span>
              <ScrollText className="w-3.5 h-3.5 text-indigo-200" />
            </div>
            <div className="mt-1 font-arcade text-[24px] leading-none text-[#ffe247] tabular-nums">
              ₹{jackpotPool}
            </div>
          </div>

          <div className="rounded-xl bg-[#27225c] border border-indigo-400/40 p-2">
            <div className="flex items-center justify-between text-[11px] font-extrabold text-[#ffd53b] mb-1">
              <span>BIG WINNER</span>
              <History className="w-3.5 h-3.5 text-indigo-200" />
            </div>
            <div className="flex items-center gap-1.5">
              <div className="relative w-9 h-9 rounded-full border-2 border-purple-300 shrink-0">
                <img
                  src="/assets/sprites/dvt/jackpot_winner.png"
                  alt="Light Yagami"
                  referrerPolicy="no-referrer"
                  className="w-full h-full rounded-full object-cover"
                />
                <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 px-1 rounded-full bg-purple-700 text-[8px] font-black text-amber-200">
                  5
                </span>
              </div>
              <div className="min-w-0 leading-tight">
                <div className="text-[11px] font-bold text-indigo-100 truncate">Light Yagami</div>
                <div className="text-[11px] font-black text-white tabular-nums">₹18472.52</div>
              </div>
            </div>
          </div>
        </div>

        {/* Center Betting Panel & 3 Cards */}
        <div className="mx-auto max-w-[230px] rounded-xl bg-[#241f57] border border-indigo-300/40 overflow-hidden mb-2">
          <div className="bg-[#7b75eb] py-1 text-center text-[13px] font-extrabold text-white tabular-nums">
            {phase === 'betting'
              ? `Betting ${countdown.toString().padStart(2, '0')}s`
              : `Result: ${winningHand}`}
          </div>
          <div className="relative flex items-center justify-center gap-1.5 py-2.5 px-2">
            {(cards || [null, null, null]).map((c, idx) =>
              c ? (
                <div
                  key={idx}
                  className="w-[54px] h-[72px] rounded-md bg-white border border-slate-300 shadow flex flex-col items-center justify-center"
                >
                  <span
                    className={`text-[18px] font-black leading-none ${
                      c.isRed ? 'text-red-600' : 'text-slate-900'
                    }`}
                  >
                    {c.label}
                  </span>
                  <span className={`text-[20px] ${c.isRed ? 'text-red-600' : 'text-slate-900'}`}>
                    {c.suit}
                  </span>
                </div>
              ) : (
                <img
                  key={idx}
                  src="/assets/sprites/dvt/card_back.png"
                  alt="Card back"
                  referrerPolicy="no-referrer"
                  className="w-[54px] h-[72px] rounded-md object-cover shadow"
                />
              )
            )}
            {phase === 'betting' && (
              <div className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 text-center font-arcade text-[23px] text-[#ffd43b] drop-shadow-[0_2px_2px_rgba(0,0,0,0.9)]">
                Bet Begins
              </div>
            )}
          </div>
        </div>

        {/* History Strip */}
        <div className="flex items-center gap-1 mb-2.5 px-0.5 overflow-x-auto">
          {history.map((h, idx) => (
            <div key={idx} className="relative flex-1 min-w-[44px]">
              {idx === history.length - 1 && (
                <span className="absolute -top-2.5 right-0 px-1 rounded-[2px] bg-red-600 text-[7px] font-black text-amber-200">
                  NEW
                </span>
              )}
              <div
                className={`py-0.5 rounded text-center text-[10px] font-black ${pillColor(h)}`}
              >
                {h === 'PURE SEQ' ? 'PURE' : h}
              </div>
            </div>
          ))}
        </div>

        {/* 6 Bet Boxes Grid */}
        <div className="grid grid-cols-3 gap-2 mb-3">
          {boxes.map((b) => {
            const isWin = phase === 'reveal' && winningHand === b.key;
            return (
              <button
                key={b.key}
                type="button"
                onClick={() => placeHandBet(b.key)}
                className={`rounded-xl bg-[#272357] border p-1.5 flex flex-col items-center justify-between transition active:scale-95 cursor-pointer ${
                  isWin
                    ? 'border-amber-300 ring-2 ring-amber-300 bg-indigo-900'
                    : 'border-indigo-400/35 hover:border-amber-300/70'
                }`}
              >
                <div className="text-[11px] font-extrabold text-indigo-200">{b.title}</div>
                <div className="my-1 text-center leading-tight tabular-nums">
                  <div className="text-[12px] font-bold text-white/90">
                    {bets[b.key] > 0 ? `₹${bets[b.key]}` : '0'}
                  </div>
                </div>
                <div className="w-full py-1 rounded-md bg-gradient-to-b from-[#ffe269] to-[#df9f24] text-[#4f2600] text-[12px] font-black leading-tight text-center shadow">
                  {b.payout}
                </div>
              </button>
            );
          })}
        </div>

        {/* Bottom Balance + Chips */}
        <div className="flex items-center justify-between gap-1.5">
          <div className="flex items-center gap-1 rounded-full bg-[#1a1742] border border-indigo-400/40 pl-2.5 pr-1 py-1 shrink-0">
            <span className="text-[11px] font-extrabold text-white tabular-nums">
              ₹{balance.toFixed(2)}
            </span>
            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                onOpenAddCash();
              }}
              className="px-2 py-0.5 rounded-full bg-gradient-to-b from-[#ffe269] to-[#e09d1f] text-[10px] font-black text-amber-950 cursor-pointer"
            >
              ADD
            </button>
          </div>

          <div className="flex items-center gap-1">
            {[10, 50, 100, 1000, 5000].map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => {
                  soundFX.playClick();
                  setSelectedChip(v);
                }}
                className="cursor-pointer"
              >
                <CasinoChip value={v === 1000 ? 2000 : v} size="sm" selected={selectedChip === v} />
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

/* =========================================================
   5. TIGER KING / PLAYERS / MENU QUICK MODALS
   ========================================================= */
export const TigerKingModal: React.FC<{
  winStreak: number;
  onClose: () => void;
}> = ({ winStreak, onClose }) => (
  <div
    className="fixed inset-0 z-[70] flex items-center justify-center bg-black/75 p-4"
    onClick={onClose}
  >
    <div
      className="w-full max-w-[330px] rounded-xl bg-gradient-to-b from-[#402312] to-[#1e1008] border-2 border-amber-400 p-4 text-center shadow-2xl"
      onClick={(e) => e.stopPropagation()}
    >
      <Trophy className="w-10 h-10 text-amber-300 mx-auto mb-2" />
      <h3 className="font-arcade text-2xl text-amber-300 mb-1">Tiger King Challenge</h3>
      <p className="text-xs text-amber-100/85 mb-3">
        Win consecutive Dragon VS Tiger rounds to claim up to ₹10,000 Tiger King Streak Bonus!
      </p>
      <div className="rounded-lg bg-black/40 border border-amber-400/30 p-2.5 mb-3 text-xs font-bold text-amber-200">
        Your Current Streak: <span className="text-lime-300 text-base">{winStreak} Wins</span>
      </div>
      <button
        type="button"
        onClick={onClose}
        className="btn-gold-pill-3d px-6 py-2 rounded-full text-sm font-black text-amber-950 cursor-pointer"
      >
        Got It
      </button>
    </div>
  </div>
);

/* =========================================================
   5. ONLINE / WINNER LEADERBOARD MODAL (Exact copy of Screenshot 21-22-12)
   ========================================================= */
export const PlayersListModal: React.FC<{
  onlinePlayers?: OnlinePlayerEntry[];
  winnerPlayers?: OnlinePlayerEntry[];
  onSelectPlayer: (p: {
    id: string;
    name: string;
    region: string;
    vip: number;
    balance: number;
    sprite: string;
    ringClass: string;
    badgeBg: string;
  }) => void;
  onClose: () => void;
}> = ({ onlinePlayers, winnerPlayers, onSelectPlayer, onClose }) => {
  const [tab, setTab] = useState<'online' | 'winner'>('online');
  const rows: OnlinePlayerEntry[] =
    tab === 'online'
      ? onlinePlayers ?? ONLINE_PLAYERS
      : winnerPlayers ?? TOP_WINNERS;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/75 backdrop-blur-[2px] p-3"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-[366px] rounded-xl bg-gradient-to-b from-[#692b17] via-[#5c2312] to-[#4a1a0d] border-[2px] border-[#9e5530] p-3 shadow-[0_20px_50px_rgba(0,0,0,0.85)] select-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Tabs + Close X */}
        <div className="flex items-center gap-2 pr-7 mb-3">
          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              setTab('online');
            }}
            className={`flex-1 h-11 rounded-md flex items-center justify-center gap-2 text-[16px] font-extrabold shadow transition cursor-pointer ${
              tab === 'online'
                ? 'bg-gradient-to-b from-[#ffdf4d] via-[#f2b318] to-[#cf8006] text-white border border-amber-200/80'
                : 'bg-gradient-to-b from-[#df5a3a] to-[#a83018] text-white/85 border border-orange-300/35'
            }`}
          >
            <Users className="w-5 h-5" />
            <span>Online</span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              setTab('winner');
            }}
            className={`flex-1 h-11 rounded-md flex items-center justify-center gap-2 text-[16px] font-extrabold shadow transition cursor-pointer ${
              tab === 'winner'
                ? 'bg-gradient-to-b from-[#ffdf4d] via-[#f2b318] to-[#cf8006] text-white border border-amber-200/80'
                : 'bg-gradient-to-b from-[#df5a3a] to-[#a83018] text-white/85 border border-orange-300/35'
            }`}
          >
            <Trophy className="w-5 h-5" />
            <span>Winner</span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              onClose();
            }}
            aria-label="Close Online list"
            className="absolute right-2.5 top-2.5 text-[#f2d0a7] hover:text-white cursor-pointer"
          >
            <X className="w-6 h-6 stroke-[3]" />
          </button>
        </div>

        {/* Mahogany Inner List Panel */}
        <div className="rounded-lg bg-[#4d1c0e]/90 border border-[#7d3b22] p-2 space-y-2 max-h-[430px] overflow-y-auto modal-scroll">
          {rows.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                soundFX.playClick();
                onSelectPlayer(p);
              }}
              className="w-full rounded-lg bg-gradient-to-r from-[#854630] via-[#7c3f2a] to-[#743824] border border-[#b56d4f]/50 px-2.5 py-2 flex items-center justify-between gap-2 hover:brightness-110 active:scale-[0.99] transition cursor-pointer text-left"
            >
              {/* Ornate VIP Avatar */}
              <div className="relative w-12 h-12 shrink-0 flex items-center justify-center">
                <div
                  className={`w-11 h-11 rounded-full p-[2.5px] bg-gradient-to-b ${p.ringClass} shadow-[0_3px_8px_rgba(0,0,0,0.55)]`}
                >
                  <img
                    src={p.sprite}
                    alt={p.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full rounded-full object-cover"
                  />
                </div>
                {p.crown && (
                  <span className="absolute -top-1.5 left-1/2 -translate-x-1/2 text-[11px] leading-none drop-shadow">
                    👑
                  </span>
                )}
                <span
                  className={`absolute -bottom-1 left-1/2 -translate-x-1/2 min-w-[18px] h-[16px] px-1 rounded-full ${p.badgeBg} border border-amber-200 text-[9.5px] font-black text-white flex items-center justify-center shadow`}
                >
                  {p.vip}
                </span>
              </div>

              {/* Name */}
              <div className="flex-1 min-w-0 text-center text-[15px] font-bold text-[#f7d8b5] truncate">
                {p.name}
              </div>

              {/* Gold Balance + Last Win */}
              <div className="flex flex-col items-end pr-1">
                <div className="text-[15px] font-black text-[#ffe459] tabular-nums whitespace-nowrap leading-tight">
                  ₹ {p.balance.toFixed(2)}
                </div>
                {p.lastWin !== undefined && p.lastWin > 0 && (
                  <div className="text-[10.5px] font-black text-[#9dff57] tabular-nums whitespace-nowrap leading-tight">
                    +₹{Math.round(p.lastWin)} WON
                  </div>
                )}
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

/* =========================================================
   6. PLAYER INFO + SEND MAGIC MODAL (Exact copy of Screenshot 21-22-05)
   ========================================================= */
export const PlayerInfoModal: React.FC<{
  target: {
    id: string;
    name: string;
    region: string;
    vip: number;
    balance: number;
    sprite: string;
    ringClass: string;
    badgeBg: string;
  };
  onSendMagic: (icon: string, label: string, targetName: string, targetId: string) => void;
  onClose: () => void;
}> = ({ target, onSendMagic, onClose }) => (
  <div
    className="fixed inset-0 z-[75] flex items-center justify-center bg-black/75 backdrop-blur-[2px] p-4"
    onClick={onClose}
  >
    <div
      className="relative w-full max-w-[356px] rounded-xl bg-[#182032] border border-slate-500/40 shadow-[0_20px_50px_rgba(0,0,0,0.85)] overflow-hidden select-none"
      onClick={(e) => e.stopPropagation()}
    >
      {/* Header */}
      <div className="relative flex items-center justify-center py-3 bg-[#141b2b] border-b border-slate-700/70">
        <h3 className="text-[19px] font-extrabold text-white tracking-wide">PLAYER INFO</h3>
        <button
          type="button"
          onClick={() => {
            soundFX.playClick();
            onClose();
          }}
          aria-label="Close Player Info"
          className="absolute right-3 w-8 h-8 rounded-full border-2 border-white/80 text-white flex items-center justify-center active:scale-90 transition cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Profile Summary */}
      <div className="p-4">
        <div className="flex items-center justify-between gap-2 pb-4 border-b border-slate-700/70">
          <div className="flex items-center gap-3 min-w-0">
            <div className="relative w-14 h-14 shrink-0">
              <div
                className={`w-14 h-14 rounded-full p-[3px] bg-gradient-to-b ${target.ringClass} shadow-lg`}
              >
                <img
                  src={target.sprite}
                  alt={target.name}
                  referrerPolicy="no-referrer"
                  className="w-full h-full rounded-full object-cover"
                />
              </div>
              <span
                className={`absolute -bottom-1 left-1/2 -translate-x-1/2 min-w-[20px] h-[18px] px-1 rounded-full ${target.badgeBg} border border-amber-200 text-[10px] font-black text-white flex items-center justify-center`}
              >
                {target.vip}
              </span>
            </div>

            <div className="min-w-0">
              <div className="text-[15px] font-extrabold text-white truncate">{target.name}</div>
              <div className="mt-1 flex items-center gap-1 text-[12px] font-semibold text-slate-400">
                <MapPin className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span className="truncate">{target.region}</span>
              </div>
            </div>
          </div>

          <div className="px-3 py-1 rounded-full bg-[#101624] border border-slate-700/80 text-[14px] font-black text-[#ffb830] tabular-nums shrink-0">
            ₹ {Math.round(target.balance)}
          </div>
        </div>

        {/* Send Magic Grid (5x2 Free Throwables) */}
        <div className="pt-4">
          <div className="text-center text-[16px] font-bold text-slate-300 mb-3.5">
            Send Magic
          </div>

          <div className="grid grid-cols-5 gap-2">
            {MAGIC_GIFTS.map((gift) => (
              <button
                key={gift.id}
                type="button"
                onClick={() => {
                  soundFX.playCoin();
                  onSendMagic(gift.icon, gift.label, target.name, target.id);
                  onClose();
                }}
                className="rounded-lg bg-[#3c4a66] hover:bg-[#4c5d7d] border border-slate-400/45 py-2 flex flex-col items-center justify-between active:scale-90 transition cursor-pointer shadow"
              >
                <span className="text-[24px] leading-none mb-1">{gift.icon}</span>
                <span className="text-[10.5px] font-extrabold text-[#ffe46b] leading-none">
                  Free
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  </div>
);

export const DvtMenuModal: React.FC<{
  soundEnabled: boolean;
  onToggleSound: () => void;
  onExit: () => void;
  onClose: () => void;
}> = ({ soundEnabled, onToggleSound, onExit, onClose }) => (
  <div
    className="fixed inset-0 z-[70] flex items-start justify-start bg-black/60 p-4 pt-16"
    onClick={onClose}
  >
    <div
      className="w-[210px] rounded-xl bg-[#182032] border border-amber-400/40 p-2.5 space-y-2 shadow-2xl"
      onClick={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        onClick={() => {
          onToggleSound();
        }}
        className="w-full flex items-center justify-between px-3 py-2.5 rounded-lg bg-white/10 text-xs font-bold text-white cursor-pointer"
      >
        <span className="flex items-center gap-2">
          {soundEnabled ? <Volume2 className="w-4 h-4 text-lime-300" /> : <VolumeX className="w-4 h-4 text-rose-400" />}
          Sound
        </span>
        <span className="text-amber-300">{soundEnabled ? 'ON' : 'OFF'}</span>
      </button>
      <button
        type="button"
        onClick={() => {
          soundFX.playClick();
          onExit();
        }}
        className="w-full px-3 py-2.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-xs font-black text-white cursor-pointer"
      >
        Back to Lobby
      </button>
    </div>
  </div>
);
