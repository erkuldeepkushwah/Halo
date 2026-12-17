import { randomInt } from './matchDice.js';

export const MAX_MAGIC_CHARGES = 3;

const SAFE_PERIMETER_INDICES = new Set([0, 8, 13, 21, 26, 34, 39, 47]);

/** Home-entry arrow squares on the 52-cell perimeter (Yellow=50, Blue=11, Red=24, Green=37) */
export const HOME_ARROW_PERIM_INDICES = new Set([11, 24, 37, 50]);

/** Perimeter squares eligible for Magic pickups & Breaker barriers */
export const VALID_MAGIC_PERIM_INDICES = Array.from(
  { length: 52 },
  (_, idx) => idx
).filter((idx) => !SAFE_PERIMETER_INDICES.has(idx) && !HOME_ARROW_PERIM_INDICES.has(idx));

export function createEmptyMagicInventory() {
  return {
    yellow: { plus1: 0, dice: 0, breaker: 0 },
    blue: { plus1: 0, dice: 0, breaker: 0 },
    red: { plus1: 0, dice: 0, breaker: 0 },
    green: { plus1: 0, dice: 0, breaker: 0 },
  };
}

function shuffled(items) {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = randomInt(i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function makePickupId(suffix) {
  return `mp-${Date.now()}-${suffix}-${randomInt(100000)}`;
}

/**
 * Spawn randomized +1, Dice & Breaker pickups spread across all 4 quadrants of the board.
 * Guarantees fresh positions on every match.
 */
export function generateInitialMagicPickups(
  plus1Count = 3,
  diceCount = 3,
  breakerCount = 3
) {
  const quadrants = [
    VALID_MAGIC_PERIM_INDICES.filter((i) => i >= 0 && i < 13),
    VALID_MAGIC_PERIM_INDICES.filter((i) => i >= 13 && i < 26),
    VALID_MAGIC_PERIM_INDICES.filter((i) => i >= 26 && i < 39),
    VALID_MAGIC_PERIM_INDICES.filter((i) => i >= 39 && i < 52),
  ];

  const chosenIndices = [];
  const used = new Set();

  const quadPools = quadrants.map((q) => shuffled(q));
  const totalNeeded = plus1Count + diceCount + breakerCount;

  for (let round = 0; chosenIndices.length < totalNeeded && round < 10; round += 1) {
    for (let q = 0; q < 4 && chosenIndices.length < totalNeeded; q += 1) {
      const candidate = quadPools[q].find((idx) => !used.has(idx));
      if (candidate !== undefined) {
        used.add(candidate);
        chosenIndices.push(candidate);
      }
    }
  }

  const kinds = shuffled([
    ...Array.from({ length: plus1Count }, () => 'plus1'),
    ...Array.from({ length: diceCount }, () => 'dice'),
    ...Array.from({ length: breakerCount }, () => 'breaker'),
  ]);

  return chosenIndices.map((perimIndex, idx) => ({
    id: makePickupId(idx),
    kind: kinds[idx] ?? 'dice',
    perimIndex,
  }));
}

/**
 * Relocate a collected pickup to a new random open perimeter tile so item positions keep changing.
 */
export function relocateMagicPickup(pickups, consumedId, barriers) {
  const consumed = pickups.find((p) => p.id === consumedId);
  if (!consumed) return pickups;

  const blocked = new Set([
    consumed.perimIndex,
    ...pickups.filter((p) => p.id !== consumedId).map((p) => p.perimIndex),
    ...(barriers || []).map((b) => b.perimIndex),
  ]);

  const candidates = VALID_MAGIC_PERIM_INDICES.filter((idx) => !blocked.has(idx));
  if (candidates.length === 0) {
    return pickups.filter((p) => p.id !== consumedId);
  }

  const nextPerim = candidates[randomInt(candidates.length)];
  return pickups.map((p) =>
    p.id === consumedId
      ? {
          ...p,
          id: makePickupId('r'),
          perimIndex: nextPerim,
        }
      : p
  );
}
