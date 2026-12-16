import type { PlayingCard } from './dvtData';

export type PattiHand = 'SET' | 'PURE SEQ' | 'SEQ' | 'COLOR' | 'PAIR' | 'HIGH';

export function evaluate3Patti(cards: PlayingCard[]): PattiHand {
  const ranks = cards.map((c) => c.rank).sort((a, b) => a - b);
  const suits = new Set(cards.map((c) => c.suit));
  const sameSuit = suits.size === 1;
  const isSeq =
    (ranks[1] === ranks[0] + 1 && ranks[2] === ranks[1] + 1) ||
    (ranks[0] === 1 && ranks[1] === 12 && ranks[2] === 13);

  if (ranks[0] === ranks[1] && ranks[1] === ranks[2]) return 'SET';
  if (sameSuit && isSeq) return 'PURE SEQ';
  if (isSeq) return 'SEQ';
  if (sameSuit) return 'COLOR';
  if (ranks[0] === ranks[1] || ranks[1] === ranks[2]) return 'PAIR';
  return 'HIGH';
}

const sides: PattiHand[] = ['SET', 'PURE SEQ', 'SEQ', 'COLOR', 'PAIR', 'HIGH'];

function shuffle<T>(items: T[]): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

// Each of the 22,100 possible three-card deals belongs to exactly one side.
function groupDeals(deck: readonly PlayingCard[]) {
  const groups: Record<PattiHand, PlayingCard[][]> = {
    SET: [], 'PURE SEQ': [], SEQ: [], COLOR: [], PAIR: [], HIGH: [],
  };
  for (let a = 0; a < deck.length; a++) {
    for (let b = a + 1; b < deck.length; b++) {
      for (let c = b + 1; c < deck.length; c++) {
        const cards = [deck[a], deck[b], deck[c]];
        groups[evaluate3Patti(cards)].push(cards);
      }
    }
  }
  return groups;
}

export function createJackpotDraw(deck: readonly PlayingCard[]) {
  let groups: ReturnType<typeof groupDeals> | undefined;
  let remaining: PattiHand[] = [];
  let previous: PattiHand | undefined;
  return () => {
    groups ??= groupDeals(deck);
    if (remaining.length === 0) {
      remaining = shuffle([...sides]);
      if (remaining[0] === previous) {
        const j = 1 + Math.floor(Math.random() * (remaining.length - 1));
        [remaining[0], remaining[j]] = [remaining[j], remaining[0]];
      }
    }
    const hand = remaining.shift()!;
    previous = hand;
    const deals = groups[hand];
    const cards = shuffle([...deals[Math.floor(Math.random() * deals.length)]]);
    return { hand, cards };
  };
}
