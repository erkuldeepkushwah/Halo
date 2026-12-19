import './LudoLobby.css';
import {
  isFourPlayerFfaMode,
  payoutsForRoom,
  rankFfaSeats,
  resolveOnlineDeck,
  winnerCountForMode,
} from './onlineLudoEngine.js';
import { dieForSeat, MATCH_DICE_RULES } from './matchDice.js';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onValue, ref } from 'firebase/database';
import {
  Check,
  ChevronLeft,
  Copy,
  HelpCircle,
  LogIn,
  Settings,
  Sparkles,
  SquarePlus,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  Wallet,
  X,
} from 'lucide-react';
import { auth, db } from '../../../firebase';
import type { GameBalanceAdjuster } from '../../../wallet';
import { soundFX } from '../../../utils/sound';
import { LudoBoard } from './LudoBoard';
import { CountdownAvatar, DiceFace, SkipDots } from './LudoPieces';
import { MagicBreakerIcon, MagicDiceIcon, MagicPlusOneIcon } from './MagicIcons';
import { MatchResultScreen } from './MatchResultScreen';
import {
  MagicBarrier,
  MagicInventory,
  MagicPickup,
  VALID_MAGIC_PERIM_INDICES,
} from './magicLudo';
import {
  COLOR_THEME,
  Coord,
  HOME_STEP,
  LudoColor,
  LudoSeat,
  MAX_SKIPS,
  TOTAL_MOVES,
  calculateSeatScore,
  canTokenMove,
  getBoardCorners,
  getTokenGridCoord,
} from './ludoTypes';
import { callRoom } from './onlineLudoStore';
import type { EntryAmount, Game, Mode, Room, Variant } from './onlineLudoStore';

const ENTRY_AMOUNTS: readonly EntryAmount[] = [0, 10, 20, 50, 100];
const ONLINE_TURN_SECONDS = 60;
const RANK_LABELS = ['1st', '2nd', '3rd', '4th'] as const;

function formatModeLabel(mode: Mode): string {
  switch (mode) {
    case '4p-1w':
      return '4P · 1 Winner';
    case '4p-2w':
      return '4P · 2 Winners';
    case '4p-3w':
      return '4P · 3 Winners';
    case '2v2':
      return '2 vs 2';
    default:
      return '1 vs 1';
  }
}

function formatPayoutSummary(payouts: number[]): string {
  return payouts.map((amt, i) => `${RANK_LABELS[i] ?? `#${i + 1}`} ₹${amt}`).join(' · ');
}

function toArray<T>(val: unknown): T[] {
  if (Array.isArray(val)) return val.filter(Boolean) as T[];
  if (val && typeof val === 'object') return Object.values(val).filter(Boolean) as T[];
  return [];
}

const SeatMagicPill: React.FC<{ inv?: MagicInventory }> = ({
  inv = { plus1: 0, dice: 0, breaker: 0 },
}) => (
  <div className="flex items-center gap-0.5 rounded-full bg-[#09144a]/85 border border-indigo-300/35 px-1 py-0.5 shadow-sm shrink-0">
    <div className="relative w-[16px] h-[16px] flex items-center justify-center">
      <MagicPlusOneIcon className="w-[16px] h-[16px]" />
      {inv.plus1 > 0 && (
        <span className="absolute -bottom-1 -right-1 min-w-[9px] h-[9px] px-0.5 rounded-full bg-amber-400 text-amber-950 text-[7px] font-black flex items-center justify-center leading-none">
          {inv.plus1}
        </span>
      )}
    </div>
    <div className="relative w-[16px] h-[16px] flex items-center justify-center">
      <MagicDiceIcon className="w-[16px] h-[16px]" />
      {inv.dice > 0 && (
        <span className="absolute -bottom-1 -right-1 min-w-[9px] h-[9px] px-0.5 rounded-full bg-amber-400 text-amber-950 text-[7px] font-black flex items-center justify-center leading-none">
          {inv.dice}
        </span>
      )}
    </div>
    <div className="relative w-[16px] h-[16px] flex items-center justify-center">
      <MagicBreakerIcon className="w-[16px] h-[16px]" />
      {inv.breaker > 0 && (
        <span className="absolute -bottom-1 -right-1 min-w-[9px] h-[9px] px-0.5 rounded-full bg-amber-400 text-amber-950 text-[7px] font-black flex items-center justify-center leading-none">
          {inv.breaker}
        </span>
      )}
    </div>
  </div>
);

interface StakeLedgerEntry {
  entryAmount: number;
  entryId: string;
  paid: boolean;
  settled: boolean;
}

const storageKey = () => 'halo-online-ludo:' + (auth.currentUser?.uid || 'guest');
const stakesKey = () => 'halo-online-ludo-stakes:' + (auth.currentUser?.uid || 'guest');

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

function readStakeLedger(): Record<string, StakeLedgerEntry> {
  try {
    const raw = localStorage.getItem(stakesKey());
    return raw ? (JSON.parse(raw) as Record<string, StakeLedgerEntry>) : {};
  } catch {
    return {};
  }
}

function writeStakeLedger(ledger: Record<string, StakeLedgerEntry>) {
  try {
    const entries = Object.entries(ledger).slice(-24);
    localStorage.setItem(stakesKey(), JSON.stringify(Object.fromEntries(entries)));
  } catch {
    /* storage unavailable */
  }
}

function stakeRoomKey(code: string, createdAt: number) {
  return `${code}:${createdAt}`;
}

function message(e: unknown, isMagicAttempt = false) {
  const code = (e as { code?: string } | null)?.code;
  if (code === 'PERMISSION_DENIED' || code === 'permission-denied') {
    return isMagicAttempt
      ? 'Permission denied. Publish the updated database.rules.json to enable Online Magic rooms.'
      : 'Your account does not have permission for this room action.';
  }
  return e instanceof Error
    ? e.message.replace(/^Firebase: /, '')
    : 'Connection failed. Please try again.';
}

// Render intermediate squares locally with step sound FX; the RTDB snapshot remains authoritative.
function useAnimatedTokens(
  game: Game | undefined,
  room: Room | undefined,
  onCaptureCoord?: (coord: Coord) => void,
  onHomeReached?: (allHome: boolean) => void
) {
  const previous = useRef<number[][] | null>(null);
  const roomRef = useRef(room);
  roomRef.current = room;
  const onCaptureRef = useRef(onCaptureCoord);
  onCaptureRef.current = onCaptureCoord;
  const onHomeRef = useRef(onHomeReached);
  onHomeRef.current = onHomeReached;
  const [visual, setVisual] = useState<number[][] | null>(null);
  const [animating, setAnimating] = useState(false);

  useEffect(() => {
    if (!game) {
      previous.current = null;
      setVisual(null);
      setAnimating(false);
      return;
    }
    const curRoom = roomRef.current;
    const target = game.tokens;
    const from = previous.current;
    let frame = 0;
    let lastSoundStep = -1;
    const copy = (v: number[][]) => v.map((row) => [...row]);

    // Check if an opponent pawn was captured (dropped from > 0 back to 0 in Classic, or >= 0 back to -1 in Magic)
    if (from && curRoom) {
      target.forEach((row, seatIdx) =>
        row.forEach((end, id) => {
          const start = from[seatIdx]?.[id];
          if (start !== undefined && ((start > 0 && end === 0) || (start >= 0 && end === -1))) {
            const color = curRoom.players[seatIdx]?.color;
            if (color) {
              const coord = getTokenGridCoord(color, start);
              if (coord) onCaptureRef.current?.(coord);
            }
          }
        })
      );
    }

    let moving: { seat: number; id: number; start: number; end: number } | null = null;
    if (from) {
      target.forEach((row, seat) =>
        row.forEach((end, id) => {
          const start = from[seat]?.[id];
          if (start !== undefined && start >= -1 && end > start && end - start <= 6) {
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
      const step = Math.min(move.end, move.start + Math.floor((time - started) / 110));
      if (step > move.start && step !== lastSoundStep) {
        lastSoundStep = step;
        soundFX.playLudo('step');
      }
      const next = copy(target);
      next[move.seat][move.id] = step;
      previous.current = next;
      setVisual(next);
      if (step < move.end) {
        frame = requestAnimationFrame(draw);
      } else {
        if (move.end === HOME_STEP) {
          soundFX.playLudoLanding();
          const allHome = target[move.seat].every((s) => s >= HOME_STEP);
          onHomeRef.current?.(allHome);
        }
        setAnimating(false);
      }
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
  soundEnabled?: boolean;
  onToggleSound?: () => void;
  playerStats?: { total: number; win: number; lose: number };
  onRecordMatchOutcome?: (won: boolean) => void;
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
  soundEnabled,
  onToggleSound,
  playerStats,
  onRecordMatchOutcome,
  onOpenAddCash,
  onAdjustBalance,
  onClose,
}: OnlineLudoProps) {
  const [activeTab, setActiveTab] = useState<'create' | 'join'>('create');
  const [screen, setScreen] = useState<'setup' | 'room'>('setup');
  const [selectedMode, setSelectedMode] = useState<Mode>(mode);
  const [selectedVariant, setSelectedVariant] = useState<Variant>(
    isFourPlayerFfaMode(mode) ? 'magic' : 'classic'
  );
  const [entryAmount, setEntryAmount] = useState<EntryAmount>(0);
  const [code, setCode] = useState('');
  const [input, setInput] = useState('');
  const [room, setRoom] = useState<Room | null>(null);
  const [busy, setBusy] = useState(false);
  const [rollingDice, setRollingDice] = useState(false);
  const [error, setError] = useState('');
  const [needCashError, setNeedCashError] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showRules, setShowRules] = useState(false);
  const [showTopRank, setShowTopRank] = useState(false);
  const [showViewAll, setShowViewAll] = useState(false);
  const [showLeaveConfirm, setShowLeaveConfirm] = useState(false);
  const [inspectedSeatColor, setInspectedSeatColor] = useState<LudoColor | null>(null);
  const [bannerText, setBannerText] = useState<string | null>(null);
  const [captureFlash, setCaptureFlash] = useState<{ coord: Coord; id: number } | null>(null);
  const [magicDicePickerOpen, setMagicDicePickerOpen] = useState(false);
  const [breakerTargetMode, setBreakerTargetMode] = useState(false);
  const [lastDiceByColor, setLastDiceByColor] = useState<Partial<Record<LudoColor, number>>>({
    yellow: 1,
    blue: 1,
    red: 1,
    green: 1,
  });
  const [localSound, setLocalSound] = useState(() => soundFX.enabled);
  const [now, setNow] = useState(Date.now());

  const offset = useRef(0);
  const offsetReadyRef = useRef(false);
  const timeoutAttempt = useRef(0);
  const busyRef = useRef(false);
  const rollSpinUntilRef = useRef(0);
  const rollSpinTimerRef = useRef<number | null>(null);
  const prevTurnRef = useRef<number | null>(null);
  const prevPhaseRef = useRef<string | null>(null);
  const prevRevisionRef = useRef<number | null>(null);
  const prevSkipsRef = useRef<number[] | null>(null);
  const autoMovedRevisionRef = useRef<number | null>(null);
  const lastCountdownBeepRef = useRef<number>(-1);
  const outcomeRecordedRef = useRef<string | null>(null);
  const stakeRef = useRef<{
    code: string;
    createdAt: number;
    amount: number;
    entryId: string;
    settled: boolean;
  } | null>(null);

  const uid = auth.currentUser?.uid;
  const effectiveMode = room?.mode ?? selectedMode;
  const capacity = effectiveMode === '1v1' ? 2 : 4;
  const remembered = savedCode();
  const isSoundOn = soundEnabled ?? localSound;

  const latestRef = useRef({
    uid,
    balance,
    entryAmount,
    selectedMode,
    selectedVariant,
    isMagicRoom: room?.variant === 'magic',
    code,
    onAdjustBalance,
    onRecordMatchOutcome,
  });
  latestRef.current = {
    uid,
    balance,
    entryAmount,
    selectedMode,
    selectedVariant,
    isMagicRoom: room?.variant === 'magic',
    code,
    onAdjustBalance,
    onRecordMatchOutcome,
  };

  const handleToggleSound = () => {
    if (onToggleSound) {
      onToggleSound();
    } else {
      const next = !localSound;
      soundFX.enabled = next;
      setLocalSound(next);
    }
  };

  const flashBanner = useCallback((text: string, durationMs = 1700) => {
    setBannerText(text);
    window.setTimeout(() => {
      setBannerText((curr) => (curr === text ? null : curr));
    }, durationMs);
  }, []);

  const handleHomeReached = useCallback((allHome: boolean) => {
    flashBanner(allHome ? 'ALL 4 HOME! FINISHED!' : 'HOME +56! FREE DICE ROLL!', 1800);
  }, [flashBanner]);

  const handleCaptureCoord = useCallback(
    (coord: Coord) => {
      soundFX.playLudo('capture');
      setCaptureFlash({ coord, id: Date.now() });
      flashBanner('PAWN CUT! FREE DICE ROLL!', 1800);
      window.setTimeout(() => {
        setCaptureFlash(null);
      }, 950);
    },
    [flashBanner]
  );

  useEffect(() => {
    soundFX.preloadLudoSounds();
    const stop = onValue(ref(db, '.info/serverTimeOffset'), (snap) => {
      offset.current = Number(snap.val()) || 0;
      offsetReadyRef.current = true;
    });
    const timer = window.setInterval(() => setNow(Date.now() + offset.current), 1000);
    return () => {
      stop();
      window.clearInterval(timer);
      if (rollSpinTimerRef.current !== null) {
        window.clearTimeout(rollSpinTimerRef.current);
      }
      soundFX.stopLudoTurn();
    };
  }, []);

  const refundStakeForRoom = useCallback((roomCode: string, createdAt: number, reason: string) => {
    const curAdjust = latestRef.current.onAdjustBalance;
    if (!curAdjust) return;
    const key = stakeRoomKey(roomCode, createdAt);
    const ledger = readStakeLedger();
    const entry = ledger[key];
    if (entry && entry.paid && !entry.settled && entry.entryAmount > 0) {
      ledger[key] = { ...entry, settled: true };
      writeStakeLedger(ledger);
      if (stakeRef.current?.code === roomCode) {
        stakeRef.current = { ...stakeRef.current, settled: true };
      }
      curAdjust(entry.entryAmount, reason, 0, {
        kind: 'refund',
        entryId: entry.entryId,
      });
      return;
    }
    const localStake = stakeRef.current;
    if (localStake && localStake.code === roomCode && !localStake.settled && localStake.amount > 0) {
      localStake.settled = true;
      curAdjust(localStake.amount, reason, 0, {
        kind: 'refund',
        entryId: localStake.entryId,
      });
    }
  }, []);

  useEffect(() => {
    if (!code || screen !== 'room') return;
    return onValue(
      ref(db, 'haloLudoRooms/' + code),
      (snap) => {
        const next = snap.val() as Room | null;
        if (!next || !next.players?.some((p) => p.uid === uid) || next.status === 'closed') {
          if (next?.createdAt) {
            refundStakeForRoom(code, next.createdAt, 'Online Ludo Room Closed Refund');
          } else if (stakeRef.current?.code === code) {
            refundStakeForRoom(code, stakeRef.current.createdAt, 'Online Ludo Room Closed Refund');
          }
          setRoom(null);
          setError('Room is no longer available.');
          setNeedCashError(false);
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
  }, [code, screen, uid, refundStakeForRoom]);

  // Settle entry payout to winner(s)' main wallet and record match outcome when match finishes
  useEffect(() => {
    if (!room?.state || room.state.phase !== 'finished') return;
    const isFfa = isFourPlayerFfaMode(room.mode);
    const roomEntry = Number(room.entryAmount) || 0;
    const myIdx = room.players.findIndex((p) => p.uid === uid);
    const me = myIdx >= 0 ? room.players[myIdx] : undefined;

    let didWin = false;
    let payout = 0;
    let payoutLabel = `Online Ludo ${room.mode} Win`;

    if (isFfa) {
      const ordered = rankFfaSeats(room.players, room.state);
      const myRank = myIdx >= 0 ? ordered.indexOf(myIdx) + 1 : 0;
      const targetWinners = winnerCountForMode(room.mode);
      const ffaPayouts = payoutsForRoom(room.mode, roomEntry);
      didWin = myRank >= 1 && myRank <= targetWinners;
      payout = didWin && roomEntry > 0 ? (ffaPayouts[myRank - 1] ?? 0) : 0;
      payoutLabel = `Online Ludo ${formatModeLabel(room.mode)} (Rank #${myRank})`;
    } else {
      didWin = Boolean(me && me.team === room.state.winner);
      payout = didWin && roomEntry > 0 ? roomEntry * 2 : 0;
    }

    const key = stakeRoomKey(code, room.createdAt);

    if (outcomeRecordedRef.current !== key) {
      outcomeRecordedRef.current = key;
      latestRef.current.onRecordMatchOutcome?.(didWin);
    }

    const ledger = readStakeLedger();
    const record = ledger[key];

    // Guard against double settlement across refreshes/renders
    if (record?.settled) return;
    if (!record && stakeRef.current?.code === code && stakeRef.current.settled) return;

    ledger[key] = {
      entryAmount: roomEntry,
      entryId: record?.entryId || stakeRef.current?.entryId || `settled-${key}`,
      paid: record?.paid ?? roomEntry > 0,
      settled: true,
    };
    writeStakeLedger(ledger);
    if (stakeRef.current?.code === code) {
      stakeRef.current.settled = true;
    }

    const adjust = latestRef.current.onAdjustBalance;
    if (didWin && payout > 0 && adjust) {
      soundFX.playWin();
      adjust(payout, payoutLabel, 0);
    } else if (!didWin) {
      soundFX.playLoss();
    }
  }, [room, code, uid]);

  const run = useCallback(async (data: Record<string, unknown>) => {
    if (busyRef.current) return;
    const cur = latestRef.current;
    if (!cur.uid) {
      setError('Sign in with your Halo account to create or join online rooms.');
      setNeedCashError(false);
      return;
    }

    if (data.action === 'create' && cur.entryAmount > 0 && cur.balance < cur.entryAmount) {
      setError(`Insufficient balance for ₹${cur.entryAmount} entry. Add cash or choose Free.`);
      setNeedCashError(true);
      return;
    }

    busyRef.current = true;
    setBusy(true);
    setError('');
    setNeedCashError(false);
    try {
      const payload =
        data.action === 'create'
          ? { ...data, entryAmount: cur.entryAmount }
          : data.action === 'join'
          ? { ...data, balance: cur.balance }
          : data;

      const result = await callRoom(payload);
      if (data.action === 'create') {
        const { code: roomCode, entryAmount: amt, createdAt, mode: roomMode } = result.data;
        if (amt > 0 && cur.onAdjustBalance) {
          const entryId = `online-ludo-${roomCode}-${createdAt}`;
          cur.onAdjustBalance(-amt, `Online Ludo ${roomMode} Entry`, amt, { entryId });
          const ledger = readStakeLedger();
          ledger[stakeRoomKey(roomCode, createdAt)] = {
            entryAmount: amt,
            entryId,
            paid: true,
            settled: false,
          };
          writeStakeLedger(ledger);
          stakeRef.current = { code: roomCode, createdAt, amount: amt, entryId, settled: false };
        } else {
          stakeRef.current = null;
        }
        saveCode(roomCode);
        setCode(roomCode);
        setRoom(null);
        setCopied(false);
        setShowViewAll(false);
        setScreen('room');
      } else if (data.action === 'join') {
        const {
          code: roomCode,
          entryAmount: roomEntry,
          createdAt,
          mode: roomMode,
          alreadyMember,
        } = result.data;
        const key = stakeRoomKey(roomCode, createdAt);
        const ledger = readStakeLedger();
        const existingRecord = ledger[key];

        if (!alreadyMember && !existingRecord?.paid && roomEntry > 0 && cur.onAdjustBalance) {
          const entryId = `online-ludo-${roomCode}-${createdAt}`;
          cur.onAdjustBalance(-roomEntry, `Online Ludo ${roomMode} Entry`, roomEntry, { entryId });
          ledger[key] = {
            entryAmount: roomEntry,
            entryId,
            paid: true,
            settled: false,
          };
          writeStakeLedger(ledger);
          stakeRef.current = {
            code: roomCode,
            createdAt,
            amount: roomEntry,
            entryId,
            settled: false,
          };
        } else if (existingRecord) {
          stakeRef.current = {
            code: roomCode,
            createdAt,
            amount: existingRecord.entryAmount,
            entryId: existingRecord.entryId,
            settled: existingRecord.settled,
          };
        } else if (roomEntry > 0) {
          stakeRef.current = {
            code: roomCode,
            createdAt,
            amount: roomEntry,
            entryId: `online-ludo-${roomCode}-${createdAt}`,
            settled: false,
          };
        } else {
          stakeRef.current = null;
        }

        saveCode(roomCode);
        setCode(roomCode);
        setRoom(null);
        setCopied(false);
        setShowViewAll(false);
        setScreen('room');
      } else if (data.action === 'leave') {
        if (stakeRef.current?.code === String(data.code || cur.code)) {
          refundStakeForRoom(
            stakeRef.current.code,
            stakeRef.current.createdAt,
            'Online Ludo Room Closed Refund'
          );
        }
        stakeRef.current = null;
        saveCode(null);
        setRoom(null);
        setCode('');
        setScreen('setup');
      }
    } catch (e) {
      const msg = message(e, data.variant === 'magic' || cur.isMagicRoom);
      setError(msg);
      setNeedCashError(msg.toLowerCase().includes('insufficient balance'));
    } finally {
      busyRef.current = false;
      setBusy(false);
      const remainingSpin = Math.max(0, rollSpinUntilRef.current - Date.now());
      if (remainingSpin > 0) {
        if (rollSpinTimerRef.current !== null) window.clearTimeout(rollSpinTimerRef.current);
        rollSpinTimerRef.current = window.setTimeout(() => {
          setRollingDice(false);
          rollSpinTimerRef.current = null;
        }, remainingSpin);
      } else {
        setRollingDice(false);
      }
    }
  }, [refundStakeForRoom]);

  useEffect(() => {
    if (!room?.state || room.status !== 'playing' || !offsetReadyRef.current) return;
    if (now < room.state.deadline + 1000 || busyRef.current) return;
    if (Date.now() - timeoutAttempt.current < 2000) return;
    timeoutAttempt.current = Date.now();
    void callRoom({ action: 'timeout', code, revision: room.state.revision }).catch(() => {
      // Another client may already have advanced the turn. The listener supplies the latest state.
    });
  }, [room, now, code]);

  const game = room?.state;
  const { visual, animating } = useAnimatedTokens(
    game,
    room ?? undefined,
    handleCaptureCoord,
    handleHomeReached
  );
  const myIndex = room?.players.findIndex((p) => p.uid === uid) ?? -1;

  // Track dice rolls, Magic events, turn chimes, skips, and countdown ticks
  useEffect(() => {
    if (!room || !game) {
      prevTurnRef.current = null;
      prevPhaseRef.current = null;
      prevRevisionRef.current = null;
      prevSkipsRef.current = null;
      return;
    }

    const turnChanged = prevTurnRef.current !== null && prevTurnRef.current !== game.turn;
    const revChanged = prevRevisionRef.current !== null && prevRevisionRef.current !== game.revision;
    const isMagic = room.variant === 'magic';

    if (prevRevisionRef.current === null && game.roll > 0 && game.phase === 'move') {
      const c = room.players[game.turn]?.color;
      if (c) {
        setLastDiceByColor((prev) => ({ ...prev, [c]: game.roll }));
      }
    }

    if (revChanged) {
      setMagicDicePickerOpen(false);
      setBreakerTargetMode(false);

      const rollerIdx = turnChanged ? prevTurnRef.current : game.turn;
      const rollerPlayer = rollerIdx !== null ? room.players[rollerIdx] : undefined;
      const rollerColor = rollerPlayer?.color;

      // Sync Magic notifications & audio FX across all clients
      const eventStr = isMagic ? game.magic?.lastEvent || '' : '';
      const eventParts = eventStr ? eventStr.split('|') : [];
      let showedMagicEvent = false;

      for (const part of eventParts) {
        const [kind, arg1, arg2] = part.split(':');
        const actorIdx = Number(arg1);
        const actor = Number.isInteger(actorIdx) ? room.players[actorIdx] : undefined;
        const actorLabel = actorIdx === myIndex ? 'YOU' : actor?.name || 'PLAYER';

        if (kind === 'plus1') {
          soundFX.playCoin();
          flashBanner(actorIdx === myIndex ? '+1 EXTRA MOVE ARMED!' : `${actorLabel} USED +1 EXTRA MOVE!`, 1500);
          showedMagicEvent = true;
        } else if (kind === 'plus1_reroll') {
          soundFX.playLudo('skip');
          flashBanner(`No move for ${arg2} · +1 EXTRA ROLL!`, 1500);
          showedMagicEvent = true;
        } else if (kind === 'plus1_extra') {
          flashBanner(`${actorLabel} +1 EXTRA MOVE!`, 1500);
          showedMagicEvent = true;
        } else if (kind === 'mdice') {
          soundFX.playLudo('roll');
          if (actor?.color) {
            setLastDiceByColor((prev) => ({ ...prev, [actor.color]: Number(arg2) || game.roll }));
          }
          flashBanner(`${actorLabel} USED MAGIC DICE (${arg2})!`, 1500);
          showedMagicEvent = true;
        } else if (kind === 'place') {
          soundFX.playCoin();
          flashBanner(actorIdx === myIndex ? 'BREAKER WALL PLACED!' : `${actorLabel} PLACED BREAKER!`, 1600);
          showedMagicEvent = true;
        } else if (kind === 'smash') {
          soundFX.playLudo('capture');
          flashBanner(actorIdx === myIndex ? 'OPPONENT BREAKER SMASHED!' : `${actorLabel} SMASHED BREAKER!`, 1600);
          showedMagicEvent = true;
        } else if (kind === 'blocked') {
          soundFX.playLudo('capture');
          const ownerLabel = (COLOR_THEME[arg2 as LudoColor]?.label || arg2 || 'ENEMY').toUpperCase();
          flashBanner(`BLOCKED BY ${ownerLabel} BREAKER!`, 1800);
          showedMagicEvent = true;
        } else if (kind === 'got') {
          soundFX.playCoin();
          const itemName =
            arg2 === 'plus1' ? '+1 EXTRA MOVE' : arg2 === 'dice' ? 'MAGIC DICE' : 'BREAKER';
          flashBanner(`${actorIdx === myIndex ? 'YOU GOT' : `${actorLabel} GOT`} ${itemName}!`, 1700);
          showedMagicEvent = true;
        } else if (kind === 'threesix') {
          flashBanner('3 SIXES! NO MORE EXTRA MOVE!', 1800);
          showedMagicEvent = true;
        } else if (kind === 'nomove') {
          soundFX.playLudo('skip');
          flashBanner(`No legal move for ${arg2 || game.roll}`, 1100);
          showedMagicEvent = true;
        }
      }

      // Detect skip increments
      const skips = game.skips || [];
      const prevSkips = prevSkipsRef.current || [];
      const skippedSeatIdx = skips.findIndex((val, i) => val > (prevSkips[i] ?? 0));
      if (skippedSeatIdx >= 0) {
        const skippedPlayer = room.players[skippedSeatIdx];
        soundFX.playLudoCountdown(0);
        if (skips[skippedSeatIdx] >= MAX_SKIPS) {
          flashBanner(
            `${skippedSeatIdx === myIndex ? 'YOU' : skippedPlayer?.name} LEFT (3/3 Skips)!`,
            2200
          );
        } else {
          flashBanner(
            `${skippedSeatIdx === myIndex ? 'Turn Skipped!' : `${skippedPlayer?.name} Skipped!`} (${skips[skippedSeatIdx]}/${MAX_SKIPS})`,
            1500
          );
        }
      } else if (rollerColor && game.roll > 0 && (prevPhaseRef.current === 'roll' || game.phase === 'move')) {
        setLastDiceByColor((prev) => ({ ...prev, [rollerColor]: game.roll }));
        if (!showedMagicEvent) {
          if (game.phase === 'move' && game.roll === 6 && (!isMagic ? (game.streak || 0) < 2 : (game.streak || 0) < 3)) {
            flashBanner(
              `${rollerIdx === myIndex ? 'ROLLED 6!' : `${rollerPlayer?.name} ROLLED 6!`} FREE DICE ROLL!`,
              1400
            );
          } else if (turnChanged && prevPhaseRef.current === 'roll') {
            soundFX.playLudo('skip');
            flashBanner(`No legal move for ${game.roll}`, 1100);
          }
        }
      }
    }

    if (
      game.phase === 'roll' &&
      game.turn === myIndex &&
      (prevTurnRef.current !== game.turn || prevPhaseRef.current !== 'roll')
    ) {
      soundFX.playLudoTurn();
    }

    prevTurnRef.current = game.turn;
    prevPhaseRef.current = game.phase;
    prevRevisionRef.current = game.revision;
    prevSkipsRef.current = game.skips ? [...game.skips] : null;
  }, [room, game, myIndex, flashBanner]);

  const timeLeft =
    game && game.phase !== 'finished'
      ? Math.max(0, Math.min(ONLINE_TURN_SECONDS, Math.ceil((game.deadline - now) / 1000)))
      : 0;

  useEffect(() => {
    if (!game || game.phase === 'finished' || game.turn !== myIndex) {
      lastCountdownBeepRef.current = -1;
      return;
    }
    if (timeLeft > 0 && timeLeft <= 4 && lastCountdownBeepRef.current !== timeLeft) {
      lastCountdownBeepRef.current = timeLeft;
      soundFX.playLudoCountdown(timeLeft);
    }
  }, [game, myIndex, timeLeft]);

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
            const skips = game.skips?.[i] ?? 0;
            return {
              color: p.color,
              name: p.name,
              avatarIndex: p.uid === uid ? 0 : (i % 3) + 1,
              isHuman: p.uid === uid,
              moverLabel: p.uid === uid ? `${p.name} (You)` : p.name,
              tokens,
              score: calculateSeatScore(
                tokens.map((t) => ({ ...t, step: Math.max(0, t.step) }))
              ),
              movesUsed: game.movesUsed?.[i] ?? 0,
              skips,
              hasLeft: skips >= MAX_SKIPS,
              cutsMade: 0,
              homesReached: tokens.filter((t) => t.step >= HOME_STEP).length,
            };
          }),
    [room, game, uid, visual]
  );

  const isMagicRoom = room?.variant === 'magic';
  const myColor: LudoColor = (myIndex >= 0 ? room?.players[myIndex]?.color : undefined) ?? 'yellow';
  const myTeam: number = myIndex >= 0 ? (room?.players[myIndex]?.team ?? 0) : 0;

  const magicPickups = useMemo<MagicPickup[]>(
    () => (isMagicRoom ? toArray<MagicPickup>(game?.magic?.pickups) : []),
    [isMagicRoom, game?.magic?.pickups]
  );

  const magicBarriers = useMemo<(MagicBarrier & { ownerTeam?: number })[]>(
    () => (isMagicRoom ? toArray<MagicBarrier & { ownerTeam?: number }>(game?.magic?.barriers) : []),
    [isMagicRoom, game?.magic?.barriers]
  );

  const magicInventoryByColor = useMemo<Partial<Record<LudoColor, MagicInventory>>>(() => {
    if (!isMagicRoom || !room) return {};
    const rawInv = game?.magic?.inventory;
    const map: Partial<Record<LudoColor, MagicInventory>> = {};
    room.players.forEach((p, idx) => {
      const seatInv = Array.isArray(rawInv)
        ? rawInv[idx]
        : rawInv && typeof rawInv === 'object'
        ? (rawInv as Record<string, MagicInventory>)[String(idx)]
        : undefined;
      map[p.color] = {
        plus1: Number(seatInv?.plus1) || 0,
        dice: Number(seatInv?.dice) || 0,
        breaker: Number(seatInv?.breaker) || 0,
      };
    });
    return map;
  }, [isMagicRoom, room, game?.magic?.inventory]);

  const myMagicInv: MagicInventory = magicInventoryByColor[myColor] || {
    plus1: 0,
    dice: 0,
    breaker: 0,
  };
  const extraTurnArmed = Boolean(isMagicRoom && game?.magic?.extraArmed);
  const isMyExtraArmed = Boolean(extraTurnArmed && game?.turn === myIndex);

  const selectableBarrierPerims = useMemo(() => {
    if (
      !isMagicRoom ||
      !breakerTargetMode ||
      !game ||
      game.phase !== 'roll' ||
      game.turn !== myIndex ||
      busy ||
      animating
    ) {
      return null;
    }
    const set = new Set<number>();
    const friendlyBarriers = new Set(
      magicBarriers
        .filter((b) => (typeof b.ownerTeam === 'number' ? b.ownerTeam === myTeam : b.ownerColor === myColor))
        .map((b) => Number(b.perimIndex))
    );
    for (const idx of VALID_MAGIC_PERIM_INDICES) {
      if (!friendlyBarriers.has(idx)) set.add(idx);
    }
    for (const b of magicBarriers) {
      const isEnemy = typeof b.ownerTeam === 'number' ? b.ownerTeam !== myTeam : b.ownerColor !== myColor;
      if (isEnemy) set.add(Number(b.perimIndex));
    }
    return set;
  }, [isMagicRoom, breakerTargetMode, game, myIndex, busy, animating, magicBarriers, myTeam, myColor]);

  const moves = useMemo(
    () =>
      !game || myIndex < 0 || game.turn !== myIndex || game.phase !== 'move'
        ? []
        : game.tokens[myIndex].flatMap((step, i) =>
            canTokenMove({ id: i, color: myColor, step }, game.roll, isMagicRoom) ? [i] : []
          ),
    [game, myIndex, myColor, isMagicRoom]
  );

  const keys = useMemo(
    () => new Set(moves.map((i) => (room?.players[myIndex]?.color || '') + '-' + i)),
    [moves, room, myIndex]
  );
  const turnColor: LudoColor = room?.players[game?.turn ?? 0]?.color || 'yellow';

  const act = useCallback(
    (action: 'roll' | 'move' | 'plus1' | 'magicDice' | 'breaker', tokenId?: number, face?: number) => {
      if (!game || busyRef.current) return;
      if (action === 'roll' || action === 'magicDice') {
        soundFX.playLudo('roll');
        rollSpinUntilRef.current = Date.now() + 340;
        setRollingDice(true);
        setMagicDicePickerOpen(false);
        setBreakerTargetMode(false);
      }
      void run({
        action,
        code,
        revision: game.revision,
        tokenId: tokenId ?? null,
        ...(typeof face === 'number' ? { face } : {}),
      });
    },
    [game, code, run]
  );

  // Auto-move swiftly when all legal moves sit at the exact same board position (after dice spin)
  useEffect(() => {
    if (!game || myIndex < 0 || game.turn !== myIndex || game.phase !== 'move') return;
    if (busy || rollingDice || animating || moves.length === 0) return;
    if (autoMovedRevisionRef.current === game.revision) return;

    const distinctSteps = new Set(moves.map((id) => game.tokens[myIndex][id]));
    if (distinctSteps.size === 1) {
      autoMovedRevisionRef.current = game.revision;
      const timer = window.setTimeout(() => {
        act('move', moves[0]);
      }, 360);
      return () => window.clearTimeout(timer);
    }
  }, [game, myIndex, moves, busy, rollingDice, animating, act]);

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

  const isActiveMatch = screen === 'room' && Boolean(room) && Boolean(game);

  const boardCorners = useMemo(() => getBoardCorners(myColor), [myColor]);

  const topLeftSeat = seats.find((s) => s.color === boardCorners.tl);
  const topRightSeat = seats.find((s) => s.color === boardCorners.tr);
  const bottomLeftSeat = seats.find((s) => s.color === boardCorners.bl);
  const bottomRightSeat = seats.find((s) => s.color === boardCorners.br);

  const isFfaRoom = isFourPlayerFfaMode(room?.mode);

  const rankedSeats = useMemo(() => {
    if (isFfaRoom && room && game) {
      return rankFfaSeats(room.players, game)
        .map((idx) => seats[idx])
        .filter((s): s is LudoSeat => Boolean(s));
    }
    return [...seats].sort((a, b) => {
      if (a.hasLeft !== b.hasLeft) return a.hasLeft ? 1 : -1;
      if (b.score !== a.score) return b.score - a.score;
      return b.homesReached - a.homesReached;
    });
  }, [isFfaRoom, room, game, seats]);

  const myLiveRank = Math.max(1, rankedSeats.findIndex((s) => s.isHuman) + 1);
  const roomEntryAmount = Number(room?.entryAmount) || (stakeRef.current?.code === code ? stakeRef.current.amount : 0);
  const roomPayouts = useMemo(
    () => payoutsForRoom(room?.mode ?? selectedMode, roomEntryAmount),
    [room?.mode, selectedMode, roomEntryAmount]
  );
  const prizeAmount = roomEntryAmount > 0 ? (roomPayouts[0] ?? 0) : 0;
  const myLivePrize = isFfaRoom ? (roomPayouts[myLiveRank - 1] ?? 0) : prizeAmount;

  const activeSeat = seats[game?.turn ?? 0] || seats[0];
  const isBonusTurn = Boolean(game?.bonus);
  const isMyBonus = Boolean(game && game.bonus && game.turn === myIndex);
  const isMyTurnRoll = Boolean(
    game && game.phase === 'roll' && game.turn === myIndex && !busy && !animating
  );
  const isMyTurnMove = Boolean(
    game && game.phase === 'move' && game.turn === myIndex && moves.length > 0
  );

  // Only show the logged-in player's OWN 24 moves left & upcoming deck (never show opponent's moves)
  const myMovesUsed = myIndex >= 0 ? (game?.movesUsed?.[myIndex] ?? 0) : 0;
  const myMovesLeft = Math.max(0, TOTAL_MOVES - myMovesUsed);
  const deck = game?.deck;
  const playerCount = room?.players.length ?? 0;
  const myDeck = useMemo(() => {
    if (!deck || myIndex < 0) return [];
    const rolls = resolveOnlineDeck(deck, playerCount);
    return rolls.map((_, i) => dieForSeat(rolls, myIndex, i));
  }, [deck, myIndex, playerCount]);
  const myUpcomingMoves = useMemo(
    () => myDeck.slice(myMovesUsed, myMovesUsed + 9),
    [myDeck, myMovesUsed]
  );
  const myRemainingByFace = useMemo(() => {
    const counts: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };
    for (let i = myMovesUsed; i < myDeck.length; i++) {
      counts[myDeck[i]] = (counts[myDeck[i]] || 0) + 1;
    }
    return counts;
  }, [myDeck, myMovesUsed]);

  /** Renders a corner dock (avatar + name badge + speech-bubble Dice Callout) without horizontal overlap */
  const renderCornerDock = (
    seat: LudoSeat | undefined,
    side: 'left' | 'right',
    row: 'top' | 'bottom'
  ) => {
    if (!seat) return <div />;
    const isTurn = Boolean(
      activeSeat && activeSeat.color === seat.color && !seat.hasLeft && game?.phase !== 'finished'
    );
    const canTapBubbleRoll = Boolean(
      seat.isHuman && isTurn && game?.phase === 'roll' && !busy && !animating
    );
    const showPickPrompt = Boolean(seat.isHuman && isTurn && game?.phase === 'move');
    const diceVal =
      isTurn && (game?.phase === 'move' || isBonusTurn) && game?.roll && game.roll > 0
        ? game.roll
        : lastDiceByColor[seat.color] || (isTurn && game?.roll ? game.roll : 1);
    const isRolling = rollingDice && isTurn && game?.phase === 'roll';

    const avatarEl = (
      <button
        type="button"
        onClick={() => {
          soundFX.playClick();
          setInspectedSeatColor(seat.color);
        }}
        aria-label={`View ${seat.name} profile`}
        className="p-0 border-0 bg-transparent rounded-full cursor-pointer active:scale-95 transition-transform shrink-0"
      >
        <CountdownAvatar
          avatarIndex={seat.avatarIndex}
          isActive={isTurn}
          timeLeft={timeLeft}
          maxSeconds={ONLINE_TURN_SECONDS}
          hasLeft={seat.hasLeft}
          color={seat.color}
          size={54}
          showTimerBadge
          timerBadgePosition={side === 'left' ? 'top-left' : 'top-right'}
        />
      </button>
    );

    const nameEl = (
      <div className="flex items-center gap-1">
        {isMagicRoom && side === 'right' && (
          <SeatMagicPill inv={magicInventoryByColor[seat.color]} />
        )}
        <button
          type="button"
          onClick={() => {
            soundFX.playClick();
            setInspectedSeatColor(seat.color);
          }}
          className="h-[22px] px-2.5 sm:px-3.5 rounded-full bg-[#1a3aa6] hover:bg-[#2248c7] text-[11px] font-bold text-white max-w-[100px] sm:max-w-[116px] truncate shadow-sm flex items-center justify-center cursor-pointer active:scale-95 transition"
        >
          {seat.isHuman ? `${seat.name} (You)` : seat.name}
        </button>
        {isMagicRoom && side === 'left' && !seat.isHuman && (
          <SeatMagicPill inv={magicInventoryByColor[seat.color]} />
        )}
        {row === 'bottom' && side === 'left' && (
          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              setShowRules(true);
            }}
            aria-label="Rules"
            className="w-[22px] h-[22px] rounded-full border-[1.5px] border-[#4e80ff] bg-[#0e1f6b] flex items-center justify-center text-[#93c5fd] text-[11.5px] font-extrabold cursor-pointer active:scale-90 transition shrink-0"
          >
            ?
          </button>
        )}
      </div>
    );

    const bubbleClass = canTapBubbleRoll
      ? isBonusTurn
        ? 'bg-[#1a165e] border-amber-300 ring-2 ring-amber-300/75 shadow-[0_0_18px_rgba(251,191,36,0.85)] cursor-pointer active:scale-95 animate-pulse'
        : 'bg-[#091454] border-[#4282ff] shadow-[0_0_18px_rgba(66,130,255,0.75)] cursor-pointer active:scale-95'
      : showPickPrompt
      ? 'bg-[#0e1c6b] border-lime-400 shadow-[0_0_14px_rgba(163,230,53,0.65)]'
      : 'bg-[#091454] border-[#4282ff] shadow-[0_0_18px_rgba(66,130,255,0.65)]';

    const bubbleArrowBorder =
      canTapBubbleRoll && isBonusTurn
        ? '#fcd34d'
        : showPickPrompt
        ? '#a3e635'
        : '#4282ff';

    const bubbleInner = (
      <>
        {side === 'left' ? (
          <>
            <span
              style={{ borderRightColor: bubbleArrowBorder }}
              className="absolute -left-[9px] top-1/2 -translate-y-1/2 w-0 h-0 border-y-[6px] border-y-transparent border-r-[8px]"
            />
            <span className="absolute -left-[6px] top-1/2 -translate-y-1/2 w-0 h-0 border-y-[4.5px] border-y-transparent border-r-[6px] border-r-[#091454]" />
          </>
        ) : (
          <>
            <span
              style={{ borderLeftColor: bubbleArrowBorder }}
              className="absolute -right-[9px] top-1/2 -translate-y-1/2 w-0 h-0 border-y-[6px] border-y-transparent border-l-[8px]"
            />
            <span className="absolute -right-[6px] top-1/2 -translate-y-1/2 w-0 h-0 border-y-[4.5px] border-y-transparent border-l-[6px] border-l-[#091454]" />
          </>
        )}

        <div className="flex items-center gap-1.5">
          <DiceFace value={diceVal} rolling={isRolling} size={22} />
          <span className="font-black text-[20px] text-white tabular-nums leading-none">
            {diceVal}
          </span>
        </div>

        <div className="h-[14px] flex items-center justify-center">
          {showPickPrompt ? (
            <span className="px-2 py-[1.5px] rounded-full bg-lime-400/20 text-[9px] font-black leading-none tracking-wider text-lime-300 uppercase whitespace-nowrap">
              TAP GOTI
            </span>
          ) : canTapBubbleRoll ? (
            <span className="px-2 py-[1.5px] rounded-full bg-sky-400/25 text-[9px] font-black leading-none tracking-wider text-sky-200 uppercase whitespace-nowrap">
              {isBonusTurn ? 'FREE ROLL!' : 'TAP DICE'}
            </span>
          ) : (
            <SkipDots skips={seat.skips} />
          )}
        </div>
      </>
    );

    const bubbleEl = isTurn ? (
      canTapBubbleRoll ? (
        <button
          type="button"
          onClick={() => {
            act('roll');
          }}
          aria-label="Tap to roll dice"
          className={`relative h-[50px] min-w-[84px] sm:min-w-[90px] box-border px-2.5 sm:px-3 py-0.5 rounded-[14px] border-[2px] flex flex-col items-center justify-center gap-0.5 whitespace-nowrap transition-transform ${bubbleClass}`}
        >
          {bubbleInner}
        </button>
      ) : (
        <div
          className={`relative h-[50px] min-w-[84px] sm:min-w-[90px] box-border px-2.5 sm:px-3 py-0.5 rounded-[14px] border-[2px] flex flex-col items-center justify-center gap-0.5 whitespace-nowrap ${bubbleClass}`}
        >
          {bubbleInner}
        </div>
      )
    ) : null;

    return (
      <div className={`flex flex-col ${side === 'right' ? 'items-end' : 'items-start'} shrink-0`}>
        <div className="h-[56px] flex items-center gap-2">
          {side === 'left' ? (
            <>
              {avatarEl}
              {bubbleEl}
            </>
          ) : (
            <>
              {bubbleEl}
              {avatarEl}
            </>
          )}
        </div>
        <div className="h-[22px] flex items-center mt-0.5">{nameEl}</div>
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/85"
      role="dialog"
      aria-modal="true"
      aria-label="Online Ludo"
    >
      <div
        className={
          isActiveMatch
            ? 'relative w-full sm:max-w-[420px] h-[100dvh] max-h-[100dvh] sm:h-[850px] sm:max-h-[94dvh] sm:rounded-[26px] sm:border-[3px] sm:border-indigo-400/35 bg-[radial-gradient(ellipse_at_50%_22%,#20108a_0%,#130d63_48%,#070a3b_100%)] text-white flex flex-col overflow-hidden shadow-[0_24px_70px_rgba(0,0,0,0.85)]'
            : 'relative w-full max-w-[460px] h-[100dvh] max-h-[100dvh] flex flex-col overflow-hidden bg-[radial-gradient(ellipse_at_50%_18%,#0f276f_0%,#081548_46%,#030926_100%)] text-white shadow-[0_24px_70px_rgba(0,0,0,0.85)]'
        }
      >
        {/* ---------- ACTIVE MATCH ARENA (100% matching LudoNinjaRoom) ---------- */}
        {isActiveMatch && room && game ? (
          <>
            {/* Top Row: Back Button (left), Centered MOVES LEFT + Rank Badge, Rules & Sound (right) */}
            <div className="relative min-h-[80px] shrink-0 flex items-start justify-between px-3.5 pt-2 pb-1">
              <button
                type="button"
                onClick={() => {
                  soundFX.playClick();
                  if (game.phase === 'finished') {
                    saveCode(null);
                    onClose();
                  } else {
                    setShowLeaveConfirm(true);
                  }
                }}
                aria-label="Leave match"
                className="w-[38px] h-[38px] rounded-full bg-[#4c4594]/45 hover:bg-[#5c53a8]/70 flex items-center justify-center text-white/90 active:scale-90 transition cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>

              {/* Center MOVES LEFT / MAGIC RANDOM DICE / BONUS! + Rank Badge */}
              <div className="flex flex-col items-center shrink-0">
                <div
                  className={`relative z-10 -mb-2.5 px-4 py-0.5 rounded-full text-[15px] font-extrabold tabular-nums leading-tight shadow ${
                    isMyBonus
                      ? 'bg-gradient-to-r from-amber-400 to-orange-500 text-[#451a03] animate-pulse'
                      : isMyExtraArmed
                      ? 'bg-gradient-to-r from-sky-400 to-blue-600 text-white animate-pulse'
                      : 'bg-[#070c3d] text-white'
                  }`}
                >
                  {isMyBonus
                    ? 'BONUS!'
                    : game.phase === 'finished'
                    ? 'DONE'
                    : isMagicRoom
                    ? isMyExtraArmed
                      ? '+1'
                      : 'MAGIC'
                    : myMovesLeft}
                </div>
                <div className="px-6 pt-3 pb-1 rounded-full bg-[#322d87]/75 text-[9.5px] font-semibold tracking-wider text-white/95 uppercase leading-[1.08] text-center shadow">
                  {isMyBonus ? (
                    <>
                      <div>FREE</div>
                      <div>ROLL</div>
                    </>
                  ) : isMagicRoom ? (
                    <>
                      <div>{isMyExtraArmed ? 'EXTRA' : 'RANDOM'}</div>
                      <div>{isMyExtraArmed ? 'ROLL' : 'DICE'}</div>
                    </>
                  ) : (
                    <>
                      <div>MOVES</div>
                      <div>LEFT</div>
                    </>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    soundFX.playClick();
                    setShowTopRank(true);
                  }}
                  className={`mt-1 px-3 py-[2.5px] rounded-full border shadow-[0_2px_10px_rgba(234,184,56,0.35)] flex items-center gap-1 text-[10px] font-black leading-tight cursor-pointer active:scale-95 transition whitespace-nowrap ${
                    myLiveRank === 1
                      ? 'bg-gradient-to-r from-[#1d318a] via-[#2641b0] to-[#1d318a] border-[#eab838] text-[#fde068]'
                      : 'bg-[#101c61]/95 border-[#60a5fa]/55 text-indigo-100'
                  }`}
                >
                  <Trophy className="w-2.5 h-2.5 text-[#facc15] shrink-0" />
                  <span className="uppercase tracking-wide tabular-nums">
                    Rank #{myLiveRank}
                  </span>
                  {myLivePrize > 0 && (
                    <span className="text-[#34f5a8] tabular-nums">₹{myLivePrize}</span>
                  )}
                </button>
              </div>

              <div className="flex flex-row gap-2 items-center">
                <button
                  type="button"
                  onClick={() => {
                    soundFX.playClick();
                    setShowRules(true);
                  }}
                  aria-label="Game rules"
                  className="w-[38px] h-[38px] rounded-full bg-[#4c4594]/45 hover:bg-[#5c53a8]/70 flex items-center justify-center text-white/90 active:scale-90 transition cursor-pointer"
                >
                  <Settings className="w-[18px] h-[18px]" />
                </button>
                <button
                  type="button"
                  onClick={handleToggleSound}
                  aria-label="Toggle sound"
                  className="w-[38px] h-[38px] rounded-full bg-[#4c4594]/45 hover:bg-[#5c53a8]/70 flex items-center justify-center text-white/90 active:scale-90 transition cursor-pointer"
                >
                  {isSoundOn ? (
                    <Volume2 className="w-[18px] h-[18px]" />
                  ) : (
                    <VolumeX className="w-[18px] h-[18px] text-white/80" />
                  )}
                </button>
              </div>
            </div>

            {/* Upper HUD Row */}
            <div className="h-[84px] shrink-0 px-3 pt-0.5 pb-1 flex items-center justify-between gap-2">
              {renderCornerDock(topLeftSeat, 'left', 'top')}
              {renderCornerDock(topRightSeat, 'right', 'top')}
            </div>

            {/* Center 15x15 Ludo Board + Floating Banners & Magic Pickers */}
            <div className="relative px-2 py-1 flex-1 flex items-center justify-center min-h-0 w-full [container-type:size]">
              {isMagicRoom && breakerTargetMode && isMyTurnRoll && (
                <div className="absolute top-1 left-1/2 -translate-x-1/2 z-40 px-3 py-1 rounded-full bg-gradient-to-r from-purple-700 via-indigo-700 to-purple-700 border border-amber-300 text-white text-[10.5px] font-extrabold shadow-xl flex items-center gap-2 whitespace-nowrap">
                  <span>Tap track tile to place/break Barrier</span>
                  <button
                    type="button"
                    onClick={() => setBreakerTargetMode(false)}
                    className="px-2 py-0.5 rounded-full bg-black/40 text-amber-300 text-[10px] font-black cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              )}

              {!(isMagicRoom && breakerTargetMode) && bannerText && (
                <div className="pointer-events-none absolute top-1 left-1/2 -translate-x-1/2 z-40 px-4 py-1.5 rounded-full bg-gradient-to-r from-[#f59e0b] via-[#fbbf24] to-[#f59e0b] border-2 border-white text-[#451a03] text-[11px] font-black uppercase tracking-wide shadow-[0_6px_20px_rgba(0,0,0,0.6)] whitespace-nowrap flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{bannerText}</span>
                </div>
              )}

              {/* Magic Dice 1..6 Picker Popover */}
              {isMagicRoom && magicDicePickerOpen && isMyTurnRoll && (
                <div className="absolute bottom-2 left-1/2 -translate-x-1/2 z-40 rounded-2xl bg-[#0b1348]/95 border-2 border-amber-300 px-3 py-2 shadow-[0_10px_30px_rgba(0,0,0,0.8)] flex flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[10.5px] font-black uppercase tracking-wider text-amber-300">
                      Pick Magic Dice (1-6)
                    </span>
                    <button
                      type="button"
                      onClick={() => setMagicDicePickerOpen(false)}
                      aria-label="Close Magic Dice picker"
                      className="w-5 h-5 rounded-full bg-white/15 flex items-center justify-center text-white cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {[1, 2, 3, 4, 5, 6].map((face) => {
                      const hasMove =
                        myIndex >= 0 &&
                        game.tokens[myIndex].some((step, id) =>
                          canTokenMove({ id, color: myColor, step }, face, true)
                        );
                      return (
                        <button
                          key={face}
                          type="button"
                          disabled={!hasMove || busy}
                          onClick={() => act('magicDice', face, face)}
                          className={`p-0.5 rounded-lg border transition ${
                            hasMove && !busy
                              ? 'bg-white/15 hover:bg-amber-400/30 border-amber-300/70 active:scale-90 cursor-pointer'
                              : 'bg-black/30 border-white/10 opacity-35 cursor-not-allowed'
                          }`}
                          aria-label={`Use Magic Dice ${face}`}
                        >
                          <DiceFace value={face} size={30} />
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 z-40 px-3.5 py-1.5 rounded-full bg-rose-950/95 border border-rose-400/70 text-[11px] font-bold text-rose-100 whitespace-nowrap shadow-lg"
                >
                  {error}
                </div>
              )}

              <LudoBoard
                seats={seats}
                activeColor={turnColor}
                movableTokenKeys={keys}
                canHumanPick={!busy && !animating && isMyTurnMove}
                onSelectToken={(color, id) => {
                  if (color === room.players[myIndex]?.color && moves.includes(id)) {
                    act('move', id);
                  }
                }}
                captureFlash={captureFlash}
                highlightDestCoord={null}
                perspectiveColor={myColor}
                magicPickups={isMagicRoom ? magicPickups : undefined}
                magicBarriers={isMagicRoom ? magicBarriers : undefined}
                selectableBarrierPerims={selectableBarrierPerims}
                onSelectBarrierCell={(perimIndex) => {
                  if (isMagicRoom && breakerTargetMode && isMyTurnRoll) {
                    act('breaker', perimIndex);
                  }
                }}
              />
            </div>

            {/* Lower HUD Row */}
            <div className="h-[84px] shrink-0 px-3 pt-1 pb-0.5 flex items-center justify-between gap-2">
              {renderCornerDock(bottomLeftSeat, 'left', 'bottom')}
              {renderCornerDock(bottomRightSeat, 'right', 'bottom')}
            </div>

            {/* Bottom Strip: Classic 24-Step Strip OR Magic Power-Up Bar */}
            <div className="shrink-0 px-3 pb-3 pt-1">
              {isMagicRoom ? (
                <div className="h-[52px] w-full flex items-center justify-between gap-2 bg-gradient-to-b from-[#132982] to-[#09154a] border border-[#387bff]/40 rounded-full px-3 py-1.5 shadow-[0_6px_22px_rgba(12,35,120,0.65)]">
                  <button
                    type="button"
                    disabled={
                      (!isMyTurnRoll && !isMyTurnMove) ||
                      busy ||
                      animating ||
                      myMagicInv.plus1 <= 0 ||
                      extraTurnArmed
                    }
                    onClick={() => {
                      soundFX.playClick();
                      setMagicDicePickerOpen(false);
                      setBreakerTargetMode(false);
                      act('plus1');
                    }}
                    aria-label={`Use +1 Extra Move (${myMagicInv.plus1} available)`}
                    className={`relative flex-1 h-[40px] rounded-full px-2.5 flex items-center justify-center gap-1.5 border transition ${
                      isMyExtraArmed
                        ? 'bg-sky-500/35 border-sky-300 ring-2 ring-sky-300/80 cursor-default'
                        : (isMyTurnRoll || isMyTurnMove) && !busy && !animating && myMagicInv.plus1 > 0
                        ? 'bg-[#0b195c] hover:bg-[#14277d] border-[#60a5fa] shadow-[0_0_10px_rgba(96,165,250,0.5)] cursor-pointer active:scale-95'
                        : 'bg-[#070f3b]/75 border-indigo-400/20 opacity-55 cursor-default'
                    }`}
                  >
                    <MagicPlusOneIcon className="w-[30px] h-[30px] shrink-0" />
                    <div className="flex flex-col items-start leading-none">
                      <span className="text-[10.5px] font-black text-white whitespace-nowrap">
                        {isMyExtraArmed ? 'ARMED' : '+1 Roll'}
                      </span>
                      <span className="text-[9px] font-bold text-amber-300 tabular-nums mt-0.5">
                        ×{myMagicInv.plus1}
                      </span>
                    </div>
                  </button>

                  <button
                    type="button"
                    disabled={!isMyTurnRoll || myMagicInv.dice <= 0}
                    onClick={() => {
                      soundFX.playClick();
                      setBreakerTargetMode(false);
                      setMagicDicePickerOpen((o) => !o);
                    }}
                    aria-label={`Use Magic Dice (${myMagicInv.dice} available)`}
                    className={`relative flex-1 h-[40px] rounded-full px-2.5 flex items-center justify-center gap-1.5 border transition ${
                      isMyTurnRoll && myMagicInv.dice > 0
                        ? magicDicePickerOpen
                          ? 'bg-amber-400/30 border-amber-300 ring-2 ring-amber-300/80 cursor-pointer active:scale-95'
                          : 'bg-[#0b195c] hover:bg-[#14277d] border-[#60a5fa] shadow-[0_0_10px_rgba(96,165,250,0.5)] cursor-pointer active:scale-95'
                        : 'bg-[#070f3b]/75 border-indigo-400/20 opacity-55 cursor-default'
                    }`}
                  >
                    <MagicDiceIcon className="w-[30px] h-[30px] shrink-0" />
                    <div className="flex flex-col items-start leading-none">
                      <span className="text-[10.5px] font-black text-white whitespace-nowrap">
                        Dice
                      </span>
                      <span className="text-[9px] font-bold text-amber-300 tabular-nums mt-0.5">
                        ×{myMagicInv.dice}
                      </span>
                    </div>
                  </button>

                  <button
                    type="button"
                    disabled={!isMyTurnRoll || myMagicInv.breaker <= 0}
                    onClick={() => {
                      soundFX.playClick();
                      setMagicDicePickerOpen(false);
                      setBreakerTargetMode((b) => !b);
                    }}
                    aria-label={`Use Breaker (${myMagicInv.breaker} available)`}
                    className={`relative flex-1 h-[40px] rounded-full px-2.5 flex items-center justify-center gap-1.5 border transition ${
                      isMyTurnRoll && myMagicInv.breaker > 0
                        ? breakerTargetMode
                          ? 'bg-amber-400/30 border-amber-300 ring-2 ring-amber-300/80 cursor-pointer active:scale-95'
                          : 'bg-[#0b195c] hover:bg-[#14277d] border-[#60a5fa] shadow-[0_0_10px_rgba(96,165,250,0.5)] cursor-pointer active:scale-95'
                        : 'bg-[#070f3b]/75 border-indigo-400/20 opacity-55 cursor-default'
                    }`}
                  >
                    <MagicBreakerIcon className="w-[30px] h-[30px] shrink-0" />
                    <div className="flex flex-col items-start leading-none">
                      <span className="text-[10.5px] font-black text-white whitespace-nowrap">
                        Breaker
                      </span>
                      <span className="text-[9px] font-bold text-amber-300 tabular-nums mt-0.5">
                        ×{myMagicInv.breaker}
                      </span>
                    </div>
                  </button>
                </div>
              ) : (
                <div className="h-[52px] w-full relative flex items-center justify-between bg-gradient-to-b from-[#132982] to-[#09154a] rounded-full pl-2.5 pr-2 py-1.5 shadow-[0_6px_22px_rgba(12,35,120,0.65)]">
                  <div className="flex items-center justify-between gap-1 overflow-hidden rounded-full bg-[#050b33]/95 px-2 py-1.5 flex-1 mr-2">
                    {myUpcomingMoves.length > 0 ? (
                      myUpcomingMoves.map((num, idx) => (
                        <span
                          key={`${myMovesUsed + idx}-${num}`}
                          className={`w-[25px] h-[25px] min-[390px]:w-[27px] min-[390px]:h-[27px] rounded-full flex items-center justify-center text-[13px] font-extrabold tabular-nums shrink-0 transition-transform ${
                            idx === 0
                              ? 'bg-[#ffd426] text-[#141740] shadow-[0_0_10px_rgba(255,212,38,0.85)]'
                              : 'bg-[#3c59b8] text-white/95'
                          }`}
                        >
                          {num}
                        </span>
                      ))
                    ) : (
                      <span className="text-xs font-bold text-indigo-200 px-2">
                        {isMyBonus ? 'Free Bonus Roll!' : 'All 24 moves used!'}
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      soundFX.playClick();
                      setShowViewAll(true);
                    }}
                    className="w-[56px] h-[56px] -my-2 rounded-full bg-gradient-to-b from-[#387bff] via-[#1d54db] to-[#11359c] border-[2px] border-[#78b0ff] shadow-[0_4px_18px_rgba(56,123,255,0.75)] flex flex-col items-center justify-center text-[10.5px] font-black leading-[1.08] text-white uppercase tracking-tight shrink-0 active:scale-95 transition cursor-pointer"
                  >
                    <span>VIEW</span>
                    <span>ALL</span>
                  </button>
                </div>
              )}
            </div>
          </>
        ) : (
          <>
            {/* ---------- SETUP & WAITING ROOM VIEW ---------- */}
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

            <div className="flex-1 min-h-0 overflow-y-auto px-3.5 pt-4 pb-6">
              {screen === 'setup' && (
                <div className="mx-auto w-full max-w-[424px]">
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
                        setNeedCashError(false);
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
                        setNeedCashError(false);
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

                  <div className="relative mt-4 rounded-[22px] border-[1.5px] border-[#255cc7]/90 bg-gradient-to-b from-[#0b2067] via-[#08174f] to-[#05103a] px-4 pt-5 pb-5 shadow-[0_0_28px_rgba(30,104,240,0.28),0_14px_34px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(118,205,255,0.45)] overflow-hidden">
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
                                    setNeedCashError(false);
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
                          {selectedVariant === 'magic' && (
                            <div className="mt-2 grid grid-cols-3 gap-1.5">
                              {(
                                [
                                  { id: '4p-1w', title: '4P · 1 Win', sub: '1st: 4×' },
                                  { id: '4p-2w', title: '4P · 2 Win', sub: '65% · 35%' },
                                  { id: '4p-3w', title: '4P · 3 Win', sub: '50·30·20%' },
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
                                      setNeedCashError(false);
                                      setSelectedMode(opt.id);
                                    }}
                                    className={`min-h-[48px] rounded-[12px] px-1.5 py-1.5 flex items-center justify-center gap-1.5 text-left transition-all cursor-pointer active:scale-[0.98] ${
                                      selected
                                        ? 'border-[1.5px] border-[#6ae5ff] bg-gradient-to-b from-[#123978] via-[#0d285c] to-[#0a214f] shadow-[0_0_14px_rgba(68,218,255,0.4),inset_0_1px_1px_rgba(190,245,255,0.28)]'
                                        : 'border border-[#4c65a6]/85 bg-[#0c1a4d]/85 hover:border-[#6e8ad4]'
                                    }`}
                                  >
                                    <RadioIndicator selected={selected} compact />
                                    <span className="flex flex-col leading-tight min-w-0">
                                      <span className="font-bold text-white text-[11.5px] sm:text-[12px] whitespace-nowrap">
                                        {opt.title}
                                      </span>
                                      <span className="font-semibold text-amber-300/95 text-[9.5px] tabular-nums whitespace-nowrap">
                                        {opt.sub}
                                      </span>
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>

                        <div className="mt-4">
                          <div className="text-[15px] font-bold text-white mb-2">Game Type</div>
                          <div className="grid grid-cols-2 gap-2.5">
                            {(
                              [
                                { id: 'classic', title: 'Classic', sub: '(24 Moves)' },
                                { id: 'magic', title: 'Magic', sub: '(Random + Powers)' },
                              ] as const
                            ).map((opt) => {
                              const selected = selectedVariant === opt.id;
                              return (
                                <button
                                  key={opt.id}
                                  type="button"
                                  aria-pressed={selected}
                                  onClick={() => {
                                    soundFX.playClick();
                                    setError('');
                                    setNeedCashError(false);
                                    setSelectedVariant(opt.id);
                                    if (opt.id === 'classic' && isFourPlayerFfaMode(selectedMode)) {
                                      setSelectedMode('2v2');
                                    }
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
                                    <span className="font-medium text-[#c9d7f5] text-[11px]">
                                      {opt.sub}
                                    </span>
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>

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
                                    setNeedCashError(false);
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
                          {entryAmount > 0 && isFourPlayerFfaMode(selectedMode) && (
                            <p className="mt-2 text-center text-[11.5px] font-bold text-[#34f5a8] tabular-nums">
                              Prize Split: {formatPayoutSummary(payoutsForRoom(selectedMode, entryAmount))}
                            </p>
                          )}
                        </div>

                        {error && (
                          <div
                            role="alert"
                            className="mt-4 rounded-xl border border-rose-400/50 bg-rose-950/75 px-3 py-2 text-xs font-semibold text-rose-100 flex items-center justify-between gap-2"
                          >
                            <span>{error}</span>
                            {(needCashError || (entryAmount > 0 && balance < entryAmount)) && onOpenAddCash && (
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

                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => {
                            soundFX.playClick();
                            void run({ action: 'create', mode: selectedMode, variant: selectedVariant });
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
                              setNeedCashError(false);
                              setInput(e.target.value.replace(/\D/g, '').slice(0, 6));
                            }}
                            placeholder="000000"
                            className="w-full h-[54px] rounded-[13px] border-[1.5px] border-[#4d75d6] bg-[#07133c] px-4 text-center font-mono text-[26px] font-extrabold tracking-[0.32em] text-white placeholder:text-indigo-300/35 focus:outline-none focus:border-[#6ae5ff] focus:shadow-[0_0_16px_rgba(68,218,255,0.4)] transition-all tabular-nums"
                          />
                        </div>

                        {error && (
                          <div
                            role="alert"
                            className="mt-3.5 rounded-xl border border-rose-400/50 bg-rose-950/75 px-3 py-2 text-xs font-semibold text-rose-100 flex items-center justify-between gap-2"
                          >
                            <span>{error}</span>
                            {needCashError && onOpenAddCash && (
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

              {screen === 'room' && !room && (
                <div className="mx-auto mt-10 max-w-[380px] rounded-[20px] border border-[#2d5cc7]/80 bg-[#0a1b54]/90 p-6 text-center shadow-xl">
                  <p className="text-base font-bold text-sky-100">Connecting to room {code}…</p>
                </div>
              )}

              {screen === 'room' && room?.status === 'waiting' && (
                <div className="mx-auto w-full max-w-[424px] rounded-[22px] border-[1.5px] border-[#255cc7]/90 bg-gradient-to-b from-[#0b2067] via-[#08174f] to-[#05103a] p-5 shadow-[0_0_28px_rgba(30,104,240,0.28)]">
                  <div className="text-center">
                    <p className="text-xs font-semibold text-[#a8c4f5]">
                      <span className={room.variant === 'magic' ? 'text-amber-300 font-extrabold' : ''}>
                        {room.variant === 'magic' ? 'Magic Mode' : 'Classic'}
                      </span>
                      <span aria-hidden="true"> · </span>
                      {room.mode === '2v2'
                        ? '2 vs 2 · 4 Players'
                        : room.mode === '1v1'
                        ? '1 vs 1 · 2 Players'
                        : formatModeLabel(room.mode)}
                      <span aria-hidden="true"> · </span>
                      {roomEntryAmount > 0
                        ? isFfaRoom
                          ? `Entry ₹${roomEntryAmount} · ${formatPayoutSummary(roomPayouts)}`
                          : `Entry ₹${roomEntryAmount} · Win ₹${prizeAmount}`
                        : 'Free Room'}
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
            </div>
          </>
        )}

        {/* VIEW ALL 24 MOVES MODAL (shows ONLY YOUR 24 moves — never opponent's moves) */}
        {showViewAll && room && game && (
          <div
            className="absolute inset-0 z-50 bg-black/75 backdrop-blur-[2px] flex items-center justify-center p-4"
            onClick={() => setShowViewAll(false)}
          >
            <div
              className="w-full max-w-[356px] rounded-2xl bg-gradient-to-b from-[#1a2980] to-[#0f174a] border-2 border-sky-400/50 p-4 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between mb-2">
                <div>
                  <h3 className="font-arcade text-xl text-amber-300">Your 24 Moves</h3>
                  <p className="text-[11px] text-indigo-200">
                    Bonus rolls on a 6, capture or home are separate.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowViewAll(false)}
                  aria-label="Close"
                  className="w-7 h-7 rounded-full bg-white/15 flex items-center justify-center text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-6 gap-1.5 mb-3 p-2 rounded-xl bg-black/30 border border-indigo-400/25">
                {[1, 2, 3, 4, 5, 6].map((face) => (
                  <div key={face} className="flex flex-col items-center">
                    <span className="w-6 h-6 rounded-md bg-white text-slate-900 font-black text-xs flex items-center justify-center">
                      {face}
                    </span>
                    <span className="mt-1 text-[10px] font-bold text-amber-300 tabular-nums">
                      ×{myRemainingByFace[face]}
                    </span>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-6 gap-2">
                {myDeck.map((val, idx) => {
                  const used = idx < myMovesUsed;
                  const isNext = idx === myMovesUsed;
                  return (
                    <div
                      key={idx}
                      className={`relative h-10 rounded-xl flex flex-col items-center justify-center font-black tabular-nums border ${
                        isNext
                          ? 'bg-gradient-to-b from-[#fde047] to-[#f59e0b] text-[#3b1c00] border-white shadow-[0_0_12px_rgba(253,224,71,0.8)] scale-105'
                          : used
                          ? 'bg-slate-900/60 text-slate-500 border-slate-700/60 line-through'
                          : 'bg-[#2a42b8]/80 text-white border-indigo-300/35'
                      }`}
                    >
                      <span className="text-sm leading-none">{val}</span>
                      <span className="text-[8px] font-bold opacity-70 mt-0.5">#{idx + 1}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* TOP RANK / LIVE STANDINGS MODAL */}
        {showTopRank && room && game && (
          <div
            className="absolute inset-0 z-50 bg-black/75 backdrop-blur-[2px] flex items-center justify-center p-4"
            onClick={() => setShowTopRank(false)}
          >
            <div
              className="w-full max-w-[320px] rounded-2xl bg-gradient-to-b from-[#1a2980] to-[#0f174a] border-2 border-amber-300/65 p-4 shadow-2xl text-white"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between mb-3 pb-2 border-b border-indigo-300/25">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-full bg-amber-400/20 border border-amber-300/70 flex items-center justify-center">
                    <Trophy className="w-4 h-4 text-amber-300" />
                  </div>
                  <div>
                    <h3 className="font-arcade text-lg text-amber-300 leading-none">Top Rank</h3>
                    <p className="text-[10.5px] font-semibold text-indigo-200 mt-0.5">
                      Room {code} ·{' '}
                      {roomEntryAmount > 0
                        ? isFfaRoom
                          ? formatPayoutSummary(roomPayouts)
                          : `Win ₹${prizeAmount}`
                        : 'Friendly Match'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowTopRank(false)}
                  aria-label="Close Top Rank"
                  className="w-7 h-7 rounded-full bg-white/15 flex items-center justify-center text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-2">
                {rankedSeats.map((s, idx) => {
                  const rankNum = idx + 1;
                  const isFirst = rankNum === 1;
                  return (
                    <div
                      key={s.color}
                      className={`flex items-center justify-between rounded-xl px-3.5 py-2.5 border ${
                        isFirst
                          ? 'bg-gradient-to-r from-amber-500/25 to-yellow-500/10 border-amber-300/75 shadow-[0_0_12px_rgba(251,191,36,0.25)]'
                          : 'bg-[#0b1342]/80 border-indigo-300/30'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`w-7 h-7 rounded-full flex items-center justify-center text-sm font-black tabular-nums shrink-0 ${
                            isFirst
                              ? 'bg-amber-400 text-[#3b1c00]'
                              : rankNum === 2
                              ? 'bg-slate-200 text-slate-900'
                              : 'bg-indigo-700 text-white'
                          }`}
                        >
                          {rankNum}.
                        </span>
                        <span className="text-xs font-extrabold text-white truncate">
                          {s.name}
                        </span>
                        {s.isHuman && (
                          <span className="px-1.5 py-0.5 rounded bg-emerald-500/25 border border-emerald-400/50 text-[9px] font-black text-emerald-200 uppercase shrink-0">
                            You
                          </span>
                        )}
                      </div>
                      <div className="flex flex-col items-end shrink-0">
                        <span className="text-sm font-black text-amber-300 tabular-nums leading-tight">
                          {s.score} pts
                        </span>
                        {isFfaRoom && (roomPayouts[idx] ?? 0) > 0 && (
                          <span className="text-[10px] font-bold text-[#34f5a8] tabular-nums leading-tight">
                            ₹{roomPayouts[idx]}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* PLAYER PROFILE MODAL */}
        {inspectedSeatColor &&
          (() => {
            const seat = seats.find((s) => s.color === inspectedSeatColor);
            if (!seat) return null;
            const stats =
              seat.isHuman && playerStats ? playerStats : { total: 0, win: 0, lose: 0 };
            const winRate =
              stats.total > 0 ? Math.round((stats.win / stats.total) * 100) : 0;

            return (
              <div
                className="absolute inset-0 z-50 bg-black/75 backdrop-blur-[2px] flex items-center justify-center p-4"
                onClick={() => setInspectedSeatColor(null)}
              >
                <div
                  className="w-full max-w-[336px] rounded-2xl bg-gradient-to-b from-[#1e2d8f] via-[#15206b] to-[#0b1240] border-2 border-[#60a5fa]/70 p-4 text-white shadow-[0_20px_60px_rgba(0,0,0,0.9)]"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-[11px] font-black uppercase tracking-wider text-sky-200">
                      Player Profile
                    </span>
                    <button
                      type="button"
                      onClick={() => setInspectedSeatColor(null)}
                      aria-label="Close profile"
                      className="w-7 h-7 rounded-full bg-white/15 flex items-center justify-center text-white cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex items-center gap-3 pb-3 border-b border-indigo-400/25">
                    <CountdownAvatar
                      avatarIndex={seat.avatarIndex}
                      isActive={false}
                      timeLeft={ONLINE_TURN_SECONDS}
                      maxSeconds={ONLINE_TURN_SECONDS}
                      hasLeft={seat.hasLeft}
                      color={seat.color}
                      size={66}
                      showTimerBadge={false}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="text-base font-black text-white truncate">
                          {seat.name}
                        </span>
                        {seat.isHuman && (
                          <span className="px-1.5 py-0.5 rounded bg-amber-400 text-[#451a03] text-[9px] font-black uppercase">
                            You
                          </span>
                        )}
                      </div>
                      <div className="mt-1 flex items-center gap-2 text-[11px] text-indigo-200 font-semibold">
                        <span
                          className="inline-block w-2.5 h-2.5 rounded-full"
                          style={{ backgroundColor: COLOR_THEME[seat.color].cellBg }}
                        />
                        <span className="capitalize">{seat.color}</span>
                        <span>·</span>
                        <span>Score {seat.score}</span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-3.5 grid grid-cols-3 gap-2">
                    <div className="rounded-xl bg-black/35 border border-indigo-300/30 py-2.5 px-2 text-center">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-sky-200">
                        Total
                      </div>
                      <div className="mt-0.5 text-xl font-black text-white tabular-nums">
                        {stats.total}
                      </div>
                    </div>
                    <div className="rounded-xl bg-emerald-950/75 border border-emerald-400/50 py-2.5 px-2 text-center">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                        Win
                      </div>
                      <div className="mt-0.5 text-xl font-black text-lime-300 tabular-nums">
                        {stats.win}
                      </div>
                    </div>
                    <div className="rounded-xl bg-rose-950/70 border border-rose-400/45 py-2.5 px-2 text-center">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-rose-300">
                        Lose
                      </div>
                      <div className="mt-0.5 text-xl font-black text-rose-300 tabular-nums">
                        {stats.lose}
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 rounded-xl bg-black/30 border border-indigo-400/20 p-2.5">
                    <div className="flex items-center justify-between text-[11px] font-bold mb-1">
                      <span className="text-indigo-200">Win Rate</span>
                      <span className="text-amber-300 tabular-nums">{winRate}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-indigo-950 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-lime-300 transition-all"
                        style={{ width: `${winRate}%` }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}

        {/* LEAVE CONFIRMATION MODAL */}
        {showLeaveConfirm && (
          <div
            className="absolute inset-0 z-50 bg-black/75 backdrop-blur-[2px] flex items-center justify-center p-4"
            onClick={() => setShowLeaveConfirm(false)}
          >
            <div
              className="w-full max-w-[320px] rounded-2xl bg-gradient-to-b from-[#1e2678] to-[#0e1347] border-2 border-amber-300/50 p-4 text-center shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <h3 className="font-arcade text-2xl text-amber-300">Back to Lobby?</h3>
              <p className="mt-1.5 text-xs text-indigo-100/90 leading-relaxed">
                Your online room stays active so you can resume with room code {code}. Return before your turn timer expires.
              </p>
              <div className="mt-4 grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowLeaveConfirm(false)}
                  className="py-2 rounded-xl bg-white/15 border border-white/30 text-xs font-extrabold text-white cursor-pointer"
                >
                  Stay &amp; Play
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowLeaveConfirm(false);
                    onClose();
                  }}
                  className="py-2 rounded-xl bg-gradient-to-b from-rose-500 to-red-700 border border-rose-300 text-xs font-extrabold text-white cursor-pointer"
                >
                  Back to Lobby
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Photo-Matched Match Result Overlay when Online Match Finishes */}
        {screen === 'room' && room && game && game.phase === 'finished' && (() => {
          if (isFfaRoom) {
            const ordered = rankFfaSeats(room.players, game);
            const myRank = myIndex >= 0 ? ordered.indexOf(myIndex) + 1 : 0;
            const targetWinners = winnerCountForMode(room.mode);
            const didWin = myRank >= 1 && myRank <= targetWinners;
            const prizeWon = didWin ? (roomPayouts[myRank - 1] ?? 0) : 0;
            const sortedRankings = ordered.map((seatIdx, rankIdx) => {
              const p = room.players[seatIdx];
              const seat = seats[seatIdx];
              return {
                id: p.uid,
                name: p.name,
                isHuman: p.uid === uid,
                score: seat?.score ?? 0,
                avatarIndex: seat?.avatarIndex ?? 0,
                avatarUrl: p.uid === uid ? avatarUrl : undefined,
                payout: roomPayouts[rankIdx] ?? 0,
                hasLeft: seat?.hasLeft,
              };
            });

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
          }

          const myTeam = myIndex >= 0 ? room.players[myIndex]?.team : -1;
          const didWin = myTeam === game.winner;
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
              payout: won ? prizeAmount : 0,
              hasLeft: seat?.hasLeft,
            }));

          return (
            <MatchResultScreen
              didWin={didWin}
              prizeWon={didWin ? prizeAmount : 0}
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
                  <strong className="text-amber-300">Classic Mode (24 Moves):</strong> {MATCH_DICE_RULES}{' '}
                  All 4 pawns start open on your start tile!
                </li>
                <li>
                  <strong className="text-sky-300">Magic Mode (Random Dice):</strong> Pure random dice
                  (no 24-move numbers), tokens start in Yard and open on <strong>6</strong>, and{' '}
                  <strong>3 sixes = no more extra move</strong>! Collect shifting{' '}
                  <strong>+1</strong> (extra roll), <strong>Dice</strong> (pick 1–6), and{' '}
                  <strong>Breaker</strong> (place/smash barrier) pickups on the board.
                </li>
                <li>
                  <strong className="text-amber-300">Bonus Rolls &amp; Captures:</strong> Rolling a{' '}
                  <strong>6</strong>, cutting an opponent, or reaching Home grants a{' '}
                  <strong>Free Bonus Dice Roll</strong>!
                </li>
                <li>
                  <strong className="text-sky-300">Magic 4P Winner Modes:</strong> Play individual
                  <strong> 4P 1 Winner</strong> (1st takes 4×), <strong>4P 2 Winners</strong>{' '}
                  (65% / 35%), or <strong>4P 3 Winners</strong> (50% / 30% / 20%). Every player can
                  cut or block any opponent, finished players are skipped with no extra rolls, and
                  the match ends once all winner spots are filled.
                </li>
                <li>
                  <strong className="text-amber-300">60s Turn Timer &amp; 3-Skip Forfeit:</strong>{' '}
                  Each turn has a <strong>60-second</strong> countdown. Missing a turn skips that
                  move; after <strong>3 skips</strong>, that player leaves the match!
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
