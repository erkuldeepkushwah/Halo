import './LudoLobby.css';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onValue, ref } from 'firebase/database';
import {
  Check,
  ChevronLeft,
  Clock,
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
import { MatchResultScreen } from './MatchResultScreen';
import {
  COLOR_THEME,
  Coord,
  HOME_STEP,
  LudoColor,
  LudoSeat,
  calculateSeatScore,
  getTokenGridCoord,
} from './ludoTypes';
import { callRoom } from './onlineLudoStore';
import type { Game, Mode, Room } from './onlineLudoStore';

const ENTRY_AMOUNTS = [0, 10, 20, 50, 100] as const;
type EntryAmount = (typeof ENTRY_AMOUNTS)[number];
const ONLINE_TURN_SECONDS = 60;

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

// Render intermediate squares locally with step sound FX; the RTDB snapshot remains authoritative.
function useAnimatedTokens(
  game: Game | undefined,
  room: Room | undefined,
  onCaptureCoord?: (coord: Coord) => void,
  onHomeReached?: () => void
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

    // Check if an opponent pawn was captured (dropped from >= 0 back to -1)
    if (from && curRoom) {
      target.forEach((row, seatIdx) =>
        row.forEach((end, id) => {
          const start = from[seatIdx]?.[id];
          if (start !== undefined && start >= 0 && end === -1) {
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
          if (start !== undefined && start >= 0 && end > start && end - start <= 6) {
            moving = { seat, id, start, end };
          } else if (start === -1 && end === 0) {
            soundFX.playLudoLanding();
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
          onHomeRef.current?.();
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
  const [entryAmount, setEntryAmount] = useState<EntryAmount>(0);
  const [code, setCode] = useState('');
  const [input, setInput] = useState('');
  const [room, setRoom] = useState<Room | null>(null);
  const [busy, setBusy] = useState(false);
  const [rollingDice, setRollingDice] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [showRules, setShowRules] = useState(false);
  const [showTopRank, setShowTopRank] = useState(false);
  const [showLeaveConfirm, setShowLeaveConfirm] = useState(false);
  const [inspectedSeatColor, setInspectedSeatColor] = useState<LudoColor | null>(null);
  const [bannerText, setBannerText] = useState<string | null>(null);
  const [captureFlash, setCaptureFlash] = useState<{ coord: Coord; id: number } | null>(null);
  const [lastDiceByColor, setLastDiceByColor] = useState<Partial<Record<LudoColor, number>>>({
    yellow: 1,
    blue: 1,
    red: 1,
    green: 1,
  });
  const [recentRolls, setRecentRolls] = useState<number[]>([]);
  const [skipsByColor, setSkipsByColor] = useState<Partial<Record<LudoColor, number>>>({});
  const [isBonusTurn, setIsBonusTurn] = useState(false);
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
  const autoMovedRevisionRef = useRef<number | null>(null);
  const lastCountdownBeepRef = useRef<number>(-1);
  const outcomeRecordedRef = useRef<string | null>(null);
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
  const isSoundOn = soundEnabled ?? localSound;

  // Keep latest mutable props in refs so run() & act() never read stale closures
  const latestRef = useRef({
    uid,
    balance,
    entryAmount,
    selectedMode,
    code,
    onAdjustBalance,
    onRecordMatchOutcome,
  });
  latestRef.current = {
    uid,
    balance,
    entryAmount,
    selectedMode,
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

  const handleHomeReached = useCallback(() => {
    flashBanner('HOME +56! BONUS ROLL!', 1800);
  }, [flashBanner]);

  const handleCaptureCoord = useCallback(
    (coord: Coord) => {
      soundFX.playLudo('capture');
      setCaptureFlash({ coord, id: Date.now() });
      flashBanner('PAWN CUT! BONUS ROLL!', 1800);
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

  // Settle optional entry payout and record match outcome when an online match finishes
  useEffect(() => {
    if (!room?.state || room.state.phase !== 'finished') return;
    const me = room.players.find((p) => p.uid === uid);
    const didWin = Boolean(me && me.team === room.state.winner);

    if (outcomeRecordedRef.current !== code) {
      outcomeRecordedRef.current = code;
      latestRef.current.onRecordMatchOutcome?.(didWin);
    }

    const stake = stakeRef.current;
    if (!stake || stake.settled || stake.code !== code) return;
    stake.settled = true;
    if (didWin && stake.amount > 0 && onAdjustBalance) {
      const payout = stake.amount * 2;
      soundFX.playWin();
      onAdjustBalance(payout, `Online Ludo ${room.mode} Win`, 0);
    } else if (!didWin) {
      soundFX.playLoss();
    }
  }, [room, code, uid, onAdjustBalance]);

  const run = useCallback(async (data: Record<string, unknown>) => {
    if (busyRef.current) return;
    const cur = latestRef.current;
    if (!cur.uid) {
      setError('Sign in with your Halo account to create or join online rooms.');
      return;
    }

    if (data.action === 'create' && cur.entryAmount > 0 && cur.balance < cur.entryAmount) {
      setError(`Insufficient balance for ₹${cur.entryAmount} entry. Add cash or choose Free.`);
      return;
    }

    busyRef.current = true;
    setBusy(true);
    setError('');
    try {
      const result = await callRoom(data);
      if (data.action === 'create') {
        if (cur.entryAmount > 0 && cur.onAdjustBalance) {
          const entryId = `online-ludo-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
          cur.onAdjustBalance(
            -cur.entryAmount,
            `Online Ludo ${cur.selectedMode} Entry`,
            cur.entryAmount,
            { entryId }
          );
          stakeRef.current = {
            code: result.data.code,
            amount: cur.entryAmount,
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
        setRecentRolls([]);
        setSkipsByColor({});
        setScreen('room');
      } else if (data.action === 'join') {
        stakeRef.current = null;
        saveCode(result.data.code);
        setCode(result.data.code);
        setRoom(null);
        setCopied(false);
        setRecentRolls([]);
        setSkipsByColor({});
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
  }, []);

  useEffect(() => {
    if (!room?.state || room.status !== 'playing' || !offsetReadyRef.current) return;
    if (now < room.state.deadline + 1200 || busyRef.current) return;
    if (Date.now() - timeoutAttempt.current < 5000) return;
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

  // Track dice rolls, turn chimes, bonus spins, skips, and countdown ticks
  useEffect(() => {
    if (!room || !game) {
      prevTurnRef.current = null;
      prevPhaseRef.current = null;
      prevRevisionRef.current = null;
      setIsBonusTurn(false);
      return;
    }

    const turnChanged = prevTurnRef.current !== null && prevTurnRef.current !== game.turn;
    const revChanged = prevRevisionRef.current !== null && prevRevisionRef.current !== game.revision;

    // Seed current turn's roll when entering/resuming an active match mid-move
    if (prevRevisionRef.current === null && game.roll > 0 && game.phase === 'move') {
      const c = room.players[game.turn]?.color;
      if (c) {
        setLastDiceByColor((prev) => ({ ...prev, [c]: game.roll }));
        setRecentRolls([game.roll]);
      }
    }

    if (revChanged) {
      const rollerIdx = turnChanged ? prevTurnRef.current : game.turn;
      const rollerPlayer = rollerIdx !== null ? room.players[rollerIdx] : undefined;
      const rollerColor = rollerPlayer?.color;

      if (rollerColor && game.roll > 0 && (prevPhaseRef.current === 'roll' || game.phase === 'move')) {
        setLastDiceByColor((prev) => ({ ...prev, [rollerColor]: game.roll }));
        setRecentRolls((prev) => [game.roll, ...prev].slice(0, 8));
        if (game.phase === 'move' && game.roll === 6) {
          flashBanner(
            `${rollerIdx === myIndex ? 'ROLLED 6!' : `${rollerPlayer?.name} ROLLED 6!`} BONUS ROLL!`,
            1400
          );
        } else if (turnChanged && prevPhaseRef.current === 'roll') {
          if (game.roll === 0 || now >= (room.state?.deadline ?? Infinity)) {
            soundFX.playLudoCountdown(0);
            setSkipsByColor((prev) => ({
              ...prev,
              [rollerColor]: Math.min(3, (prev[rollerColor] || 0) + 1),
            }));
            flashBanner(`${rollerIdx === myIndex ? 'Your' : `${rollerPlayer?.name}'s`} Turn Skipped!`, 1300);
          } else {
            soundFX.playLudo('skip');
            flashBanner(`Rolled ${game.roll} · No legal move`, 1200);
          }
        }
      } else if (turnChanged && rollerColor && prevPhaseRef.current === 'move') {
        // Timeout occurred during 'move' phase
        soundFX.playLudoCountdown(0);
        setSkipsByColor((prev) => ({
          ...prev,
          [rollerColor]: Math.min(3, (prev[rollerColor] || 0) + 1),
        }));
        flashBanner(`${rollerIdx === myIndex ? 'Your' : `${rollerPlayer?.name}'s`} Turn Skipped!`, 1300);
      }
    }

    // Bonus roll detection: player stayed on same turn transitioning move -> roll
    if (revChanged && !turnChanged && prevPhaseRef.current === 'move' && game.phase === 'roll') {
      setIsBonusTurn(true);
    } else if (turnChanged || game.phase === 'move' || game.phase === 'finished') {
      setIsBonusTurn(false);
    }

    // Play turn chime when it becomes my turn to roll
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
  }, [room, game, myIndex, flashBanner, now]);

  const timeLeft =
    game && game.phase !== 'finished'
      ? Math.max(0, Math.min(ONLINE_TURN_SECONDS, Math.ceil((game.deadline - now) / 1000)))
      : 0;

  // Countdown tick sound during last 4 seconds of my turn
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
              movesUsed: 0,
              skips: 0,
              hasLeft: false,
              cutsMade: 0,
              homesReached: tokens.filter((t) => t.step === HOME_STEP).length,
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

  const keys = useMemo(
    () => new Set(moves.map((i) => (room?.players[myIndex]?.color || '') + '-' + i)),
    [moves, room, myIndex]
  );
  const turnColor: LudoColor = room?.players[game?.turn ?? 0]?.color || 'yellow';

  const act = useCallback(
    (action: 'roll' | 'move', tokenId?: number) => {
      if (!game || busyRef.current) return;
      if (action === 'roll') {
        soundFX.playLudo('roll');
        rollSpinUntilRef.current = Date.now() + 340;
        setRollingDice(true);
      }
      void run({ action, code, revision: game.revision, tokenId: tokenId ?? null });
    },
    [game, code, run]
  );

  // Auto-move swiftly when all legal moves are at identical board/yard position (after dice finishes spinning)
  useEffect(() => {
    if (!game || myIndex < 0 || game.turn !== myIndex || game.phase !== 'move') return;
    if (busy || rollingDice || animating || moves.length === 0) return;
    if (autoMovedRevisionRef.current === game.revision) return;

    const distinctSteps = new Set(moves.map((id) => game.tokens[myIndex][id]));
    if (distinctSteps.size === 1) {
      autoMovedRevisionRef.current = game.revision;
      const timer = window.setTimeout(() => {
        act('move', moves[0]);
      }, 420);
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

  // Corner-matched seats matching LudoBoard corners
  const topLeftSeat = seats.find((s) => s.color === 'blue');
  const topRightSeat = seats.find((s) => s.color === 'red');
  const bottomLeftSeat = seats.find((s) => s.color === 'yellow');
  const bottomRightSeat = seats.find((s) => s.color === 'green');

  const rankedSeats = useMemo(() => {
    return [...seats].sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return b.homesReached - a.homesReached;
    });
  }, [seats]);

  const myLiveRank = Math.max(1, rankedSeats.findIndex((s) => s.isHuman) + 1);
  const stakeAmount = stakeRef.current?.code === code ? stakeRef.current.amount : 0;
  const activeSeat = seats[game?.turn ?? 0] || seats[0];
  const isMyTurnRoll = Boolean(
    game && game.phase === 'roll' && game.turn === myIndex && !busy && !animating
  );
  const isMyTurnMove = Boolean(
    game && game.phase === 'move' && game.turn === myIndex && moves.length > 0
  );

  /** Renders a corner dock (avatar + name badge + speech-bubble Dice Callout) identical to LudoNinjaRoom */
  const renderCornerDock = (
    seat: LudoSeat | undefined,
    side: 'left' | 'right',
    row: 'top' | 'bottom'
  ) => {
    if (!seat) return <div />;
    const isTurn = Boolean(activeSeat && activeSeat.color === seat.color && game?.phase !== 'finished');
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
          size={58}
        />
      </button>
    );

    const nameEl = (
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => {
            soundFX.playClick();
            setInspectedSeatColor(seat.color);
          }}
          className="h-[22px] px-3.5 rounded-full bg-[#1a3aa6] hover:bg-[#2248c7] text-[11.5px] font-bold text-white max-w-[126px] truncate shadow-sm flex items-center justify-center cursor-pointer active:scale-95 transition"
        >
          {seat.isHuman ? `${seat.name} (You)` : seat.name}
        </button>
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

    const bubbleArrowBorder = canTapBubbleRoll && isBonusTurn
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

        <div className="flex items-center gap-2">
          <DiceFace value={diceVal} rolling={isRolling} size={26} />
          <span className="font-black text-[22px] text-white tabular-nums leading-none">
            {diceVal}
          </span>
        </div>

        <div className="h-[14px] flex items-center justify-center">
          {showPickPrompt ? (
            <span className="px-2 py-[1.5px] rounded-full bg-lime-400/20 text-[9.5px] font-black leading-none tracking-wider text-lime-300 uppercase whitespace-nowrap">
              TAP GOTI
            </span>
          ) : canTapBubbleRoll ? (
            <span className="px-2 py-[1.5px] rounded-full bg-sky-400/25 text-[9.5px] font-black leading-none tracking-wider text-sky-200 uppercase whitespace-nowrap">
              {isBonusTurn ? 'BONUS!' : 'TAP DICE'}
            </span>
          ) : (
            <SkipDots skips={skipsByColor[seat.color] || 0} />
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
          className={`relative h-[54px] min-w-[92px] box-border px-3.5 py-0.5 rounded-[14px] border-[2px] flex flex-col items-center justify-center gap-1 whitespace-nowrap transition-transform ${bubbleClass}`}
        >
          {bubbleInner}
        </button>
      ) : (
        <div
          className={`relative h-[54px] min-w-[92px] box-border px-3.5 py-0.5 rounded-[14px] border-[2px] flex flex-col items-center justify-center gap-1 whitespace-nowrap ${bubbleClass}`}
        >
          {bubbleInner}
        </div>
      )
    ) : null;

    if (row === 'top') {
      return (
        <div className="flex items-start gap-2.5 shrink-0">
          {side === 'left' ? (
            <>
              <div className="flex flex-col items-center shrink-0">
                {avatarEl}
                <div className="mt-1">{nameEl}</div>
              </div>
              {bubbleEl && <div className="mt-[2px]">{bubbleEl}</div>}
            </>
          ) : (
            <>
              {bubbleEl && <div className="mt-[2px]">{bubbleEl}</div>}
              <div className="flex flex-col items-center shrink-0">
                {avatarEl}
                <div className="mt-1">{nameEl}</div>
              </div>
            </>
          )}
        </div>
      );
    }

    // Bottom dock: avatar + bubble on top row, name pill below (aligned cleanly)
    return (
      <div className={`flex flex-col ${side === 'right' ? 'items-end' : 'items-start'} shrink-0`}>
        <div className="h-[58px] flex items-center gap-2.5">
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
        <div className="h-[24px] flex items-center mt-0.5">{nameEl}</div>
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
            {/* Top Row: Back Button (left), Centered Room + Rank Badge, Rules & Sound (right) */}
            <div className="relative h-[72px] shrink-0 flex items-start justify-between px-3.5 pt-2">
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

              {/* Center Room / Turn Timer / Rank Pill (matching movesLeftBadge) */}
              <div className="flex flex-col items-center shrink-0">
                <div
                  className={`relative z-10 -mb-2.5 px-4 py-0.5 rounded-full text-[15px] font-extrabold tabular-nums leading-tight shadow ${
                    isBonusTurn
                      ? 'bg-gradient-to-r from-amber-400 to-orange-500 text-[#451a03] animate-pulse'
                      : timeLeft <= 7 && game.phase !== 'finished'
                      ? 'bg-red-600 text-white'
                      : 'bg-[#070c3d] text-white'
                  }`}
                >
                  {isBonusTurn
                    ? 'BONUS!'
                    : game.phase === 'finished'
                    ? 'DONE'
                    : `${timeLeft}s`}
                </div>
                <div className="px-6 pt-3 pb-1 rounded-full bg-[#322d87]/75 text-[9.5px] font-semibold tracking-wider text-white/95 uppercase leading-[1.08] text-center shadow">
                  <div>{room.mode === '2v2' ? '2V2 ONLINE' : '1V1 ONLINE'}</div>
                  <div className="tabular-nums">ROOM {code}</div>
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
                  {stakeAmount > 0 && (
                    <span className="text-[#34f5a8] tabular-nums">₹{stakeAmount * 2}</span>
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

            {/* Upper HUD Row: Blue (top-left in 2v2) & Red (top-right in 1v1 & 2v2) */}
            <div className="h-[86px] shrink-0 px-3.5 flex items-center justify-between gap-2">
              {renderCornerDock(topLeftSeat, 'left', 'top')}
              {renderCornerDock(topRightSeat, 'right', 'top')}
            </div>

            {/* Center 15x15 Ludo Board + Floating Banners */}
            <div className="relative px-2 py-1 flex-1 flex items-center justify-center min-h-0 w-full [container-type:size]">
              {bannerText && (
                <div className="pointer-events-none absolute top-1 left-1/2 -translate-x-1/2 z-40 px-4 py-1.5 rounded-full bg-gradient-to-r from-[#f59e0b] via-[#fbbf24] to-[#f59e0b] border-2 border-white text-[#451a03] text-[11px] font-black uppercase tracking-wide shadow-[0_6px_20px_rgba(0,0,0,0.6)] whitespace-nowrap flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{bannerText}</span>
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
              />
            </div>

            {/* Lower HUD Row: Yellow (bottom-left) & Green (bottom-right in 2v2) */}
            <div className="h-[90px] shrink-0 px-3.5 pt-1 pb-0.5 flex items-center justify-between gap-2">
              {renderCornerDock(bottomLeftSeat, 'left', 'bottom')}
              {renderCornerDock(bottomRightSeat, 'right', 'bottom')}
            </div>

            {/* Bottom Capsule Bar matching LudoNinjaRoom's 24-moves strip + circular action button */}
            <div className="shrink-0 px-3 pb-3 pt-1">
              <div className="h-[52px] w-full relative flex items-center justify-between bg-gradient-to-b from-[#132982] to-[#09154a] rounded-full pl-2.5 pr-2 py-1.5 shadow-[0_6px_22px_rgba(12,35,120,0.65)]">
                <div className="flex items-center justify-between gap-2 overflow-hidden rounded-full bg-[#050b33]/95 px-3 py-1.5 flex-1 mr-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: COLOR_THEME[turnColor].cellBg }}
                    />
                    <span className="text-[11.5px] font-extrabold text-white truncate">
                      {game.phase === 'finished'
                        ? `Team ${game.winner + 1} Wins!`
                        : isMyTurnRoll
                        ? isBonusTurn
                          ? 'Bonus Roll · Tap Dice!'
                          : 'Your Turn · Tap Dice'
                        : isMyTurnMove
                        ? `Rolled ${game.roll} · Tap Goti`
                        : `${activeSeat?.name || 'Player'}'s Turn`}
                    </span>
                  </div>

                  {/* Recent Rolls Strip (mirrors Ludo Ninja number bubbles) */}
                  <div className="flex items-center gap-1 shrink-0">
                    {recentRolls.slice(0, 5).map((val, idx) => (
                      <span
                        key={`${idx}-${val}`}
                        className={`w-[23px] h-[23px] rounded-full flex items-center justify-center text-[11.5px] font-extrabold tabular-nums shrink-0 ${
                          idx === 0
                            ? 'bg-[#ffd426] text-[#141740] shadow-[0_0_8px_rgba(255,212,38,0.85)]'
                            : 'bg-[#3c59b8] text-white/90'
                        }`}
                      >
                        {val}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Circular Right Action Button: Roll Dice when your roll turn, else Standings */}
                {isMyTurnRoll ? (
                  <button
                    type="button"
                    disabled={busy || animating}
                    onClick={() => {
                      soundFX.playClick();
                      act('roll');
                    }}
                    aria-label="Roll Dice"
                    className={`w-[56px] h-[56px] -my-2 rounded-full border-[2px] flex flex-col items-center justify-center shrink-0 active:scale-95 transition cursor-pointer ${
                      isBonusTurn
                        ? 'bg-gradient-to-b from-[#fde047] via-[#f59e0b] to-[#d97706] border-white text-[#451a03] shadow-[0_0_20px_rgba(251,191,36,0.85)] animate-pulse'
                        : 'bg-gradient-to-b from-[#387bff] via-[#1d54db] to-[#11359c] border-[#78b0ff] text-white shadow-[0_4px_18px_rgba(56,123,255,0.75)]'
                    }`}
                  >
                    <DiceFace
                      value={
                        (isBonusTurn || game.phase === 'move') && game.roll > 0
                          ? game.roll
                          : lastDiceByColor[turnColor] || game.roll || 1
                      }
                      rolling={rollingDice}
                      size={22}
                    />
                    <span className="text-[8.5px] font-black uppercase leading-none mt-0.5 tracking-tight">
                      ROLL
                    </span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      soundFX.playClick();
                      setShowTopRank(true);
                    }}
                    className="w-[56px] h-[56px] -my-2 rounded-full bg-gradient-to-b from-[#387bff] via-[#1d54db] to-[#11359c] border-[2px] border-[#78b0ff] shadow-[0_4px_18px_rgba(56,123,255,0.75)] flex flex-col items-center justify-center text-[10px] font-black leading-[1.08] text-white uppercase tracking-tight shrink-0 active:scale-95 transition cursor-pointer"
                  >
                    <span>TOP</span>
                    <span>RANK</span>
                  </button>
                )}
              </div>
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
            </div>
          </>
        )}

        {/* TOP RANK / LIVE STANDINGS MODAL (matching LudoNinjaRoom) */}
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
                      Room {code} · {stakeAmount > 0 ? `Prize ₹${stakeAmount * 2}` : 'Friendly Match'}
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
                      <span className="text-sm font-black text-amber-300 tabular-nums shrink-0">
                        {s.score} pts
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* PLAYER PROFILE MODAL (matching LudoNinjaRoom) */}
        {inspectedSeatColor &&
          (() => {
            const seat = seats.find((s) => s.color === inspectedSeatColor);
            if (!seat) return null;
            const stats = seat.isHuman && playerStats
              ? playerStats
              : { total: 0, win: 0, lose: 0 };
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
          const myTeam = myIndex >= 0 ? room.players[myIndex]?.team : -1;
          const didWin = myTeam === game.winner;
          const prizeWon = didWin && stakeAmount > 0 ? stakeAmount * 2 : 0;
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
              payout: won && stakeAmount > 0 ? stakeAmount * 2 : 0,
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
                  <strong className="text-amber-300">Tap Dice &amp; Pawns:</strong> Tap the glowing
                  dice next to your avatar (or bottom-right ROLL button), then tap a highlighted pawn
                  right on the board or yard!
                </li>
                <li>
                  <strong className="text-amber-300">Bonus Turns:</strong> Roll a 6 to bring a pawn
                  out of yard, and earn bonus rolls on a 6, cutting an opponent, or reaching Home!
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
