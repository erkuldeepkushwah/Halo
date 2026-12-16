export const TOTAL_MOVES = 24;
const faces = [1, 2, 3, 4, 5, 6];

export function randomInt(max) {
  const limit = Math.floor(0x100000000 / max) * max;
  const a = new Uint32Array(1);
  do { crypto.getRandomValues(a); } while (a[0] >= limit);
  return a[0] % max;
}

function shuffle(values, draw) {
  for (let i = values.length - 1; i > 0; i--) {
    const j = draw(i + 1);
    [values[i], values[j]] = [values[j], values[i]];
  }
  return values;
}

export const MATCH_DICE_RULES =
  'Players roll different numbers on moves 1–6 and 23–24. On moves 7–12 and 17–22, rolls can match or differ. Moves 13–16 are shared.';

/** @returns {(number | number[])[]} */
export function createMatchDeck(seatCount, draw = randomInt) {
  const pool = shuffle(faces.flatMap(face => Array(4).fill(face)), draw);
  return pool.map((face, index) => {
    const move = index + 1;
    if (move >= 13 && move <= 16) return face;
    const mixed = (move >= 7 && move <= 12) || (move >= 17 && move <= 22);
    if (mixed && draw(2) === 0) return face;
    return shuffle([...faces], draw).slice(0, seatCount);
  });
}

/** @param {(number | number[])[]} deck */
export function dieForSeat(deck, seat, move) {
  const round = deck[move];
  // Older rooms stored a single face for every round, including the edges.
  return Array.isArray(round) ? round[seat] : round;
}
