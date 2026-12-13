import {
  HOME_STEP, SAFE_PERIMETER_INDICES, canTokenMove, getPerimeterIndex,
  type LudoColor, type LudoSeat, type LudoToken,
} from './ludoTypes';

// A null square cannot be captured (start, star, home lane or finished).
function vulnerableSquare(color: LudoColor, step: number) {
  const square = getPerimeterIndex(color, step);
  return square !== null && !SAFE_PERIMETER_INDICES.has(square) ? square : null;
}

// Choose a pawn only after the roll. The same visible deck applies to every seat.
export function pickBestAiToken(
  seats: readonly LudoSeat[], color: LudoColor, roll: number,
  deck: readonly number[], bonusRoll: boolean,
): LudoToken | null {
  const me = seats.find(s => s.color === color);
  if (!me || me.hasLeft) return null;
  const next = deck[me.movesUsed + (bonusRoll ? 0 : 1)];
  const opponents = seats.filter(s => s.color !== color && !s.hasLeft);
  let best: LudoToken | null = null;
  let bestScore = -Infinity;
  let bestCutsHuman = false;

  for (const pawn of me.tokens) {
    if (!canTokenMove(pawn, roll)) continue;
    const step = pawn.step + roll;
    const from = vulnerableSquare(color, pawn.step);
    const to = vulnerableSquare(color, step);
    const attack = next ? vulnerableSquare(color, step + next) : null;
    let cutsHuman = false;
    let cuts = 0;
    let lostPoints = 0;
    let danger = false;
    let escapes = false;
    let setup = 0;

    for (const opponent of opponents) {
      const reply = deck[opponent.movesUsed];
      for (const target of opponent.tokens) {
        const at = vulnerableSquare(opponent.color, target.step);
        if (to !== null && at === to) {
          cutsHuman ||= opponent.isHuman;
          cuts++;
          lostPoints += target.step;
          continue;
        }
        const after = reply ? vulnerableSquare(opponent.color, target.step + reply) : null;
        if (after !== null && after === from) escapes = true;
        if (after !== null && after === to) danger = true;

        // Cover both a stationary target and one that moves on its next turn.
        if (attack !== null && (attack === at || attack === after)) {
          const priority = opponent.isHuman ? 120 : 60;
          setup = Math.max(setup, priority + target.step + (attack === at ? 25 : 0));
        }
      }
    }

    let score = cuts * 600 + lostPoints * 5;
    if (step === HOME_STEP) score += 550;
    else if (step > 50) score += 95;
    else if (to === null) score += 60;
    if (escapes) score += 130 + pawn.step * 2;
    if (danger) score -= 200 + step * 3;
    else score += setup;
    score += step;

    // Prefer a legal human capture, then break ties by score and pawn order.
    if (cutsHuman !== bestCutsHuman ? cutsHuman : score > bestScore) {
      best = pawn;
      bestScore = score;
      bestCutsHuman = cutsHuman;
    }
  }
  return best;
}
