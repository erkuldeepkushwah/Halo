import React, { useCallback, useEffect, useRef, useState } from 'react';
import { List, TrendingUp, X } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { ModalType, PlayerState } from '../../../types/app';
import { soundFX } from '../../../utils/sound';
import { DvtMenuModal } from '../dragonTiger/DvtSubModals';
import { ChipFlightOverlay, useChipFlightController } from '../shared/ChipFlightLayer';
import { useCrashAudio } from './useCrashAudio';

type CrashPhase = 'preparing' | 'flying' | 'crashed';

interface CrashBotPlayer {
  id: string;
  name: string;
  vip: number;
  avatar: string;
  amount: number;
  targetCashout: number; // 0 = rides until bang
  cashedOutAt: number | null;
  profit: number | null;
  isUser?: boolean;
}

interface CurvePin {
  id: string;
  avatar: string;
  mult: number;
  profit: number;
  t: number; // normalized 0..1 position when cashed out
}

interface CrashRoomProps {
  player: PlayerState;
  onExit: () => void;
  onAdjustBalance: (delta: number, label: string, wagered: number) => void;
  onOpenLobbyModal: (modal: ModalType) => void;
  onToggleSound: () => void;
}

const BOT_PROFILES = [
  { name: 'Riddhi Tanej..', vip: 8, avatar: '/assets/sprites/dvt/seat_frame_6.png' },
  { name: 'Rohan Kashya..', vip: 1, avatar: '/assets/sprites/dvt/seat_frame_3.png' },
  { name: 'molvi Salman', vip: 4, avatar: '/assets/sprites/dvt/seat_frame_1.png' },
  { name: 'Shayar Rksun..', vip: 4, avatar: '/assets/sprites/dvt/seat_frame_5.png' },
  { name: 'Mukul Sharma', vip: 5, avatar: '/assets/sprites/dvt/seat_frame_4.png' },
  { name: 'Angel Indian..', vip: 7, avatar: '/assets/sprites/dvt/seat_frame_2.png' },
  { name: 'technical In..', vip: 3, avatar: '/assets/sprites/dvt/seat_frame_3.png' },
  { name: 'Kajal Das', vip: 2, avatar: '/assets/sprites/dvt/seat_frame_4.png' },
  { name: 'Shruti Neve', vip: 5, avatar: '/assets/sprites/dvt/seat_frame_2.png' },
  { name: 'Zafar Mohamm..', vip: 3, avatar: '/assets/sprites/dvt/seat_frame_1.png' },
  { name: 'SMG gamerz', vip: 3, avatar: '/assets/sprites/dvt/seat_frame_5.png' },
  { name: 'Kumar Pankaj', vip: 6, avatar: '/assets/sprites/dvt/seat_frame_6.png' },
];

const INITIAL_CRASH_HISTORY = [
  1.42, 2.15, 1.09, 5.84, 1.77, 12.4, 2.08, 1.24, 3.12, 1.65,
  36.63, 1.58, 3.39, 3.69, 1.14, 1.36, 4.71,
];

const BET_AMOUNTS = [1, 5, 10, 20, 50, 100, 500];
const AUTO_STOPS = [0, 1.5, 2, 3, 5, 10, 20];

function rollCrashPoint(): number {
  const r = Math.random();
  if (r < 0.06) return Number((1.02 + Math.random() * 0.09).toFixed(2));
  if (r < 0.45) return Number((1.15 + Math.random() * 0.85).toFixed(2));
  if (r < 0.82) return Number((2.0 + Math.random() * 3.2).toFixed(2));
  if (r < 0.96) return Number((5.2 + Math.random() * 7.5).toFixed(2));
  return Number((13.0 + Math.random() * 28.0).toFixed(2));
}

function generateRoundBots(): CrashBotPlayer[] {
  const amounts = [8, 18, 29, 72, 100, 300, 400, 500, 600, 700, 800, 900];
  return BOT_PROFILES.map((p, idx) => {
    const amt = amounts[idx % amounts.length];
    const willAimCashout = Math.random() < 0.72;
    const target = willAimCashout
      ? Number((1.04 + Math.random() * 2.65).toFixed(2))
      : 0;
    return {
      id: `bot-${idx}-${Date.now()}`,
      name: p.name,
      vip: p.vip,
      avatar: p.avatar,
      amount: amt,
      targetCashout: target,
      cashedOutAt: null,
      profit: null,
    };
  });
}

function pillColorClass(mult: number): string {
  if (mult >= 10) return 'bg-[#f5b000] text-white';
  if (mult >= 2) return 'bg-[#54c41c] text-white';
  return 'bg-[#eb2639] text-white';
}

export const CrashRoom: React.FC<CrashRoomProps> = ({
  player,
  onExit,
  onAdjustBalance,
  onOpenLobbyModal,
  onToggleSound,
}) => {
  const [phase, setPhase] = useState<CrashPhase>('preparing');
  const [prepLeft, setPrepLeft] = useState<number>(4.5);
  const [multiplier, setMultiplier] = useState<number>(1.0);
  const [flightSec, setFlightSec] = useState<number>(0);
  const [history, setHistory] = useState<number[]>(INITIAL_CRASH_HISTORY);
  const { audioReady, unlockAudio, playCashout } = useCrashAudio(
    player.soundEnabled,
    player.musicEnabled,
    phase
  );

  // User betting controls
  const [betAmount, setBetAmount] = useState<number>(1);
  const [autoStop, setAutoStop] = useState<number>(0);
  const [userBetActive, setUserBetActive] = useState<number>(0);
  const [userCashedAt, setUserCashedAt] = useState<number | null>(null);
  const [queuedNextRound, setQueuedNextRound] = useState<boolean>(false);

  // Table feed & curve cashout pins
  const [bots, setBots] = useState<CrashBotPlayer[]>([]);
  const [pins, setPins] = useState<CurvePin[]>([]);
  const [totalOnline, setTotalOnline] = useState<number>(84);
  const [showTrend, setShowTrend] = useState<boolean>(false);
  const [showMenu, setShowMenu] = useState<boolean>(false);
  const [toast, setToast] = useState<string | null>(null);

  // Refs for smooth animation loop
  const crashTargetRef = useRef<number>(2.85);
  const flightStartRef = useRef<number>(0);
  const userBetRef = useRef<number>(0);
  userBetRef.current = userBetActive;
  const userCashedRef = useRef<number | null>(null);
  userCashedRef.current = userCashedAt;
  const autoStopRef = useRef<number>(0);
  autoStopRef.current = autoStop;
  const queuedRef = useRef<boolean>(false);
  queuedRef.current = queuedNextRound;
  const betAmountRef = useRef<number>(1);
  betAmountRef.current = betAmount;
  const balanceRef = useRef<number>(player.balance);
  balanceRef.current = player.balance;
  const onAdjustRef = useRef(onAdjustBalance);
  onAdjustRef.current = onAdjustBalance;

  // GPU chip-flight controller & anchor refs
  const chipFlight = useChipFlightController();
  const balancePillRef = useRef<HTMLDivElement | null>(null);
  const flightStageRef = useRef<HTMLDivElement | null>(null);
  const playBtnRef = useRef<HTMLButtonElement | null>(null);
  const [stageDims, setStageDims] = useState<{ w: number; h: number }>({ w: 380, h: 200 });

  useEffect(() => {
    const el = flightStageRef.current;
    if (!el) return;
    const sync = () => {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        setStageDims({ w: r.width, h: r.height });
      }
    };
    sync();
    const ro = new ResizeObserver(sync);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const flashToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((c) => (c === msg ? null : c));
    }, 2400);
  }, []);

  const performUserCashout = useCallback(
    (atMult: number) => {
      const stake = userBetRef.current;
      if (stake <= 0 || userCashedRef.current !== null) return;
      const payout = Number((stake * atMult).toFixed(2));
      const profit = Number((payout - stake).toFixed(2));
      userCashedRef.current = atMult;
      setUserCashedAt(atMult);
      playCashout();
      onAdjustRef.current(payout, `CRASH Cash Out (${atMult.toFixed(2)}x)`, 0);
      chipFlight.throwBurst(
        payout,
        {
          fromEl: flightStageRef.current,
          fromFallback: { x: 0.55, y: 0.28 },
          toEl: balancePillRef.current,
          toFallback: { x: 0.42, y: 0.05 },
          sprite: '/assets/sprites/teenpatti/gold_coin.png',
          size: 22,
          persist: false,
          fadeOutOnLand: true,
          owner: 'self',
        },
        5,
        48
      );
      flashToast(`CASHED OUT AT ${atMult.toFixed(2)}x (+₹${payout.toFixed(2)})!`);
      setBots((prev) =>
        prev.map((b) =>
          b.isUser ? { ...b, cashedOutAt: atMult, profit } : b
        )
      );
      setPins((prev) => [
        ...prev.slice(-10),
        {
          id: `pin-user-${Date.now()}`,
          avatar: '/assets/sprites/dvt/seat_frame_1.png',
          mult: atMult,
          profit,
          t: Math.min(0.95, Math.max(0.08, (atMult - 1) / 3.2)),
        },
      ]);
    },
    [flashToast, chipFlight, playCashout]
  );

  // Preparing phase countdown (4.5s -> launches flight)
  useEffect(() => {
    if (phase !== 'preparing') return;
    setMultiplier(1.0);
    setFlightSec(0);
    setPins([]);
    setBots([]);

    // Auto-place queued bet if player pressed Waiting Game during previous flight
    if (queuedRef.current && userBetRef.current === 0) {
      const amt = betAmountRef.current;
      if (balanceRef.current >= amt) {
        onAdjustRef.current(-amt, 'CRASH Bet', amt);
        setUserBetActive(amt);
        setUserCashedAt(null);
        chipFlight.throwBurst(
          amt,
          {
            fromEl: balancePillRef.current,
            fromFallback: { x: 0.42, y: 0.05 },
            toEl: playBtnRef.current,
            toFallback: { x: 0.5, y: 0.54 },
            size: 22,
            persist: false,
            fadeOutOnLand: true,
            owner: 'self',
            reactOnThrow: true,
          },
          3,
          55
        );
      }
      setQueuedNextRound(false);
    }

    const start = performance.now();
    const duration = 4500;
    let rafId = 0;
    let lastShownTenth = -1;

    const tickPrep = (now: number) => {
      const rem = Math.max(0, (duration - (now - start)) / 1000);
      const tenth = Math.ceil(rem * 10);
      if (tenth !== lastShownTenth) {
        lastShownTenth = tenth;
        setPrepLeft(rem);
      }
      if (rem <= 0) {
        crashTargetRef.current = rollCrashPoint();
        flightStartRef.current = performance.now();
        const roundBots = generateRoundBots();
        const userEntry: CrashBotPlayer[] =
          userBetRef.current > 0
            ? [
                {
                  id: 'user-row',
                  name: player.playerName,
                  vip: player.vipLevel,
                  avatar: '/assets/sprites/dvt/seat_frame_1.png',
                  amount: userBetRef.current,
                  targetCashout: 0,
                  cashedOutAt: null,
                  profit: null,
                  isUser: true,
                },
              ]
            : [];
        setBots([...userEntry, ...roundBots]);
        setTotalOnline(76 + Math.floor(Math.random() * 24));
        setPhase('flying');
        return;
      }
      rafId = requestAnimationFrame(tickPrep);
    };

    rafId = requestAnimationFrame(tickPrep);
    return () => cancelAnimationFrame(rafId);
  }, [phase, player.playerName, player.vipLevel, chipFlight]);

  // Flying phase 60fps curve & multiplier loop
  useEffect(() => {
    if (phase !== 'flying') return;
    let rafId = 0;

    const tick = () => {
      const elapsedSec = (performance.now() - flightStartRef.current) / 1000;
      const currMult = Number(Math.pow(Math.E, 0.145 * elapsedSec).toFixed(2));
      setFlightSec(elapsedSec);

      // Check Auto-Stop for user
      if (
        userBetRef.current > 0 &&
        userCashedRef.current === null &&
        autoStopRef.current > 1 &&
        currMult >= autoStopRef.current &&
        currMult < crashTargetRef.current
      ) {
        performUserCashout(autoStopRef.current);
      }

      // Check simulated bot cashouts
      setBots((prev) => {
        let changed = false;
        const newlyCashed: CurvePin[] = [];
        const updated = prev.map((b) => {
          if (!b.isUser && b.cashedOutAt === null && b.targetCashout > 1 && currMult >= b.targetCashout) {
            changed = true;
            const profit = Number((b.amount * (b.targetCashout - 1)).toFixed(2));
            newlyCashed.push({
              id: `pin-${b.id}`,
              avatar: b.avatar,
              mult: b.targetCashout,
              profit,
              t: Math.min(0.92, Math.max(0.06, elapsedSec / 7.5)),
            });
            return { ...b, cashedOutAt: b.targetCashout, profit };
          }
          return b;
        });
        if (newlyCashed.length > 0) {
          setPins((old) => [...old.slice(-9), ...newlyCashed]);
        }
        return changed ? updated : prev;
      });

      if (currMult >= crashTargetRef.current) {
        const finalCrash = crashTargetRef.current;
        setMultiplier(finalCrash);
        setPhase('crashed');
        setHistory((h) => [...h.slice(-34), finalCrash]);
        if (userBetRef.current > 0 && userCashedRef.current === null) {
          flashToast(`BANG at ${finalCrash.toFixed(2)}x!`);
        }
        return;
      }

      setMultiplier(currMult);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [phase, performUserCashout, flashToast]);

  // Crashed phase hold (2.8s -> Preparing Round)
  useEffect(() => {
    if (phase !== 'crashed') return;
    const t = window.setTimeout(() => {
      setUserBetActive(0);
      setUserCashedAt(null);
      setPrepLeft(4.5);
      setPhase('preparing');
    }, 2800);
    return () => window.clearTimeout(t);
  }, [phase]);

  const handleMainButton = () => {
    // 1. User is flying and hasn't cashed out yet -> CASH OUT NOW!
    if (phase === 'flying' && userBetActive > 0 && userCashedAt === null) {
      performUserCashout(multiplier);
      return;
    }

    // 2. Preparing phase -> Place bet for this round
    if (phase === 'preparing') {
      if (userBetActive > 0) {
        flashToast(`Bet ₹${userBetActive} locked in for launch!`);
        return;
      }
      if (player.balance < betAmount) {
        soundFX.playLoss();
        flashToast('Insufficient balance! Tap Add Cash.');
        onOpenLobbyModal('add_cash');
        return;
      }
      soundFX.playCoin();
      onAdjustBalance(-betAmount, 'CRASH Bet', betAmount);
      setUserBetActive(betAmount);
      setUserCashedAt(null);
      chipFlight.throwBurst(
        betAmount,
        {
          fromEl: balancePillRef.current,
          fromFallback: { x: 0.42, y: 0.05 },
          toEl: playBtnRef.current,
          toFallback: { x: 0.5, y: 0.54 },
          size: 22,
          persist: false,
          fadeOutOnLand: true,
          owner: 'self',
          reactOnThrow: true,
        },
        3,
        55
      );
      flashToast(`Bet ₹${betAmount} placed! Launching soon...`);
      return;
    }

    // 3. Flying/Crashed while not in round -> toggle queue for next round
    soundFX.playClick();
    setQueuedNextRound((q) => {
      const next = !q;
      flashToast(next ? `Queued ₹${betAmount} for next round!` : 'Next round bet cancelled.');
      return next;
    });
  };

  // Compute SVG curve path for rocket flight (viewBox 340 x 200)
  const maxAxisY = multiplier > 4 ? Math.ceil(multiplier * 1.2) : multiplier > 2.5 ? 4 : 3;
  const progressX = Math.min(0.86, Math.max(0.02, flightSec / 7.8));
  const progressY = Math.min(0.84, Math.max(0.02, (multiplier - 1) / (maxAxisY - 1)));
  const startX = 36;
  const startY = 178;
  const endX = startX + progressX * 282;
  const endY = startY - progressY * 154;
  const ctrlX = startX + (endX - startX) * 0.58;
  const ctrlY = startY - (startY - endY) * 0.14;
  const curvePath = `M ${startX} ${startY} Q ${ctrlX} ${ctrlY} ${endX} ${endY}`;

  // Tangent angle at end of quadratic Bezier for rocket rotation
  const dx = endX - ctrlX;
  const dy = endY - ctrlY;
  const rocketAngleDeg = (Math.atan2(dy, dx) * 180) / Math.PI + 42;

  const evalCurvePoint = (u: number) => {
    const inv = 1 - u;
    const px = inv * inv * startX + 2 * inv * u * ctrlX + u * u * endX;
    const py = inv * inv * startY + 2 * inv * u * ctrlY + u * u * endY;
    return { x: px, y: py };
  };

  const resultListRef = useRef<HTMLDivElement | null>(null);
  const manualScrollUntilRef = useRef(0);
  const reduceMotion = useReducedMotion();
  const pauseAutoScroll = () => {
    manualScrollUntilRef.current = performance.now() + 5000;
  };

  // Scroll the records gently without fighting manual touch/wheel scrolling.
  useEffect(() => {
    const list = resultListRef.current;
    if (!list) return;
    if (phase === 'preparing') {
      list.scrollTop = 0;
      manualScrollUntilRef.current = 0;
      return;
    }
    if (phase !== 'flying' || reduceMotion) return;
    let frame = 0;
    let previous = performance.now();
    let remainder = 0;
    const scroll = (now: number) => {
      const elapsed = Math.min(50, Math.max(0, now - previous));
      previous = now;
      const atEnd = list.scrollTop >= list.scrollHeight - list.clientHeight - 1;
      if (!document.hidden && now >= manualScrollUntilRef.current && !atEnd) {
        remainder += elapsed * 0.022; // 22px/sec, independent of frame rate
        const step = Math.floor(remainder);
        if (step > 0) {
          list.scrollTop += step;
          remainder -= step;
        }
      } else {
        remainder = 0;
      }
      frame = requestAnimationFrame(scroll);
    };
    frame = requestAnimationFrame(scroll);
    return () => cancelAnimationFrame(frame);
  }, [phase, reduceMotion]);

  const recent7 = history.slice(-7);
  const cashedCount = bots.filter((b) => b.cashedOutAt !== null).length;

  // Keep active bets above completed cashouts; highlight the user first within their group.
  const sortedBots = [...bots].sort((a, b) => {
    const aCashedOut = a.cashedOutAt !== null;
    const bCashedOut = b.cashedOutAt !== null;
    if (aCashedOut !== bCashedOut) return aCashedOut ? 1 : -1;
    if (a.isUser !== b.isUser) return a.isUser ? -1 : 1;
    return (b.cashedOutAt ?? 0) - (a.cashedOutAt ?? 0);
  });

  const yTicks =
    maxAxisY <= 3
      ? ['2.5x', '2x', '1.5x']
      : maxAxisY <= 4
      ? ['4x', '3x', '2x']
      : [`${maxAxisY}x`, `${Math.round(maxAxisY * 0.66)}x`, `${Math.round(maxAxisY * 0.35)}x`];

  return (
    <div className="fixed inset-0 z-40 bg-[#0d111a] flex items-center justify-center sm:py-3">
      <div className="relative w-full sm:max-w-[420px] h-[100dvh] max-h-[100dvh] sm:h-[850px] sm:max-h-[94dvh] sm:rounded-[26px] sm:border-[3px] sm:border-emerald-400/25 sm:shadow-[0_24px_70px_rgba(0,0,0,0.9)] bg-[#141923] overflow-hidden flex flex-col select-none">
        {player.soundEnabled && !audioReady && (
          <button
            type="button"
            onPointerDown={unlockAudio}
            onClick={unlockAudio}
            className="absolute z-[90] top-[72px] left-1/2 -translate-x-1/2 rounded-full border border-cyan-200/70 bg-[#081521]/95 px-5 py-2 text-[12px] font-black tracking-wide text-cyan-100 shadow-[0_0_18px_rgba(34,211,238,0.45)] active:scale-95"
          >
            🔊 TAP FOR SOUND
          </button>
        )}

        {/* ================= TOP BAR (Menu | ₹8.72 | Bonus | Add Cash) ================= */}
        <div className="relative z-20 shrink-0 bg-[#10141d] px-3 pt-2.5 pb-2 flex items-center justify-between border-b border-white/5">
          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              setShowMenu(true);
            }}
            aria-label="Game menu"
            className="w-10 h-10 rounded-full bg-white/5 border border-white/25 text-white flex items-center justify-center active:scale-90 transition cursor-pointer"
          >
            <List className="w-5 h-5" />
          </button>

          <div
            ref={balancePillRef}
            className="px-6 py-1 rounded-full bg-black/75 border border-white/10 text-[15px] font-bold text-white tabular-nums tracking-wide"
          >
            ₹ {player.balance.toFixed(2)}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                onOpenLobbyModal('bonus_pot');
              }}
              className="relative flex flex-col items-center active:scale-90 transition cursor-pointer"
            >
              <img
                src="/assets/sprites/promo_bonus.png"
                alt="Bonus Pot"
                referrerPolicy="no-referrer"
                className="w-9 h-9 rounded-full object-cover"
              />
              <span className="absolute -top-1 -right-2 px-1 py-[0.5px] rounded-full bg-gradient-to-b from-[#ff7a18] to-[#d93d00] border border-amber-200/70 text-[8px] font-black text-white tabular-nums">
                ₹{(player.gullakBalance || 0).toFixed(2)}
              </span>
              <span className="-mt-1 text-[9px] font-black text-amber-200 drop-shadow">Bonus</span>
            </button>

            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                onOpenLobbyModal('add_cash');
              }}
              className="relative flex flex-col items-center active:scale-90 transition cursor-pointer"
            >
              <img
                src="/assets/sprites/dvt/add_cash_coin.png"
                alt="Add Cash"
                referrerPolicy="no-referrer"
                className="w-9 h-9 rounded-full object-cover"
              />
              <span className="notif-ring absolute top-0 right-0 w-2 h-2 rounded-full bg-red-500 border border-white" />
              <span className="-mt-1 text-[9px] font-black text-amber-200 drop-shadow whitespace-nowrap">
                Add Cash
              </span>
            </button>
          </div>
        </div>

        {/* ================= RECENT 7 MULTIPLIER STRIP + TREND BUTTON ================= */}
        <div className="relative z-10 shrink-0 bg-[#151e30] px-1.5 py-1.5 flex items-center gap-1 border-b border-white/5">
          <div className="flex items-center gap-1 flex-1 overflow-hidden">
            {recent7.map((val, idx) => (
              <span
                key={idx}
                className={`flex-1 py-1 rounded-[4px] text-center text-[10px] font-extrabold tabular-nums truncate ${pillColorClass(
                  val
                )}`}
              >
                x{val.toFixed(2)}
              </span>
            ))}
          </div>
          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              setShowTrend(true);
            }}
            aria-label="Open Crash Trend"
            className="w-8 h-[23px] rounded-[4px] bg-[#526587] border border-slate-400/50 text-white flex items-center justify-center active:scale-90 transition cursor-pointer shrink-0"
          >
            <TrendingUp className="w-4 h-4 stroke-[2.6]" />
          </button>
        </div>

        {/* ================= SPACE ROCKET FLIGHT CANVAS ================= */}
        <div
          ref={flightStageRef}
          className="relative shrink-0 h-[clamp(168px,28dvh,236px)] bg-[#162135] overflow-hidden border-b border-white/10"
        >
          <img
            src="/assets/sprites/crash/space_bg.jpg"
            alt="Space background"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover opacity-80 pointer-events-none"
          />

          {/* Y-Axis Scale Labels + Subtle Dotted Gridlines */}
          <div className="pointer-events-none absolute left-2 top-5 bottom-8 flex flex-col justify-between text-[10.5px] font-bold text-slate-300/80 tabular-nums z-10">
            {yTicks.map((lbl, i) => (
              <span key={i}>{lbl}</span>
            ))}
          </div>

          {/* Axes Frame */}
          <svg
            viewBox="0 0 340 200"
            className="absolute inset-0 w-full h-full z-10 pointer-events-none"
            preserveAspectRatio="none"
          >
            {/* Axis L-lines */}
            <line x1="36" y1="12" x2="36" y2="178" stroke="rgba(255,255,255,0.22)" strokeWidth="1" />
            <line x1="36" y1="178" x2="328" y2="178" stroke="rgba(255,255,255,0.22)" strokeWidth="1" />
            {/* Horizontal dashed reference lines */}
            <line x1="36" y1="45" x2="328" y2="45" stroke="rgba(255,255,255,0.12)" strokeDasharray="3 6" strokeWidth="1" />
            <line x1="36" y1="95" x2="328" y2="95" stroke="rgba(255,255,255,0.12)" strokeDasharray="3 6" strokeWidth="1" />
            <line x1="36" y1="142" x2="328" y2="142" stroke="rgba(255,255,255,0.12)" strokeDasharray="3 6" strokeWidth="1" />

            {/* Live Flight Curve (Emerald while flying, Crimson when Crashed) */}
            {(phase === 'flying' || phase === 'crashed') && (
              <>
                <path
                  d={curvePath}
                  fill="none"
                  stroke={phase === 'crashed' ? 'rgba(255,59,59,0.35)' : 'rgba(34,245,166,0.3)'}
                  strokeWidth="8"
                  strokeLinecap="round"
                />
                <path
                  d={curvePath}
                  fill="none"
                  stroke={phase === 'crashed' ? '#ff3b3b' : '#22f5a6'}
                  strokeWidth="3.5"
                  strokeLinecap="round"
                />
              </>
            )}
          </svg>

          {/* PREPARING ROUND OVERLAY (Spinning Arrows + Rocket + Green Progress Bar + 3.4s) */}
          {phase === 'preparing' && (
            <div className="absolute inset-0 z-20 flex items-center justify-center gap-4 px-6">
              <div className="relative w-20 h-20 flex items-center justify-center shrink-0">
                {/* Spinning Cyan-Purple Circular Arrows */}
                <svg
                  viewBox="0 0 80 80"
                  className="absolute inset-0 w-full h-full animate-spin"
                  style={{ animationDuration: '2.4s' }}
                >
                  <circle
                    cx="40"
                    cy="40"
                    r="34"
                    fill="none"
                    stroke="url(#prepGrad)"
                    strokeWidth="3.5"
                    strokeDasharray="44 18"
                    strokeLinecap="round"
                  />
                  <defs>
                    <linearGradient id="prepGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#32f5c8" />
                      <stop offset="100%" stopColor="#a855f7" />
                    </linearGradient>
                  </defs>
                </svg>
                <img
                  src="/assets/sprites/crash/rocket.png"
                  alt="Rocket"
                  referrerPolicy="no-referrer"
                  className="w-11 h-11 object-contain"
                />
              </div>

              <div className="flex flex-col items-center w-[150px]">
                <div className="text-[15px] font-black text-white tracking-wide mb-2">
                  Preparing Round
                </div>
                <div className="w-full h-[6px] rounded-full bg-black/75 overflow-hidden">
                  <div
                    className="h-full w-full origin-left bg-gradient-to-r from-[#2be88a] to-[#5ef5a8] will-change-transform"
                    style={{ transform: `scaleX(${Math.max(0.04, Math.min(1, prepLeft / 4.5))})` }}
                  />
                </div>
                <div className="mt-1.5 text-[14px] font-black text-white tabular-nums">
                  {prepLeft.toFixed(1)}s
                </div>
              </div>
            </div>
          )}

          {/* FLYING / CRASHED CENTER MULTIPLIER + LIVE CASHOUT PINS + ROCKET */}
          {(phase === 'flying' || phase === 'crashed') && (
            <>
              {/* Big Bold Center Multiplier */}
              <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center -mt-4">
                <span
                  className={`text-[44px] font-black tracking-tight tabular-nums drop-shadow-[0_4px_12px_rgba(0,0,0,0.8)] ${
                    phase === 'crashed' ? 'text-[#ff4538]' : 'text-white'
                  }`}
                >
                  {multiplier.toFixed(2)}x
                </span>
              </div>

              {/* Player Cash-Out Avatar Pins Along the Curve (GPU translate3d) */}
              {pins.map((pin, idx) => {
                const pt = evalCurvePoint(Math.min(0.92, Math.max(0.06, pin.t)));
                const pinPxX = (pt.x / 340) * stageDims.w;
                const pinPxY = (pt.y / 200) * stageDims.h;
                const above = idx % 2 === 0;
                return (
                  <div
                    key={pin.id}
                    className="pointer-events-none absolute top-0 left-0 z-20 flex flex-col items-center will-change-transform"
                    style={{
                      transform: `translate3d(${pinPxX.toFixed(1)}px, ${pinPxY.toFixed(1)}px, 0) translate(-50%, -50%)`,
                    }}
                  >
                    {above && (
                      <div className="mb-0.5 text-center leading-none whitespace-nowrap">
                        <div className="text-[9px] font-black text-[#ffd83d] drop-shadow-[0_1px_2px_#000]">
                          ₹{pin.profit.toFixed(2)}
                        </div>
                        <div className="text-[8.5px] font-bold text-slate-200 drop-shadow-[0_1px_2px_#000]">
                          {pin.mult.toFixed(2)}x
                        </div>
                      </div>
                    )}
                    <img
                      src={pin.avatar}
                      alt=""
                      referrerPolicy="no-referrer"
                      className="w-5 h-5 rounded-full object-cover border border-white/80 shadow"
                    />
                    {!above && (
                      <div className="mt-0.5 text-center leading-none whitespace-nowrap">
                        <div className="text-[8.5px] font-bold text-slate-200 drop-shadow-[0_1px_2px_#000]">
                          {pin.mult.toFixed(2)}x
                        </div>
                        <div className="text-[9px] font-black text-[#ffd83d] drop-shadow-[0_1px_2px_#000]">
                          ₹{pin.profit.toFixed(2)}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}

              {/* Animated Flying Rocket at Curve Tip (GPU translate3d) */}
              <div
                className="pointer-events-none absolute top-0 left-0 z-30 will-change-transform"
                style={{
                  transform: `translate3d(${((endX / 340) * stageDims.w).toFixed(1)}px, ${((endY / 200) * stageDims.h).toFixed(1)}px, 0) translate(-50%, -50%)`,
                }}
              >
                {phase === 'crashed' ? (
                  <div className="w-10 h-10 rounded-full bg-red-500/80 ring-4 ring-orange-400/70 flex items-center justify-center text-[18px] animate-ping">
                    💥
                  </div>
                ) : (
                  <img
                    src="/assets/sprites/crash/rocket.png"
                    alt="Rocket"
                    referrerPolicy="no-referrer"
                    className="w-12 h-12 object-contain will-change-transform"
                    style={{ transform: `rotate(${rocketAngleDeg.toFixed(1)}deg) translateZ(0)` }}
                  />
                )}
              </div>
            </>
          )}
        </div>

        {/* ================= BET AMOUNT / AUTO STOP / PLAY CONTROLS ================= */}
        <div className="relative z-20 shrink-0 bg-[#172133] px-3 pt-2 pb-2.5 border-b border-white/10">
          <div className="flex items-end gap-2 mb-2.5">
            {/* Bet Amount Select */}
            <div className="flex-1">
              <label className="block text-[10.5px] font-semibold text-slate-400 mb-1">
                Bet amount
              </label>
              <select
                value={betAmount}
                disabled={phase === 'flying' && userBetActive > 0}
                onChange={(e) => {
                  soundFX.playClick();
                  setBetAmount(Number(e.target.value));
                }}
                className="w-full h-[34px] rounded-[6px] bg-[#0d1421] border border-white/10 px-2.5 text-[13px] font-bold text-white outline-none cursor-pointer"
              >
                {BET_AMOUNTS.map((v) => (
                  <option key={v} value={v} className="bg-[#0d1421]">
                    ₹{v}
                  </option>
                ))}
              </select>
            </div>

            {/* 1/2 & x2 Quick Modifiers */}
            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                const idx = BET_AMOUNTS.indexOf(betAmount);
                setBetAmount(BET_AMOUNTS[Math.max(0, idx - 1)]);
              }}
              className="h-[34px] px-3 rounded-[6px] bg-[#2a364d] hover:bg-[#354461] text-[12.5px] font-bold text-white active:scale-92 transition cursor-pointer"
            >
              1/2
            </button>
            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                const idx = BET_AMOUNTS.indexOf(betAmount);
                setBetAmount(BET_AMOUNTS[Math.min(BET_AMOUNTS.length - 1, idx + 1)]);
              }}
              className="h-[34px] px-3 rounded-[6px] bg-[#2a364d] hover:bg-[#354461] text-[12.5px] font-bold text-white active:scale-92 transition cursor-pointer"
            >
              x2
            </button>

            {/* Auto Stop Select */}
            <div className="flex-1">
              <label className="block text-[10.5px] font-semibold text-slate-400 mb-1">
                Auto stop
              </label>
              <select
                value={autoStop}
                onChange={(e) => {
                  soundFX.playClick();
                  setAutoStop(Number(e.target.value));
                }}
                className="w-full h-[34px] rounded-[6px] bg-[#0d1421] border border-white/10 px-2.5 text-[13px] font-bold text-white outline-none cursor-pointer"
              >
                {AUTO_STOPS.map((v) => (
                  <option key={v} value={v} className="bg-[#0d1421]">
                    x{v}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Full-Width Play / Cash Out / Waiting Game Button */}
          <button
            ref={playBtnRef}
            type="button"
            onClick={handleMainButton}
            className={`w-full h-[46px] rounded-[8px] text-[18px] font-extrabold text-white shadow-lg active:scale-[0.98] transition cursor-pointer ${
              phase === 'flying' && userBetActive > 0 && userCashedAt === null
                ? 'bg-gradient-to-b from-[#ff9e24] to-[#e06500] ring-2 ring-amber-300 animate-pulse'
                : phase === 'preparing'
                ? 'bg-[#63bd1c] hover:bg-[#6fd121]'
                : queuedNextRound
                ? 'bg-[#2a6f3f] border border-emerald-400/60'
                : 'bg-[#468216]'
            }`}
          >
            {phase === 'flying' && userBetActive > 0 && userCashedAt === null
              ? `Cash Out  ₹${(userBetActive * multiplier).toFixed(2)}`
              : phase === 'preparing'
              ? userBetActive > 0
                ? `Bet Placed (₹${userBetActive})`
                : 'Play'
              : queuedNextRound
              ? `Queued ₹${betAmount} (Tap to Cancel)`
              : 'Waiting Game'}
          </button>
        </div>

        {/* ================= CRASH GAME RECORD LIVE TABLE ================= */}
        <div className="flex-1 min-h-0 bg-[#141720] flex flex-col overflow-hidden">
          <div className="shrink-0 px-3 pt-2 pb-1.5 flex items-center justify-between border-b border-white/5">
            <span className="text-[12.5px] font-bold text-[#22b8a6]">Crash Game Record</span>
            <span className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-400 tabular-nums">
              <span className="w-2 h-2 rounded-full bg-[#4ee624]" />
              {phase === 'preparing' ? '0/0' : `${cashedCount}/${totalOnline}`} Player
            </span>
          </div>

          {/* Column Headers */}
          <div className="shrink-0 grid grid-cols-12 px-3 py-1.5 text-[11px] font-semibold text-slate-400 border-b border-white/5">
            <span className="col-span-5">Player</span>
            <span className="col-span-2 text-center">Cash Out</span>
            <span className="col-span-2 text-right">Amount</span>
            <span className="col-span-3 text-right">Profit</span>
          </div>

          {/* Scrollable Player Rows */}
          <motion.div
            ref={resultListRef}
            layoutScroll
            onPointerDown={pauseAutoScroll}
            onTouchMove={pauseAutoScroll}
            onWheel={pauseAutoScroll}
            style={{ overflowAnchor: 'none' }}
            className="flex-1 overflow-y-auto modal-scroll divide-y divide-white/5"
          >
            {sortedBots.map((row, rowIndex) => {
              const hasCashedOut = row.cashedOutAt !== null;
              const isBang = phase === 'crashed' && !hasCashedOut;
              const isGreen = phase === 'flying' || (phase === 'crashed' && hasCashedOut);
              const resultNumberColor = isGreen ? 'text-[#4ee624]' : isBang ? 'text-[#e04856]' : 'text-slate-400';
              const resultBadgeBackground = isGreen ? 'bg-[#193b27]' : isBang ? 'bg-[#381822]' : 'bg-white/5';
              return (
                <motion.div
                  key={row.id}
                  layout={reduceMotion ? false : 'position'}
                  layoutDependency={rowIndex}
                  transition={{ layout: { duration: 0.85, ease: [0.22, 0.61, 0.36, 1] } }}
                  className={`grid grid-cols-12 items-center px-3 py-1.5 text-[11.5px] ${
                    row.isUser ? 'bg-emerald-500/12' : ''
                  }`}
                >
                  <div className="col-span-5 flex items-center gap-2 min-w-0">
                    <img
                      src={row.avatar}
                      alt={row.name}
                      referrerPolicy="no-referrer"
                      className="w-6 h-6 rounded-full object-cover shrink-0"
                    />
                    <span
                      className={`truncate font-semibold ${
                        row.isUser ? 'text-amber-300 font-bold' : 'text-slate-400'
                      }`}
                    >
                      {row.name}
                    </span>
                  </div>

                  <div className="col-span-2 flex justify-center">
                    {row.cashedOutAt !== null ? (
                      <span className={`px-1.5 py-[1px] rounded ${resultBadgeBackground} ${resultNumberColor} font-bold text-[10.5px] tabular-nums`}>
                        {row.cashedOutAt.toFixed(2)}x
                      </span>
                    ) : isBang ? (
                      <span className="text-[#e04856] font-semibold">Bang</span>
                    ) : (
                      <span className="text-slate-500 font-medium">Betting</span>
                    )}
                  </div>

                  <div className={`col-span-2 text-right ${resultNumberColor} font-semibold tabular-nums`}>
                    ₹{row.amount}
                  </div>

                  <div className="col-span-3 text-right font-bold tabular-nums">
                    {row.profit !== null ? (
                      <span className={resultNumberColor}>₹{row.profit.toFixed(2)}</span>
                    ) : isBang ? (
                      <span className="text-[#e04856] font-semibold">Bang</span>
                    ) : (
                      <span className="text-slate-500 font-medium">Betting</span>
                    )}
                  </div>
                </motion.div>
              );
            })}
          </motion.div>
        </div>

        {/* GPU-Accelerated Smooth Chip & Coin Flight Layer */}
        <ChipFlightOverlay controller={chipFlight} className="z-[38]" />

        {/* Floating Feedback Toast */}
        {toast && (
          <div className="pointer-events-none absolute top-[94px] left-1/2 -translate-x-1/2 z-50 px-4 py-1.5 rounded-full bg-black/88 border border-amber-300 text-xs font-black text-amber-200 shadow-xl whitespace-nowrap">
            {toast}
          </div>
        )}
      </div>

      {/* Crash History Trend Modal */}
      {showTrend && (
        <div className="fixed inset-0 z-[70] bg-black/75 flex items-center justify-center p-3">
          <div className="w-full max-w-[380px] rounded-2xl bg-[#182032] border-2 border-[#3e4e6e] shadow-2xl overflow-hidden">
            <div className="relative bg-[#111624] py-3 px-4 border-b border-white/10 text-center">
              <h3 className="text-[18px] font-black text-white">Crash History</h3>
              <button
                type="button"
                onClick={() => setShowTrend(false)}
                aria-label="Close crash history"
                className="absolute right-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full border-2 border-white/80 text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4 stroke-[3]" />
              </button>
            </div>
            <div className="p-3 grid grid-cols-5 gap-1.5 max-h-[340px] overflow-y-auto modal-scroll">
              {[...history].reverse().map((m, i) => (
                <div
                  key={i}
                  className={`py-1.5 rounded text-center text-[11px] font-black tabular-nums ${pillColorClass(
                    m
                  )}`}
                >
                  x{m.toFixed(2)}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {showMenu && (
        <DvtMenuModal
          soundEnabled={player.soundEnabled}
          onToggleSound={onToggleSound}
          onExit={onExit}
          onClose={() => setShowMenu(false)}
        />
      )}
    </div>
  );
};


