export type Suit = '♠' | '♥' | '♦' | '♣';

export interface Card {
  rank: number; // 2..14
  suit: Suit;
}

export type BotPersonality = 'cautious' | 'balanced' | 'bold';

export interface HandEval {
  category: number; // 1=High Card, 2=Pair, 3=Color, 4=Seq, 5=Pure Seq, 6=Trail
  label: string;
  score: number;
  strengthPct: number;
}

export interface BotDecisionInput {
  botId: number;
  botName: string;
  chips: number;
  startingHandChips: number;
  handInvested: number;
  seen: boolean;
  personality: BotPersonality;
  handEval: HandEval;
  currentStake: number;
  bootAmt: number;
  activeCount: number;
  roundsPlayed: number;
  rng?: () => number;
}

export type BotActionType = 'pack' | 'call' | 'raise' | 'show';

export interface BotDecision {
  action: BotActionType;
  shouldSee: boolean;
  payAmount: number;
  reason: string;
}

export const BOT_WIN_EMOJIS = ['🎉', '🏆', '🔥', '😎', '🥳', '💰', '👑'] as const;

export interface CelebratoryEmojiSend {
  id: string;
  fromSeatId: number;
  fromName: string;
  toSeatId: number;
  emoji: string;
  delayMs: number;
}

/**
 * Realistic starting stack for a bot based on table boot amount,
 * keeping chips in a natural 20x-55x boot range so bankroll management
 * and low-balance Show requests genuinely happen during gameplay.
 */
export function getInitialBotChips(bootAmt: number, personality: BotPersonality): number {
  const mult =
    personality === 'cautious' ? 28 : personality === 'balanced' ? 40 : 52;
  return Math.max(bootAmt * 12, Math.round(bootAmt * mult));
}

/**
 * Smart Teen Patti bot AI:
 * - Protects its bankroll using a per-hand stop-loss ratio (never loses everything in one go)
 * - Requests a 'Show' when its balance gets low
 * - Plays blind/seen/chaal/raise/pack realistically based on hand strength and pot pressure
 */
export function decideBotAction(input: BotDecisionInput): BotDecision {
  const {
    chips,
    startingHandChips,
    handInvested,
    seen,
    personality,
    handEval,
    currentStake,
    bootAmt,
    activeCount,
    roundsPlayed,
    rng = Math.random,
  } = input;

  const baseStarting = Math.max(startingHandChips, chips, bootAmt * 4);
  const blindCost = currentStake;
  const seenCost = currentStake * 2;
  const callCost = seen ? seenCost : blindCost;
  const raiseCost = callCost * 2;

  // Low-balance threshold: <= 25% of starting stack OR <= 2.5x current call OR <= 6x boot
  const lowBalanceThreshold = Math.max(
    bootAmt * 6,
    callCost * 2.5,
    Math.round(baseStarting * 0.28)
  );
  const isLowBalance = chips <= lowBalanceThreshold;
  const isCriticalBalance = chips <= callCost * 1.35;

  // Per-hand stop-loss cap so bots don't bleed their whole balance in one bad hand
  const baseRiskCap =
    personality === 'cautious' ? 0.25 : personality === 'balanced' ? 0.35 : 0.45;
  const handBonusRisk =
    handEval.category >= 5
      ? 0.4 // Pure Seq / Trail: willing to commit more
      : handEval.category >= 3
      ? 0.2 // Color / Sequence
      : handEval.category === 2
      ? 0.08 // Pair
      : -0.08; // High card: tighter stop-loss
  const maxHandBudget = Math.max(
    bootAmt * 2,
    Math.round(baseStarting * Math.min(0.8, Math.max(0.15, baseRiskCap + handBonusRisk)))
  );

  // 1. Low balance -> Request a 'Show' smartly to protect remaining chips / lock showdown
  if (isLowBalance && activeCount === 2) {
    const showPay = Math.min(chips, callCost);
    return {
      action: 'show',
      shouldSee: true,
      payAmount: showPay,
      reason: 'Low balance — requesting Show',
    };
  }

  // Critical balance even with >2 players: request a Show instead of going broke
  if (isCriticalBalance && activeCount >= 2) {
    if (handEval.category === 1 && handEval.strengthPct < 24 && activeCount > 2) {
      return {
        action: 'pack',
        shouldSee: true,
        payAmount: 0,
        reason: 'Critical balance with weak hand — packing to save chips',
      };
    }
    return {
      action: 'show',
      shouldSee: true,
      payAmount: Math.min(chips, callCost),
      reason: 'Low balance — requesting Show',
    };
  }

  // 2. Stop-loss check: if continuing exceeds hand budget
  if (handInvested + callCost > maxHandBudget) {
    if (activeCount === 2 && (handEval.category >= 2 || handEval.strengthPct >= 26)) {
      return {
        action: 'show',
        shouldSee: true,
        payAmount: Math.min(chips, callCost),
        reason: 'Protecting bankroll — requesting Show',
      };
    }
    if (handEval.category <= 2) {
      return {
        action: 'pack',
        shouldSee: true,
        payAmount: 0,
        reason: 'Stop-loss triggered — protecting stack',
      };
    }
  }

  // 3. Decide whether to look at cards (See)
  const shouldSee =
    seen ||
    roundsPlayed >= 2 ||
    currentStake >= bootAmt * 4 ||
    isLowBalance ||
    rng() < (personality === 'cautious' ? 0.55 : 0.35);

  const effectiveCallCost = shouldSee ? seenCost : blindCost;

  // Re-check affordability after seeing cards
  if (chips <= effectiveCallCost * 1.35) {
    if (activeCount === 2 || handEval.category >= 2) {
      return {
        action: 'show',
        shouldSee: true,
        payAmount: Math.min(chips, effectiveCallCost),
        reason: 'Low chips after seeing cards — requesting Show',
      };
    }
    return {
      action: 'pack',
      shouldSee: true,
      payAmount: 0,
      reason: 'Insufficient buffer — packing',
    };
  }

  // 4. Seen hand evaluation: fold weak high cards cleanly under pressure
  if (shouldSee && handEval.category === 1 && handEval.strengthPct < 24) {
    const foldChance =
      currentStake > bootAmt
        ? 0.85
        : personality === 'cautious'
        ? 0.7
        : 0.45;
    if (roundsPlayed >= 1 || rng() < foldChance) {
      return {
        action: 'pack',
        shouldSee: true,
        payAmount: 0,
        reason: 'Weak hand — folding smartly',
      };
    }
  }

  // 5. Heads-up late round Show check
  if (activeCount === 2 && roundsPlayed >= 2 && rng() < 0.45) {
    return {
      action: 'show',
      shouldSee: true,
      payAmount: Math.min(chips, effectiveCallCost),
      reason: 'Heads-up Showdown',
    };
  }

  // 6. Confident 2x Raise only when holding strong hand AND stack is healthy (never reckless)
  const canSafelyRaise =
    !isLowBalance &&
    chips >= raiseCost * 4 &&
    handInvested + raiseCost <= maxHandBudget;

  if (
    canSafelyRaise &&
    shouldSee &&
    (handEval.category >= 3 || (handEval.category === 2 && personality === 'bold')) &&
    rng() < (handEval.category >= 4 ? 0.55 : 0.25)
  ) {
    return {
      action: 'raise',
      shouldSee: true,
      payAmount: raiseCost,
      reason: `Strong ${handEval.label} — raising 2X`,
    };
  }

  // 7. Standard Call (Blind or Chaal)
  return {
    action: 'call',
    shouldSee,
    payAmount: Math.min(chips, effectiveCallCost),
    reason: shouldSee ? 'Calling Chaal' : 'Playing Blind',
  };
}

/**
 * Generates celebratory emojis sent by a winning bot to all other seated players.
 */
export function buildBotWinEmojiSends(params: {
  winnerSeatId: number;
  winnerName: string;
  otherSeatIds: number[];
  rng?: () => number;
}): CelebratoryEmojiSend[] {
  const { winnerSeatId, winnerName, otherSeatIds, rng = Math.random } = params;
  const sends: CelebratoryEmojiSend[] = [];
  otherSeatIds.forEach((targetId, idx) => {
    if (targetId === winnerSeatId) return;
    const emoji =
      BOT_WIN_EMOJIS[Math.floor(rng() * BOT_WIN_EMOJIS.length)] ?? '🎉';
    sends.push({
      id: `emoji-${winnerSeatId}-${targetId}-${idx}`,
      fromSeatId: winnerSeatId,
      fromName: winnerName,
      toSeatId: targetId,
      emoji,
      delayMs: idx * 140,
    });
  });
  return sends;
}
