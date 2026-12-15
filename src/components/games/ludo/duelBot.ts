import { HOME_STEP, SAFE_PERIMETER_INDICES, START_OFFSET, canTokenMove, getPerimeterIndex,
  type LudoSeat, type LudoToken } from './ludoTypes.ts';

// One instance per 1v1 match. The bot only chooses among moves allowed by the roll.
export function createDuelBot() {
  let runner: number | undefined;
  let chase: { target: number; hunter: number } | undefined;

  function afterMove(seats: LudoSeat[], moved: LudoToken, roll: number) {
    const human = seats.find(s => s.isHuman);
    const bot = seats.find(s => !s.isHuman);
    if (!human || !bot) return;
    const gate = (START_OFFSET[bot.color] - START_OFFSET[human.color] + 52) % 52;
    if (chase) {
      const { target, hunter } = chase;
      const prey = human.tokens.find(t => t.id === target);
      const pawn = bot.tokens.find(t => t.id === hunter);
      if (prey && pawn && getPerimeterIndex(human.color, prey.step) !== null) {
        const gap = prey.step - gate - pawn.step;
        if (gap > 0 && gap < 12) return;
      }
      chase = undefined;
    }
    // Crossing is a one-time trigger, including a move off the start square.
    if (moved.color !== human.color || moved.step <= gate || moved.step - roll > gate) return;
    const hunter = bot.tokens.filter(t => t.step < moved.step - gate)
      .sort((a, b) => b.step - a.step)[0];
    if (hunter) chase = { target: moved.id, hunter: hunter.id };
  }

  function choose(seats: LudoSeat[], roll: number) {
    const bot = seats.find(s => !s.isHuman);
    const human = seats.find(s => s.isHuman);
    if (!bot || !human) return;
    const legal = bot.tokens.filter(t => canTokenMove(t, roll)).sort((a, b) => b.step - a.step);
    if (!bot.tokens.some(t => t.id === runner && t.step < HOME_STEP)) runner = legal[0]?.id;
    const fallback = (options: LudoToken[]) => options.find(t => t.id === runner) ?? options[0];
    if (chase) {
      const { target, hunter } = chase;
      const prey = human.tokens.find(t => t.id === target);
      const pawn = legal.find(t => t.id === hunter);
      if (prey && pawn) {
        const square = getPerimeterIndex(human.color, prey.step);
        const from = getPerimeterIndex(bot.color, pawn.step);
        if (square !== null && from !== null) {
          const gap = (square - from + 52) % 52;
          if (roll < gap || (roll === gap && !SAFE_PERIMETER_INDICES.has(square))) return pawn;
          // Keep the hunter behind a protected target if another move is possible.
          return fallback(legal.filter(t => t !== pawn)) ?? pawn;
        }
      }
    }
    return fallback(legal);
  }

  return { afterMove, choose };
}
