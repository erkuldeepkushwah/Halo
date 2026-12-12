import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronLeft,
  Clock,
  RotateCcw,
  Search,
  Settings,
  Sparkles,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { ModalType, PlayerState } from '../../../types/app';
import { soundFX } from '../../../utils/sound';
import { LudoBoard } from './LudoBoard';
import { LudoLobbyView } from './LudoLobbyView';
import { CountdownAvatar, DiceFace, LudoGoldLogo, SkipDots } from './LudoPieces';
import {
  BOT_NAMES,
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
  generateShared24Deck,
  getPerimeterIndex,
  getTokenGridCoord,
} from './ludoTypes';

interface LudoNinjaRoomProps {
  player: PlayerState;
  initialMode: 'ludo-2p' | 'ludo-4p' | 'ludo-2v2';
  onExit: () => void;
  onAdjustBalance: (delta: number, label: string, wagered: number) => void;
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
  const otherBots = BOT_NAMES.filter((n) => n !== 'Neha').sort(() => Math.random() - 0.5);
  const tableHandle = playerName === 'Player_44068..' ? 'User_9197xxx' : playerName;
  const makeTokens = (color: LudoColor): LudoToken[] =>
    [0, 1, 2, 3].map((id) => ({ id, color, step: 0 }));

  if (playerCount === 2) {
    // 2 Players: Human (Yellow, Bottom-Left) vs Neha (Red, Bottom-Right dock)
    return [
      {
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
      },
      {
        color: 'red',
        name: 'Neha',
        avatarIndex: 1,
        isHuman: false,
        moverLabel: 'Second Mover',
        tokens: makeTokens('red'),
        score: 0,
        movesUsed: 0,
        skips: 0,
        hasLeft: false,
        cutsMade: 0,
        homesReached: 0,
      },
    ];
  }

  // 4 Players: Clockwise Yellow -> Blue -> Red -> Green (Neha on Bottom-Right Green)
  return [
    {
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
    },
    {
      color: 'blue',
      name: otherBots[0],
      avatarIndex: 2,
      isHuman: false,
      moverLabel: 'Second Mover',
      tokens: makeTokens('blue'),
      score: 0,
      movesUsed: 0,
      skips: 0,
      hasLeft: false,
      cutsMade: 0,
      homesReached: 0,
    },
    {
      color: 'red',
      name: otherBots[1],
      avatarIndex: 3,
      isHuman: false,
      moverLabel: 'Third Mover',
      tokens: makeTokens('red'),
      score: 0,
      movesUsed: 0,
      skips: 0,
      hasLeft: false,
      cutsMade: 0,
      homesReached: 0,
    },
    {
      color: 'green',
      name: 'Neha',
      avatarIndex: 1,
      isHuman: false,
      moverLabel: 'Fourth Mover',
      tokens: makeTokens('green'),
      score: 0,
      movesUsed: 0,
      skips: 0,
      hasLeft: false,
      cutsMade: 0,
      homesReached: 0,
    },
  ];
}

export const LudoNinjaRoom: React.FC<LudoNinjaRoomProps> = ({
  player,
  initialMode,
  onExit,
  onAdjustBalance,
  onRecordMatchOutcome,
  onOpenLobbyModal,
  onToggleSound,
}) => {
  const initialFilter: ContestFilter =
    initialMode === 'ludo-2p' ? '1v1' : initialMode === 'ludo-4p' ? '2winners' : 'all';

  const [view, setView] = useState<RoomView>('lobby');
  const [activeContest, setActiveContest] = useState<LudoContest>(LUDO_CONTESTS[0]);
  const [sharedDeck, setSharedDeck] = useState<number[]>(() => generateShared24Deck());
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
  } | null>(null);

  // Refs for async safety (prevent stale closures or orphaned timers)
  const matchGenRef = useRef<number>(0);
  const seatsRef = useRef<LudoSeat[]>(seats);
  const turnIndexRef = useRef<number>(turnIndex);
  const phaseRef = useRef<TurnPhase>(phase);
  const sharedDeckRef = useRef<number[]>(sharedDeck);
  const isBonusSpinRef = useRef<boolean>(isBonusSpin);
  const activeContestRef = useRef<LudoContest>(activeContest);
  const pendingJoinRef = useRef(pendingJoin);

  seatsRef.current = seats;
  turnIndexRef.current = turnIndex;
  phaseRef.current = phase;
  sharedDeckRef.current = sharedDeck;
  isBonusSpinRef.current = isBonusSpin;
  activeContestRef.current = activeContest;
  pendingJoinRef.current = pendingJoin;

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
        soundFX.playWin();
        onAdjustBalance(
          prizeWon,
          `Ludo Ninja ${contest.tag} (Rank #${humanRank})`,
          0
        );
      } else {
        soundFX.playLoss();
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

      const doHop = () => {
        if (matchGenRef.current !== gen) return;
        hopsDone += 1;
        soundFX.playChip();

        const updated = seatsRef.current.map((s) => {
          if (s.color !== color) return s;
          const nextTokens = s.tokens.map((t) =>
            t.id === tokenId ? { ...t, step: Math.min(HOME_STEP, t.step + 1) } : t
          );
          return {
            ...s,
            tokens: nextTokens,
            score: calculateSeatScore(nextTokens),
          };
        });
        seatsRef.current = updated;
        setSeats(updated);

        if (hopsDone < diceVal) {
          setTimeout(doHop, 125);
          return;
        }

        // Landed on final destination! Evaluate Home & Captures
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
          soundFX.playWin();
          finalSeats = finalSeats.map((s) =>
            s.color === color ? { ...s, homesReached: s.homesReached + 1 } : s
          );
          flashBanner(`${mover.isHuman ? 'YOU' : mover.name} HOME! +56 · BONUS SPIN!`, 2000);
        }

        // 2. Check Goti Cut (Capture on non-safe perimeter tile)
        const destPerim = getPerimeterIndex(color, movedToken.step);
        if (destPerim !== null && !SAFE_PERIMETER_INDICES.has(destPerim)) {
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
            soundFX.playWin();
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

        seatsRef.current = finalSeats;
        setSeats(finalSeats);

        // Next turn decision after a short beat so player sees landing & capture
        setTimeout(() => {
          if (matchGenRef.current !== gen) return;
          if (earnedBonusSpin) {
            advanceToNextTurn(finalSeats, true, true);
          } else if (diceVal === 6 && !wasBonusSpin && mover.movesUsed < TOTAL_MOVES) {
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

  /** Roll dice (draws exact next number from shared 24-move deck, or random 1..6 on Bonus Spin) */
  const triggerRoll = useCallback(() => {
    if (phaseRef.current !== 'waiting_roll') return;
    const activeSeat = seatsRef.current[turnIndexRef.current];
    if (!activeSeat || activeSeat.hasLeft) return;

    const gen = matchGenRef.current;
    soundFX.playClick();
    setPhase('rolling');
    phaseRef.current = 'rolling';

    const bonusRoll = isBonusSpinRef.current;
    const diceVal = bonusRoll
      ? Math.floor(Math.random() * 6) + 1
      : sharedDeckRef.current[Math.min(TOTAL_MOVES - 1, activeSeat.movesUsed)];

    setTimeout(() => {
      if (matchGenRef.current !== gen) return;
      setCurrentDice(diceVal);
      setLastDiceByColor((prev) => ({ ...prev, [activeSeat.color]: diceVal }));

      const legal = activeSeat.tokens.filter((t) => canTokenMove(t, diceVal));
      if (legal.length === 0) {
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
          const chosen = pickBestAiToken(seatsRef.current, activeSeat.color, diceVal);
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

    soundFX.playLoss();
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
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          setTimeout(() => handleTurnTimeout(), 0);
          return 0;
        }
        const activeSeat = seatsRef.current[turnIndexRef.current];
        if (activeSeat?.isHuman && prev <= 6) {
          soundFX.playWheelTick();
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [view, phase, turnIndex, isBonusSpin, handleTurnTimeout]);

  // Computer auto-roll trigger
  useEffect(() => {
    if (view !== 'playing' || phase !== 'waiting_roll') return;
    const activeSeat = seats[turnIndex];
    if (!activeSeat || activeSeat.isHuman || activeSeat.hasLeft) return;

    const gen = matchGenRef.current;
    const delay = 680 + Math.floor(Math.random() * 320);
    const t = setTimeout(() => {
      if (matchGenRef.current === gen && phaseRef.current === 'waiting_roll') {
        triggerRoll();
      }
    }, delay);

    return () => clearTimeout(t);
  }, [view, phase, turnIndex, isBonusSpin, seats, triggerRoll]);

  // Initialize seats, 24-move shared deck, and board state for a contest
  const prepareMatchBoard = useCallback(
    (contest: LudoContest) => {
      matchGenRef.current += 1;
      const deck = generateShared24Deck();
      const freshSeats = createInitialSeats(player.playerName, contest.playerCount);

      setActiveContest(contest);
      activeContestRef.current = contest;
      setSharedDeck(deck);
      sharedDeckRef.current = deck;
      setSeats(freshSeats);
      seatsRef.current = freshSeats;
      setTurnIndex(0);
      turnIndexRef.current = 0;
      setCurrentDice(deck[0]);
      setLastDiceByColor({ yellow: deck[0], blue: deck[0], red: deck[0], green: deck[0] });
      setIsBonusSpin(false);
      isBonusSpinRef.current = false;
      setTimeLeft(TURN_SECONDS);
      setMatchResult(null);
      setCaptureFlash(null);
      setShowViewAll(false);
      setShowLeaveConfirm(false);
      setInspectedSeatColor(null);
      setPhase('waiting_roll');
      phaseRef.current = 'waiting_roll';
    },
    [player.playerName]
  );

  // Join contest: stay in lobby with "Joined" badge until last 5s, then match players & start at 0s
  const startContestMatch = useCallback(
    (contest: LudoContest, remainingSec = 15) => {
      if (pendingJoinRef.current) return;

      if (contest.entry > 0 && player.balance < contest.entry) {
        onOpenLobbyModal('add_cash');
        return;
      }

      if (contest.entry > 0) {
        onAdjustBalance(-contest.entry, `Ludo Ninja ${contest.tag} Entry`, contest.entry);
      }

      const initialSec = Math.max(1, remainingSec);
      setPendingJoin({ contest, secondsLeft: initialSec });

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
      soundFX.playWheelTick();
      return;
    }

    if (secondsLeft === 0) {
      if (view === 'lobby') {
        prepareMatchBoard(contest);
      }
      setPendingJoin(null);
      soundFX.playCoin();
      setView('playing');
      flashBanner('24 Shared Moves Ready · Your Turn!', 1800);
    }
  }, [pendingJoin, view, prepareMatchBoard, flashBanner]);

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

  // Remaining numbers preview for bottom strip (from human's current moveIndex)
  const upcomingMoves = useMemo(() => {
    return sharedDeck.slice(humanSeat.movesUsed, humanSeat.movesUsed + 9);
  }, [sharedDeck, humanSeat.movesUsed]);

  // Count how many of each 1..6 remain for VIEW ALL modal
  const remainingByFace = useMemo(() => {
    const counts: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };
    for (let i = humanSeat.movesUsed; i < sharedDeck.length; i++) {
      counts[sharedDeck[i]] = (counts[sharedDeck[i]] || 0) + 1;
    }
    return counts;
  }, [sharedDeck, humanSeat.movesUsed]);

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
              const refundEntry = pendingJoinRef.current.contest.entry;
              if (refundEntry > 0) {
                onAdjustBalance(refundEntry, 'Ludo Ninja Entry Refund', 0);
              }
              setPendingJoin(null);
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
    const oppIndices = seats.map((_, idx) => idx).filter((idx) => idx > 0);
    const isSeatFound = (seatIdx: number) => {
      if (seatIdx === 0) return true;
      if (seats.length === 2) return mmSec <= 3;
      // 4P: seat 1 found at <=4s, seat 2 at <=3s, seat 3 at <=2s
      return mmSec <= Math.max(1, 5 - seatIdx);
    };
    const foundCount = seats.filter((_, idx) => isSeatFound(idx)).length;
    const allMatched = foundCount === seats.length;
    const progressPct = Math.min(100, Math.max(0, ((5 - mmSec) / 5) * 100));

    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85">
        <div className="relative w-full sm:max-w-[420px] h-[100dvh] max-h-[100dvh] sm:h-[850px] sm:max-h-[94dvh] sm:rounded-[26px] sm:border-[3px] sm:border-indigo-400/30 bg-gradient-to-b from-[#151566] via-[#1c1a7a] to-[#0b0f42] text-white flex flex-col items-center justify-center p-6 text-center shadow-2xl overflow-hidden">
          <LudoGoldLogo />
          <div className="mt-3 px-4 py-1 rounded-full bg-indigo-500/30 border border-indigo-300/40 text-xs font-extrabold text-amber-300 uppercase tracking-wider">
            {activeContest.tag} · Prize ₹{activeContest.prizePool}
          </div>

          {/* Live 5s Countdown Timer Ring/Pill */}
          <div className="mt-5 flex flex-col items-center">
            <div className="flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#0a1045] border-2 border-amber-300/70 shadow-[0_0_20px_rgba(251,191,36,0.35)]">
              <Clock className="w-4 h-4 text-amber-300 animate-pulse" />
              <span className="text-xs font-bold uppercase tracking-wider text-sky-100">
                Starting in
              </span>
              <span className="font-black text-xl text-amber-300 tabular-nums leading-none">
                {mmSec}s
              </span>
            </div>
            <div className="mt-2.5 w-52 h-1.5 rounded-full bg-indigo-950 overflow-hidden border border-indigo-400/30">
              <div
                className="h-full rounded-full bg-gradient-to-r from-emerald-400 via-amber-300 to-amber-500 transition-all duration-700"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          {/* Player Slots (Finding -> Matched) */}
          <div className="mt-6 grid grid-cols-2 gap-4 w-full max-w-[300px]">
            {seats.map((s, idx) => {
              const found = isSeatFound(idx);
              return (
                <div
                  key={s.color}
                  className={`flex flex-col items-center gap-1.5 rounded-2xl p-3 border transition-all ${
                    found
                      ? 'bg-[#132169]/90 border-emerald-400/60 shadow-[0_0_16px_rgba(52,211,153,0.2)]'
                      : 'bg-[#0b1345]/75 border-indigo-400/25'
                  }`}
                >
                  {found ? (
                    <CountdownAvatar
                      avatarIndex={s.avatarIndex}
                      isActive={true}
                      timeLeft={30}
                      hasLeft={false}
                      color={s.color}
                      size={52}
                      showTimerBadge={false}
                    />
                  ) : (
                    <div className="w-[52px] h-[52px] rounded-full border-2 border-dashed border-sky-300/60 bg-indigo-950/90 flex items-center justify-center animate-pulse">
                      <Search className="w-5 h-5 text-sky-300 animate-bounce" />
                    </div>
                  )}

                  <span className="text-xs font-extrabold text-white max-w-[110px] truncate">
                    {found ? (s.isHuman ? 'You' : s.name) : 'Searching...'}
                  </span>

                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9.5px] font-black uppercase tracking-wide ${
                      found
                        ? 'bg-emerald-500/25 text-emerald-300 border border-emerald-400/40'
                        : 'bg-sky-500/20 text-sky-200 border border-sky-400/30'
                    }`}
                  >
                    {found ? (
                      <>
                        <Check className="w-2.5 h-2.5 stroke-[3]" />
                        <span>{s.isHuman ? 'Joined' : 'Matched'}</span>
                      </>
                    ) : (
                      <span>Finding...</span>
                    )}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="mt-6 flex items-center gap-2 text-sm font-extrabold text-sky-100">
            <Users className="w-4 h-4 text-emerald-300" />
            <span>
              {allMatched
                ? `All ${seats.length} Players Matched! Starting Board...`
                : `Finding Players (${foundCount}/${seats.length})...`}
            </span>
          </div>
          <p className="mt-1.5 text-[11px] text-indigo-200/80 max-w-[280px]">
            Shuffling 24 shared moves (1–6 × 4). Cut opponent goti for a Bonus Spin!
          </p>
          {oppIndices.length > 0 && !allMatched && (
            <div className="mt-2 text-[10px] font-semibold text-amber-300/90 animate-pulse">
              Matching opponents in your contest room...
            </div>
          )}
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
            : 'bg-[#0a1045] text-white'
        }`}
      >
        {isBonusSpin ? 'BONUS!' : humanMovesLeft}
      </div>
      <div className="px-6 pt-3 pb-1 rounded-full bg-[#322d87]/80 text-[9.5px] font-semibold tracking-wider text-white/95 uppercase leading-[1.08] text-center shadow">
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
        className={`mt-1 px-2.5 py-[2px] rounded-full border shadow-[0_2px_8px_rgba(0,0,0,0.45)] flex items-center gap-1 text-[10px] font-black leading-tight cursor-pointer active:scale-95 transition whitespace-nowrap ${
          humanLiveRank === 1
            ? 'bg-gradient-to-r from-[#243b9e] via-[#2c4bc7] to-[#243b9e] border-amber-300/80 text-amber-200'
            : 'bg-[#101c61]/95 border-[#60a5fa]/55 text-indigo-100'
        }`}
      >
        <Trophy className="w-2.5 h-2.5 text-amber-300 shrink-0" />
        <span className="uppercase tracking-wide tabular-nums">
          Rank #{humanLiveRank}
        </span>
        {humanLivePrize > 0 && (
          <span className="text-emerald-300 tabular-nums">₹{humanLivePrize}</span>
        )}
      </button>
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85">
      <div className="relative w-full sm:max-w-[420px] h-[100dvh] max-h-[100dvh] sm:h-[850px] sm:max-h-[94dvh] sm:rounded-[26px] sm:border-[3px] sm:border-indigo-400/35 bg-[radial-gradient(ellipse_at_50%_18%,#210f82_0%,#120d5e_48%,#070b3a_100%)] text-white flex flex-col overflow-hidden shadow-[0_24px_70px_rgba(0,0,0,0.85)]">
        {/* Top Row: Back Button (left), Centered MOVES LEFT + Rank, Settings & Sound (right) */}
        <div className="relative h-[70px] shrink-0 flex items-start justify-between px-3 pt-1.5">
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
            className="w-9 h-9 rounded-full bg-[#4e4694]/50 hover:bg-[#5c53a8]/70 flex items-center justify-center text-white/90 active:scale-90 transition cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          {movesLeftBadge}

          <div className="flex flex-row gap-1.5 items-center">
            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                setShowRules(true);
              }}
              aria-label="Game rules"
              className="w-9 h-9 rounded-full bg-[#4e4694]/55 hover:bg-[#5c53a8]/75 flex items-center justify-center text-white/85 active:scale-90 transition cursor-pointer"
            >
              <Settings className="w-[18px] h-[18px]" />
            </button>
            <button
              type="button"
              onClick={() => {
                onToggleSound();
              }}
              aria-label="Toggle sound"
              className="w-9 h-9 rounded-full bg-[#4e4694]/55 hover:bg-[#5c53a8]/75 flex items-center justify-center text-white/85 active:scale-90 transition cursor-pointer"
            >
              {player.soundEnabled ? (
                <Volume2 className="w-[18px] h-[18px]" />
              ) : (
                <VolumeX className="w-[18px] h-[18px] text-white/80" />
              )}
            </button>
          </div>
        </div>

        {/* Upper HUD Row: Red (Neha) at top-right in 2P; Blue (top-left) & Red (top-right) in 4P */}
        {(topLeftSeat || topRightSeat) && (
          <div className="h-[84px] shrink-0 px-3 flex items-center justify-between gap-2">
            {topLeftSeat ? (
              <div className="flex flex-col items-start shrink-0">
                <div className="h-[58px] flex items-center gap-2.5">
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
                  {activeSeat.color === topLeftSeat.color &&
                    !topLeftSeat.hasLeft &&
                    phase !== 'finished' && (
                      <div className="relative h-[54px] box-border px-3 py-0.5 rounded-[14px] border-[2px] border-[#4282ff] bg-[#0b1659] shadow-[0_0_14px_rgba(66,130,255,0.6)] flex flex-col items-center justify-center gap-1 whitespace-nowrap">
                        <span className="absolute -left-[9px] top-1/2 -translate-y-1/2 w-0 h-0 border-y-[6px] border-y-transparent border-r-[8px] border-r-[#4282ff]" />
                        <span className="absolute -left-[6px] top-1/2 -translate-y-1/2 w-0 h-0 border-y-[4.5px] border-y-transparent border-r-[6px] border-r-[#0b1659]" />
                        <div className="flex items-center gap-1.5">
                          <DiceFace
                            value={lastDiceByColor[topLeftSeat.color] || 1}
                            rolling={phase === 'rolling' && activeSeat.color === topLeftSeat.color}
                            size={26}
                          />
                          <span className="font-black text-[21px] text-white tabular-nums leading-none">
                            {lastDiceByColor[topLeftSeat.color] || 1}
                          </span>
                        </div>
                        <div className="h-[15px] flex items-center justify-center">
                          <SkipDots skips={topLeftSeat.skips} />
                        </div>
                      </div>
                    )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    soundFX.playClick();
                    setInspectedSeatColor(topLeftSeat.color);
                  }}
                  className="mt-0.5 h-[21px] px-3.5 rounded-full bg-[#16318f] hover:bg-[#1e40b5] text-[12px] font-bold text-white max-w-[126px] truncate shadow-sm flex items-center cursor-pointer active:scale-95 transition"
                >
                  {topLeftSeat.name}
                </button>
              </div>
            ) : (
              <div />
            )}

            {topRightSeat && (
              <div className="flex flex-col items-end shrink-0">
                <div className="h-[58px] flex items-center gap-2.5">
                  {activeSeat.color === topRightSeat.color &&
                    !topRightSeat.hasLeft &&
                    phase !== 'finished' && (
                      <div className="relative h-[54px] box-border px-3 py-0.5 rounded-[14px] border-[2px] border-[#4282ff] bg-[#0b1659] shadow-[0_0_14px_rgba(66,130,255,0.6)] flex flex-col items-center justify-center gap-1 whitespace-nowrap">
                        <span className="absolute -right-[9px] top-1/2 -translate-y-1/2 w-0 h-0 border-y-[6px] border-y-transparent border-l-[8px] border-l-[#4282ff]" />
                        <span className="absolute -right-[6px] top-1/2 -translate-y-1/2 w-0 h-0 border-y-[4.5px] border-y-transparent border-l-[6px] border-l-[#0b1659]" />
                        <div className="flex items-center gap-1.5">
                          <DiceFace
                            value={lastDiceByColor[topRightSeat.color] || 1}
                            rolling={
                              phase === 'rolling' && activeSeat.color === topRightSeat.color
                            }
                            size={26}
                          />
                          <span className="font-black text-[21px] text-white tabular-nums leading-none">
                            {lastDiceByColor[topRightSeat.color] || 1}
                          </span>
                        </div>
                        <div className="h-[15px] flex items-center justify-center">
                          <SkipDots skips={topRightSeat.skips} />
                        </div>
                      </div>
                    )}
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
                </div>
                <button
                  type="button"
                  onClick={() => {
                    soundFX.playClick();
                    setInspectedSeatColor(topRightSeat.color);
                  }}
                  className="mt-0.5 h-[21px] px-3.5 rounded-full bg-[#16318f] hover:bg-[#1e40b5] text-[12px] font-bold text-white max-w-[126px] truncate shadow-sm flex items-center cursor-pointer active:scale-95 transition"
                >
                  {topRightSeat.name}
                </button>
              </div>
            )}
          </div>
        )}

        {/* Live Action / Bonus Spin Banner & 15x15 Board (locked flex-1 middle slot) */}
        <div className="relative px-1.5 flex-1 flex items-center justify-center min-h-0 overflow-hidden">
          {bannerText && (
            <div className="pointer-events-none absolute top-1 left-1/2 -translate-x-1/2 z-40 px-4 py-1.5 rounded-full bg-gradient-to-r from-[#f59e0b] via-[#fbbf24] to-[#f59e0b] border-2 border-white text-[#451a03] text-[11px] font-black uppercase tracking-wide shadow-[0_6px_20px_rgba(0,0,0,0.6)] whitespace-nowrap flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              <span>{bannerText}</span>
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
          />
        </div>

        {/* Lower Player Controls Dock: Fixed height so turn transitions never shift board */}
        <div className="h-[88px] shrink-0 px-3 pt-0.5 pb-0.5 flex flex-col justify-between">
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
                    onClick={triggerRoll}
                    aria-label="Tap to roll dice"
                    className={`relative h-[54px] box-border px-3 py-0.5 rounded-[14px] border-[2px] flex flex-col items-center justify-center gap-1 transition-colors ${
                      canHumanRoll
                        ? isBonusSpin
                          ? 'bg-[#1a165e] border-amber-300 ring-2 ring-amber-300/75 shadow-[0_0_18px_rgba(251,191,36,0.85)] cursor-pointer active:scale-95 animate-pulse'
                          : 'bg-[#0b1659] border-[#4282ff] shadow-[0_0_16px_rgba(66,130,255,0.55)] cursor-pointer active:scale-95'
                        : canHumanPick
                        ? 'bg-[#0e1c6b] border-lime-400 shadow-[0_0_12px_rgba(163,230,53,0.6)]'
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
                    <span className="absolute -left-[6px] top-1/2 -translate-y-1/2 w-0 h-0 border-y-[4.5px] border-y-transparent border-r-[6px] border-r-[#0b1659]" />

                    <div className="flex items-center gap-1.5">
                      <DiceFace
                        value={lastDiceByColor.yellow || currentDice}
                        rolling={phase === 'rolling' && activeSeat.isHuman}
                        size={26}
                      />
                      <span className="font-black text-[21px] text-white tabular-nums leading-none">
                        {lastDiceByColor.yellow || currentDice}
                      </span>
                    </div>

                    <div className="h-[15px] flex items-center justify-center">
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
                    <div className="relative h-[54px] box-border px-3 py-0.5 rounded-[14px] border-[2px] border-[#4282ff] bg-[#0b1659] shadow-[0_0_14px_rgba(66,130,255,0.45)] flex flex-col items-center justify-center gap-1">
                      <span className="absolute -right-[9px] top-1/2 -translate-y-1/2 w-0 h-0 border-y-[6px] border-y-transparent border-l-[8px] border-l-[#4282ff]" />
                      <span className="absolute -right-[6px] top-1/2 -translate-y-1/2 w-0 h-0 border-y-[4.5px] border-y-transparent border-l-[6px] border-l-[#0b1659]" />
                      <div className="flex items-center gap-1.5">
                        <DiceFace
                          value={lastDiceByColor[rightDockSeat.color] || 1}
                          rolling={phase === 'rolling' && activeSeat.color === rightDockSeat.color}
                          size={26}
                        />
                        <span className="font-black text-[21px] text-white tabular-nums leading-none">
                          {lastDiceByColor[rightDockSeat.color] || 1}
                        </span>
                      </div>
                      <div className="h-[15px] flex items-center justify-center">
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

          {/* Player Name & (?) Row */}
          <div className="h-[24px] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  soundFX.playClick();
                  setInspectedSeatColor(humanSeat.color);
                }}
                className="h-[21px] px-3.5 rounded-full bg-[#16318f] hover:bg-[#1e40b5] text-[12px] font-bold text-white max-w-[128px] truncate shadow-sm flex items-center cursor-pointer active:scale-95 transition"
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
                className="w-[22px] h-[22px] rounded-full border-[1.5px] border-[#4e80ff] bg-[#0e1f6b] flex items-center justify-center text-[#93c5fd] text-[11.5px] font-extrabold cursor-pointer active:scale-90 transition"
              >
                ?
              </button>
            </div>

            {rightDockSeat && (
              <button
                type="button"
                onClick={() => {
                  soundFX.playClick();
                  setInspectedSeatColor(rightDockSeat.color);
                }}
                className="h-[21px] px-3.5 rounded-full bg-[#16318f] hover:bg-[#1e40b5] text-[12px] font-bold text-white max-w-[128px] truncate shadow-sm flex items-center cursor-pointer active:scale-95 transition"
              >
                {rightDockSeat.name}
              </button>
            )}
          </div>
        </div>

        {/* Bottom 24-Step Shared Sequence Strip + VIEW ALL Button + Top Rank Bar */}
        <div className="shrink-0 px-3 pb-1.5 pt-0.5 flex flex-col gap-1">
          <div className="h-[46px] w-full relative flex items-center justify-between bg-gradient-to-b from-[#132982] to-[#0a164d] rounded-full px-3 py-1 shadow-[0_6px_18px_rgba(0,0,0,0.45)]">
            <div className="flex items-center gap-1.5 overflow-hidden rounded-l-full bg-[#060d38]/85 px-2.5 py-1 flex-1 mr-2">
              {upcomingMoves.length > 0 ? (
                upcomingMoves.map((num, idx) => (
                  <span
                    key={`${humanSeat.movesUsed + idx}-${num}`}
                    className={`w-[26px] h-[26px] rounded-full flex items-center justify-center text-[13px] font-extrabold tabular-nums shrink-0 transition-transform ${
                      idx === 0
                        ? 'bg-[#ffd426] text-[#1e1b4b] shadow-[0_0_8px_rgba(255,212,38,0.75)]'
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

            <div className="relative flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  soundFX.playClick();
                  setShowViewAll(true);
                }}
                className="w-[50px] h-[50px] -my-2 rounded-full bg-gradient-to-b from-[#3374ff] via-[#1c52d9] to-[#11369e] border-[2px] border-[#6ba1ff]/80 shadow-[0_4px_16px_rgba(37,99,235,0.75)] flex flex-col items-center justify-center text-[10px] font-black leading-[1.08] text-white uppercase tracking-tight shrink-0 active:scale-95 transition cursor-pointer"
              >
                <span>VIEW</span>
                <span>ALL</span>
              </button>
              <span className="text-[#4a6fd4] text-sm leading-none select-none" aria-hidden="true">
                ✦
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              setShowTopRank(true);
            }}
            className="mx-auto h-[26px] px-4 rounded-full bg-gradient-to-r from-[#132982] via-[#1d3ca8] to-[#132982] border border-[#60a5fa]/65 shadow-[0_3px_10px_rgba(0,0,0,0.45)] flex items-center justify-center gap-2 text-[11px] font-extrabold text-amber-200 active:scale-95 transition cursor-pointer"
          >
            <Trophy className="w-3.5 h-3.5 text-amber-300 shrink-0" />
            <span className="tracking-wide uppercase">Top Rank</span>
            <span className="text-[10px] font-black text-emerald-300 tabular-nums">
              1st ₹{activeContest.payouts[0]?.amount ?? 0}
            </span>
          </button>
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
                  <h3 className="font-arcade text-xl text-amber-300">All 24 Shared Moves</h3>
                  <p className="text-[11px] text-indigo-200">
                    Same shuffled 1–6 (×4 each) sequence for you &amp; computer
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
                {sharedDeck.map((val, idx) => {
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
              <h3 className="font-arcade text-2xl text-amber-300">Leave Match?</h3>
              <p className="mt-1.5 text-xs text-indigo-100/90 leading-relaxed">
                Leaving mid-game forfeits this table{activeContest.entry > 0 ? ` (₹${activeContest.entry} entry)` : ''}.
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
                    matchGenRef.current += 1;
                    if (phaseRef.current !== 'finished') {
                      onRecordMatchOutcome?.(false);
                    }
                    setShowLeaveConfirm(false);
                    setView('lobby');
                  }}
                  className="py-2 rounded-xl bg-gradient-to-b from-rose-500 to-red-700 border border-rose-300 text-xs font-extrabold text-white cursor-pointer"
                >
                  Leave Table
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

        {/* MATCH RESULT / VICTORY MODAL */}
        {matchResult && (
          <div className="absolute inset-0 z-50 bg-black/80 backdrop-blur-[3px] flex items-center justify-center p-4">
            <div className="w-full max-w-[348px] rounded-2xl bg-gradient-to-b from-[#1e2d8f] via-[#15206b] to-[#0b1240] border-2 border-amber-300 p-4 text-center shadow-[0_20px_60px_rgba(0,0,0,0.9)]">
              <div className="w-14 h-14 mx-auto rounded-full bg-gradient-to-b from-amber-300 to-amber-600 border-2 border-white flex items-center justify-center shadow-lg">
                <Trophy className="w-7 h-7 text-[#451a03]" />
              </div>
              <h3 className="mt-2 font-arcade text-2xl text-amber-300">
                {matchResult.prizeWon > 0
                  ? `You Won ₹${matchResult.prizeWon}!`
                  : matchResult.humanRank === 1
                  ? 'Victory!'
                  : `Finished #${matchResult.humanRank}`}
              </h3>
              <p className="text-[11px] font-semibold text-sky-200 mt-0.5">{matchResult.reason}</p>

              {/* Final Standings Table */}
              <div className="mt-3 space-y-1.5 text-left">
                {matchResult.rankings.map((s, idx) => {
                  const payout =
                    !s.hasLeft && idx < activeContest.payouts.length
                      ? activeContest.payouts[idx].amount
                      : 0;
                  return (
                    <div
                      key={s.color}
                      className={`flex items-center justify-between px-3 py-2 rounded-xl border ${
                        s.isHuman
                          ? 'bg-amber-400/20 border-amber-300/70'
                          : 'bg-black/30 border-indigo-400/25'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-5 h-5 rounded-full bg-indigo-950 border border-indigo-300/50 text-[10px] font-black text-amber-300 flex items-center justify-center shrink-0">
                          #{idx + 1}
                        </span>
                        <span
                          className="w-3 h-3 rounded-full shrink-0"
                          style={{ backgroundColor: COLOR_THEME[s.color].cellBg }}
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-extrabold text-white truncate">
                            {s.isHuman ? `${s.name} (You)` : s.name}
                          </div>
                          <div className="text-[10px] text-indigo-200/80">
                            {s.hasLeft
                              ? 'Left (3 Skips)'
                              : `Cuts: ${s.cutsMade} · Home: ${s.homesReached}/4`}
                          </div>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-sm font-black text-amber-300 tabular-nums">
                          {s.score} pts
                        </div>
                        {payout > 0 && (
                          <div className="text-[10px] font-black text-emerald-300 tabular-nums">
                            +₹{payout}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    soundFX.playClick();
                    setView('lobby');
                  }}
                  className="py-2.5 rounded-xl bg-white/15 border border-white/30 text-xs font-extrabold text-white cursor-pointer"
                >
                  Contests
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundFX.playClick();
                    startContestMatch(activeContest, 5);
                  }}
                  className="btn-gold-pill-3d py-2.5 rounded-xl text-xs font-black text-[#451a03] flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Play Again</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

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
          <strong className="text-amber-300">24 Shared Moves:</strong> Numbers 1 to 6 each appear
          exactly 4 times (24 total), randomly shuffled. You and Computer get the exact same
          sequence! Tap <strong>VIEW ALL</strong> to inspect upcoming numbers.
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
