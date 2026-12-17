import { createMatchDeck, dieForSeat, MATCH_DICE_RULES } from './matchDice.js';
import { createDuelBot } from './duelBot';
import type { GameBalanceAdjuster } from '../../../wallet';
import './LudoStart.css';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronLeft,
  Clock,
  Search,
  Settings,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { ModalType, PlayerState } from '../../../types/app';
import { soundFX } from '../../../utils/sound';
import { LudoBoard } from './LudoBoard';
import { LudoLobbyView } from './LudoLobbyView';
import { CountdownAvatar, DiceFace, SkipDots } from './LudoPieces';
import { MagicBreakerIcon, MagicDiceIcon } from './MagicIcons';
import { MatchResultScreen } from './MatchResultScreen';
import {
  MAX_MAGIC_CHARGES,
  MagicBarrier,
  MagicInventory,
  MagicInventoryByColor,
  MagicPickup,
  VALID_MAGIC_PERIM_INDICES,
  createEmptyMagicInventory,
  generateInitialMagicPickups,
  relocateMagicPickup,
} from './magicLudo';
import {
  BOT_PLAYERS,
  COLOR_THEME,
  ContestFilter,
  Coord,
  HOME_STEP,
  LUDO_CONTESTS,
  LudoColor,
  LudoContest,
  LudoSeat,
  LudoToken,
  MAX_SKIPS,
  SAFE_PERIMETER_INDICES,
  TOTAL_MOVES,
  TURN_SECONDS,
  calculateSeatScore,
  canTokenMove,
  getPerimeterIndex,
  getTokenGridCoord,
} from './ludoTypes';

interface LudoNinjaRoomProps {
  player: PlayerState;
  initialMode: 'ludo-2p' | 'ludo-4p' | 'ludo-2v2';
  onExit: () => void;
  onMinimize: () => void;
  onRoundStart: () => void;
  isVisible: boolean;
  onRoundActiveChange: (active: boolean) => void;
  onAdjustBalance: GameBalanceAdjuster;
  onRecordMatchOutcome?: (won: boolean) => void;
  onOpenLobbyModal: (modal: ModalType) => void;
  onToggleSound: () => void;
}

const OPPONENT_STATS_KEY = 'ludo_ninja_opponent_stats_v1';

interface MatchRecordStats {
  total: number;
  win: number;
  lose: number;
}

type RoomView = 'lobby' | 'matchmaking' | 'playing';
type TurnPhase = 'waiting_roll' | 'rolling' | 'choose_token' | 'animating' | 'finished';

const CAPTURE_ASSIST_CHANCE = 0.3;

/** Return a legal perimeter roll that lands on an opponent outside every safe square. */
function findTargetCaptureRoll(seats: readonly LudoSeat[], activeColor: LudoColor): number | null {
  const activeSeat = seats.find((seat) => seat.color === activeColor && !seat.hasLeft);
  if (!activeSeat) return null;

  const captureRolls = new Set<number>();
  for (const token of activeSeat.tokens) {
    const from = getPerimeterIndex(activeColor, token.step);
    if (from === null) continue;

    for (const opponent of seats) {
      if (opponent.color === activeColor || opponent.hasLeft) continue;
      for (const target of opponent.tokens) {
        if (target.step > 50) continue;
        const targetSquare = getPerimeterIndex(opponent.color, target.step);
        if (targetSquare === null || SAFE_PERIMETER_INDICES.has(targetSquare)) continue;

        const distance = (targetSquare - from + 52) % 52;
        const destinationStep = token.step + distance;
        if (
          distance >= 1 &&
          distance <= 6 &&
          canTokenMove(token, distance) &&
          destinationStep <= 50 &&
          getPerimeterIndex(activeColor, destinationStep) === targetSquare
        ) {
          captureRolls.add(distance);
        }
      }
    }
  }

  return captureRolls.size > 0
    ? Math.min(...captureRolls)
    : null;
}

/** Smart AI token chooser: prioritizes captures, reaching home, safe stars, escaping danger, and progress */
function pickBestAiToken(
  seats: LudoSeat[],
  myColor: LudoColor,
  diceVal: number
): LudoToken | null {
  const me = seats.find((s) => s.color === myColor);
  if (!me) return null;
  const legal = me.tokens.filter((t) => canTokenMove(t, diceVal));
  if (legal.length === 0) return null;
  if (legal.length === 1) return legal[0];

  const opponents = seats.filter((s) => s.color !== myColor && !s.hasLeft);

  let bestToken = legal[0];
  let bestWeight = -Infinity;

  for (const token of legal) {
    const destStep = token.step + diceVal;
    let weight = 0;

    // 1. Reaching Home (+56 bonus + Bonus Spin!)
    if (destStep === HOME_STEP) {
      weight += 500;
    }

    // 2. Entering safe colored Home Stretch
    if (token.step <= 50 && destStep >= 51 && destStep < HOME_STEP) {
      weight += 140;
    }

    // 3. Cutting an opponent token (+Bonus Spin + drops opponent score!)
    const destPerim = getPerimeterIndex(myColor, destStep);
    if (destPerim !== null && !SAFE_PERIMETER_INDICES.has(destPerim)) {
      for (const opp of opponents) {
        for (const ot of opp.tokens) {
          if (ot.step <= 50 && getPerimeterIndex(opp.color, ot.step) === destPerim) {
            weight += 360 + ot.step * 3;
          }
        }
      }
    }

    // 4. Landing on a Safe Star / Start tile
    if (destPerim !== null && SAFE_PERIMETER_INDICES.has(destPerim)) {
      weight += 95;
    }

    // 5. Leaving a dangerous tile where opponent is 1..6 steps behind
    const currPerim = getPerimeterIndex(myColor, token.step);
    if (currPerim !== null && !SAFE_PERIMETER_INDICES.has(currPerim)) {
      let inDanger = false;
      for (const opp of opponents) {
        for (const ot of opp.tokens) {
          const op = getPerimeterIndex(opp.color, ot.step);
          if (op !== null) {
            const dist = (currPerim - op + 52) % 52;
            if (dist >= 1 && dist <= 6) {
              inDanger = true;
            }
          }
        }
      }
      if (inDanger) weight += 110 + token.step * 1.5;
    }

    // 6. Mild penalty for stepping off a safe square if opponent is close behind destination
    if (destPerim !== null && !SAFE_PERIMETER_INDICES.has(destPerim)) {
      for (const opp of opponents) {
        for (const ot of opp.tokens) {
          const op = getPerimeterIndex(opp.color, ot.step);
          if (op !== null) {
            const dist = (destPerim - op + 52) % 52;
            if (dist >= 1 && dist <= 6) {
              weight -= 45 + destStep * 0.5;
            }
          }
        }
      }
    }

    // 7. Spread out vs advance progressed pawn
    if (token.step === 0) {
      weight += 35;
    } else {
      weight += token.step * 1.2;
    }

    // Tiny jitter for natural variety
    weight += Math.random() * 4;

    if (weight > bestWeight) {
      bestWeight = weight;
      bestToken = token;
    }
  }

  return bestToken;
}

function createInitialSeats(playerName: string, playerCount: 2 | 4): LudoSeat[] {
  const shuffledBots = [...BOT_PLAYERS];
  for (let index = shuffledBots.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [shuffledBots[index], shuffledBots[swapIndex]] = [shuffledBots[swapIndex], shuffledBots[index]];
  }

  const tableHandle = playerName === 'Player_44068..' ? 'User_9197xxx' : playerName;
  const makeTokens = (color: LudoColor): LudoToken[] =>
    [0, 1, 2, 3].map((id) => ({ id, color, step: 0 }));

  const humanSeat: LudoSeat = {
    color: 'yellow',
    name: tableHandle,
    avatarIndex: 0,
    isHuman: true,
    moverLabel: 'First Mover',
    tokens: makeTokens('yellow'),
    score: 0,
    movesUsed: 0,
    skips: 0,
    hasLeft: false,
    cutsMade: 0,
    homesReached: 0,
  };

  const makeBotSeat = (
    color: LudoColor,
    botIndex: number,
    moverLabel: string
  ): LudoSeat => {
    const bot = shuffledBots[botIndex];
    return {
      color,
      name: bot.name,
      avatarIndex: bot.gender === 'female' ? 0 : 2,
      isHuman: false,
      moverLabel,
      tokens: makeTokens(color),
      score: 0,
      movesUsed: 0,
      skips: 0,
      hasLeft: false,
      cutsMade: 0,
      homesReached: 0,
    };
  };

  if (playerCount === 2) {
    return [humanSeat, makeBotSeat('red', 0, 'Second Mover')];
  }

  return [
    humanSeat,
    makeBotSeat('blue', 0, 'Second Mover'),
    makeBotSeat('red', 1, 'Third Mover'),
    makeBotSeat('green', 2, 'Fourth Mover'),
  ];
}

export const LudoNinjaRoom: React.FC<LudoNinjaRoomProps> = ({
  player,
  initialMode,
  onExit,
  onMinimize,
  onRoundStart,
  isVisible,
  onRoundActiveChange,
  onAdjustBalance,
  onRecordMatchOutcome,
  onOpenLobbyModal,
  onToggleSound,
}) => {
  const initialFilter: ContestFilter =
    initialMode === 'ludo-2p' ? '1v1' : initialMode === 'ludo-4p' ? '2winners' : 'all';

  const [view, setView] = useState<RoomView>('lobby');
  const [activeContest, setActiveContest] = useState<LudoContest>(LUDO_CONTESTS[0]);
  const [matchDeck, setMatchDeck] = useState(() => createMatchDeck(2));
  const [seats, setSeats] = useState<LudoSeat[]>(() => createInitialSeats(player.playerName, 2));
  const [turnIndex, setTurnIndex] = useState<number>(0);
  const [phase, setPhase] = useState<TurnPhase>('waiting_roll');
  const [currentDice, setCurrentDice] = useState<number>(1);
  const [lastDiceByColor, setLastDiceByColor] = useState<Partial<Record<LudoColor, number>>>({
    yellow: 1,
    red: 1,
  });
  const [isBonusSpin, setIsBonusSpin] = useState<boolean>(false);
  const [timeLeft, setTimeLeft] = useState<number>(TURN_SECONDS);
  const [bannerText, setBannerText] = useState<string | null>(null);
  const [captureFlash, setCaptureFlash] = useState<{ coord: Coord; id: number } | null>(null);
  const [showViewAll, setShowViewAll] = useState<boolean>(false);
  const [showTopRank, setShowTopRank] = useState<boolean>(false);
  const [showRules, setShowRules] = useState<boolean>(false);
  const [showLeaveConfirm, setShowLeaveConfirm] = useState<boolean>(false);
  const [inspectedSeatColor, setInspectedSeatColor] = useState<LudoColor | null>(null);
  const [opponentStats, setOpponentStats] = useState<Record<string, MatchRecordStats>>(() => {
    try {
      const saved = localStorage.getItem(OPPONENT_STATS_KEY);
      if (saved) return JSON.parse(saved) as Record<string, MatchRecordStats>;
    } catch {
      // ignore storage errors
    }
    return {};
  });
  const [matchResult, setMatchResult] = useState<{
    rankings: LudoSeat[];
    humanRank: number;
    prizeWon: number;
    reason: string;
  } | null>(null);
  const [pendingJoin, setPendingJoin] = useState<{
    contest: LudoContest;
    secondsLeft: number;
    entryId: string;
  } | null>(null);
  const [magicPickups, setMagicPickups] = useState<MagicPickup[]>([]);
  const [magicBarriers, setMagicBarriers] = useState<MagicBarrier[]>([]);
  const [magicInventory, setMagicInventory] = useState<MagicInventoryByColor>(
    createEmptyMagicInventory
  );
  const [magicDicePickerOpen, setMagicDicePickerOpen] = useState<boolean>(false);
  const [breakerTargetMode, setBreakerTargetMode] = useState<boolean>(false);

  // Refs for async safety (prevent stale closures or orphaned timers)
  const duelBot = useRef(createDuelBot());
  const matchGenRef = useRef<number>(0);
  const seatsRef = useRef<LudoSeat[]>(seats);
  const turnIndexRef = useRef<number>(turnIndex);
  const phaseRef = useRef<TurnPhase>(phase);
  const matchDeckRef = useRef(matchDeck);
  const isBonusSpinRef = useRef<boolean>(isBonusSpin);
  const activeContestRef = useRef<LudoContest>(activeContest);
  const pendingJoinRef = useRef(pendingJoin);
  const magicPickupsRef = useRef<MagicPickup[]>(magicPickups);
  const magicBarriersRef = useRef<MagicBarrier[]>(magicBarriers);
  const magicInventoryRef = useRef<MagicInventoryByColor>(magicInventory);
  const isVisibleRef = useRef(isVisible);
  isVisibleRef.current = isVisible;

  const committedRound = pendingJoin !== null || (view !== 'lobby' && phase !== 'finished');
  useEffect(() => {
    onRoundActiveChange(committedRound);
  }, [committedRound, onRoundActiveChange]);

  seatsRef.current = seats;
  turnIndexRef.current = turnIndex;
  phaseRef.current = phase;
  matchDeckRef.current = matchDeck;
  isBonusSpinRef.current = isBonusSpin;
  activeContestRef.current = activeContest;
  pendingJoinRef.current = pendingJoin;
  magicPickupsRef.current = magicPickups;
  magicBarriersRef.current = magicBarriers;
  magicInventoryRef.current = magicInventory;

  const flashBanner = useCallback((text: string, durationMs = 1700) => {
    setBannerText(text);
    const gen = matchGenRef.current;
    setTimeout(() => {
      if (matchGenRef.current === gen) {
        setBannerText((curr) => (curr === text ? null : curr));
      }
    }, durationMs);
  }, []);

  const finishMatch = useCallback(
    (finalSeats: LudoSeat[], reason: string) => {
      if (phaseRef.current === 'finished') return;
      phaseRef.current = 'finished';
      setPhase('finished');

      const ranked = [...finalSeats].sort((a, b) => {
        if (a.hasLeft !== b.hasLeft) return a.hasLeft ? 1 : -1;
        if (b.score !== a.score) return b.score - a.score;
        if (b.homesReached !== a.homesReached) return b.homesReached - a.homesReached;
        return b.cutsMade - a.cutsMade;
      });

      const humanRank = ranked.findIndex((s) => s.isHuman) + 1;
      const humanSeat = ranked[humanRank - 1];
      const contest = activeContestRef.current;
      let prizeWon = 0;

      if (humanSeat && !humanSeat.hasLeft && humanRank >= 1 && humanRank <= contest.payouts.length) {
        prizeWon = contest.payouts[humanRank - 1].amount;
      }

      if (prizeWon > 0) {
        if (isVisibleRef.current) soundFX.playWin();
        onAdjustBalance(
          prizeWon,
          `Ludo Ninja ${contest.tag} (Rank #${humanRank})`,
          0
        );
      } else {
        if (isVisibleRef.current) soundFX.playLoss();
      }

      const humanWon = humanRank === 1 || prizeWon > 0;
      onRecordMatchOutcome?.(humanWon);

      setOpponentStats((prev) => {
        const next = { ...prev };
        ranked.forEach((seat, idx) => {
          if (seat.isHuman) return;
          const won = idx === 0 && !seat.hasLeft;
          const curr = next[seat.name] || { total: 0, win: 0, lose: 0 };
          next[seat.name] = {
            total: curr.total + 1,
            win: curr.win + (won ? 1 : 0),
            lose: curr.lose + (won ? 0 : 1),
          };
        });
        try {
          localStorage.setItem(OPPONENT_STATS_KEY, JSON.stringify(next));
        } catch {
          // ignore storage errors
        }
        return next;
      });

      setMatchResult({
        rankings: ranked,
        humanRank,
        prizeWon,
        reason,
      });
    },
    [onAdjustBalance, onRecordMatchOutcome]
  );

  const findNextEligibleTurnIndex = useCallback(
    (currentSeats: LudoSeat[], fromIdx: number): number => {
      const n = currentSeats.length;
      for (let offset = 1; offset <= n; offset++) {
        const idx = (fromIdx + offset) % n;
        const s = currentSeats[idx];
        if (!s.hasLeft && s.movesUsed < TOTAL_MOVES) {
          return idx;
        }
      }
      return -1;
    },
    []
  );

  const advanceToNextTurn = useCallback(
    (currentSeats: LudoSeat[], stayOnCurrent: boolean, grantBonusSpin: boolean) => {
      const currIdx = turnIndexRef.current;
      const currSeat = currentSeats[currIdx];

      // Check if only 1 non-left player remains
      const activeSeats = currentSeats.filter((s) => !s.hasLeft);
      if (activeSeats.length <= 1) {
        finishMatch(
          currentSeats,
          activeSeats.length === 1
            ? `${activeSeats[0].name} wins (Opponents Left)`
            : 'Match Ended'
        );
        return;
      }

      // Check if someone got all 4 tokens Home
      const allHomeSeat = currentSeats.find(
        (s) => !s.hasLeft && s.tokens.every((t) => t.step >= HOME_STEP)
      );
      if (allHomeSeat) {
        finishMatch(currentSeats, `${allHomeSeat.name} brought all 4 tokens Home!`);
        return;
      }

      if (stayOnCurrent && currSeat && !currSeat.hasLeft) {
        if (grantBonusSpin || currSeat.movesUsed < TOTAL_MOVES) {
          setIsBonusSpin(grantBonusSpin);
          isBonusSpinRef.current = grantBonusSpin;
          setMagicDicePickerOpen(false);
          setBreakerTargetMode(false);
          setTimeLeft(TURN_SECONDS);
          setPhase('waiting_roll');
          phaseRef.current = 'waiting_roll';
          return;
        }
      }

      const nextIdx = findNextEligibleTurnIndex(currentSeats, currIdx);
      if (nextIdx === -1) {
        finishMatch(currentSeats, 'All 24 Moves Completed!');
        return;
      }

      setTurnIndex(nextIdx);
      turnIndexRef.current = nextIdx;
      setIsBonusSpin(false);
      isBonusSpinRef.current = false;
      setMagicDicePickerOpen(false);
      setBreakerTargetMode(false);
      setTimeLeft(TURN_SECONDS);
      setPhase('waiting_roll');
      phaseRef.current = 'waiting_roll';
    },
    [findNextEligibleTurnIndex, finishMatch]
  );

  /** Step-by-step animated pawn hop + capture check + Bonus Spin trigger */
  const executeTokenMove = useCallback(
    (color: LudoColor, tokenId: number, diceVal: number) => {
      if (phaseRef.current === 'animating' || phaseRef.current === 'finished') return;
      const gen = matchGenRef.current;
      setPhase('animating');
      phaseRef.current = 'animating';

      const wasBonusSpin = isBonusSpinRef.current;

      // Consume regular move from the 24-move deck if not a free bonus spin
      const baseSeats = seatsRef.current.map((s) => {
        if (s.color !== color) return s;
        return {
          ...s,
          movesUsed: wasBonusSpin ? s.movesUsed : Math.min(TOTAL_MOVES, s.movesUsed + 1),
        };
      });
      seatsRef.current = baseSeats;
      setSeats(baseSeats);

      let hopsDone = 0;
      let blockedByBarrier = false;

      const doHop = () => {
        if (matchGenRef.current !== gen) return;
        hopsDone += 1;
        if (isVisibleRef.current) soundFX.playLudo('step');

        let hoppedStep = 0;
        const updated = seatsRef.current.map((s) => {
          if (s.color !== color) return s;
          const nextTokens = s.tokens.map((t) => {
            if (t.id !== tokenId) return t;
            hoppedStep = Math.min(HOME_STEP, t.step + 1);
            return { ...t, step: hoppedStep };
          });
          return {
            ...s,
            tokens: nextTokens,
            score: calculateSeatScore(nextTokens),
          };
        });
        seatsRef.current = updated;
        setSeats(updated);

        // Magic Mode: Check if pawn hit an opponent's Breaker barrier on this step
        if (activeContestRef.current.isMagic) {
          const hopPerim = getPerimeterIndex(color, hoppedStep);
          if (hopPerim !== null) {
            const hitBarrier = magicBarriersRef.current.find(
              (b) => b.perimIndex === hopPerim && b.ownerColor !== color
            );
            if (hitBarrier) {
              blockedByBarrier = true;
              const nextBarriers = magicBarriersRef.current.filter((b) => b.id !== hitBarrier.id);
              magicBarriersRef.current = nextBarriers;
              setMagicBarriers(nextBarriers);
              if (isVisibleRef.current) soundFX.playLudo('capture');
              const ownerLabel = COLOR_THEME[hitBarrier.ownerColor].label.toUpperCase();
              flashBanner(`BLOCKED BY ${ownerLabel} BREAKER!`, 1800);
            }
          }
        }

        if (hopsDone < diceVal && !blockedByBarrier) {
          setTimeout(doHop, 125);
          return;
        }

        // Landed on final destination! Evaluate Home, Magic Pickups & Captures
        const mover = updated.find((s) => s.color === color);
        const movedToken = mover?.tokens.find((t) => t.id === tokenId);
        if (!mover || !movedToken) {
          advanceToNextTurn(updated, false, false);
          return;
        }

        let earnedBonusSpin = false;
        let finalSeats = updated;

        // 1. Check Home reached (+56 bonus points + Bonus Spin!)
        if (movedToken.step === HOME_STEP) {
          earnedBonusSpin = true;
          finalSeats = finalSeats.map((s) =>
            s.color === color ? { ...s, homesReached: s.homesReached + 1 } : s
          );
          flashBanner(`${mover.isHuman ? 'YOU' : mover.name} HOME! +56 · BONUS SPIN!`, 2000);
        }

        // Only the final tile counts. The home lane and Home have no perimeter index.
        const destPerim = getPerimeterIndex(color, movedToken.step);

        // Magic Mode: Collect Dice or Breaker pickup & relocate it to a new random tile
        if (activeContestRef.current.isMagic && destPerim !== null) {
          const hitPickup = magicPickupsRef.current.find((p) => p.perimIndex === destPerim);
          if (hitPickup) {
            const currentInv = magicInventoryRef.current[color];
            const nextCount = Math.min(MAX_MAGIC_CHARGES, currentInv[hitPickup.kind] + 1);
            const nextInvMap: MagicInventoryByColor = {
              ...magicInventoryRef.current,
              [color]: {
                ...currentInv,
                [hitPickup.kind]: nextCount,
              },
            };
            magicInventoryRef.current = nextInvMap;
            setMagicInventory(nextInvMap);

            const relocated = relocateMagicPickup(
              magicPickupsRef.current,
              hitPickup.id,
              magicBarriersRef.current
            );
            magicPickupsRef.current = relocated;
            setMagicPickups(relocated);

            if (isVisibleRef.current) soundFX.playCoin();
            const itemName = hitPickup.kind === 'dice' ? 'MAGIC DICE' : 'BREAKER';
            flashBanner(
              `${mover.isHuman ? 'YOU GOT' : `${mover.name} GOT`} ${itemName}!`,
              1700
            );
          }
        }

        if (destPerim === null || SAFE_PERIMETER_INDICES.has(destPerim)) {
          if (isVisibleRef.current) soundFX.playLudoLanding();
        } else {
          let cutCount = 0;
          let victimName = '';

          finalSeats = finalSeats.map((s) => {
            if (s.color === color || s.hasLeft) return s;
            let changed = false;
            const nextTokens = s.tokens.map((ot) => {
              if (ot.step <= 50 && getPerimeterIndex(s.color, ot.step) === destPerim) {
                changed = true;
                cutCount += 1;
                victimName = s.name;
                return { ...ot, step: 0 };
              }
              return ot;
            });
            if (!changed) return s;
            return {
              ...s,
              tokens: nextTokens,
              score: calculateSeatScore(nextTokens),
            };
          });

          if (cutCount > 0) {
            earnedBonusSpin = true;
            if (isVisibleRef.current) soundFX.playLudo('capture');
            finalSeats = finalSeats.map((s) =>
              s.color === color ? { ...s, cutsMade: s.cutsMade + cutCount } : s
            );
            const flashCoord = getTokenGridCoord(color, movedToken.step);
            if (flashCoord) {
              setCaptureFlash({ coord: flashCoord, id: Date.now() });
              setTimeout(() => {
                if (matchGenRef.current === gen) setCaptureFlash(null);
              }, 1100);
            }
            flashBanner(
              `${mover.isHuman ? 'GOTI CUT!' : `${mover.name} CUT ${victimName}!`} BONUS SPIN!`,
              2100
            );
          }
        }

        if (finalSeats.length === 2) duelBot.current.afterMove(finalSeats, movedToken, diceVal);
        seatsRef.current = finalSeats;
        setSeats(finalSeats);

        // Next turn decision after a short beat so player sees landing & capture
        setTimeout(() => {
          if (matchGenRef.current !== gen) return;
          if (earnedBonusSpin) {
            advanceToNextTurn(finalSeats, true, true);
          } else if (
            !blockedByBarrier &&
            diceVal === 6 &&
            !wasBonusSpin &&
            mover.movesUsed < TOTAL_MOVES
          ) {
            flashBanner(`${mover.isHuman ? 'ROLLED 6!' : `${mover.name} ROLLED 6!`} EXTRA TURN!`, 1200);
            advanceToNextTurn(finalSeats, true, false);
          } else {
            advanceToNextTurn(finalSeats, false, false);
          }
        }, 320);
      };

      setTimeout(doHop, 90);
    },
    [advanceToNextTurn, flashBanner]
  );

  /** Roll dice (draws exact next number from active seat’s 24-move deck, random 1..6 on Bonus Spin, or forcedRoll via Magic Dice) */
  const triggerRoll = useCallback((forcedRoll?: number) => {
    if (phaseRef.current !== 'waiting_roll') return;
    const activeSeat = seatsRef.current[turnIndexRef.current];
    if (!activeSeat || activeSeat.hasLeft) return;

    const gen = matchGenRef.current;
    if (isVisibleRef.current) soundFX.playLudo('roll');
    setMagicDicePickerOpen(false);
    setBreakerTargetMode(false);
    setPhase('rolling');
    phaseRef.current = 'rolling';

    const bonusRoll = isBonusSpinRef.current;
    const captureRoll = bonusRoll ? findTargetCaptureRoll(seatsRef.current, activeSeat.color) : null;
    const standardRoll = bonusRoll
      ? Math.floor(Math.random() * 6) + 1
      : dieForSeat(matchDeckRef.current, turnIndexRef.current, activeSeat.movesUsed);
    const diceVal =
      typeof forcedRoll === 'number' && forcedRoll >= 1 && forcedRoll <= 6
        ? forcedRoll
        : captureRoll !== null && Math.random() < CAPTURE_ASSIST_CHANCE
        ? captureRoll
        : standardRoll;

    setTimeout(() => {
      if (matchGenRef.current !== gen) return;
      setCurrentDice(diceVal);
      setLastDiceByColor((prev) => ({ ...prev, [activeSeat.color]: diceVal }));

      const legal = activeSeat.tokens.filter((t) => canTokenMove(t, diceVal));
      if (legal.length === 0) {
        if (isVisibleRef.current) soundFX.playLudo('skip');
        // No legal token can move by diceVal (e.g., needs exact roll to enter Home)
        const updated = seatsRef.current.map((s) =>
          s.color === activeSeat.color && !bonusRoll
            ? { ...s, movesUsed: Math.min(TOTAL_MOVES, s.movesUsed + 1) }
            : s
        );
        seatsRef.current = updated;
        setSeats(updated);
        flashBanner(`No legal move for ${diceVal}`, 1000);
        setTimeout(() => {
          if (matchGenRef.current === gen) {
            advanceToNextTurn(updated, false, false);
          }
        }, 700);
        return;
      }

      if (!activeSeat.isHuman) {
        // Computer AI chooses smartly after brief natural pause
        setPhase('choose_token');
        phaseRef.current = 'choose_token';
        setTimeout(() => {
          if (matchGenRef.current !== gen) return;
          const chosen = seatsRef.current.length === 2
            ? duelBot.current.choose(seatsRef.current, diceVal)
            : pickBestAiToken(seatsRef.current, activeSeat.color, diceVal);
          if (chosen) {
            executeTokenMove(activeSeat.color, chosen.id, diceVal);
          } else {
            advanceToNextTurn(seatsRef.current, false, false);
          }
        }, 420);
        return;
      }

      // Human turn: if all legal tokens sit at the exact same step, auto-move swiftly
      const distinctSteps = new Set(legal.map((t) => t.step));
      if (distinctSteps.size === 1) {
        setPhase('choose_token');
        phaseRef.current = 'choose_token';
        setTimeout(() => {
          if (matchGenRef.current !== gen) return;
          executeTokenMove(activeSeat.color, legal[0].id, diceVal);
        }, 280);
      } else {
        setPhase('choose_token');
        phaseRef.current = 'choose_token';
      }
    }, 360);
  }, [advanceToNextTurn, executeTokenMove, flashBanner]);

  /** Handle 30-second countdown hitting 0 -> Skip turn; at 3 skips -> Player Left */
  const handleTurnTimeout = useCallback(() => {
    const activeSeat = seatsRef.current[turnIndexRef.current];
    if (!activeSeat || activeSeat.hasLeft || phaseRef.current === 'finished') return;

    if (activeSeat.isHuman && isVisibleRef.current) soundFX.playLudoCountdown(0);
    const wasBonus = isBonusSpinRef.current;

    const updated = seatsRef.current.map((s) => {
      if (s.color !== activeSeat.color) return s;
      const nextSkips = s.skips + 1;
      return {
        ...s,
        skips: nextSkips,
        hasLeft: nextSkips >= MAX_SKIPS,
        movesUsed: wasBonus ? s.movesUsed : Math.min(TOTAL_MOVES, s.movesUsed + 1),
      };
    });
    seatsRef.current = updated;
    setSeats(updated);

    const updatedSeat = updated[turnIndexRef.current];
    if (updatedSeat.hasLeft) {
      flashBanner(`${updatedSeat.isHuman ? 'YOU' : updatedSeat.name} LEFT (3/3 Skips)!`, 2400);
      if (updatedSeat.isHuman) {
        finishMatch(updated, 'You Left the Match (3 Turns Skipped)');
        return;
      }
    } else {
      flashBanner(
        `${updatedSeat.isHuman ? 'Turn Skipped!' : `${updatedSeat.name} Skipped!`} (${updatedSeat.skips}/${MAX_SKIPS})`,
        1600
      );
    }

    advanceToNextTurn(updated, false, false);
  }, [advanceToNextTurn, finishMatch, flashBanner]);

  // 30-second live countdown interval during active turns
  useEffect(() => {
    if (view !== 'playing') return;
    if (phase !== 'waiting_roll' && phase !== 'choose_token') return;

    const timer = setInterval(() => {
      setTimeLeft(prev => Math.max(0, prev - 1));
    }, 1000);

    return () => clearInterval(timer);
  }, [view, phase, turnIndex, isBonusSpin]);

  const humanTurn = seats[turnIndex]?.isHuman && !seats[turnIndex]?.hasLeft;
  useEffect(() => {
    if (view !== 'playing' || (phase !== 'waiting_roll' && phase !== 'choose_token')) return;
    if (timeLeft === 0) handleTurnTimeout();
  }, [view, phase, timeLeft, handleTurnTimeout]);

  useEffect(() => {
    if (view !== 'playing' || (phase !== 'waiting_roll' && phase !== 'choose_token')) return;
    if (isVisible && humanTurn && timeLeft > 0 && timeLeft <= 4) {
      soundFX.playLudoCountdown(timeLeft);
      return () => soundFX.stopLudoCountdown();
    }
  }, [view, phase, humanTurn, timeLeft, isVisible]);

  useEffect(() => {
    if (isVisible && view === 'playing' && phase === 'waiting_roll' && humanTurn) {
      soundFX.playLudoTurn();
    }
  }, [view, phase, humanTurn, turnIndex, isVisible]);

  useEffect(() => () => soundFX.stopLudoTurn(), [view, isVisible]);

  // Computer auto-roll trigger (with Magic Mode AI power-ups)
  useEffect(() => {
    if (view !== 'playing' || phase !== 'waiting_roll') return;
    const activeSeat = seats[turnIndex];
    if (!activeSeat || activeSeat.isHuman || activeSeat.hasLeft) return;

    const gen = matchGenRef.current;
    const delay = 680 + Math.floor(Math.random() * 320);
    const t = setTimeout(() => {
      if (matchGenRef.current !== gen || phaseRef.current !== 'waiting_roll') return;

      if (activeContestRef.current.isMagic) {
        const botInv = magicInventoryRef.current[activeSeat.color];
        let usedBreaker = false;

        // AI Breaker usage: smash barrier ahead of own token, or block leading opponent
        if (botInv.breaker > 0) {
          let targetPerim: number | null = null;
          let smashingEnemyBarrier: MagicBarrier | undefined;

          for (const token of activeSeat.tokens) {
            if (token.step > 50) continue;
            for (let dist = 1; dist <= 6; dist += 1) {
              const aheadPerim = getPerimeterIndex(activeSeat.color, token.step + dist);
              if (aheadPerim === null) continue;
              const enemyB = magicBarriersRef.current.find(
                (b) => b.perimIndex === aheadPerim && b.ownerColor !== activeSeat.color
              );
              if (enemyB) {
                smashingEnemyBarrier = enemyB;
                break;
              }
            }
            if (smashingEnemyBarrier) break;
          }

          if (smashingEnemyBarrier) {
            const nextBarriers = magicBarriersRef.current.filter(
              (b) => b.id !== smashingEnemyBarrier!.id
            );
            magicBarriersRef.current = nextBarriers;
            setMagicBarriers(nextBarriers);
            usedBreaker = true;
            flashBanner(`${activeSeat.name} SMASHED A BREAKER!`, 1500);
          } else if (Math.random() < 0.5) {
            const opponents = seatsRef.current.filter(
              (s) => s.color !== activeSeat.color && !s.hasLeft
            );
            const candidates: number[] = [];
            for (const opp of opponents) {
              for (const ot of opp.tokens) {
                if (ot.step <= 47) {
                  for (const offset of [2, 3, 4]) {
                    const p = getPerimeterIndex(opp.color, ot.step + offset);
                    if (
                      p !== null &&
                      VALID_MAGIC_PERIM_INDICES.includes(p) &&
                      !magicBarriersRef.current.some((b) => b.perimIndex === p)
                    ) {
                      candidates.push(p);
                    }
                  }
                }
              }
            }
            if (candidates.length > 0) {
              targetPerim = candidates[Math.floor(Math.random() * candidates.length)];
              const newBarrier: MagicBarrier = {
                id: `mb-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                ownerColor: activeSeat.color,
                perimIndex: targetPerim,
              };
              const nextBarriers = [...magicBarriersRef.current, newBarrier];
              magicBarriersRef.current = nextBarriers;
              setMagicBarriers(nextBarriers);
              usedBreaker = true;
              flashBanner(`${activeSeat.name} PLACED BREAKER!`, 1500);
            }
          }

          if (usedBreaker) {
            const nextInv: MagicInventoryByColor = {
              ...magicInventoryRef.current,
              [activeSeat.color]: {
                ...botInv,
                breaker: Math.max(0, botInv.breaker - 1),
              },
            };
            magicInventoryRef.current = nextInv;
            setMagicInventory(nextInv);
          }
        }

        // AI Magic Dice usage: pick exact number to cut or reach Home
        const latestBotInv = magicInventoryRef.current[activeSeat.color];
        if (latestBotInv.dice > 0 && Math.random() < 0.7) {
          let chosenFace: number | null = null;
          for (const token of activeSeat.tokens) {
            const remToHome = HOME_STEP - token.step;
            if (remToHome >= 1 && remToHome <= 6) {
              chosenFace = remToHome;
              break;
            }
          }
          if (chosenFace === null) {
            chosenFace = findTargetCaptureRoll(seatsRef.current, activeSeat.color);
          }
          if (chosenFace !== null) {
            const nextInv: MagicInventoryByColor = {
              ...magicInventoryRef.current,
              [activeSeat.color]: {
                ...latestBotInv,
                dice: Math.max(0, latestBotInv.dice - 1),
              },
            };
            magicInventoryRef.current = nextInv;
            setMagicInventory(nextInv);
            flashBanner(`${activeSeat.name} USED MAGIC DICE (${chosenFace})!`, 1500);
            triggerRoll(chosenFace);
            return;
          }
        }
      }

      triggerRoll();
    }, delay);

    return () => clearTimeout(t);
  }, [view, phase, turnIndex, isBonusSpin, seats, triggerRoll, flashBanner]);

  // Initialize seats, 24-move deck, and board state for a contest
  const prepareMatchBoard = useCallback(
    (contest: LudoContest) => {
      matchGenRef.current += 1;
      duelBot.current = createDuelBot();
      const deck = createMatchDeck(contest.playerCount);
      const freshSeats = createInitialSeats(player.playerName, contest.playerCount);

      setActiveContest(contest);
      activeContestRef.current = contest;
      setMatchDeck(deck);
      matchDeckRef.current = deck;
      setSeats(freshSeats);
      seatsRef.current = freshSeats;
      setTurnIndex(0);
      turnIndexRef.current = 0;
      setCurrentDice(1);
      setLastDiceByColor({});
      setIsBonusSpin(false);
      isBonusSpinRef.current = false;
      setTimeLeft(TURN_SECONDS);
      setMatchResult(null);
      setCaptureFlash(null);
      setShowViewAll(false);
      setShowLeaveConfirm(false);
      setInspectedSeatColor(null);
      setMagicDicePickerOpen(false);
      setBreakerTargetMode(false);
      if (contest.isMagic) {
        const freshPickups = generateInitialMagicPickups(4, 4);
        const freshInv = createEmptyMagicInventory();
        magicPickupsRef.current = freshPickups;
        magicBarriersRef.current = [];
        magicInventoryRef.current = freshInv;
        setMagicPickups(freshPickups);
        setMagicBarriers([]);
        setMagicInventory(freshInv);
      } else {
        magicPickupsRef.current = [];
        magicBarriersRef.current = [];
        const emptyInv = createEmptyMagicInventory();
        magicInventoryRef.current = emptyInv;
        setMagicPickups([]);
        setMagicBarriers([]);
        setMagicInventory(emptyInv);
      }
      setPhase('waiting_roll');
      phaseRef.current = 'waiting_roll';
    },
    [player.playerName]
  );

  // Join contest: stay in lobby with "Joined" badge until last 5s, then match players & start at 0s
  const startContestMatch = useCallback(
    (contest: LudoContest, remainingSec = 15) => {
      if (pendingJoinRef.current) return;

      if (player.balance < contest.entry) {
        onOpenLobbyModal('add_cash');
        return;
      }

      soundFX.preloadLudoSounds();
      const entryId = `ludo-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      onAdjustBalance(-contest.entry, `Ludo Ninja ${contest.tag} Entry`, contest.entry, { entryId });

      const initialSec = Math.max(1, remainingSec);
      setPendingJoin({ contest, secondsLeft: initialSec, entryId });

      if (initialSec <= 5) {
        prepareMatchBoard(contest);
        setView('matchmaking');
      }
    },
    [player.balance, onAdjustBalance, onOpenLobbyModal, prepareMatchBoard]
  );

  // 1-second ticker while user has joined a contest and is waiting for timer -> 0
  const hasPendingJoin = pendingJoin !== null;
  useEffect(() => {
    if (!hasPendingJoin) return;
    const id = setInterval(() => {
      setPendingJoin((prev) => {
        if (!prev) return null;
        return { ...prev, secondsLeft: Math.max(0, prev.secondsLeft - 1) };
      });
    }, 1000);
    return () => clearInterval(id);
  }, [hasPendingJoin]);

  // Transition: <= 5s enters player-finding matchmaking screen; 0s starts the Ludo match
  useEffect(() => {
    if (!pendingJoin) return;
    const { contest, secondsLeft } = pendingJoin;

    if (secondsLeft > 0 && secondsLeft <= 5) {
      if (view === 'lobby') {
        prepareMatchBoard(contest);
        setView('matchmaking');
      }
      if (isVisibleRef.current) soundFX.playWheelTick();
      return;
    }

    if (secondsLeft === 0) {
      if (view === 'lobby') {
        prepareMatchBoard(contest);
      }
      setPendingJoin(null);
      setView('playing');
      // Bring the already joined match forward exactly when its countdown ends.
      if (!isVisibleRef.current) onRoundStart();
      flashBanner('24 Moves Ready · Your Turn!', 1800);
    }
  }, [pendingJoin, view, prepareMatchBoard, flashBanner, onRoundStart]);

  // Derived UI state
  const activeSeat = seats[turnIndex] || seats[0];
  const humanSeat = seats.find((s) => s.isHuman) || seats[0];
  const is4P = seats.length === 4;

  // Corner-matched docks: Yellow bottom-left, Red top-right (2P & 4P), Blue top-left (4P), Green bottom-right (4P)
  const rightDockSeat = is4P ? seats.find((s) => s.color === 'green') : undefined;
  const topLeftSeat = is4P ? seats.find((s) => s.color === 'blue') : undefined;
  const topRightSeat = seats.find((s) => s.color === 'red');

  const humanMovesLeft = Math.max(0, TOTAL_MOVES - humanSeat.movesUsed);
  const canHumanRoll =
    view === 'playing' &&
    phase === 'waiting_roll' &&
    activeSeat.isHuman &&
    !activeSeat.hasLeft;
  const canHumanPick =
    view === 'playing' &&
    phase === 'choose_token' &&
    activeSeat.isHuman &&
    !activeSeat.hasLeft;

  const isMagicMatch = Boolean(activeContest.isMagic);
  const humanMagicInv: MagicInventory = magicInventory[humanSeat.color] || { dice: 0, breaker: 0 };

  const selectableBarrierPerims = useMemo(() => {
    if (!isMagicMatch || !breakerTargetMode || !canHumanRoll) return null;
    const set = new Set<number>();
    const ownBarriers = new Set(
      magicBarriers.filter((b) => b.ownerColor === humanSeat.color).map((b) => b.perimIndex)
    );
    for (const idx of VALID_MAGIC_PERIM_INDICES) {
      if (!ownBarriers.has(idx)) set.add(idx);
    }
    for (const b of magicBarriers) {
      if (b.ownerColor !== humanSeat.color) set.add(b.perimIndex);
    }
    return set;
  }, [isMagicMatch, breakerTargetMode, canHumanRoll, magicBarriers, humanSeat.color]);

  const handleUseMagicDiceFace = useCallback(
    (face: number) => {
      if (!isMagicMatch || !canHumanRoll) return;
      const currInv = magicInventoryRef.current[humanSeat.color];
      if (!currInv || currInv.dice <= 0) return;

      const nextInv: MagicInventoryByColor = {
        ...magicInventoryRef.current,
        [humanSeat.color]: { ...currInv, dice: currInv.dice - 1 },
      };
      magicInventoryRef.current = nextInv;
      setMagicInventory(nextInv);
      setMagicDicePickerOpen(false);
      flashBanner(`MAGIC DICE: ${face}!`, 1400);
      triggerRoll(face);
    },
    [isMagicMatch, canHumanRoll, humanSeat.color, flashBanner, triggerRoll]
  );

  const handleSelectBarrierCell = useCallback(
    (perimIndex: number) => {
      if (!isMagicMatch || !breakerTargetMode || !canHumanRoll) return;
      const currInv = magicInventoryRef.current[humanSeat.color];
      if (!currInv || currInv.breaker <= 0) return;

      const enemyBarrier = magicBarriersRef.current.find(
        (b) => b.perimIndex === perimIndex && b.ownerColor !== humanSeat.color
      );

      let nextBarriers: MagicBarrier[];
      if (enemyBarrier) {
        nextBarriers = magicBarriersRef.current.filter((b) => b.id !== enemyBarrier.id);
        flashBanner('OPPONENT BREAKER SMASHED!', 1600);
      } else {
        if (magicBarriersRef.current.some((b) => b.perimIndex === perimIndex)) return;
        nextBarriers = [
          ...magicBarriersRef.current,
          {
            id: `mb-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            ownerColor: humanSeat.color,
            perimIndex,
          },
        ];
        flashBanner('BREAKER WALL PLACED!', 1600);
      }

      magicBarriersRef.current = nextBarriers;
      setMagicBarriers(nextBarriers);

      const nextInv: MagicInventoryByColor = {
        ...magicInventoryRef.current,
        [humanSeat.color]: { ...currInv, breaker: currInv.breaker - 1 },
      };
      magicInventoryRef.current = nextInv;
      setMagicInventory(nextInv);
      setBreakerTargetMode(false);
      soundFX.playCoin();
    },
    [isMagicMatch, breakerTargetMode, canHumanRoll, humanSeat.color, flashBanner]
  );

  const movableTokenKeys = useMemo(() => {
    const keys = new Set<string>();
    if (phase !== 'choose_token' || !activeSeat) return keys;
    for (const t of activeSeat.tokens) {
      if (canTokenMove(t, currentDice)) {
        keys.add(`${t.color}-${t.id}`);
      }
    }
    return keys;
  }, [phase, activeSeat, currentDice]);

  const myDeck = useMemo(() => matchDeck.map((_, i) => dieForSeat(matchDeck, 0, i)), [matchDeck]);
  const upcomingMoves = useMemo(() => {
    return myDeck.slice(humanSeat.movesUsed, humanSeat.movesUsed + 9);
  }, [myDeck, humanSeat.movesUsed]);

  // Count how many of each 1..6 remain for VIEW ALL modal
  const remainingByFace = useMemo(() => {
    const counts: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };
    for (let i = humanSeat.movesUsed; i < myDeck.length; i++) {
      counts[myDeck[i]] = (counts[myDeck[i]] || 0) + 1;
    }
    return counts;
  }, [myDeck, humanSeat.movesUsed]);

  // Live standings for current rank badge under MOVES LEFT
  const rankedSeats = useMemo(() => {
    return [...seats].sort((a, b) => {
      if (a.hasLeft !== b.hasLeft) return a.hasLeft ? 1 : -1;
      if (b.score !== a.score) return b.score - a.score;
      if (b.homesReached !== a.homesReached) return b.homesReached - a.homesReached;
      return b.cutsMade - a.cutsMade;
    });
  }, [seats]);

  const humanLiveRank = Math.max(1, rankedSeats.findIndex((s) => s.isHuman) + 1);
  const humanLivePrize =
    !humanSeat.hasLeft && humanLiveRank <= activeContest.payouts.length
      ? activeContest.payouts[humanLiveRank - 1]?.amount ?? 0
      : 0;

  // ---------- 1. LOBBY VIEW (Screenshot 1) ----------
  if (view === 'lobby') {
    return (
      <>
        <LudoLobbyView
          balance={player.balance}
          initialFilter={initialFilter}
          joinedContestId={pendingJoin?.contest.id ?? null}
          joinedSecondsLeft={pendingJoin?.secondsLeft ?? null}
          onBack={() => {
            if (pendingJoinRef.current) {
              onMinimize();
              return;
            }
            matchGenRef.current += 1;
            onExit();
          }}
          onJoinContest={startContestMatch}
          onOpenAddCash={() => onOpenLobbyModal('add_cash')}
          onOpenRefer={() => onOpenLobbyModal('refer')}
          onOpenRules={() => setShowRules(true)}
        />
        {showRules && <RulesModal onClose={() => setShowRules(false)} />}
      </>
    );
  }

  // ---------- 2. LAST 5 SECONDS PLAYER FINDING / MATCHMAKING OVERLAY ----------
  if (view === 'matchmaking') {
    const mmSec = pendingJoin?.secondsLeft ?? 0;
    const isSeatFound = (seatIdx: number) => {
      if (seatIdx === 0) return true;
      if (seats.length === 2) return mmSec <= 3;
      // 4P: seat 1 found at <=4s, seat 2 at <=3s, seat 3 at <=2s
      return mmSec <= Math.max(1, 5 - seatIdx);
    };

    return (
      <div className="ludo-start">
        <button
          type="button"
          aria-label="Back to main lobby; match stays joined"
          onClick={onMinimize}
          className="absolute left-3 top-3 z-10 rounded-full bg-white/15 p-2 text-white"
        ><ChevronLeft className="h-5 w-5" /></button>
        <div className={`ludo-stage${seats.length > 2 ? ' four' : ''}`}>
          <div className="ludo-art" role="img" aria-label="Ludo Ninja" />
          <div className="ludo-timer" role="timer">
            <Clock aria-hidden="true" />
            Starting in
            <strong>{mmSec}s</strong>
          </div>
          <div className="ludo-progress" aria-hidden="true">
            <div style={{ width: `${Math.min(100, (6 - mmSec) * 20)}%` }} />
          </div>
          <div className="ludo-seats">
            {seats.map((s, idx) => {
              const found = isSeatFound(idx);
              return (
                <div key={s.color} className="ludo-seat" data-found={found}>
                  <div className="ludo-face">
                    {!found ? <Search /> : s.avatarIndex < 2 ? (
                      <div className={s.avatarIndex === 0 ? 'witch' : 'couple'} />
                    ) : (
                      <CountdownAvatar avatarIndex={s.avatarIndex} isActive timeLeft={30}
                        hasLeft={false} color={s.color} size={48} />
                    )}
                  </div>
                  <b>{found ? (s.isHuman ? 'You' : s.name) : 'Searching...'}</b>
                  <span>
                    {found && <Check strokeWidth={3} />}
                    {found ? (s.isHuman ? 'Joined' : 'Matched') : 'Finding...'}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // ---------- 3. FULL ACTIVE LUDO NINJA BOARD (Exact match to reference photo & mobile-safe) ----------
  const movesLeftBadge = (
    <div className="flex flex-col items-center shrink-0">
      <div
        className={`relative z-10 -mb-2.5 px-4 py-0.5 rounded-full text-[15px] font-extrabold tabular-nums leading-tight shadow ${
          isBonusSpin
            ? 'bg-gradient-to-r from-amber-400 to-orange-500 text-[#451a03] animate-pulse'
            : 'bg-[#070c3d] text-white'
        }`}
      >
        {isBonusSpin ? 'BONUS!' : humanMovesLeft}
      </div>
      <div className="px-6 pt-3 pb-1 rounded-full bg-[#322d87]/75 text-[9.5px] font-semibold tracking-wider text-white/95 uppercase leading-[1.08] text-center shadow">
        {isBonusSpin ? (
          <>
            <div>FREE</div>
            <div>SPIN</div>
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
          humanLiveRank === 1
            ? 'bg-gradient-to-r from-[#1d318a] via-[#2641b0] to-[#1d318a] border-[#eab838] text-[#fde068]'
            : 'bg-[#101c61]/95 border-[#60a5fa]/55 text-indigo-100'
        }`}
      >
        <Trophy className="w-2.5 h-2.5 text-[#facc15] shrink-0" />
        <span className="uppercase tracking-wide tabular-nums">
          Rank #{humanLiveRank}
        </span>
        {humanLivePrize > 0 && (
          <span className="text-[#34f5a8] tabular-nums">₹{humanLivePrize}</span>
        )}
      </button>
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85">
      <div className="relative w-full sm:max-w-[420px] h-[100dvh] max-h-[100dvh] sm:h-[850px] sm:max-h-[94dvh] sm:rounded-[26px] sm:border-[3px] sm:border-indigo-400/35 bg-[radial-gradient(ellipse_at_50%_22%,#20108a_0%,#130d63_48%,#070a3b_100%)] text-white flex flex-col overflow-hidden shadow-[0_24px_70px_rgba(0,0,0,0.85)]">
        {/* Top Row: Back Button (left), Centered MOVES LEFT + Rank, Settings & Sound (right) */}
        <div className="relative h-[72px] shrink-0 flex items-start justify-between px-3.5 pt-2">
          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              if (phase === 'finished') {
                setView('lobby');
              } else {
                setShowLeaveConfirm(true);
              }
            }}
            aria-label="Leave match"
            className="w-[38px] h-[38px] rounded-full bg-[#4c4594]/45 hover:bg-[#5c53a8]/70 flex items-center justify-center text-white/90 active:scale-90 transition cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          {movesLeftBadge}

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
              onClick={() => {
                onToggleSound();
              }}
              aria-label="Toggle sound"
              className="w-[38px] h-[38px] rounded-full bg-[#4c4594]/45 hover:bg-[#5c53a8]/70 flex items-center justify-center text-white/90 active:scale-90 transition cursor-pointer"
            >
              {player.soundEnabled ? (
                <Volume2 className="w-[18px] h-[18px]" />
              ) : (
                <VolumeX className="w-[18px] h-[18px] text-white/80" />
              )}
            </button>
          </div>
        </div>

        {/* Upper HUD Row: Red (opponent) at top-right in 2P; Blue (top-left) & Red (top-right) in 4P */}
        {(topLeftSeat || topRightSeat) && (
          <div className="min-h-[86px] shrink-0 px-3.5 flex items-center justify-between gap-2">
            {topLeftSeat ? (
              <div className="flex items-start gap-2.5 shrink-0">
                <div className="flex flex-col items-center shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      soundFX.playClick();
                      setInspectedSeatColor(topLeftSeat.color);
                    }}
                    aria-label={`View ${topLeftSeat.name} profile`}
                    className="p-0 border-0 bg-transparent rounded-full cursor-pointer active:scale-95 transition-transform shrink-0"
                  >
                    <CountdownAvatar
                      avatarIndex={topLeftSeat.avatarIndex}
                      isActive={activeSeat.color === topLeftSeat.color}
                      timeLeft={timeLeft}
                      hasLeft={topLeftSeat.hasLeft}
                      color={topLeftSeat.color}
                      size={58}
                    />
                  </button>
                  <div className="mt-1 flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        soundFX.playClick();
                        setInspectedSeatColor(topLeftSeat.color);
                      }}
                      className="h-[22px] px-3 rounded-full bg-[#1a3aa6] hover:bg-[#2248c7] text-[11px] font-bold text-white max-w-[96px] truncate shadow-sm flex items-center justify-center cursor-pointer active:scale-95 transition"
                    >
                      {topLeftSeat.name}
                    </button>
                    {isMagicMatch && (
                      <SeatMagicPill inv={magicInventory[topLeftSeat.color]} />
                    )}
                  </div>
                </div>
                {activeSeat.color === topLeftSeat.color &&
                  !topLeftSeat.hasLeft &&
                  phase !== 'finished' && (
                    <div className="relative mt-[2px] h-[54px] box-border px-3.5 py-0.5 rounded-[14px] border-[2px] border-[#4282ff] bg-[#091454] shadow-[0_0_18px_rgba(66,130,255,0.65)] flex flex-col items-center justify-center gap-1 whitespace-nowrap">
                      <span className="absolute -left-[9px] top-1/2 -translate-y-1/2 w-0 h-0 border-y-[6px] border-y-transparent border-r-[8px] border-r-[#4282ff]" />
                      <span className="absolute -left-[6px] top-1/2 -translate-y-1/2 w-0 h-0 border-y-[4.5px] border-y-transparent border-r-[6px] border-r-[#091454]" />
                      <div className="flex items-center gap-1.5">
                        <DiceFace
                          value={lastDiceByColor[topLeftSeat.color] || 1}
                          rolling={phase === 'rolling' && activeSeat.color === topLeftSeat.color}
                          size={26}
                        />
                        <span className="font-black text-[22px] text-white tabular-nums leading-none">
                          {lastDiceByColor[topLeftSeat.color] || 1}
                        </span>
                      </div>
                      <div className="h-[14px] flex items-center justify-center">
                        <SkipDots skips={topLeftSeat.skips} />
                      </div>
                    </div>
                  )}
              </div>
            ) : (
              <div />
            )}

            {topRightSeat && (
              <div className="flex items-start gap-2.5 shrink-0">
                {activeSeat.color === topRightSeat.color &&
                  !topRightSeat.hasLeft &&
                  phase !== 'finished' && (
                    <div className="relative mt-[2px] h-[54px] box-border px-3.5 py-0.5 rounded-[14px] border-[2px] border-[#4282ff] bg-[#091454] shadow-[0_0_18px_rgba(66,130,255,0.65)] flex flex-col items-center justify-center gap-1 whitespace-nowrap">
                      <span className="absolute -right-[9px] top-1/2 -translate-y-1/2 w-0 h-0 border-y-[6px] border-y-transparent border-l-[8px] border-l-[#4282ff]" />
                      <span className="absolute -right-[6px] top-1/2 -translate-y-1/2 w-0 h-0 border-y-[4.5px] border-y-transparent border-l-[6px] border-l-[#091454]" />
                      <div className="flex items-center gap-1.5">
                        <DiceFace
                          value={lastDiceByColor[topRightSeat.color] || 1}
                          rolling={
                            phase === 'rolling' && activeSeat.color === topRightSeat.color
                          }
                          size={26}
                        />
                        <span className="font-black text-[22px] text-white tabular-nums leading-none">
                          {lastDiceByColor[topRightSeat.color] || 1}
                        </span>
                      </div>
                      <div className="h-[14px] flex items-center justify-center">
                        <SkipDots skips={topRightSeat.skips} />
                      </div>
                    </div>
                  )}
                <div className="flex flex-col items-center shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      soundFX.playClick();
                      setInspectedSeatColor(topRightSeat.color);
                    }}
                    aria-label={`View ${topRightSeat.name} profile`}
                    className="p-0 border-0 bg-transparent rounded-full cursor-pointer active:scale-95 transition-transform shrink-0"
                  >
                    <CountdownAvatar
                      avatarIndex={topRightSeat.avatarIndex}
                      isActive={activeSeat.color === topRightSeat.color}
                      timeLeft={timeLeft}
                      hasLeft={topRightSeat.hasLeft}
                      color={topRightSeat.color}
                      size={58}
                    />
                  </button>
                  <div className="mt-1 flex items-center gap-1">
                    {isMagicMatch && (
                      <SeatMagicPill inv={magicInventory[topRightSeat.color]} />
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        soundFX.playClick();
                        setInspectedSeatColor(topRightSeat.color);
                      }}
                      className="h-[22px] px-3 rounded-full bg-[#1a3aa6] hover:bg-[#2248c7] text-[11px] font-bold text-white max-w-[96px] truncate shadow-sm flex items-center justify-center cursor-pointer active:scale-95 transition"
                    >
                      {topRightSeat.name}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Live Action / Bonus Spin Banner & 15x15 Board (container-sized flex-1 middle slot) */}
        <div className="relative px-2 py-1 flex-1 flex items-center justify-center min-h-0 w-full [container-type:size]">
          {breakerTargetMode && (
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

          {!breakerTargetMode && bannerText && (
            <div className="pointer-events-none absolute top-1 left-1/2 -translate-x-1/2 z-40 px-4 py-1.5 rounded-full bg-gradient-to-r from-[#f59e0b] via-[#fbbf24] to-[#f59e0b] border-2 border-white text-[#451a03] text-[11px] font-black uppercase tracking-wide shadow-[0_6px_20px_rgba(0,0,0,0.6)] whitespace-nowrap flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              <span>{bannerText}</span>
            </div>
          )}

          {/* Magic Dice 1..6 Picker Popover */}
          {isMagicMatch && magicDicePickerOpen && canHumanRoll && (
            <div className="absolute bottom-2 left-3 z-40 rounded-2xl bg-[#0b1348]/95 border-2 border-amber-300 px-3 py-2 shadow-[0_10px_30px_rgba(0,0,0,0.8)] flex flex-col gap-1.5">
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
                {[1, 2, 3, 4, 5, 6].map((face) => (
                  <button
                    key={face}
                    type="button"
                    onClick={() => handleUseMagicDiceFace(face)}
                    className="p-0.5 rounded-lg bg-white/10 hover:bg-amber-400/30 border border-white/25 active:scale-90 transition cursor-pointer"
                    aria-label={`Use Magic Dice ${face}`}
                  >
                    <DiceFace value={face} size={30} />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* 15 x 15 Ludo Board */}
          <LudoBoard
            seats={seats}
            activeColor={activeSeat.color}
            movableTokenKeys={movableTokenKeys}
            canHumanPick={canHumanPick}
            onSelectToken={(color, tokenId) => {
              if (canHumanPick && color === humanSeat.color) {
                executeTokenMove(color, tokenId, currentDice);
              }
            }}
            captureFlash={captureFlash}
            highlightDestCoord={null}
            magicPickups={isMagicMatch ? magicPickups : undefined}
            magicBarriers={isMagicMatch ? magicBarriers : undefined}
            selectableBarrierPerims={selectableBarrierPerims}
            onSelectBarrierCell={handleSelectBarrierCell}
          />
        </div>

        {/* Lower Player Controls Dock: Fixed height so turn transitions never shift board */}
        <div className={`${isMagicMatch ? 'h-[98px]' : 'h-[90px]'} shrink-0 px-3.5 pt-1 pb-0.5 flex flex-col justify-between`}>
          <div className="h-[58px] flex items-center justify-between gap-2">
            {/* LEFT: Human Player Avatar + Speech-Bubble Dice Callout (ONLY when it is Human's turn) */}
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  soundFX.playClick();
                  setInspectedSeatColor(humanSeat.color);
                }}
                aria-label="View your profile stats"
                className="p-0 border-0 bg-transparent rounded-full cursor-pointer active:scale-95 transition-transform shrink-0"
              >
                <CountdownAvatar
                  avatarIndex={humanSeat.avatarIndex}
                  isActive={activeSeat.color === humanSeat.color}
                  timeLeft={timeLeft}
                  hasLeft={humanSeat.hasLeft}
                  color={humanSeat.color}
                  size={58}
                />
              </button>

              {activeSeat.color === humanSeat.color &&
                !humanSeat.hasLeft &&
                phase !== 'finished' && (
                  <button
                    type="button"
                    disabled={!canHumanRoll}
                    onClick={() => triggerRoll()}
                    aria-label="Tap to roll dice"
                    className={`relative h-[54px] min-w-[92px] box-border px-3.5 py-0.5 rounded-[14px] border-[2px] flex flex-col items-center justify-center gap-1 transition-colors ${
                      canHumanRoll
                        ? isBonusSpin
                          ? 'bg-[#1a165e] border-amber-300 ring-2 ring-amber-300/75 shadow-[0_0_18px_rgba(251,191,36,0.85)] cursor-pointer active:scale-95 animate-pulse'
                          : 'bg-[#091454] border-[#4282ff] shadow-[0_0_18px_rgba(66,130,255,0.65)] cursor-pointer active:scale-95'
                        : canHumanPick
                        ? 'bg-[#0e1c6b] border-lime-400 shadow-[0_0_14px_rgba(163,230,53,0.65)]'
                        : 'bg-[#0a144d]/95 border-[#3664d4]/85'
                    }`}
                  >
                    <span
                      className={`absolute -left-[9px] top-1/2 -translate-y-1/2 w-0 h-0 border-y-[6px] border-y-transparent border-r-[8px] ${
                        canHumanRoll && isBonusSpin
                          ? 'border-r-amber-300'
                          : canHumanPick
                          ? 'border-r-lime-400'
                          : 'border-r-[#4282ff]'
                      }`}
                    />
                    <span className="absolute -left-[6px] top-1/2 -translate-y-1/2 w-0 h-0 border-y-[4.5px] border-y-transparent border-r-[6px] border-r-[#091454]" />

                    <div className="flex items-center gap-2">
                      <DiceFace
                        value={lastDiceByColor.yellow || currentDice}
                        rolling={phase === 'rolling' && activeSeat.isHuman}
                        size={26}
                      />
                      <span className="font-black text-[22px] text-white tabular-nums leading-none">
                        {lastDiceByColor.yellow || currentDice}
                      </span>
                    </div>

                    <div className="h-[14px] flex items-center justify-center">
                      {canHumanPick ? (
                        <span className="px-2 py-[1.5px] rounded-full bg-lime-400/20 text-[9.5px] font-black leading-none tracking-wider text-lime-300 uppercase whitespace-nowrap">
                          TAP GOTI
                        </span>
                      ) : (
                        <SkipDots skips={humanSeat.skips} />
                      )}
                    </div>
                  </button>
                )}
            </div>

            {/* RIGHT (4P only): Green Opponent Speech-Bubble + Avatar */}
            {rightDockSeat && (
              <div className="flex items-center gap-2.5">
                {activeSeat.color === rightDockSeat.color &&
                  !rightDockSeat.hasLeft &&
                  phase !== 'finished' && (
                    <div className="relative h-[54px] min-w-[92px] box-border px-3.5 py-0.5 rounded-[14px] border-[2px] border-[#4282ff] bg-[#091454] shadow-[0_0_18px_rgba(66,130,255,0.65)] flex flex-col items-center justify-center gap-1">
                      <span className="absolute -right-[9px] top-1/2 -translate-y-1/2 w-0 h-0 border-y-[6px] border-y-transparent border-l-[8px] border-l-[#4282ff]" />
                      <span className="absolute -right-[6px] top-1/2 -translate-y-1/2 w-0 h-0 border-y-[4.5px] border-y-transparent border-l-[6px] border-l-[#091454]" />
                      <div className="flex items-center gap-2">
                        <DiceFace
                          value={lastDiceByColor[rightDockSeat.color] || 1}
                          rolling={phase === 'rolling' && activeSeat.color === rightDockSeat.color}
                          size={26}
                        />
                        <span className="font-black text-[22px] text-white tabular-nums leading-none">
                          {lastDiceByColor[rightDockSeat.color] || 1}
                        </span>
                      </div>
                      <div className="h-[14px] flex items-center justify-center">
                        <SkipDots skips={rightDockSeat.skips} />
                      </div>
                    </div>
                  )}

                <button
                  type="button"
                  onClick={() => {
                    soundFX.playClick();
                    setInspectedSeatColor(rightDockSeat.color);
                  }}
                  aria-label={`View ${rightDockSeat.name} profile`}
                  className="p-0 border-0 bg-transparent rounded-full cursor-pointer active:scale-95 transition-transform shrink-0"
                >
                  <CountdownAvatar
                    avatarIndex={rightDockSeat.avatarIndex}
                    isActive={activeSeat.color === rightDockSeat.color}
                    timeLeft={timeLeft}
                    hasLeft={rightDockSeat.hasLeft}
                    color={rightDockSeat.color}
                    size={58}
                  />
                </button>
              </div>
            )}
          </div>

          {/* Player Name, (?) & Magic Power-Ups Row */}
          <div className={`${isMagicMatch ? 'h-[32px]' : 'h-[24px]'} flex items-center justify-between gap-1.5`}>
            <div className="flex items-center gap-1.5 min-w-0">
              <button
                type="button"
                onClick={() => {
                  soundFX.playClick();
                  setInspectedSeatColor(humanSeat.color);
                }}
                className={`h-[22px] ${isMagicMatch ? 'px-2.5 max-w-[88px] text-[11px]' : 'px-4 max-w-[128px] text-[12px]'} rounded-full bg-[#1a3aa6] hover:bg-[#2248c7] font-bold text-white truncate shadow-sm flex items-center justify-center cursor-pointer active:scale-95 transition`}
              >
                {humanSeat.name}
              </button>
              <button
                type="button"
                onClick={() => {
                  soundFX.playClick();
                  setShowRules(true);
                }}
                aria-label="Rules"
                className="w-[22px] h-[22px] shrink-0 rounded-full border-[1.5px] border-[#4e80ff] bg-[#0e1f6b] flex items-center justify-center text-[#93c5fd] text-[11.5px] font-extrabold cursor-pointer active:scale-90 transition"
              >
                ?
              </button>

              {isMagicMatch && (
                <div className="flex items-center gap-1.5 rounded-full bg-[#09144a]/90 border border-indigo-400/45 px-1.5 py-0.5 shadow">
                  <button
                    type="button"
                    disabled={!canHumanRoll || humanMagicInv.dice <= 0}
                    onClick={() => {
                      soundFX.playClick();
                      setBreakerTargetMode(false);
                      setMagicDicePickerOpen((o) => !o);
                    }}
                    aria-label={`Use Magic Dice (${humanMagicInv.dice} available)`}
                    title="Magic Dice: Choose 1-6 on your turn"
                    className={`relative w-[27px] h-[27px] rounded-full flex items-center justify-center border transition ${
                      canHumanRoll && humanMagicInv.dice > 0
                        ? magicDicePickerOpen
                          ? 'bg-amber-400/35 border-amber-300 ring-2 ring-amber-300 cursor-pointer active:scale-90'
                          : 'bg-[#1a2b7a] border-amber-300 shadow-[0_0_8px_rgba(251,191,36,0.65)] cursor-pointer active:scale-90'
                        : 'bg-[#10184a]/80 border-slate-500/40 opacity-50 cursor-default'
                    }`}
                  >
                    <MagicDiceIcon className="w-[18px] h-[18px]" />
                    <span
                      className={`absolute -bottom-1 -right-1 min-w-[13px] h-[13px] px-0.5 rounded-full text-[8.5px] font-black flex items-center justify-center leading-none border ${
                        humanMagicInv.dice > 0
                          ? 'bg-amber-400 text-amber-950 border-white'
                          : 'bg-slate-800 text-slate-300 border-slate-500'
                      }`}
                    >
                      {humanMagicInv.dice}
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={!canHumanRoll || humanMagicInv.breaker <= 0}
                    onClick={() => {
                      soundFX.playClick();
                      setMagicDicePickerOpen(false);
                      setBreakerTargetMode((b) => !b);
                    }}
                    aria-label={`Use Breaker (${humanMagicInv.breaker} available)`}
                    title="Breaker: Place a wall or break an opponent's wall"
                    className={`relative w-[27px] h-[27px] rounded-full flex items-center justify-center border transition ${
                      canHumanRoll && humanMagicInv.breaker > 0
                        ? breakerTargetMode
                          ? 'bg-purple-500/45 border-amber-300 ring-2 ring-amber-300 cursor-pointer active:scale-90'
                          : 'bg-[#1a2b7a] border-purple-300 shadow-[0_0_8px_rgba(192,132,252,0.65)] cursor-pointer active:scale-90'
                        : 'bg-[#10184a]/80 border-slate-500/40 opacity-50 cursor-default'
                    }`}
                  >
                    <MagicBreakerIcon className="w-[18px] h-[18px]" />
                    <span
                      className={`absolute -bottom-1 -right-1 min-w-[13px] h-[13px] px-0.5 rounded-full text-[8.5px] font-black flex items-center justify-center leading-none border ${
                        humanMagicInv.breaker > 0
                          ? 'bg-amber-400 text-amber-950 border-white'
                          : 'bg-slate-800 text-slate-300 border-slate-500'
                      }`}
                    >
                      {humanMagicInv.breaker}
                    </span>
                  </button>
                </div>
              )}
            </div>

            {rightDockSeat && (
              <div className="flex items-center gap-1 shrink-0">
                {isMagicMatch && <SeatMagicPill inv={magicInventory[rightDockSeat.color]} />}
                <button
                  type="button"
                  onClick={() => {
                    soundFX.playClick();
                    setInspectedSeatColor(rightDockSeat.color);
                  }}
                  className={`h-[22px] ${isMagicMatch ? 'px-2.5 max-w-[82px] text-[11px]' : 'px-4 max-w-[128px] text-[12px]'} rounded-full bg-[#1a3aa6] hover:bg-[#2248c7] font-bold text-white truncate shadow-sm flex items-center justify-center cursor-pointer active:scale-95 transition`}
                >
                  {rightDockSeat.name}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Bottom 24-Step Sequence Strip + VIEW ALL Button */}
        <div className="shrink-0 px-3 pb-3 pt-1">
          <div className="h-[52px] w-full relative flex items-center justify-between bg-gradient-to-b from-[#132982] to-[#09154a] rounded-full pl-2.5 pr-2 py-1.5 shadow-[0_6px_22px_rgba(12,35,120,0.65)]">
            <div className="flex items-center justify-between gap-1 overflow-hidden rounded-full bg-[#050b33]/95 px-2 py-1.5 flex-1 mr-2">
              {upcomingMoves.length > 0 ? (
                upcomingMoves.map((num, idx) => (
                  <span
                    key={`${humanSeat.movesUsed + idx}-${num}`}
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
                  All 24 moves used!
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
        </div>

        {/* TOP RANK WINNING AMOUNTS MODAL */}
        {showTopRank && (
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
                      Prize Pool ₹{activeContest.prizePool}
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
                {Array.from({ length: activeContest.playerCount === 4 ? 4 : 2 }).map((_, idx) => {
                  const rankNum = idx + 1;
                  const payoutAmt = activeContest.payouts[idx]?.amount ?? 0;
                  const isFirst = rankNum === 1;
                  return (
                    <div
                      key={rankNum}
                      className={`flex items-center justify-between rounded-xl px-3.5 py-2.5 border ${
                        isFirst
                          ? 'bg-gradient-to-r from-amber-500/25 to-yellow-500/10 border-amber-300/75 shadow-[0_0_12px_rgba(251,191,36,0.25)]'
                          : 'bg-[#0b1342]/80 border-indigo-300/30'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <span
                          className={`w-7 h-7 rounded-full flex items-center justify-center text-sm font-black tabular-nums ${
                            isFirst
                              ? 'bg-amber-400 text-[#3b1c00]'
                              : rankNum === 2
                              ? 'bg-slate-200 text-slate-900'
                              : 'bg-indigo-700 text-white'
                          }`}
                        >
                          {rankNum}.
                        </span>
                        <span className="text-xs font-extrabold text-white">
                          Rank {rankNum}
                        </span>
                        {rankNum === humanLiveRank && (
                          <span className="px-1.5 py-0.5 rounded bg-emerald-500/25 border border-emerald-400/50 text-[9px] font-black text-emerald-200 uppercase">
                            You
                          </span>
                        )}
                      </div>
                      <span
                        className={`text-sm font-black tabular-nums ${
                          payoutAmt > 0 ? 'text-emerald-300' : 'text-slate-400'
                        }`}
                      >
                        ₹{payoutAmt}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* VIEW ALL 24 MOVES MODAL */}
        {showViewAll && (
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
                    {MATCH_DICE_RULES}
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

              {/* Remaining count per face 1..6 */}
              <div className="grid grid-cols-6 gap-1.5 mb-3 p-2 rounded-xl bg-black/30 border border-indigo-400/25">
                {[1, 2, 3, 4, 5, 6].map((face) => (
                  <div key={face} className="flex flex-col items-center">
                    <span className="w-6 h-6 rounded-md bg-white text-slate-900 font-black text-xs flex items-center justify-center">
                      {face}
                    </span>
                    <span className="mt-1 text-[10px] font-bold text-amber-300 tabular-nums">
                      ×{remainingByFace[face]}
                    </span>
                  </div>
                ))}
              </div>

              {/* Full 24-move grid */}
              <div className="grid grid-cols-6 gap-2">
                {myDeck.map((val, idx) => {
                  const used = idx < humanSeat.movesUsed;
                  const isNext = idx === humanSeat.movesUsed;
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

        {/* RULES MODAL */}
        {showRules && <RulesModal onClose={() => setShowRules(false)} />}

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
                Your entry stays joined and the match continues. Return before your turn expires; normal turn timeout rules still apply.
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
                    onMinimize();
                  }}
                  className="py-2 rounded-xl bg-gradient-to-b from-rose-500 to-red-700 border border-rose-300 text-xs font-extrabold text-white cursor-pointer"
                >
                  Back to Lobby
                </button>
              </div>
            </div>
          </div>
        )}

        {/* PLAYER PROFILE MODAL (Total / Win / Lose) */}
        {inspectedSeatColor &&
          (() => {
            const seat = seats.find((s) => s.color === inspectedSeatColor);
            if (!seat) return null;
            const stats: MatchRecordStats = seat.isHuman
              ? {
                  total: player.totalMatches || 0,
                  win: player.totalWins || 0,
                  lose: player.totalLosses || 0,
                }
              : opponentStats[seat.name] || { total: 0, win: 0, lose: 0 };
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

                  {/* Avatar & Name */}
                  <div className="flex items-center gap-3 pb-3 border-b border-indigo-400/25">
                    <CountdownAvatar
                      avatarIndex={seat.avatarIndex}
                      isActive={false}
                      timeLeft={TURN_SECONDS}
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

                  {/* Total / Win / Lose Cards */}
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

                  {/* Win Rate Bar */}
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

        {/* MATCH RESULT / VICTORY SCREEN */}
        {matchResult && (
          <MatchResultScreen
            didWin={matchResult.humanRank === 1 || matchResult.prizeWon > 0}
            prizeWon={matchResult.prizeWon}
            rankings={matchResult.rankings.map((s, idx) => ({
              id: s.color,
              name: s.name,
              isHuman: s.isHuman,
              score: s.score,
              avatarIndex: s.avatarIndex,
              avatarUrl: s.isHuman ? player.avatarUrl : undefined,
              payout:
                !s.hasLeft && idx < activeContest.payouts.length
                  ? activeContest.payouts[idx].amount
                  : 0,
              hasLeft: s.hasLeft,
            }))}
            onGoToLobby={() => {
              soundFX.playClick();
              setMatchResult(null);
              setView('lobby');
            }}
          />
        )}
      </div>
    </div>
  );
};

const SeatMagicPill: React.FC<{ inv?: MagicInventory }> = ({ inv = { dice: 0, breaker: 0 } }) => (
  <div className="flex items-center gap-1 rounded-full bg-[#09144a]/85 border border-indigo-300/35 px-1.5 py-0.5 shadow-sm shrink-0">
    <div className="relative w-[19px] h-[19px] rounded-full bg-[#152266] border border-white/25 flex items-center justify-center">
      <MagicDiceIcon className="w-[13px] h-[13px]" />
      {inv.dice > 0 && (
        <span className="absolute -bottom-1 -right-1 min-w-[11px] h-[11px] px-0.5 rounded-full bg-amber-400 text-amber-950 text-[7.5px] font-black flex items-center justify-center leading-none">
          {inv.dice}
        </span>
      )}
    </div>
    <div className="relative w-[19px] h-[19px] rounded-full bg-[#152266] border border-white/25 flex items-center justify-center">
      <MagicBreakerIcon className="w-[13px] h-[13px]" />
      {inv.breaker > 0 && (
        <span className="absolute -bottom-1 -right-1 min-w-[11px] h-[11px] px-0.5 rounded-full bg-amber-400 text-amber-950 text-[7.5px] font-black flex items-center justify-center leading-none">
          {inv.breaker}
        </span>
      )}
    </div>
  </div>
);

const RulesModal: React.FC<{ onClose: () => void }> = ({ onClose }) => (
  <div
    className="fixed inset-0 z-[60] bg-black/75 backdrop-blur-[2px] flex items-center justify-center p-4"
    onClick={onClose}
  >
    <div
      className="w-full max-w-[356px] rounded-2xl bg-gradient-to-b from-[#1a2980] to-[#0f174a] border-2 border-amber-300/60 p-4 text-white shadow-2xl"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between mb-2.5">
        <h3 className="font-arcade text-xl text-amber-300">Ludo Ninja Rules</h3>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close rules"
          className="w-7 h-7 rounded-full bg-white/15 flex items-center justify-center cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
      <ul className="space-y-2 text-xs text-indigo-100 leading-relaxed">
        <li>
          <strong className="text-amber-300">24 Regular Moves:</strong> Every match has a new sequence. {MATCH_DICE_RULES} Tap <strong>VIEW ALL</strong> to inspect upcoming numbers.
        </li>
        <li>
          <strong className="text-amber-300">Open Tokens &amp; Scoring:</strong> All 4 tokens start
          open on your start square. Every tile walked = <strong>+1 pt</strong>. Reaching Home ={' '}
          <strong>+56 bonus pts</strong> + <strong>Bonus Spin</strong>!
        </li>
        <li>
          <strong className="text-amber-300">Goti Cut = Bonus Spin:</strong> Landing on an opponent
          token outside Safe ★/Start tiles sends it back to start, deducts its points from their
          score, and awards you a free <strong>Bonus Spin</strong>!
        </li>
        <li>
          <strong className="text-purple-300">Magic Mode (Dice &amp; Breaker):</strong> Land on{' '}
          <strong>Dice</strong> or <strong>Breaker</strong> map tiles (which shift to new positions every pickup &amp; every match). Use <strong>Dice</strong> to pick any roll 1–6, or <strong>Breaker</strong> to place a barrier or smash an opponent&apos;s barrier!
        </li>
        <li>
          <strong className="text-amber-300">30s Countdown &amp; 3 Skips:</strong> Each turn has a{' '}
          <strong>30-second</strong> timer. Missing 3 turns marks the player as{' '}
          <strong>LEFT</strong>!
        </li>
      </ul>
      <button
        type="button"
        onClick={onClose}
        className="mt-4 w-full py-2.5 rounded-xl bg-gradient-to-b from-[#fde047] to-[#f59e0b] text-[#451a03] font-black text-xs uppercase cursor-pointer"
      >
        Got It
      </button>
    </div>
  </div>
);
