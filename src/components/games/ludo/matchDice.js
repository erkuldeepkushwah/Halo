export const TOTAL_MOVES = 24;
const faces = [1, 2, 3, 4, 5, 6];

export function randomInt(max) {
  const limit = Math.floor(0x100000000 / max) * max;
  const a = new Uint32Array(1);
  do { crypto.getRandomValues(a); } while (a[0] >= limit);
  return a[0] % max;
}

function shuffle(values) {
  for (let i = values.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [values[i], values[j]] = [values[j], values[i]];
  }
  return values;
}

// The two edge rounds each draw without replacement. The 22 middle
// rounds come from the same shuffled pool for everyone in this match.
/** @returns {(number | number[])[]} */
export function createMatchDeck(seatCount) {
  const edge = () => shuffle([...faces]).slice(0, seatCount);
  const pool = faces.flatMap(face => Array(4).fill(face));
  return [edge(), ...shuffle(pool).slice(0, TOTAL_MOVES - 2), edge()];
}

/** @param {(number | number[])[]} deck */
export function dieForSeat(deck, seat, move) {
  const round = deck[move];
  // Older rooms stored a single face for every round, including the edges.
  return Array.isArray(round) ? round[seat] : round;
}
