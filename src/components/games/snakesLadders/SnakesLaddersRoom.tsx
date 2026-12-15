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
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { GameBalanceAdjuster } from '../../../wallet';
import { ModalType, PlayerState } from '../../../types/app';
import { soundFX } from '../../../utils/sound';
import '../ludo/LudoStart.css';
import { LudoLobbyView } from '../ludo/LudoLobbyView';
import { CountdownAvatar, DiceFace } from '../ludo/LudoPieces';
import { BOT_PLAYERS, LUDO_CONTESTS, LudoColor, LudoContest } from '../ludo/ludoTypes';
import { SnakesLaddersBoard } from './SnakesLaddersBoard';
import {
  LADDER_MAP,
  SNAKE_COLOR_THEME,
  SNAKE_HOME_POS,
  SNAKE_MAP,
  SNAKE_MAX_SKIPS,
  SNAKE_SAFE_SQUARES,
  SNAKE_TOKENS_PER_PLAYER,
  SNAKE_TOTAL_MOVES,
  SNAKE_TURN_SECONDS,
  SnakeColor,
  SnakeSeat,
  SnakeToken,
  calculateSnakeSeatScore,
  canSnakeTokenMove,
  generateSnakeSharedDeck,
} from './snakesTypes';

interface SnakesLaddersRoomProps {
  player: PlayerState;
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

type RoomView = 'lobby' | 'matchmaking' | 'playing';
type TurnPhase = 'waiting_roll' | 'rolling' | 'choose_token' | 'animating' | 'finished';

function mapSnakeToLudoRingColor(color: SnakeColor): LudoColor {
  if (color === 'purple') return 'blue';
  return color;
}

function getOrdinalTurnLabel(turnsAway: number): { top: string; bottom: string } {
  if (turnsAway === 1) return { top: '1', bottom: 'Move' };
  if (turnsAway === 2) return { top: '2nd', bottom: 'Turn' };
  if (turnsAway === 3) return { top: '3rd', bottom: 'Turn' };
  return { top: `${turnsAway}th`, bottom: 'Turn' };
}

/** Smart AI token picker for Snakes & Ladders: loves ladders & Home 100, avoids snakes, hunts cuts */
function pickBestSnakeAiToken(
  seats: SnakeSeat[],
  myColor: SnakeColor,
  diceVal: number
): SnakeToken | null {
  const me = seats.find((s) => s.color === myColor);
  if (!me) return null;
  const legal = me.tokens.filter((t) => canSnakeTokenMove(t, diceVal));
  if (legal.length === 0) return null;
  if (legal.length === 1) return legal[0];

  const opponents = seats.filter((s) => s.color !== myColor && !s.hasLeft);

  let bestToken = legal[0];
  let bestScore = -Infinity;

  for (const token of legal) {
    const rawDest = token.pos + diceVal;
    let finalDest = rawDest;
    let weight = diceVal * 2;

    if (LADDER_MAP[rawDest]) {
      finalDest = LADDER_MAP[rawDest];
      weight += (finalDest - rawDest) * 8 + 180;
    } else if (SNAKE_MAP[rawDest]) {
      finalDest = SNAKE_MAP[rawDest];
      weight -= (rawDest - finalDest) * 9 + 150;
    }

    if (finalDest === SNAKE_HOME_POS) {
      weight += 650;
    }

    if (!SNAKE_SAFE_SQUARES.has(finalDest)) {
      for (const opp of opponents) {
        for (const ot of opp.tokens) {
          if (ot.pos === finalDest) {
            weight += 260 + ot.pos * 3;
          }
        }
      }
    }

    if (token.pos === 0) {
      weight += 28;
    } else {
      weight += token.pos * 0.9;
    }

    weight += Math.random() * 5;
    if (weight > bestScore) {
      bestScore = weight;
      bestToken = token;
    }
  }

  return bestToken;
}

function createInitialSnakeSeats(playerName: string, playerCount: 2 | 4): SnakeSeat[] {
  const shuffledBots = [...BOT_PLAYERS];
  for (let i = shuffledBots.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffledBots[i], shuffledBots[j]] = [shuffledBots[j], shuffledBots[i]];
  }

  const makeTokens = (color: SnakeColor): SnakeToken[] =>
    Array.from({ length: SNAKE_TOKENS_PER_PLAYER }, (_, id) => ({
      id,
      color,
      pos: 0,
    }));

  const humanSeat: SnakeSeat = {
    color: 'yellow',
    name: playerName === 'Player_44068..' ? 'YOU' : playerName,
    avatarIndex: 0,
    isHuman: true,
    tokens: makeTokens('yellow'),
    score: 0,
    movesUsed: 0,
    skips: 0,
    hasLeft: false,
    laddersClimbed: 0,
    snakesBitten: 0,
    cutsMade: 0,
    homesReached: 0,
  };

  const makeBot = (color: SnakeColor, idx: number): SnakeSeat => {
    const bot = shuffledBots[idx];
    return {
      color,
      name: bot.name,
      avatarIndex: idx === 0 ? 2 : idx === 1 ? 1 : 3,
      isHuman: false,
      tokens: makeTokens(color),
      score: 0,
      movesUsed: 0,
      skips: 0,
      hasLeft: false,
      laddersClimbed: 0,
      snakesBitten: 0,
      cutsMade: 0,
      homesReached: 0,
    };
  };

  if (playerCount === 2) {
    return [humanSeat, makeBot('red', 0)];
  }
  return [humanSeat, makeBot('red', 0), makeBot('blue', 1), makeBot('purple', 2)];
}

export const SnakesLaddersRoom: React.FC<SnakesLaddersRoomProps> = ({
  player,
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
  const [view, setView] = useState<RoomView>('lobby');
  const [activeContest, setActiveContest] = useState<LudoContest>(LUDO_CONTESTS[2]);
  const [sharedDeck, setSharedDeck] = useState<number[]>(() => generateSnakeSharedDeck());
  const [seats, setSeats] = useState<SnakeSeat[]>(() =>
    createInitialSnakeSeats(player.playerName, 4)
  );
  const [turnIndex, setTurnIndex] = useState<number>(0);
  const [phase, setPhase] = useState<TurnPhase>('waiting_roll');
  const [currentDice, setCurrentDice] = useState<number>(5);
  const [lastDiceByColor, setLastDiceByColor] = useState<Partial<Record<SnakeColor, number>>>({
    yellow: 5,
    red: 3,
    blue: 4,
    purple: 2,
  });
  const [isBonusSpin, setIsBonusSpin] = useState<boolean>(false);
  const [timeLeft, setTimeLeft] = useState<number>(SNAKE_TURN_SECONDS);
  const [bannerText, setBannerText] = useState<string | null>(null);
  const [boardEffect, setBoardEffect] = useState<{
    sq: number;
    kind: 'ladder' | 'snake' | 'cut' | 'home';
    label: string;
    id: number;
  } | null>(null);
  const [showTopRank, setShowTopRank] = useState<boolean>(false);
  const [showRules, setShowRules] = useState<boolean>(false);
  const [showLeaveConfirm, setShowLeaveConfirm] = useState<boolean>(false);
  const [matchResult, setMatchResult] = useState<{
    rankings: SnakeSeat[];
    humanRank: number;
    prizeWon: number;
    reason: string;
  } | null>(null);
  const [pendingJoin, setPendingJoin] = useState<{
    contest: LudoContest;
    secondsLeft: number;
    entryId: string;
  } | null>(null);

  const matchGenRef = useRef<number>(0);
  const seatsRef = useRef<SnakeSeat[]>(seats);
  const turnIndexRef = useRef<number>(turnIndex);
  const phaseRef = useRef<TurnPhase>(phase);
  const sharedDeckRef = useRef<number[]>(sharedDeck);
  const isBonusSpinRef = useRef<boolean>(isBonusSpin);
  const activeContestRef = useRef<LudoContest>(activeContest);
  const pendingJoinRef = useRef(pendingJoin);
  const isVisibleRef = useRef(isVisible);
  isVisibleRef.current = isVisible;

  const committedRound = pendingJoin !== null || (view !== 'lobby' && phase !== 'finished');
  useEffect(() => {
    onRoundActiveChange(committedRound);
  }, [committedRound, onRoundActiveChange]);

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

  const triggerBoardEffect = useCallback(
    (sq: number, kind: 'ladder' | 'snake' | 'cut' | 'home', label: string) => {
      const gen = matchGenRef.current;
      setBoardEffect({ sq, kind, label, id: Date.now() });
      setTimeout(() => {
        if (matchGenRef.current === gen) setBoardEffect(null);
      }, 1150);
    },
    []
  );

  const finishMatch = useCallback(
    (finalSeats: SnakeSeat[], reason: string) => {
      if (phaseRef.current === 'finished') return;
      phaseRef.current = 'finished';
      setPhase('finished');

      const ranked = [...finalSeats].sort((a, b) => {
        if (a.hasLeft !== b.hasLeft) return a.hasLeft ? 1 : -1;
        if (b.score !== a.score) return b.score - a.score;
        if (b.homesReached !== a.homesReached) return b.homesReached - a.homesReached;
        return b.laddersClimbed - a.laddersClimbed;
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
          `Snakes & Ladders ${contest.tag} (Rank #${humanRank})`,
          0
        );
      } else {
        if (isVisibleRef.current) soundFX.playLoss();
      }

      onRecordMatchOutcome?.(humanRank === 1 || prizeWon > 0);
      setMatchResult({ rankings: ranked, humanRank, prizeWon, reason });
    },
    [onAdjustBalance, onRecordMatchOutcome]
  );

  const findNextEligibleTurnIndex = useCallback(
    (currentSeats: SnakeSeat[], fromIdx: number): number => {
      const n = currentSeats.length;
      for (let offset = 1; offset <= n; offset++) {
        const idx = (fromIdx + offset) % n;
        const s = currentSeats[idx];
        if (!s.hasLeft && s.movesUsed < SNAKE_TOTAL_MOVES) {
          return idx;
        }
      }
      return -1;
    },
    []
  );

  const advanceToNextTurn = useCallback(
    (currentSeats: SnakeSeat[], stayOnCurrent: boolean, grantBonusSpin: boolean) => {
      const currIdx = turnIndexRef.current;
      const currSeat = currentSeats[currIdx];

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

      const allHomeSeat = currentSeats.find(
        (s) => !s.hasLeft && s.tokens.every((t) => t.pos >= SNAKE_HOME_POS)
      );
      if (allHomeSeat) {
        finishMatch(currentSeats, `${allHomeSeat.name} brought all 3 pawns to 100!`);
        return;
      }

      if (stayOnCurrent && currSeat && !currSeat.hasLeft) {
        if (grantBonusSpin || currSeat.movesUsed < SNAKE_TOTAL_MOVES) {
          setIsBonusSpin(grantBonusSpin);
          isBonusSpinRef.current = grantBonusSpin;
          setTimeLeft(SNAKE_TURN_SECONDS);
          setPhase('waiting_roll');
          phaseRef.current = 'waiting_roll';
          return;
        }
      }

      const nextIdx = findNextEligibleTurnIndex(currentSeats, currIdx);
      if (nextIdx === -1) {
        finishMatch(currentSeats, `All ${SNAKE_TOTAL_MOVES} Moves Completed!`);
        return;
      }

      setTurnIndex(nextIdx);
      turnIndexRef.current = nextIdx;
      setIsBonusSpin(false);
      isBonusSpinRef.current = false;
      setTimeLeft(SNAKE_TURN_SECONDS);
      setPhase('waiting_roll');
      phaseRef.current = 'waiting_roll';
    },
    [findNextEligibleTurnIndex, finishMatch]
  );

  /** Step-by-step animated hop + Ladder climb + Snake slide + Opponent Cut */
  const executeTokenMove = useCallback(
    (color: SnakeColor, tokenId: number, diceVal: number) => {
      if (phaseRef.current === 'animating' || phaseRef.current === 'finished') return;
      const gen = matchGenRef.current;
      setPhase('animating');
      phaseRef.current = 'animating';

      const wasBonusSpin = isBonusSpinRef.current;

      const baseSeats = seatsRef.current.map((s) =>
        s.color !== color
          ? s
          : {
              ...s,
              movesUsed: wasBonusSpin
                ? s.movesUsed
                : Math.min(SNAKE_TOTAL_MOVES, s.movesUsed + 1),
            }
      );
      seatsRef.current = baseSeats;
      setSeats(baseSeats);

      let hopsDone = 0;

      const settleAfterLanding = (updatedSeats: SnakeSeat[], landedPos: number) => {
        if (matchGenRef.current !== gen) return;
        let finalSeats = updatedSeats;
        let finalPos = landedPos;
        let earnedBonusSpin = false;

        // 1. Check Ladder Climb
        if (LADDER_MAP[finalPos]) {
          const target = LADDER_MAP[finalPos];
          const gain = target - finalPos;
          finalPos = target;
          earnedBonusSpin = true;
          if (isVisibleRef.current) soundFX.playLadderClimb();
          finalSeats = finalSeats.map((s) => {
            if (s.color !== color) return s;
            const nextTokens = s.tokens.map((t) =>
              t.id === tokenId ? { ...t, pos: target } : t
            );
            return {
              ...s,
              tokens: nextTokens,
              score: calculateSnakeSeatScore(nextTokens),
              laddersClimbed: s.laddersClimbed + 1,
            };
          });
          triggerBoardEffect(target, 'ladder', `LADDER +${gain}!`);
          flashBanner(`LADDER CLIMB! +${gain} PTS · BONUS ROLL!`, 1900);
        }
        // 2. Check Snake Bite
        else if (SNAKE_MAP[finalPos]) {
          const target = SNAKE_MAP[finalPos];
          const drop = finalPos - target;
          finalPos = target;
          if (isVisibleRef.current) soundFX.playSnakeSlide();
          finalSeats = finalSeats.map((s) => {
            if (s.color !== color) return s;
            const nextTokens = s.tokens.map((t) =>
              t.id === tokenId ? { ...t, pos: target } : t
            );
            return {
              ...s,
              tokens: nextTokens,
              score: calculateSnakeSeatScore(nextTokens),
              snakesBitten: s.snakesBitten + 1,
            };
          });
          triggerBoardEffect(target, 'snake', `SNAKE -${drop}!`);
          flashBanner(`SNAKE BITE! SLID TO ${target}`, 1700);
        }

        const mover = finalSeats.find((s) => s.color === color);

        // 3. Check Reaching 100 (+100 Bonus + Bonus Roll)
        if (finalPos === SNAKE_HOME_POS) {
          earnedBonusSpin = true;
          if (isVisibleRef.current) soundFX.playLudoLanding();
          finalSeats = finalSeats.map((s) =>
            s.color === color ? { ...s, homesReached: s.homesReached + 1 } : s
          );
          triggerBoardEffect(SNAKE_HOME_POS, 'home', 'HOME +100!');
          flashBanner(`${mover?.isHuman ? 'YOU' : mover?.name} REACHED 100! +100 BONUS!`, 2000);
        }

        // 4. Check Opponent Cut on non-safe squares (2..99)
        if (!SNAKE_SAFE_SQUARES.has(finalPos) && finalPos > 0) {
          let cutCount = 0;
          let victimName = '';
          finalSeats = finalSeats.map((s) => {
            if (s.color === color || s.hasLeft) return s;
            let changed = false;
            const nextTokens = s.tokens.map((ot) => {
              if (ot.pos === finalPos) {
                changed = true;
                cutCount += 1;
                victimName = s.name;
                return { ...ot, pos: 0 };
              }
              return ot;
            });
            if (!changed) return s;
            return {
              ...s,
              tokens: nextTokens,
              score: calculateSnakeSeatScore(nextTokens),
            };
          });

          if (cutCount > 0) {
            earnedBonusSpin = true;
            if (isVisibleRef.current) soundFX.playLudo('capture');
            finalSeats = finalSeats.map((s) =>
              s.color === color ? { ...s, cutsMade: s.cutsMade + cutCount } : s
            );
            triggerBoardEffect(finalPos, 'cut', 'CUT! +BONUS ROLL');
            flashBanner(
              `${mover?.isHuman ? 'PAWN CUT!' : `${mover?.name} CUT ${victimName}!`} BONUS ROLL!`,
              2000
            );
          } else if (finalPos === landedPos && finalPos !== SNAKE_HOME_POS) {
            if (isVisibleRef.current) soundFX.playLudoLanding();
          }
        }

        seatsRef.current = finalSeats;
        setSeats(finalSeats);

        const updatedMover = finalSeats.find((s) => s.color === color);
        setTimeout(() => {
          if (matchGenRef.current !== gen) return;
          if (earnedBonusSpin) {
            advanceToNextTurn(finalSeats, true, true);
          } else if (
            diceVal === 6 &&
            !wasBonusSpin &&
            updatedMover &&
            updatedMover.movesUsed < SNAKE_TOTAL_MOVES
          ) {
            flashBanner(
              `${updatedMover.isHuman ? 'ROLLED 6!' : `${updatedMover.name} ROLLED 6!`} EXTRA TURN!`,
              1200
            );
            advanceToNextTurn(finalSeats, true, false);
          } else {
            advanceToNextTurn(finalSeats, false, false);
          }
        }, 360);
      };

      const doHop = () => {
        if (matchGenRef.current !== gen) return;
        hopsDone += 1;
        if (isVisibleRef.current) soundFX.playLudo('step');

        let latestPos = 0;
        const updated = seatsRef.current.map((s) => {
          if (s.color !== color) return s;
          const nextTokens = s.tokens.map((t) => {
            if (t.id !== tokenId) return t;
            latestPos = Math.min(SNAKE_HOME_POS, t.pos + 1);
            return { ...t, pos: latestPos };
          });
          return {
            ...s,
            tokens: nextTokens,
            score: calculateSnakeSeatScore(nextTokens),
          };
        });
        seatsRef.current = updated;
        setSeats(updated);

        if (hopsDone < diceVal) {
          setTimeout(doHop, 125);
          return;
        }

        // Pause a beat before ladder/snake trigger so user sees exact landing tile
        setTimeout(() => settleAfterLanding(updated, latestPos), 180);
      };

      setTimeout(doHop, 90);
    },
    [advanceToNextTurn, flashBanner, triggerBoardEffect]
  );

  /** Roll dice (Ludo roll sound + smooth spin) */
  const triggerRoll = useCallback(() => {
    if (phaseRef.current !== 'waiting_roll') return;
    const activeSeat = seatsRef.current[turnIndexRef.current];
    if (!activeSeat || activeSeat.hasLeft) return;

    const gen = matchGenRef.current;
    if (isVisibleRef.current) soundFX.playLudo('roll');
    setPhase('rolling');
    phaseRef.current = 'rolling';

    const bonusRoll = isBonusSpinRef.current;
    const diceVal = bonusRoll
      ? Math.floor(Math.random() * 6) + 1
      : sharedDeckRef.current[Math.min(SNAKE_TOTAL_MOVES - 1, activeSeat.movesUsed)];

    setTimeout(() => {
      if (matchGenRef.current !== gen) return;
      setCurrentDice(diceVal);
      setLastDiceByColor((prev) => ({ ...prev, [activeSeat.color]: diceVal }));

      const legal = activeSeat.tokens.filter((t) => canSnakeTokenMove(t, diceVal));
      if (legal.length === 0) {
        if (isVisibleRef.current) soundFX.playLudo('skip');
        const updated = seatsRef.current.map((s) =>
          s.color === activeSeat.color && !bonusRoll
            ? { ...s, movesUsed: Math.min(SNAKE_TOTAL_MOVES, s.movesUsed + 1) }
            : s
        );
        seatsRef.current = updated;
        setSeats(updated);
        flashBanner(`No legal move for ${diceVal}`, 1000);
        setTimeout(() => {
          if (matchGenRef.current === gen) {
            advanceToNextTurn(updated, false, false);
          }
        }, 680);
        return;
      }

      if (!activeSeat.isHuman) {
        setPhase('choose_token');
        phaseRef.current = 'choose_token';
        setTimeout(() => {
          if (matchGenRef.current !== gen) return;
          const chosen = pickBestSnakeAiToken(seatsRef.current, activeSeat.color, diceVal);
          if (chosen) {
            executeTokenMove(activeSeat.color, chosen.id, diceVal);
          } else {
            advanceToNextTurn(seatsRef.current, false, false);
          }
        }, 420);
        return;
      }

      // Human turn: if all legal tokens share identical position, auto-move swiftly
      const distinctPositions = new Set(legal.map((t) => t.pos));
      if (distinctPositions.size === 1) {
        setPhase('choose_token');
        phaseRef.current = 'choose_token';
        setTimeout(() => {
          if (matchGenRef.current !== gen) return;
          executeTokenMove(activeSeat.color, legal[0].id, diceVal);
        }, 260);
      } else {
        setPhase('choose_token');
        phaseRef.current = 'choose_token';
      }
    }, 360);
  }, [advanceToNextTurn, executeTokenMove, flashBanner]);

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
        hasLeft: nextSkips >= SNAKE_MAX_SKIPS,
        movesUsed: wasBonus ? s.movesUsed : Math.min(SNAKE_TOTAL_MOVES, s.movesUsed + 1),
      };
    });
    seatsRef.current = updated;
    setSeats(updated);

    const updatedSeat = updated[turnIndexRef.current];
    if (updatedSeat.hasLeft) {
      flashBanner(`${updatedSeat.isHuman ? 'YOU' : updatedSeat.name} LEFT (3/3 Skips)!`, 2200);
      if (updatedSeat.isHuman) {
        finishMatch(updated, 'You Left the Match (3 Turns Skipped)');
        return;
      }
    } else {
      flashBanner(
        `${updatedSeat.isHuman ? 'Turn Skipped!' : `${updatedSeat.name} Skipped!`} (${updatedSeat.skips}/${SNAKE_MAX_SKIPS})`,
        1500
      );
    }

    advanceToNextTurn(updated, false, false);
  }, [advanceToNextTurn, finishMatch, flashBanner]);

  // 30-second countdown timer
  useEffect(() => {
    if (view !== 'playing') return;
    if (phase !== 'waiting_roll' && phase !== 'choose_token') return;

    const timer = setInterval(() => {
      setTimeLeft((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [view, phase, turnIndex, isBonusSpin]);

  const humanTurn = seats[turnIndex]?.isHuman && !seats[turnIndex]?.hasLeft;
  useEffect(() => {
    if (view !== 'playing' || (phase !== 'waiting_roll' && phase !== 'choose_token')) return;
    if (timeLeft === 0) handleTurnTimeout();
  }, [view, phase, timeLeft, handleTurnTimeout]);

  // Ludo countdown ticks (last 4s) & turn chime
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

  // Bot auto-roll
  useEffect(() => {
    if (view !== 'playing' || phase !== 'waiting_roll') return;
    const activeSeat = seats[turnIndex];
    if (!activeSeat || activeSeat.isHuman || activeSeat.hasLeft) return;

    const gen = matchGenRef.current;
    const delay = 650 + Math.floor(Math.random() * 300);
    const t = setTimeout(() => {
      if (matchGenRef.current === gen && phaseRef.current === 'waiting_roll') {
        triggerRoll();
      }
    }, delay);
    return () => clearTimeout(t);
  }, [view, phase, turnIndex, isBonusSpin, seats, triggerRoll]);

  const prepareMatchBoard = useCallback(
    (contest: LudoContest) => {
      matchGenRef.current += 1;
      const deck = generateSnakeSharedDeck();
      const freshSeats = createInitialSnakeSeats(player.playerName, contest.playerCount);

      setActiveContest(contest);
      activeContestRef.current = contest;
      setSharedDeck(deck);
      sharedDeckRef.current = deck;
      setSeats(freshSeats);
      seatsRef.current = freshSeats;
      setTurnIndex(0);
      turnIndexRef.current = 0;
      setCurrentDice(deck[0]);
      setLastDiceByColor({
        yellow: deck[0],
        red: deck[0],
        blue: deck[0],
        purple: deck[0],
      });
      setIsBonusSpin(false);
      isBonusSpinRef.current = false;
      setTimeLeft(SNAKE_TURN_SECONDS);
      setMatchResult(null);
      setBoardEffect(null);
      setShowLeaveConfirm(false);
      setPhase('waiting_roll');
      phaseRef.current = 'waiting_roll';
    },
    [player.playerName]
  );

  // Join contest — exact same flow as Ludo
  const startContestMatch = useCallback(
    (contest: LudoContest, remainingSec = 15) => {
      if (pendingJoinRef.current) return;

      if (player.balance < contest.entry) {
        onOpenLobbyModal('add_cash');
        return;
      }

      soundFX.preloadLudoSounds();
      const entryId = `snl-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      onAdjustBalance(-contest.entry, `Snakes & Ladders ${contest.tag} Entry`, contest.entry, {
        entryId,
      });

      const initialSec = Math.max(1, remainingSec);
      setPendingJoin({ contest, secondsLeft: initialSec, entryId });

      if (initialSec <= 5) {
        prepareMatchBoard(contest);
        setView('matchmaking');
      }
    },
    [player.balance, onAdjustBalance, onOpenLobbyModal, prepareMatchBoard]
  );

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
      if (!isVisibleRef.current) onRoundStart();
      flashBanner('Snakes & Ladders Ready · Tap Dice!', 1800);
    }
  }, [pendingJoin, view, prepareMatchBoard, flashBanner, onRoundStart]);

  const activeSeat = seats[turnIndex] || seats[0];
  const humanSeat = seats.find((s) => s.isHuman) || seats[0];
  const humanMovesLeft = Math.max(0, SNAKE_TOTAL_MOVES - humanSeat.movesUsed);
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
      if (canSnakeTokenMove(t, currentDice)) {
        keys.add(`${t.color}-${t.id}`);
      }
    }
    return keys;
  }, [phase, activeSeat, currentDice]);

  const rankedSeats = useMemo(() => {
    return [...seats].sort((a, b) => {
      if (a.hasLeft !== b.hasLeft) return a.hasLeft ? 1 : -1;
      if (b.score !== a.score) return b.score - a.score;
      if (b.homesReached !== a.homesReached) return b.homesReached - a.homesReached;
      return b.laddersClimbed - a.laddersClimbed;
    });
  }, [seats]);

  const humanLiveRank = Math.max(1, rankedSeats.findIndex((s) => s.isHuman) + 1);
  const humanLivePrize =
    !humanSeat.hasLeft && humanLiveRank <= activeContest.payouts.length
      ? activeContest.payouts[humanLiveRank - 1]?.amount ?? 0
      : 0;

  // ---------- 1. CONTEST LOBBY VIEW (Exact Ludo Join Flow) ----------
  if (view === 'lobby') {
    return (
      <>
        <LudoLobbyView
          balance={player.balance}
          initialFilter="all"
          gameMode="snakes"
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
        {showRules && <SnakesRulesModal onClose={() => setShowRules(false)} />}
      </>
    );
  }

  // ---------- 2. MATCHMAKING VIEW (Exact Ludo 5-Second Matchmaking) ----------
  if (view === 'matchmaking') {
    const mmSec = pendingJoin?.secondsLeft ?? 0;
    const isSeatFound = (seatIdx: number) => {
      if (seatIdx === 0) return true;
      if (seats.length === 2) return mmSec <= 3;
      return mmSec <= Math.max(1, 5 - seatIdx);
    };

    return (
      <div className="ludo-start">
        <button
          type="button"
          aria-label="Back to main lobby; match stays joined"
          onClick={onMinimize}
          className="absolute left-3 top-3 z-10 rounded-full bg-white/15 p-2 text-white cursor-pointer"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
        <div className={`ludo-stage${seats.length > 2 ? ' four' : ''}`}>
          <div className="flex flex-col items-center pt-8 pb-4 px-5">
            <div className="w-[74%] max-w-[260px] rounded-[20px] p-1 bg-gradient-to-b from-[#ffe27a] via-[#f59e0b] to-[#92400e] shadow-[0_12px_36px_rgba(0,0,0,0.65)]">
              <img
                src="/assets/aistudio/play-free-online-games-snakes-and-ladders_6d6598b4.webp"
                alt="Snakes and Ladders"
                referrerPolicy="no-referrer"
                className="w-full aspect-[4/3] object-cover rounded-[16px] block"
              />
            </div>
            <div className="mt-3 text-center">
              <div className="font-arcade text-xl text-amber-300 tracking-wide">
                {activeContest.tag} · ₹{activeContest.prizePool} Pool
              </div>
            </div>
          </div>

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
                    {!found ? (
                      <Search />
                    ) : (
                      <CountdownAvatar
                        avatarIndex={s.avatarIndex}
                        isActive
                        timeLeft={30}
                        hasLeft={false}
                        color={mapSnakeToLudoRingColor(s.color)}
                        size={48}
                      />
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

  // ---------- 3. FULL PLAYABLE SNAKES & LADDERS BOARD VIEW ----------
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85">
      <div className="relative w-full sm:max-w-[420px] h-[100dvh] max-h-[100dvh] sm:h-[850px] sm:max-h-[94dvh] sm:rounded-[26px] sm:border-[3px] sm:border-indigo-400/35 bg-[radial-gradient(ellipse_at_50%_18%,#11227a_0%,#08124d_52%,#04092e_100%)] text-white flex flex-col overflow-hidden shadow-[0_24px_70px_rgba(0,0,0,0.85)]">
        {/* Top Row: Back (left), Prominent MOVES LEFT + Rank (center), Settings & Sound (right) */}
        <div className="relative h-[68px] shrink-0 flex items-center justify-between px-3 pt-1">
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
            className="w-[36px] h-[36px] rounded-full bg-[#384394]/50 hover:bg-[#4955ad]/70 flex items-center justify-center text-white/90 active:scale-90 transition cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          {/* Center MOVES LEFT (exact match to attachment #2) + Rank pill */}
          <div className="flex flex-col items-center">
            <div className="flex items-center gap-1.5">
              <span
                className={`font-black text-[30px] leading-none tabular-nums ${
                  isBonusSpin ? 'text-amber-300 animate-pulse text-[20px]' : 'text-white'
                }`}
              >
                {isBonusSpin ? 'BONUS!' : humanMovesLeft}
              </span>
              <div className="text-[10px] font-extrabold uppercase leading-[1.1] tracking-wider text-white/95 text-left">
                {isBonusSpin ? (
                  <>
                    <div>FREE</div>
                    <div>ROLL</div>
                  </>
                ) : (
                  <>
                    <div>MOVES</div>
                    <div>LEFT</div>
                  </>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                setShowTopRank(true);
              }}
              className={`mt-0.5 px-2.5 py-[1.5px] rounded-full border shadow flex items-center gap-1 text-[9.5px] font-black leading-tight cursor-pointer active:scale-95 transition whitespace-nowrap ${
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

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                setShowRules(true);
              }}
              aria-label="Game rules"
              className="w-[36px] h-[36px] rounded-full bg-[#384394]/50 hover:bg-[#4955ad]/70 flex items-center justify-center text-white/90 active:scale-90 transition cursor-pointer"
            >
              <Settings className="w-[17px] h-[17px]" />
            </button>
            <button
              type="button"
              onClick={() => onToggleSound()}
              aria-label="Toggle sound"
              className="w-[36px] h-[36px] rounded-full bg-[#384394]/50 hover:bg-[#4955ad]/70 flex items-center justify-center text-white/90 active:scale-90 transition cursor-pointer"
            >
              {player.soundEnabled ? (
                <Volume2 className="w-[17px] h-[17px]" />
              ) : (
                <VolumeX className="w-[17px] h-[17px] text-white/75" />
              )}
            </button>
          </div>
        </div>

        {/* Center 10x10 Board Slot (container-query safe so it never clips) */}
        <div className="relative px-2 py-1 flex-1 flex items-center justify-center min-h-0 w-full [container-type:size]">
          {bannerText && (
            <div className="pointer-events-none absolute top-1 left-1/2 -translate-x-1/2 z-40 px-4 py-1.5 rounded-full bg-gradient-to-r from-[#f59e0b] via-[#fbbf24] to-[#f59e0b] border-2 border-white text-[#451a03] text-[11px] font-black uppercase tracking-wide shadow-[0_6px_20px_rgba(0,0,0,0.6)] whitespace-nowrap flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              <span>{bannerText}</span>
            </div>
          )}

          <SnakesLaddersBoard
            seats={seats}
            movableTokenKeys={movableTokenKeys}
            canHumanPick={canHumanPick}
            onSelectToken={(color, tokenId) => {
              if (canHumanPick && color === humanSeat.color) {
                executeTokenMove(color, tokenId, currentDice);
              }
            }}
            onGiftClick={() => {
              soundFX.playClick();
              setShowTopRank(true);
            }}
            boardEffect={boardEffect}
          />
        </div>

        {/* Bottom Player Scores & Ludo-Style Dice Dials Row (exact match to attachment #2) */}
        <div className="shrink-0 px-2.5 pt-2 pb-4">
          <div
            className={`grid gap-2 items-end ${
              seats.length === 2 ? 'grid-cols-2 max-w-[260px] mx-auto' : 'grid-cols-4'
            }`}
          >
            {seats.map((seat, idx) => {
              const isTurn = idx === turnIndex && phase !== 'finished' && !seat.hasLeft;
              const theme = SNAKE_COLOR_THEME[seat.color];
              const turnsAway = (idx - turnIndex + seats.length) % seats.length;
              const waitLabel = getOrdinalTurnLabel(turnsAway);
              const isHumanTurnRollable = isTurn && seat.isHuman && canHumanRoll;
              const isHumanTurnPick = isTurn && seat.isHuman && canHumanPick;

              return (
                <div key={seat.color} className="flex flex-col items-center">
                  {/* Avatar with live Ludo 30s radial countdown ring */}
                  <CountdownAvatar
                    avatarIndex={seat.avatarIndex}
                    isActive={isTurn}
                    timeLeft={timeLeft}
                    hasLeft={seat.hasLeft}
                    color={mapSnakeToLudoRingColor(seat.color)}
                    size={54}
                  />

                  {/* Name (YOU (skips) or Bot name) */}
                  <div className="mt-1 text-[11px] font-extrabold text-white/95 truncate max-w-full tracking-wide">
                    {seat.isHuman ? `YOU (${seat.skips})` : seat.name}
                  </div>

                  {/* Large Bold Colored Score */}
                  <div
                    className="text-[26px] sm:text-[28px] font-black leading-tight tabular-nums"
                    style={{ color: theme.scoreColor }}
                  >
                    {seat.score}
                  </div>

                  {/* Bottom Dial: Glowing Dice Box for Active Player, Turn Order Card for Waiting Players */}
                  <div className="mt-1.5 w-full flex justify-center">
                    {isTurn ? (
                      <button
                        type="button"
                        disabled={!isHumanTurnRollable}
                        onClick={triggerRoll}
                        aria-label={
                          isHumanTurnRollable
                            ? 'Tap to roll dice'
                            : isHumanTurnPick
                            ? 'Select a pawn to move'
                            : `${seat.name} dice`
                        }
                        className={`relative w-[68px] h-[68px] rounded-[16px] flex flex-col items-center justify-center transition-all ${
                          isHumanTurnRollable
                            ? isBonusSpin
                              ? 'bg-[#1a165e] border-[3px] border-amber-300 shadow-[0_0_22px_rgba(251,191,36,0.95)] cursor-pointer active:scale-95 animate-pulse'
                              : 'bg-[#09154f] border-[3px] border-white shadow-[0_0_20px_rgba(255,255,255,0.85)] cursor-pointer active:scale-95'
                            : isHumanTurnPick
                            ? 'bg-[#0d1d66] border-[3px] border-lime-400 shadow-[0_0_18px_rgba(163,230,53,0.8)]'
                            : 'bg-[#09154f] border-[3px] border-white/85 shadow-[0_0_16px_rgba(255,255,255,0.55)]'
                        }`}
                      >
                        <DiceFace
                          value={lastDiceByColor[seat.color] || currentDice}
                          rolling={phase === 'rolling' && isTurn}
                          size={isHumanTurnPick ? 36 : 46}
                        />
                        {isHumanTurnPick && (
                          <span className="mt-0.5 text-[8.5px] font-black uppercase tracking-wider text-lime-300 leading-none">
                            TAP PAWN
                          </span>
                        )}
                      </button>
                    ) : (
                      <div className="w-[68px] h-[68px] rounded-[14px] bg-[#0c246e]/85 border border-[#3b72e8]/75 flex flex-col items-center justify-center text-center shadow-[inset_0_1px_0_rgba(147,197,253,0.2)]">
                        {seat.hasLeft ? (
                          <span className="text-[11px] font-black text-rose-300 uppercase">
                            LEFT
                          </span>
                        ) : (
                          <>
                            <span className="text-[16px] font-bold text-white leading-tight tabular-nums">
                              {waitLabel.top}
                            </span>
                            <span className="text-[12px] font-semibold text-blue-100/90 leading-tight">
                              {waitLabel.bottom}
                            </span>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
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
                    <h3 className="font-arcade text-lg text-amber-300 leading-none">
                      Prize Pool ₹{activeContest.prizePool}
                    </h3>
                    <p className="text-[10.5px] font-semibold text-indigo-200 mt-0.5">
                      Snakes &amp; Ladders · {activeContest.tag}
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
                {Array.from({ length: activeContest.playerCount }).map((_, idx) => {
                  const rankNum = idx + 1;
                  const payoutAmt = activeContest.payouts[idx]?.amount ?? 0;
                  const isFirst = rankNum === 1;
                  return (
                    <div
                      key={rankNum}
                      className={`flex items-center justify-between rounded-xl px-3.5 py-2.5 border ${
                        isFirst
                          ? 'bg-gradient-to-r from-amber-500/25 to-yellow-500/10 border-amber-300/75'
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
                        <span className="text-xs font-extrabold text-white">Rank {rankNum}</span>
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

        {/* RULES MODAL */}
        {showRules && <SnakesRulesModal onClose={() => setShowRules(false)} />}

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
                Your entry stays joined and the match continues. Return before your turn expires.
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
                          style={{ backgroundColor: SNAKE_COLOR_THEME[s.color].mid }}
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-extrabold text-white truncate">
                            {s.isHuman ? `${s.name} (You)` : s.name}
                          </div>
                          <div className="text-[10px] text-indigo-200/80">
                            {s.hasLeft
                              ? 'Left (3 Skips)'
                              : `Ladders: ${s.laddersClimbed} · Cuts: ${s.cutsMade} · 100s: ${s.homesReached}`}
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

const SnakesRulesModal: React.FC<{ onClose: () => void }> = ({ onClose }) => (
  <div
    className="fixed inset-0 z-[60] bg-black/75 backdrop-blur-[2px] flex items-center justify-center p-4"
    onClick={onClose}
  >
    <div
      className="w-full max-w-[356px] rounded-2xl bg-gradient-to-b from-[#1a2980] to-[#0f174a] border-2 border-amber-300/60 p-4 text-white shadow-2xl"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between mb-2.5">
        <h3 className="font-arcade text-xl text-amber-300">Snakes &amp; Ladders Rules</h3>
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
          <strong className="text-amber-300">3 Pawns &amp; 18 Moves:</strong> Each player commands
          3 pawns. Every square climbed gives <strong>+1 pt</strong>. Reaching square{' '}
          <strong>100</strong> awards a <strong>+100 Home Bonus</strong> + Bonus Roll!
        </li>
        <li>
          <strong className="text-amber-300">Ladders &amp; Snakes:</strong> Land on a ladder base
          (3, 7, 15, 21, 54) to skyrocket up and earn a free <strong>Bonus Roll</strong>! Watch out
          for snakes at 30, 52, 70, 94, and the giant snake at 99!
        </li>
        <li>
          <strong className="text-amber-300">Cut Opponents:</strong> Landing on an opponent pawn
          (squares 2–99) sends it back to start and awards you a <strong>Bonus Roll</strong>!
        </li>
        <li>
          <strong className="text-amber-300">Highest Score Wins:</strong> Highest total score after
          all 18 moves (or bringing all 3 pawns to 100) wins the prize pool!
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
