import { LudoColor, SAFE_PERIMETER_INDICES } from './ludoTypes';

export type MagicPickupKind = 'plus1' | 'dice' | 'breaker';

export interface MagicPickup {
  id: string;
  kind: MagicPickupKind;
  perimIndex: number;
}

export interface MagicBarrier {
  id: string;
  ownerColor: LudoColor;
  perimIndex: number;
}

export interface MagicInventory {
  plus1: number;
  dice: number;
  breaker: number;
}

export type MagicInventoryByColor = Record<LudoColor, MagicInventory>;

export const MAX_MAGIC_CHARGES = 3;

/** Home-entry arrow squares on the 52-cell perimeter (Yellow=50, Blue=11, Red=24, Green=37) */
export const HOME_ARROW_PERIM_INDICES = new Set<number>([11, 24, 37, 50]);

/** Perimeter squares eligible for Magic pickups & Breaker barriers */
export const VALID_MAGIC_PERIM_INDICES: number[] = Array.from(
  { length: 52 },
  (_, idx) => idx
).filter((idx) => !SAFE_PERIMETER_INDICES.has(idx) && !HOME_ARROW_PERIM_INDICES.has(idx));

export function createEmptyMagicInventory(): MagicInventoryByColor {
  return {
    yellow: { plus1: 0, dice: 0, breaker: 0 },
    blue: { plus1: 0, dice: 0, breaker: 0 },
    red: { plus1: 0, dice: 0, breaker: 0 },
    green: { plus1: 0, dice: 0, breaker: 0 },
  };
}

function shuffled<T>(items: readonly T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Spawn randomized +1, Dice & Breaker pickups spread across all 4 quadrants of the board.
 * Guarantees fresh positions on every match.
 */
export function generateInitialMagicPickups(
  plus1Count = 3,
  diceCount = 3,
  breakerCount = 3
): MagicPickup[] {
  const quadrants: number[][] = [
    VALID_MAGIC_PERIM_INDICES.filter((i) => i >= 0 && i < 13),
    VALID_MAGIC_PERIM_INDICES.filter((i) => i >= 13 && i < 26),
    VALID_MAGIC_PERIM_INDICES.filter((i) => i >= 26 && i < 39),
    VALID_MAGIC_PERIM_INDICES.filter((i) => i >= 39 && i < 52),
  ];

  const chosenIndices: number[] = [];
  const used = new Set<number>();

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

  const kinds: MagicPickupKind[] = shuffled([
    ...Array.from({ length: plus1Count }, () => 'plus1' as const),
    ...Array.from({ length: diceCount }, () => 'dice' as const),
    ...Array.from({ length: breakerCount }, () => 'breaker' as const),
  ]);

  return chosenIndices.map((perimIndex, idx) => ({
    id: `mp-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
    kind: kinds[idx] ?? 'dice',
    perimIndex,
  }));
}

/**
 * Relocate a collected pickup to a new random open perimeter tile so item positions keep changing.
 */
export function relocateMagicPickup(
  pickups: MagicPickup[],
  consumedId: string,
  barriers: MagicBarrier[]
): MagicPickup[] {
  const consumed = pickups.find((p) => p.id === consumedId);
  if (!consumed) return pickups;

  const blocked = new Set<number>([
    consumed.perimIndex,
    ...pickups.filter((p) => p.id !== consumedId).map((p) => p.perimIndex),
    ...barriers.map((b) => b.perimIndex),
  ]);

  const candidates = VALID_MAGIC_PERIM_INDICES.filter((idx) => !blocked.has(idx));
  if (candidates.length === 0) {
    return pickups.filter((p) => p.id !== consumedId);
  }

  const nextPerim = candidates[Math.floor(Math.random() * candidates.length)];
  return pickups.map((p) =>
    p.id === consumedId
      ? {
          ...p,
          id: `mp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          perimIndex: nextPerim,
        }
      : p
  );
}
