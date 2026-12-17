import { LudoColor } from './ludoTypes';
import {
  HOME_ARROW_PERIM_INDICES,
  MAX_MAGIC_CHARGES,
  VALID_MAGIC_PERIM_INDICES,
  createEmptyMagicInventory as createEmptyMagicInventoryRaw,
  generateInitialMagicPickups as generateInitialMagicPickupsRaw,
  relocateMagicPickup as relocateMagicPickupRaw,
} from './magicRules.js';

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

export { HOME_ARROW_PERIM_INDICES, MAX_MAGIC_CHARGES, VALID_MAGIC_PERIM_INDICES };

export function createEmptyMagicInventory(): MagicInventoryByColor {
  return createEmptyMagicInventoryRaw() as MagicInventoryByColor;
}

export function generateInitialMagicPickups(
  plus1Count = 3,
  diceCount = 3,
  breakerCount = 3
): MagicPickup[] {
  return generateInitialMagicPickupsRaw(plus1Count, diceCount, breakerCount) as MagicPickup[];
}

export function relocateMagicPickup(
  pickups: MagicPickup[],
  consumedId: string,
  barriers: MagicBarrier[]
): MagicPickup[] {
  return relocateMagicPickupRaw(pickups, consumedId, barriers) as MagicPickup[];
}
