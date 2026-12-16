import './LudoLobby.css';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { onValue, ref } from 'firebase/database';
import {
  Check,
  ChevronLeft,
  Clock,
  Copy,
  HelpCircle,
  LogIn,
  SquarePlus,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { auth, db } from '../../../firebase';
import type { GameBalanceAdjuster } from '../../../wallet';
import { soundFX } from '../../../utils/sound';
import { LudoBoard } from './LudoBoard';
import { MatchResultScreen } from './MatchResultScreen';
import { COLOR_THEME, calculateSeatScore, LudoSeat } from './ludoTypes';
import { callRoom } from './onlineLudoStore';
import type { Game, Mode, Room } from './onlineLudoStore';

const ENTRY_AMOUNTS = [0, 10, 20, 50, 100] as const;
type EntryAmount = (typeof ENTRY_AMOUNTS)[number];

const storageKey = () => 'halo-online-ludo:' + (auth.currentUser?.uid || 'guest');
function savedCode() {
  try {
    return localStorage.getItem(storageKey());
  } catch {
    return null;
  }
}
function saveCode(code: string | null) {
  try {
    if (code) localStorage.setItem(storageKey(), code);
    else localStorage.removeItem(storageKey());
  } catch {
    /* storage unavailable */
  }
}

function message(e: unknown) {
  const code = (e as { code?: string } | null)?.code;
  if (code === 'PERMISSION_DENIED' || code === 'permission-denied') {
    return 'RTDB room permission denied. Publish the updated database.rules.json first.';
  }
  return e instanceof Error
    ? e.message.replace(/^Firebase: /, '')
    : 'Connection failed. Please try again.';
}

// Render intermediate squares locally; the RTDB snapshot remains authoritative.
function useAnimatedTokens(game: Game | undefined) {
  const previous = useRef<number[][] | null>(null);
  const [visual, setVisual] = useState<number[][] | null>(null);
  const [animating, setAnimating] = useState(false);

  useEffect(() => {
    if (!game) {
      previous.current = null;
      setVisual(null);
      setAnimating(false);
      return;
    }
    const target = game.tokens;
    const from = previous.current;
    let frame = 0;
    const copy = (v: number[][]) => v.map((row) => [...row]);
    let moving: { seat: number; id: number; start: number; end: number } | null = null;
    if (from) {
      target.forEach((row, seat) =>
        row.forEach((end, id) => {
          const start = from[seat]?.[id];
          if (start !== undefined && start >= 0 && end > start && end - start <= 6) {
            moving = { seat, id, start, end };
          }
        })
      );
    }
    if (!moving) {
      previous.current = copy(target);
      setVisual(copy(target));
      setAnimating(false);
      return;
    }
    const move = moving as { seat: number; id: number; start: number; end: number };
    const started = performance.now();
    setAnimating(true);
    const draw = (time: number) => {
      const step = Math.min(move.end, move.start + Math.floor((time - started) / 105));
      const next = copy(target);
      next[move.seat][move.id] = step;
      previous.current = next;
      setVisual(next);
      if (step < move.end) frame = requestAnimationFrame(draw);
      else setAnimating(false);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [game]);

  return { visual, animating };
}

export interface OnlineLudoProps {
  mode?: Mode;
  balance?: number;
  avatarUrl?: string;
  onOpenAddCash?: () => void;
  onAdjustBalance?: GameBalanceAdjuster;
  onClose: () => void;
}

const RadioIndicator: React.FC<{ selected: boolean; compact?: boolean }> = ({
  selected,
  compact = false,
}) => {
  const outerSize = compact ? 'w-[15px] h-[15px]' : 'w-[18px] h-[18px]';
  const innerSize = compact ? 'w-[7px] h-[7px]' : 'w-[8px] h-[8px]';
  return (
    <span
      aria-hidden="true"
      className={`${outerSize} shrink-0 rounded-full flex items-center justify-center transition-colors ${
        selected
          ? 'border-[2px] border-[#25ea66] shadow-[0_0_8px_rgba(37,234,102,0.7)]'
          : 'border-[1.75px] border-white/85'
      }`}
    >
      {selected && <span className={`${innerSize} rounded-full bg-[#25ea66]`} />}
    </span>
  );
};

export function OnlineLudo({
  mode = '1v1',
  balance = 0,
  avatarUrl,
  onOpenAddCash,
  onAdjustBalance,
  onClose,
}: OnlineLudoProps) {
  const [activeTab, setActiveTab] = useState<'create' | 'join'>('create');
  const [screen, setScreen] = useState<'setup' | 'room'>('setup');
  const [selectedMode, setSelectedMode] = useState<Mode>(mode);
  const [entryAmount, setEntryAmount] = useState<EntryAmount>(0);
  const [code, setCode] = useState('');
  const [input, setInput] = useState('');
  const [room, setRoom] = useState<Room | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [showRules, setShowRules] = useState(false);
  const [now, setNow] = useState(Date.now());

  const offset = useRef(0);
  const timeoutAttempt = useRef(0);
  const stakeRef = useRef<{
    code: string;
    amount: number;
    entryId: string;
    settled: boolean;
  } | null>(null);

  const uid = auth.currentUser?.uid;
  const effectiveMode = room?.mode ?? selectedMode;
  const capacity = effectiveMode === '1v1' ? 2 : 4;
  const remembered = savedCode();

  useEffect(() => {
    const stop = onValue(ref(db, '.info/serverTimeOffset'), (snap) => {
      offset.current = Number(snap.val()) || 0;
    });
    const timer = window.setInterval(() => setNow(Date.now() + offset.current), 1000);
    return () => {
      stop();
      window.clearInterval(timer);
    };
  }, []);

  const refundPendingStake = (reason = 'Online Ludo Room Refund') => {
    const stake = stakeRef.current;
    if (stake && !stake.settled && stake.amount > 0 && onAdjustBalance) {
      stake.settled = true;
      onAdjustBalance(stake.amount, reason, 0, {
        kind: 'refund',
        entryId: stake.entryId,
      });
    }
    stakeRef.current = null;
  };

  useEffect(() => {
    if (!code || screen !== 'room') return;
    return onValue(
      ref(db, 'haloLudoRooms/' + code),
      (snap) => {
        const next = snap.val() as Room | null;
        if (!next || !next.players?.some((p) => p.uid === uid) || next.status === 'closed') {
          if (stakeRef.current && !stakeRef.current.settled) {
            refundPendingStake('Online Ludo Room Closed Refund');
          }
          setRoom(null);
          setError('Room is no longer available.');
          saveCode(null);
          setScreen('setup');
          return;
        }
        setRoom(next);
      },
      (e) => {
        setError('Room sync unavailable: ' + message(e));
      }
    );
  }, [code, screen, uid]);

  // Settle optional entry payout when an online match finishes
  useEffect(() => {
    if (!room?.state || room.state.phase !== 'finished') return;
    const stake = stakeRef.current;
    if (!stake || stake.settled || stake.code !== code) return;
    const me = room.players.find((p) => p.uid === uid);
    stake.settled = true;
    if (me && me.team === room.state.winner && stake.amount > 0 && onAdjustBalance) {
      const payout = stake.amount * 2;
      soundFX.playWin();
      onAdjustBalance(payout, `Online Ludo ${room.mode} Win`, 0);
    }
  }, [room, code, uid, onAdjustBalance]);

  async function run(data: Record<string, unknown>) {
    if (busy) return;
    if (!uid) {
      setError('Sign in with your Halo account to create or join online rooms.');
      return;
    }

    if (data.action === 'create' && entryAmount > 0 && balance < entryAmount) {
      setError(`Insufficient balance for ₹${entryAmount} entry. Add cash or choose Free.`);
      return;
    }

    setBusy(true);
    setError('');
    try {
      const result = await callRoom(data);
      if (data.action === 'create') {
        if (entryAmount > 0 && onAdjustBalance) {
          const entryId = `online-ludo-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
          onAdjustBalance(
            -entryAmount,
            `Online Ludo ${selectedMode} Entry`,
            entryAmount,
            { entryId }
          );
          stakeRef.current = {
            code: result.data.code,
            amount: entryAmount,
            entryId,
            settled: false,
          };
        } else {
          stakeRef.current = null;
        }
        saveCode(result.data.code);
        setCode(result.data.code);
        setRoom(null);
        setCopied(false);
        setScreen('room');
      } else if (data.action === 'join') {
        stakeRef.current = null;
        saveCode(result.data.code);
        setCode(result.data.code);
        setRoom(null);
        setCopied(false);
        setScreen('room');
      } else if (data.action === 'leave') {
        refundPendingStake('Online Ludo Room Closed Refund');
        saveCode(null);
        setRoom(null);
        setCode('');
        setScreen('setup');
      }
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (!room?.state || room.status !== 'playing' || now < room.state.deadline || busy) return;
    if (Date.now() - timeoutAttempt.current < 5000) return;
    timeoutAttempt.current = Date.now();
    void callRoom({ action: 'timeout', code, revision: room.state.revision }).catch(() => {
      // Another client may already have advanced the turn. The listener supplies the latest state.
    });
  }, [room, now, busy, code]);

  const game = room?.state;
  const { visual, animating } = useAnimatedTokens(game);
  const myIndex = room?.players.findIndex((p) => p.uid === uid) ?? -1;

  const seats = useMemo<LudoSeat[]>(
    () =>
      !room || !game
        ? []
        : room.players.map((p, i) => {
            const tokens = (visual?.[i] ?? game.tokens[i]).map((step, id) => ({
              id,
              color: p.color,
              step,
            }));
            return {
              color: p.color,
              name: p.name,
              avatarIndex: i % 4,
              isHuman: p.uid === uid,
              moverLabel: p.name,
              tokens: tokens.filter((t) => t.step >= 0),
              score: calculateSeatScore(
                tokens.map((t) => ({ ...t, step: Math.max(0, t.step) }))
              ),
              movesUsed: 0,
              skips: 0,
              hasLeft: false,
              cutsMade: 0,
              homesReached: tokens.filter((t) => t.step === 56).length,
            };
          }),
    [room, game, uid, visual]
  );

  const moves = useMemo(
    () =>
      !game || myIndex < 0 || game.turn !== myIndex || game.phase !== 'move'
        ? []
        : game.tokens[myIndex].flatMap((step, i) =>
            (step === -1 ? game.roll === 6 : step < 56 && step + game.roll <= 56) ? [i] : []
          ),
    [game, myIndex]
  );

  const keys = new Set(moves.map((i) => (room?.players[myIndex]?.color || '') + '-' + i));
  const turnColor = room?.players[game?.turn ?? 0]?.color || 'yellow';

  const act = (action: 'roll' | 'move', tokenId?: number) => {
    if (game) void run({ action, code, revision: game.revision, tokenId: tokenId ?? null });
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      soundFX.playClick();
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setError('Copy unavailable. Select and copy the room code.');
    }
  };

  const handleHeaderBack = () => {
    soundFX.playClick();
    if (screen === 'room' && room?.status === 'waiting') {
      setScreen('setup');
      return;
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/85"
      role="dialog"
      aria-modal="true"
      aria-label="Online Ludo"
    >
      <div className="relative w-full max-w-[460px] h-[100dvh] max-h-[100dvh] flex flex-col overflow-hidden bg-[radial-gradient(ellipse_at_50%_18%,#0f276f_0%,#081548_46%,#030926_100%)] text-white shadow-[0_24px_70px_rgba(0,0,0,0.85)]">
        {/* Top Ludo Ninja Header Bar (matching reference screenshot) */}
        <div className="online-ludo-top">
          <header>
            <button
              type="button"
              onClick={handleHeaderBack}
              aria-label="Back to main lobby"
            >
              <ChevronLeft />
            </button>
            <div className="ninja-brand" role="img" aria-label="Ludo Ninja" />
            <button
              type="button"
              className="ninja-help"
              onClick={() => {
                soundFX.playClick();
                setShowRules(true);
              }}
              aria-label="How to play online"
            >
              <HelpCircle />
            </button>
            <button
              type="button"
              className="ninja-wallet tabular-nums"
              onClick={() => {
                soundFX.playClick();
                onOpenAddCash?.();
              }}
            >
              <Wallet /> ₹{balance.toFixed(2)}
            </button>
          </header>
        </div>

        {/* Scrollable Content Stage */}
        <div className="flex-1 min-h-0 overflow-y-auto px-3.5 pt-4 pb-6">
          {screen === 'setup' && (
            <div className="mx-auto w-full max-w-[424px]">
              {/* Top Segmented Tabs: Create Room | Join Room */}
              <div
                role="tablist"
                aria-label="Online room actions"
                className="grid grid-cols-2 rounded-[16px] bg-[#132258]/85 p-[3px] border border-[#243d85]/60 shadow-[inset_0_1px_4px_rgba(0,0,0,0.45)]"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'create'}
                  onClick={() => {
                    soundFX.playClick();
                    setError('');
                    setActiveTab('create');
                  }}
                  className={`min-h-[46px] rounded-[13px] px-3 py-2 flex items-center justify-center gap-2 text-[15px] font-bold whitespace-nowrap transition-all cursor-pointer active:scale-[0.98] ${
                    activeTab === 'create'
                      ? 'bg-gradient-to-b from-[#1e48a3] via-[#13327e] to-[#0d2461] text-white border-[1.5px] border-[#66b8ff] shadow-[0_0_16px_rgba(56,148,255,0.7),0_0_5px_rgba(147,213,255,0.55),inset_0_1px_1px_rgba(255,255,255,0.35)]'
                      : 'text-[#dce6ff]/90 hover:text-white border-[1.5px] border-transparent'
                  }`}
                >
                  <SquarePlus className="w-[19px] h-[19px] shrink-0" strokeWidth={2} />
                  <span>Create Room</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'join'}
                  onClick={() => {
                    soundFX.playClick();
                    setError('');
                    setActiveTab('join');
                  }}
                  className={`min-h-[46px] rounded-[13px] px-3 py-2 flex items-center justify-center gap-2 text-[15px] font-bold whitespace-nowrap transition-all cursor-pointer active:scale-[0.98] ${
                    activeTab === 'join'
                      ? 'bg-gradient-to-b from-[#1e48a3] via-[#13327e] to-[#0d2461] text-white border-[1.5px] border-[#66b8ff] shadow-[0_0_16px_rgba(56,148,255,0.7),0_0_5px_rgba(147,213,255,0.55),inset_0_1px_1px_rgba(255,255,255,0.35)]'
                      : 'text-[#dce6ff]/90 hover:text-white border-[1.5px] border-transparent'
                  }`}
                >
                  <LogIn className="w-[19px] h-[19px] shrink-0" strokeWidth={2} />
                  <span>Join Room</span>
                </button>
              </div>

              {/* Main Glowing Royal Navy Card */}
              <div className="relative mt-4 rounded-[22px] border-[1.5px] border-[#255cc7]/90 bg-gradient-to-b from-[#0b2067] via-[#08174f] to-[#05103a] px-4 pt-5 pb-5 shadow-[0_0_28px_rgba(30,104,240,0.28),0_14px_34px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(118,205,255,0.45)] overflow-hidden">
                {/* Top & Bottom Subtle Luminous Edge Sheen (matches reference screenshot) */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 h-[2px] w-3/5 bg-gradient-to-r from-transparent via-[#7de2ff]/90 to-transparent"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute bottom-0 left-1/2 -translate-x-1/2 h-[2px] w-3/5 bg-gradient-to-r from-transparent via-[#4eb8ff]/80 to-transparent"
                />

                {activeTab === 'create' ? (
                  <div>
                    <h2 className="text-center text-[22px] font-extrabold tracking-tight text-white leading-tight">
                      Create Room
                    </h2>
                    <p className="mt-1.5 text-center text-[13px] font-medium text-[#c8d8f7]">
                      Create a private room and invite your friends
                    </p>

                    {/* Mode Selection */}
                    <div className="mt-5">
                      <div className="text-[15px] font-bold text-white mb-2">Mode</div>
                      <div className="grid grid-cols-2 gap-2.5">
                        {(
                          [
                            { id: '1v1', title: '1 vs 1', sub: '(2 Players)' },
                            { id: '2v2', title: '2 vs 2', sub: '(4 Players)' },
                          ] as const
                        ).map((opt) => {
                          const selected = selectedMode === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              aria-pressed={selected}
                              onClick={() => {
                                soundFX.playClick();
                                setError('');
                                setSelectedMode(opt.id);
                              }}
                              className={`min-h-[44px] rounded-[12px] px-2.5 py-2 flex items-center gap-2 text-left whitespace-nowrap transition-all cursor-pointer active:scale-[0.98] ${
                                selected
                                  ? 'border-[1.5px] border-[#6ae5ff] bg-gradient-to-b from-[#123978] via-[#0d285c] to-[#0a214f] shadow-[0_0_14px_rgba(68,218,255,0.4),inset_0_1px_1px_rgba(190,245,255,0.28)]'
                                  : 'border border-[#4c65a6]/85 bg-[#0c1a4d]/85 hover:border-[#6e8ad4]'
                              }`}
                            >
                              <RadioIndicator selected={selected} />
                              <span className="truncate text-[13.5px] sm:text-[14px]">
                                <span className="font-bold text-white">{opt.title}</span>{' '}
                                <span className="font-medium text-[#c9d7f5] text-[12px]">
                                  {opt.sub}
                                </span>
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Entry Amount Selection */}
                    <div className="mt-4">
                      <div className="text-[15px] font-bold text-white mb-2">Entry Amount</div>
                      <div className="grid grid-cols-5 gap-1.5">
                        {ENTRY_AMOUNTS.map((amt) => {
                          const selected = entryAmount === amt;
                          const label = amt === 0 ? 'Free' : `₹${amt}`;
                          return (
                            <button
                              key={amt}
                              type="button"
                              aria-pressed={selected}
                              onClick={() => {
                                soundFX.playClick();
                                setError('');
                                setEntryAmount(amt);
                              }}
                              className={`min-h-[42px] rounded-[11px] px-1 py-2 flex items-center justify-center gap-1 whitespace-nowrap tabular-nums transition-all cursor-pointer active:scale-[0.97] ${
                                selected
                                  ? 'border-[1.5px] border-[#6ae5ff] bg-gradient-to-b from-[#123978] via-[#0d285c] to-[#0a214f] shadow-[0_0_12px_rgba(68,218,255,0.4),inset_0_1px_1px_rgba(190,245,255,0.25)]'
                                  : 'border border-[#4c65a6]/85 bg-[#0c1a4d]/85 hover:border-[#6e8ad4]'
                              }`}
                            >
                              <RadioIndicator selected={selected} compact />
                              <span className="text-[12px] sm:text-[13px] font-bold text-white">
                                {label}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {error && (
                      <div
                        role="alert"
                        className="mt-4 rounded-xl border border-rose-400/50 bg-rose-950/75 px-3 py-2 text-xs font-semibold text-rose-100 flex items-center justify-between gap-2"
                      >
                        <span>{error}</span>
                        {entryAmount > 0 && balance < entryAmount && onOpenAddCash && (
                          <button
                            type="button"
                            onClick={() => {
                              soundFX.playClick();
                              onOpenAddCash();
                            }}
                            className="shrink-0 rounded-lg bg-amber-400 px-2.5 py-1 text-[11px] font-extrabold text-[#451a03] cursor-pointer"
                          >
                            Add Cash
                          </button>
                        )}
                      </div>
                    )}

                    {/* Primary Green Create Room CTA */}
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        soundFX.playClick();
                        void run({ action: 'create', mode: selectedMode });
                      }}
                      className="mt-5 w-full min-h-[52px] rounded-[14px] border border-[#72fca2]/75 bg-gradient-to-b from-[#2be06c] via-[#17b850] to-[#0e8636] px-4 py-3 flex items-center justify-center gap-2.5 text-[18px] font-extrabold text-white shadow-[0_6px_22px_rgba(20,192,82,0.45),inset_0_2px_2px_rgba(255,255,255,0.38)] hover:brightness-105 active:scale-[0.98] disabled:opacity-55 transition-all cursor-pointer"
                    >
                      <SquarePlus className="w-[22px] h-[22px] shrink-0" strokeWidth={2.2} />
                      <span>{busy ? 'Creating Room...' : 'Create Room'}</span>
                    </button>
                  </div>
                ) : (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      soundFX.playClick();
                      void run({ action: 'join', code: input });
                    }}
                  >
                    <h2 className="text-center text-[22px] font-extrabold tracking-tight text-white leading-tight">
                      Join Room
                    </h2>
                    <p className="mt-1.5 text-center text-[13px] font-medium text-[#c8d8f7]">
                      Enter the 6-digit private room code shared by your friend
                    </p>

                    <div className="mt-5">
                      <label
                        htmlFor="online-ludo-code"
                        className="block text-[15px] font-bold text-white mb-2"
                      >
                        Room Code
                      </label>
                      <input
                        id="online-ludo-code"
                        inputMode="numeric"
                        autoComplete="off"
                        maxLength={6}
                        value={input}
                        onChange={(e) => {
                          setError('');
                          setInput(e.target.value.replace(/\D/g, '').slice(0, 6));
                        }}
                        placeholder="000000"
                        className="w-full h-[54px] rounded-[13px] border-[1.5px] border-[#4d75d6] bg-[#07133c] px-4 text-center font-mono text-[26px] font-extrabold tracking-[0.32em] text-white placeholder:text-indigo-300/35 focus:outline-none focus:border-[#6ae5ff] focus:shadow-[0_0_16px_rgba(68,218,255,0.4)] transition-all tabular-nums"
                      />
                    </div>

                    {error && (
                      <div
                        role="alert"
                        className="mt-3.5 rounded-xl border border-rose-400/50 bg-rose-950/75 px-3 py-2 text-xs font-semibold text-rose-100"
                      >
                        {error}
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={busy || !/^[1-9]\d{5}$/.test(input)}
                      className="mt-5 w-full min-h-[52px] rounded-[14px] border border-[#72fca2]/75 bg-gradient-to-b from-[#2be06c] via-[#17b850] to-[#0e8636] px-4 py-3 flex items-center justify-center gap-2.5 text-[18px] font-extrabold text-white shadow-[0_6px_22px_rgba(20,192,82,0.45),inset_0_2px_2px_rgba(255,255,255,0.38)] hover:brightness-105 active:scale-[0.98] disabled:opacity-50 transition-all cursor-pointer"
                    >
                      <LogIn className="w-[22px] h-[22px] shrink-0" strokeWidth={2.2} />
                      <span>{busy ? 'Joining Room...' : 'Join Room'}</span>
                    </button>

                    {remembered && uid && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          soundFX.playClick();
                          void run({ action: 'join', code: remembered });
                        }}
                        className="mt-3 w-full min-h-[44px] rounded-[12px] border border-[#3e64c4]/80 bg-[#0d1f59]/90 px-3 py-2 text-[13px] font-bold text-sky-200 hover:bg-[#13296e] active:scale-[0.98] transition-all cursor-pointer"
                      >
                        Resume Previous Room ({remembered})
                      </button>
                    )}
                  </form>
                )}
              </div>

              {remembered && uid && activeTab === 'create' && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    soundFX.playClick();
                    void run({ action: 'join', code: remembered });
                  }}
                  className="mt-3.5 w-full min-h-[44px] rounded-[13px] border border-[#3257b3]/75 bg-[#0c1c52]/85 px-4 py-2.5 text-[13px] font-bold text-[#a9d4ff] hover:text-white active:scale-[0.98] transition-all cursor-pointer"
                >
                  Resume Active Room · {remembered}
                </button>
              )}
            </div>
          )}

          {/* Waiting Room View */}
          {screen === 'room' && !room && (
            <div className="mx-auto mt-10 max-w-[380px] rounded-[20px] border border-[#2d5cc7]/80 bg-[#0a1b54]/90 p-6 text-center shadow-xl">
              <p className="text-base font-bold text-sky-100">Connecting to room {code}…</p>
            </div>
          )}

          {screen === 'room' && room?.status === 'waiting' && (
            <div className="mx-auto w-full max-w-[424px] rounded-[22px] border-[1.5px] border-[#255cc7]/90 bg-gradient-to-b from-[#0b2067] via-[#08174f] to-[#05103a] p-5 shadow-[0_0_28px_rgba(30,104,240,0.28)]">
              <div className="text-center">
                <p className="text-xs font-semibold text-[#a8c4f5]">
                  {room.mode === '2v2' ? '2 vs 2 · 4 Players' : '1 vs 1 · 2 Players'}
                  <span aria-hidden="true"> · </span>
                  {stakeRef.current?.amount ? `Entry ₹${stakeRef.current.amount}` : 'Free Room'}
                </p>
                <h2 className="mt-1 text-lg font-extrabold text-white">Private Room Code</h2>
                <div className="mt-2.5 flex items-center justify-center gap-3 rounded-[14px] border border-[#4a7ce0]/70 bg-[#07133c] px-4 py-3">
                  <strong className="select-all font-mono text-[30px] font-black tracking-[0.22em] text-amber-300 tabular-nums">
                    {code}
                  </strong>
                  <button
                    type="button"
                    onClick={() => void copy()}
                    className="min-h-[40px] rounded-xl bg-gradient-to-b from-[#2563eb] to-[#1d4ed8] border border-sky-400/60 px-3 py-2 text-xs font-bold text-white flex items-center gap-1.5 cursor-pointer active:scale-95 transition"
                  >
                    {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                    <span>{copied ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
              </div>

              {error && (
                <p
                  role="alert"
                  className="mt-3 rounded-xl border border-rose-400/50 bg-rose-950/75 px-3 py-2 text-xs text-rose-100"
                >
                  {error}
                </p>
              )}

              <div className="mt-4 flex items-center justify-between text-xs font-bold text-[#bcd1fa]">
                <span className="flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-sky-300" />
                  Players ({room.players.length}/{capacity})
                </span>
                <span>Waiting for friends…</span>
              </div>

              <div className="mt-2.5 grid gap-2">
                {Array.from({ length: capacity }, (_, i) => {
                  const p = room.players[i];
                  return (
                    <div
                      key={i}
                      className={`rounded-[12px] border px-3.5 py-2.5 text-sm flex items-center justify-between ${
                        p
                          ? 'border-[#4d7ce0]/75 bg-[#0f2468]/90 text-white font-bold'
                          : 'border-dashed border-[#344e96]/70 bg-[#081542]/70 text-[#8da5d9]'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 truncate">
                        <span
                          className="w-3 h-3 rounded-full shrink-0"
                          style={{
                            backgroundColor: p
                              ? COLOR_THEME[p.color].cellBg
                              : 'rgba(148, 163, 184, 0.35)',
                          }}
                        />
                        <span className="truncate">
                          {p
                            ? `${p.name}${p.uid === uid ? ' (You)' : ''}`
                            : `Waiting for Player ${i + 1}…`}
                        </span>
                      </span>
                      {p && room.mode === '2v2' && (
                        <span className="text-xs font-semibold text-sky-200 shrink-0">
                          Team {p.team + 1}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="mt-5">
                {room.owner === uid ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      soundFX.playClick();
                      void run({ action: 'leave', code });
                    }}
                    className="w-full min-h-[46px] rounded-[12px] border border-rose-400/50 bg-rose-900/70 hover:bg-rose-800/80 text-sm font-bold text-white cursor-pointer active:scale-[0.98] transition"
                  >
                    Close Room
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      soundFX.playClick();
                      onClose();
                    }}
                    className="w-full min-h-[46px] rounded-[12px] border border-[#3d5ca8] bg-[#10235e] text-sm font-bold text-white cursor-pointer active:scale-[0.98] transition"
                  >
                    Back to Lobby
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Active Online Match View */}
          {screen === 'room' && room && game && (
            <div className="mx-auto w-full max-w-[424px] grid gap-3">
              <div className="rounded-[16px] border border-[#2d5cc7]/80 bg-[#0b1d59]/90 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
                <div className="font-bold text-sky-100 truncate">
                  {room.mode === '2v2'
                    ? 'Team 1: Yellow + Red · Team 2: Blue + Green'
                    : `Room ${code} · 1 vs 1`}
                </div>
                <div className="flex items-center gap-1 font-extrabold text-amber-300 tabular-nums shrink-0">
                  <Clock className="w-3.5 h-3.5" />
                  <span>
                    {game.phase === 'finished'
                      ? 'Finished'
                      : `${Math.max(0, Math.ceil((game.deadline - now) / 1000))}s`}
                  </span>
                </div>
              </div>

              <p className="text-center text-sm font-extrabold text-white">
                {game.phase === 'finished'
                  ? `Team ${game.winner + 1} Wins!`
                  : `${room.players[game.turn]?.name || 'Player'}'s Turn`}
              </p>

              {error && (
                <p
                  role="alert"
                  className="rounded-xl border border-rose-400/50 bg-rose-950/75 px-3 py-2 text-xs text-rose-100"
                >
                  {error}
                </p>
              )}

              <div className="relative aspect-square w-full [container-type:size]">
                <LudoBoard
                  seats={seats}
                  activeColor={turnColor}
                  movableTokenKeys={keys}
                  canHumanPick={!busy && !animating && moves.length > 0}
                  onSelectToken={(color, id) => {
                    if (color === room.players[myIndex]?.color && moves.includes(id)) {
                      act('move', id);
                    }
                  }}
                  captureFlash={null}
                  highlightDestCoord={null}
                />
              </div>

              <div className="rounded-[14px] border border-[#2d5cc7]/70 bg-[#0a1a4f]/90 px-3.5 py-2.5 flex items-center justify-between text-sm">
                <span className="text-[#bcd1fa] font-semibold">Last Roll</span>
                <span className="font-black text-lg text-amber-300 tabular-nums">
                  {game.roll || '—'}
                </span>
              </div>

              {game.phase === 'roll' && game.turn === myIndex && (
                <button
                  type="button"
                  disabled={busy || animating}
                  onClick={() => {
                    soundFX.playClick();
                    act('roll');
                  }}
                  className="w-full min-h-[50px] rounded-[14px] border border-amber-200/80 bg-gradient-to-b from-[#ffe263] via-[#f5b418] to-[#d98404] text-base font-black text-[#451a03] shadow-lg active:scale-[0.98] disabled:opacity-50 cursor-pointer"
                >
                  Roll Dice
                </button>
              )}

              {game.phase === 'move' && game.turn === myIndex && (
                <div className="grid gap-2">
                  <p className="text-xs font-bold text-sky-200 text-center">
                    Tap a highlighted pawn on the board or pick below
                  </p>
                  <div className="flex gap-2">
                    {moves.map((id) => (
                      <button
                        key={id}
                        type="button"
                        disabled={busy || animating}
                        onClick={() => {
                          soundFX.playClick();
                          act('move', id);
                        }}
                        className="flex-1 min-h-[44px] rounded-xl border border-sky-400/60 bg-gradient-to-b from-[#2563eb] to-[#1d4ed8] p-2 text-sm font-bold text-white cursor-pointer active:scale-95"
                      >
                        Pawn {id + 1}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {game.phase === 'finished' && (
                <button
                  type="button"
                  onClick={() => {
                    soundFX.playClick();
                    saveCode(null);
                    onClose();
                  }}
                  className="w-full min-h-[48px] rounded-[14px] bg-gradient-to-b from-[#2be06c] to-[#0f8a38] border border-[#72fca2]/75 font-extrabold text-white cursor-pointer"
                >
                  Done
                </button>
              )}
            </div>
          )}
        </div>

        {/* Photo-Matched Match Result Overlay when Online Match Finishes */}
        {screen === 'room' && room && game && game.phase === 'finished' && (() => {
          const myTeam = myIndex >= 0 ? room.players[myIndex]?.team : -1;
          const didWin = myTeam === game.winner;
          const stakeAmt = stakeRef.current?.code === code ? stakeRef.current.amount : 0;
          const prizeWon = didWin && stakeAmt > 0 ? stakeAmt * 2 : 0;
          const sortedRankings = room.players
            .map((p, idx) => ({
              p,
              seat: seats[idx],
              won: p.team === game.winner,
            }))
            .sort((a, b) => {
              if (a.won !== b.won) return a.won ? -1 : 1;
              return (b.seat?.score ?? 0) - (a.seat?.score ?? 0);
            })
            .map(({ p, seat, won }) => ({
              id: p.uid,
              name: p.name,
              isHuman: p.uid === uid,
              score: seat?.score ?? 0,
              avatarIndex: seat?.avatarIndex ?? 0,
              avatarUrl: p.uid === uid ? avatarUrl : undefined,
              payout: won && stakeAmt > 0 ? stakeAmt * 2 : 0,
            }));

          return (
            <MatchResultScreen
              didWin={didWin}
              prizeWon={prizeWon}
              rankings={sortedRankings}
              onGoToLobby={() => {
                soundFX.playClick();
                saveCode(null);
                onClose();
              }}
            />
          );
        })()}

        {/* Online Ludo Rules Modal */}
        {showRules && (
          <div
            className="fixed inset-0 z-[120] bg-black/75 backdrop-blur-[2px] flex items-center justify-center p-4"
            onClick={() => setShowRules(false)}
          >
            <div
              className="w-full max-w-[356px] rounded-2xl bg-gradient-to-b from-[#152d85] to-[#0b1647] border border-[#56a6ff]/70 p-4 text-white shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between mb-2.5">
                <h3 className="font-arcade text-xl text-amber-300">Online Ludo Rules</h3>
                <button
                  type="button"
                  onClick={() => setShowRules(false)}
                  aria-label="Close rules"
                  className="w-8 h-8 rounded-full bg-white/15 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ul className="space-y-2 text-xs text-indigo-100 leading-relaxed">
                <li>
                  <strong className="text-amber-300">Private Rooms:</strong> Create a 1 vs 1 (2
                  Players) or 2 vs 2 (4 Players) room and share the 6-digit code with your friends.
                </li>
                <li>
                  <strong className="text-amber-300">Join with Code:</strong> Switch to the Join
                  Room tab and enter the 6-digit room code to enter instantly.
                </li>
                <li>
                  <strong className="text-amber-300">Classic Gameplay:</strong> Roll a 6 to open a
                  pawn from yard, earn bonus turns on a 6, capture, or reaching Home. In 2 vs 2,
                  both teammates finish to win!
                </li>
              </ul>
              <button
                type="button"
                onClick={() => setShowRules(false)}
                className="mt-4 w-full min-h-[42px] rounded-xl bg-gradient-to-b from-[#fde047] to-[#f59e0b] text-[#451a03] font-black text-xs uppercase cursor-pointer"
              >
                Got It
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
