import { createMatchDeck, randomInt, dieForSeat, TOTAL_MOVES } from './matchDice.js';
import {
  MAX_MAGIC_CHARGES,
  VALID_MAGIC_PERIM_INDICES,
  generateInitialMagicPickups,
  relocateMagicPickup,
} from './magicRules.js';

const COLORS = ['yellow', 'blue', 'red', 'green'];
const OFFSET = { yellow: 0, blue: 13, red: 26, green: 39 };
const SAFE = new Set([0, 8, 13, 21, 26, 34, 39, 47]);
const TURN_MS = 60000;
const MAX_SKIPS = 3;
const HOME_STEP = 56;
const HOME_BONUS_POINTS = 56;

/**
 * @param {string | undefined | null} mode
 * @returns {boolean}
 */
const isFourPlayerFfaMode = mode =>
  mode === '4p-1w' || mode === '4p-2w' || mode === '4p-3w';
/**
 * @param {string | undefined | null} mode
 * @returns {boolean}
 */
const isFourPlayerMode = mode => mode === '2v2' || isFourPlayerFfaMode(mode);
/**
 * @param {string | undefined | null} mode
 * @returns {number}
 */
const winnerCountForMode = mode =>
  mode === '4p-3w' ? 3 : mode === '4p-2w' ? 2 : 1;
/**
 * @param {string | undefined | null} mode
 * @param {number} entryAmount
 * @returns {number[]}
 */
const payoutsForRoom = (mode, entryAmount) => {
  const entry = Number(entryAmount) || 0;
  if (entry <= 0) return [];
  if (mode === '1v1' || mode === '2v2') return [entry * 2];
  const pool = entry * 4;
  if (mode === '4p-1w') return [pool];
  if (mode === '4p-2w') {
    const first = Math.round(pool * 0.65);
    return [first, pool - first];
  }
  if (mode === '4p-3w') {
    const first = Math.round(pool * 0.5);
    const second = Math.round(pool * 0.3);
    return [first, second, pool - first - second];
  }
  return [entry * 2];
};
const colorsFor = mode => mode === '1v1' ? ['yellow', 'red'] : COLORS;
const square = (color, step) => step >= 0 && step <= 50 ? (OFFSET[color] + step) % 52 : null;

const toArray = val =>
  Array.isArray(val)
    ? val.filter(Boolean)
    : val && typeof val === 'object'
    ? Object.values(val).filter(Boolean)
    : [];

function normalizeMagic(rawMagic, count) {
  const m = rawMagic || {};
  const rawInv = Array.isArray(m.inventory)
    ? m.inventory
    : m.inventory && typeof m.inventory === 'object'
    ? Array.from({ length: count }, (_, i) => m.inventory[i])
    : [];

  return {
    pickups: toArray(m.pickups).map(p => ({
      id: String(p.id),
      kind: p.kind,
      perimIndex: Number(p.perimIndex),
    })),
    barriers: toArray(m.barriers).map(b => ({
      id: String(b.id),
      ownerColor: b.ownerColor,
      ownerTeam: typeof b.ownerTeam === 'number' ? b.ownerTeam : (b.ownerColor === 'yellow' || b.ownerColor === 'red' ? 0 : 1),
      perimIndex: Number(b.perimIndex),
    })),
    inventory: Array.from({ length: count }, (_, i) => ({
      plus1: Number(rawInv[i]?.plus1) || 0,
      dice: Number(rawInv[i]?.dice) || 0,
      breaker: Number(rawInv[i]?.breaker) || 0,
    })),
    extraArmed: Boolean(m.extraArmed),
    lastEvent: typeof m.lastEvent === 'string' ? m.lastEvent : '',
  };
}

function normalizeFinishOrder(raw, count) {
  const source = Array.isArray(raw)
    ? raw
    : raw && typeof raw === 'object'
    ? Object.keys(raw)
        .sort((a, b) => Number(a) - Number(b))
        .map(k => raw[k])
    : [];
  const list = source
    .filter(v => v !== null && v !== undefined)
    .map(Number)
    .filter(n => Number.isInteger(n) && n >= 0 && n < count);
  return [...new Set(list)];
}

function playerAt(uid, name, mode, index) {
  return {
    uid,
    name,
    color: colorsFor(mode)[index],
    team: isFourPlayerFfaMode(mode) ? index : index % 2,
  };
}

// Legacy flat decks always contained four of each face. Reserve those for
// ongoing games so a reconnect never changes the rest of their sequence.
function isLegacyFlatDeck(deck) {
  return [1, 2, 3, 4, 5, 6].every(face => deck.filter(n => n === face).length === 4);
}

function newOnlineDeck() {
  let deck;
  do {
    deck = Array.from({ length: TOTAL_MOVES }, () => randomInt(6) + 1);
  } while (isLegacyFlatDeck(deck));
  return deck;
}

// The room stores 24 ordinary die values. Fold those base-six digits into
// a reproducible SplitMix64 stream so all clients build the same match.
/**
 * @param {(number | number[])[]} deck
 * @param {number} seatCount
 * @returns {(number | number[])[]}
 */
export function resolveOnlineDeck(deck, seatCount) {
  if (Array.isArray(deck[0]) || isLegacyFlatDeck(deck)) return deck;
  let seed = deck.reduce((value, face) => value * 6n + BigInt(face - 1), 0n);
  const uint64 = value => BigInt.asUintN(64, value);
  return createMatchDeck(seatCount, max => {
    seed = uint64(seed + 0x9e3779b97f4a7c15n);
    let z = uint64((seed ^ (seed >> 30n)) * 0xbf58476d1ce4e5b9n);
    z = uint64((z ^ (z >> 27n)) * 0x94d049bb133111ebn);
    const bits = (z ^ (z >> 31n)) >> 32n;
    return Math.floor(Number(bits) * max / 0x100000000);
  });
}

function initialState(count, now, deck = newOnlineDeck(), isMagic = false, mode = count === 2 ? '1v1' : '2v2') {
  const initialStep = isMagic ? -1 : 0;
  const base = {
    tokens: Array.from({ length: count }, () => [initialStep, initialStep, initialStep, initialStep]),
    deck,
    movesUsed: Array(count).fill(0),
    skips: Array(count).fill(0),
    bonus: false,
    streak: 0,
    turn: 0,
    phase: 'roll',
    roll: 0,
    revision: 0,
    deadline: now + TURN_MS,
    winner: -1,
  };
  if (isFourPlayerFfaMode(mode)) {
    base.finishOrder = [];
  }
  if (isMagic) {
    base.magic = {
      pickups: generateInitialMagicPickups(3, 3, 3),
      barriers: [],
      inventory: Array.from({ length: count }, () => ({ plus1: 0, dice: 0, breaker: 0 })),
      extraArmed: false,
      lastEvent: '',
    };
  }
  return base;
}

function legalMoves(tokens, roll, isMagic = false) {
  return tokens.flatMap((step, i) => {
    if (step < 0) return isMagic && roll === 6 ? [i] : [];
    return step < HOME_STEP && step + roll <= HOME_STEP ? [i] : [];
  });
}

function seatScore(tokens) {
  return tokens.reduce((sum, step) => {
    if (step >= HOME_STEP) return sum + HOME_STEP + HOME_BONUS_POINTS;
    return sum + Math.max(0, step);
  }, 0);
}

function winnerByScore(players, state) {
  const summary = [0, 1].map((team) => {
    const indices = players.map((p, i) => (p.team === team ? i : -1)).filter((i) => i >= 0);
    const active = indices.some((i) => (state.skips[i] || 0) < MAX_SKIPS);
    const score = indices.reduce((sum, i) => sum + seatScore(state.tokens[i]), 0);
    const homes = indices.reduce((sum, i) => sum + state.tokens[i].filter((t) => t >= HOME_STEP).length, 0);
    return { team, active, score, homes };
  });
  const [t0, t1] = summary;
  if (t0.active !== t1.active) return t0.active ? 0 : 1;
  if (t0.score !== t1.score) return t0.score >= t1.score ? 0 : 1;
  if (t0.homes !== t1.homes) return t0.homes >= t1.homes ? 0 : 1;
  return 0;
}

const allTokensHome = tokens => Array.isArray(tokens) && tokens.every(step => step >= HOME_STEP);

function nextEligibleTurn(state, count, fromIdx, isMagic = false) {
  for (let offset = 1; offset <= count; offset++) {
    const idx = (fromIdx + offset) % count;
    if (
      (state.skips[idx] || 0) < MAX_SKIPS &&
      !allTokensHome(state.tokens[idx]) &&
      (isMagic || (state.movesUsed[idx] || 0) < TOTAL_MOVES)
    ) {
      return idx;
    }
  }
  return -1;
}

/**
 * @param {any[]} players
 * @param {{ finishOrder?: any; skips?: number[]; tokens: number[][] }} state
 * @returns {number[]}
 */
function rankFfaSeats(players, state) {
  const order = normalizeFinishOrder(state.finishOrder, players.length);
  return players
    .map((_, idx) => idx)
    .sort((a, b) => {
      const aLeft = (state.skips[a] || 0) >= MAX_SKIPS;
      const bLeft = (state.skips[b] || 0) >= MAX_SKIPS;
      if (aLeft !== bLeft) return aLeft ? 1 : -1;
      const ai = order.indexOf(a);
      const bi = order.indexOf(b);
      if (ai !== -1 || bi !== -1) {
        if (ai === -1) return 1;
        if (bi === -1) return -1;
        return ai - bi;
      }
      const scoreDiff = seatScore(state.tokens[b]) - seatScore(state.tokens[a]);
      if (scoreDiff !== 0) return scoreDiff;
      const homesA = state.tokens[a].filter(t => t >= HOME_STEP).length;
      const homesB = state.tokens[b].filter(t => t >= HOME_STEP).length;
      if (homesB !== homesA) return homesB - homesA;
      return a - b;
    });
}

function advance(players, state, now, grantBonus = false, isMagic = false, mode = '2v2') {
  const count = players.length;

  if (isFourPlayerFfaMode(mode)) {
    const finishOrder = normalizeFinishOrder(state.finishOrder, count);
    for (let i = 0; i < count; i++) {
      if ((state.skips[i] || 0) < MAX_SKIPS && allTokensHome(state.tokens[i]) && !finishOrder.includes(i)) {
        finishOrder.push(i);
      }
    }
    state.finishOrder = finishOrder;

    const targetWinners = winnerCountForMode(mode);
    const activeUnfinished = [];
    for (let i = 0; i < count; i++) {
      if ((state.skips[i] || 0) < MAX_SKIPS && !allTokensHome(state.tokens[i])) {
        activeUnfinished.push(i);
      }
    }

    if (finishOrder.length >= targetWinners || activeUnfinished.length <= 1) {
      state.phase = 'finished';
      state.winner = rankFfaSeats(players, state)[0];
      state.deadline = 0;
      state.bonus = false;
      if (state.magic) state.magic.extraArmed = false;
      return;
    }

    if (grantBonus && (state.skips[state.turn] || 0) < MAX_SKIPS && !allTokensHome(state.tokens[state.turn])) {
      state.phase = 'roll';
      state.bonus = true;
      state.deadline = now + TURN_MS;
      return;
    }

    const nextIdx = nextEligibleTurn(state, count, state.turn, isMagic);
    if (nextIdx === -1) {
      state.phase = 'finished';
      state.winner = rankFfaSeats(players, state)[0];
      state.deadline = 0;
      state.bonus = false;
      if (state.magic) state.magic.extraArmed = false;
      return;
    }

    state.turn = nextIdx;
    state.phase = 'roll';
    state.bonus = false;
    state.streak = 0;
    if (state.magic) state.magic.extraArmed = false;
    state.deadline = now + TURN_MS;
    return;
  }

  // Check if an entire team left due to 3 skips
  const activeTeams = new Set(
    players.filter((_, i) => (state.skips[i] || 0) < MAX_SKIPS).map((p) => p.team)
  );
  if (activeTeams.size === 1) {
    state.phase = 'finished';
    state.winner = [...activeTeams][0];
    state.deadline = 0;
    state.bonus = false;
    if (state.magic) state.magic.extraArmed = false;
    return;
  }

  // Check if any team brought all pawns Home (56)
  for (const team of [0, 1]) {
    if (players.every((p, i) => p.team !== team || state.tokens[i].every((t) => t >= HOME_STEP))) {
      state.phase = 'finished';
      state.winner = team;
      state.deadline = 0;
      state.bonus = false;
      if (state.magic) state.magic.extraArmed = false;
      return;
    }
  }

  if (grantBonus && (state.skips[state.turn] || 0) < MAX_SKIPS && !allTokensHome(state.tokens[state.turn])) {
    state.phase = 'roll';
    state.bonus = true;
    state.deadline = now + TURN_MS;
    return;
  }

  const nextIdx = nextEligibleTurn(state, count, state.turn, isMagic);
  if (nextIdx === -1) {
    state.phase = 'finished';
    state.winner = winnerByScore(players, state);
    state.deadline = 0;
    state.bonus = false;
    if (state.magic) state.magic.extraArmed = false;
    return;
  }

  state.turn = nextIdx;
  state.phase = 'roll';
  state.bonus = false;
  state.streak = 0;
  if (state.magic) state.magic.extraArmed = false;
  state.deadline = now + TURN_MS;
}

function executeMagicOrClassicRoll(room, state, seat, rolled, now, isMagic, isMagicDice = false) {
  const count = room.players.length;
  const used = state.movesUsed[seat] || 0;
  state.roll = rolled;

  if (isMagic) {
    state.streak = rolled === 6 ? (state.streak || 0) + 1 : 0;
  }

  if (legalMoves(state.tokens[seat], rolled, isMagic).length) {
    state.phase = 'move';
    state.deadline = now + TURN_MS;
    if (isMagic && isMagicDice) {
      state.magic.lastEvent = `mdice:${seat}:${rolled}`;
    } else if (isMagic) {
      state.magic.lastEvent = '';
    }
  } else {
    if (!state.bonus && !isMagic) {
      state.movesUsed[seat] = Math.min(TOTAL_MOVES, used + 1);
    }
    if (isMagic && state.magic?.extraArmed) {
      state.magic.extraArmed = false;
      state.streak = 0;
      state.magic.lastEvent = `plus1_reroll:${seat}:${rolled}`;
      advance(room.players, state, now, true, true, room.mode);
      return;
    }
    state.streak = 0;
    if (isMagic) state.magic.lastEvent = `nomove:${seat}:${rolled}`;
    advance(room.players, state, now, false, isMagic, room.mode);
  }
}

function updateGame(room, action, uid, revision, tokenId, die, now) {
  const old = room.state;
  if (room.status !== 'playing' || !old) throw Error('Match is not active.');
  if (old.revision !== revision) throw Error('Game changed. Please try again.');
  const seat = room.players.findIndex(p => p.uid === uid);
  if (seat < 0) throw Error('Not a room member.');
  const count = room.players.length;
  const isMagic = room.variant === 'magic';

  const state = {
    ...old,
    tokens: old.tokens.map(row => [...row]),
    movesUsed: Array.isArray(old.movesUsed) ? [...old.movesUsed] : Array(count).fill(0),
    skips: Array.isArray(old.skips) ? [...old.skips] : Array(count).fill(0),
    bonus: Boolean(old.bonus),
    streak: Number(old.streak) || 0,
    ...(isFourPlayerFfaMode(room.mode) ? { finishOrder: normalizeFinishOrder(old.finishOrder, count) } : {}),
  };
  if (isMagic) {
    state.magic = normalizeMagic(old.magic, count);
  }

  if (action === 'timeout') {
    if (now < state.deadline) throw Error('Turn has not expired.');
    const timedOutSeat = state.turn;
    state.skips[timedOutSeat] = Math.min(MAX_SKIPS, (state.skips[timedOutSeat] || 0) + 1);
    if (!state.bonus && !isMagic) {
      state.movesUsed[timedOutSeat] = Math.min(TOTAL_MOVES, (state.movesUsed[timedOutSeat] || 0) + 1);
    }
    if (isMagic && state.magic) {
      state.magic.extraArmed = false;
      state.magic.lastEvent = `timeout:${timedOutSeat}`;
    }
    advance(room.players, state, now, false, isMagic, room.mode);
  } else {
    if (seat !== state.turn || now >= state.deadline) throw Error('Not your turn or turn expired.');

    if (action === 'plus1' && isMagic && (state.phase === 'roll' || state.phase === 'move')) {
      const inv = state.magic.inventory[seat];
      if (!inv || inv.plus1 <= 0) throw Error('No +1 charge available.');
      if (state.magic.extraArmed) throw Error('+1 Extra Move already armed.');
      inv.plus1 -= 1;
      state.magic.extraArmed = true;
      state.magic.lastEvent = `plus1:${seat}`;
      state.deadline = now + TURN_MS;
    } else if (action === 'breaker' && isMagic && state.phase === 'roll') {
      const inv = state.magic.inventory[seat];
      if (!inv || inv.breaker <= 0) throw Error('No Breaker charge available.');
      const perimIndex = Number(tokenId);
      if (!Number.isInteger(perimIndex) || perimIndex < 0 || perimIndex >= 52) {
        throw Error('Invalid Breaker square.');
      }
      const myTeam = room.players[seat].team;
      const myColor = room.players[seat].color;
      const enemyBarrier = state.magic.barriers.find(
        b => b.perimIndex === perimIndex && b.ownerTeam !== myTeam
      );
      if (enemyBarrier) {
        state.magic.barriers = state.magic.barriers.filter(b => b.id !== enemyBarrier.id);
        state.magic.lastEvent = `smash:${seat}:${enemyBarrier.ownerColor}`;
      } else {
        if (
          !VALID_MAGIC_PERIM_INDICES.includes(perimIndex) ||
          state.magic.barriers.some(b => b.perimIndex === perimIndex)
        ) {
          throw Error('Cannot place Breaker on this square.');
        }
        state.magic.barriers.push({
          id: `mb-${now}-${seat}-${perimIndex}`,
          ownerColor: myColor,
          ownerTeam: myTeam,
          perimIndex,
        });
        state.magic.lastEvent = `place:${seat}:${myColor}`;
      }
      inv.breaker -= 1;
      state.deadline = now + TURN_MS;
    } else if (action === 'magicDice' && isMagic && state.phase === 'roll') {
      const inv = state.magic.inventory[seat];
      if (!inv || inv.dice <= 0) throw Error('No Magic Dice charge available.');
      const chosenFace = Number(die || tokenId);
      if (!Number.isInteger(chosenFace) || chosenFace < 1 || chosenFace > 6) {
        throw Error('Pick a dice face between 1 and 6.');
      }
      if (legalMoves(state.tokens[seat], chosenFace, true).length === 0) {
        throw Error('No legal move for that dice number.');
      }
      inv.dice -= 1;
      executeMagicOrClassicRoll(room, state, seat, chosenFace, now, true, true);
    } else if (action === 'roll' && state.phase === 'roll') {
      const used = state.movesUsed[seat] || 0;
      if (!isMagic && !state.bonus && used >= TOTAL_MOVES) throw Error('No regular moves left.');
      const rolled =
        isMagic || state.bonus ? die : dieForSeat(resolveOnlineDeck(state.deck, count), seat, used);
      executeMagicOrClassicRoll(room, state, seat, rolled, now, isMagic, false);
    } else if (action === 'move' && state.phase === 'move') {
      if (!Number.isInteger(tokenId) || !legalMoves(state.tokens[seat], state.roll, isMagic).includes(tokenId)) {
        throw Error('Invalid token move.');
      }
      if (!state.bonus && !isMagic) {
        state.movesUsed[seat] = Math.min(TOTAL_MOVES, (state.movesUsed[seat] || 0) + 1);
      }
      const prevStep = state.tokens[seat][tokenId];
      const myColor = room.players[seat].color;
      const myTeam = room.players[seat].team;
      let next = prevStep < 0 ? 0 : prevStep + state.roll;
      let blockedByBarrier = false;
      const eventParts = [];

      // Magic Mode: Check opponent Breaker barriers along movement path (only when already on track)
      if (isMagic && prevStep >= 0 && state.magic.barriers.length > 0) {
        for (let hop = 1; hop <= state.roll; hop++) {
          const hopStep = Math.min(HOME_STEP, prevStep + hop);
          const hopPerim = square(myColor, hopStep);
          if (hopPerim !== null) {
            const hitBarrier = state.magic.barriers.find(
              b => b.perimIndex === hopPerim && b.ownerTeam !== myTeam
            );
            if (hitBarrier) {
              next = hopStep;
              blockedByBarrier = true;
              state.magic.barriers = state.magic.barriers.filter(b => b.id !== hitBarrier.id);
              eventParts.push(`blocked:${seat}:${hitBarrier.ownerColor}`);
              break;
            }
          }
        }
      }

      state.tokens[seat][tokenId] = next;
      const dest = square(myColor, next);

      // Magic Mode: Collect & relocate +1 / Dice / Breaker pickup
      if (isMagic && dest !== null && state.magic.pickups.length > 0) {
        const hitPickup = state.magic.pickups.find(p => p.perimIndex === dest);
        if (hitPickup) {
          const seatInv = state.magic.inventory[seat];
          seatInv[hitPickup.kind] = Math.min(MAX_MAGIC_CHARGES, (seatInv[hitPickup.kind] || 0) + 1);
          state.magic.pickups = relocateMagicPickup(
            state.magic.pickups,
            hitPickup.id,
            state.magic.barriers
          );
          eventParts.push(`got:${seat}:${hitPickup.kind}`);
        }
      }

      let captured = false;
      if (dest !== null && !SAFE.has(dest)) {
        room.players.forEach((p, i) => {
          if (p.team === myTeam) return;
          state.tokens[i] = state.tokens[i].map(step => {
            if (step >= 0 && step <= 50 && square(p.color, step) === dest) {
              captured = true;
              return isMagic ? -1 : 0;
            }
            return step;
          });
        });
      }

      if (isMagic) {
        const hadPlusOne = Boolean(state.magic.extraArmed);
        if (hadPlusOne) {
          state.magic.extraArmed = false;
          state.streak = 0;
          eventParts.push(`plus1_extra:${seat}`);
          state.magic.lastEvent = eventParts.join('|');
          advance(room.players, state, now, true, true, room.mode);
        } else if (captured || next === HOME_STEP) {
          state.magic.lastEvent = eventParts.join('|');
          advance(room.players, state, now, true, true, room.mode);
        } else if (!blockedByBarrier && state.roll === 6) {
          if (state.streak >= 3) {
            state.streak = 0;
            eventParts.push(`threesix:${seat}`);
            state.magic.lastEvent = eventParts.join('|');
            advance(room.players, state, now, false, true, room.mode);
          } else {
            state.magic.lastEvent = eventParts.join('|');
            advance(room.players, state, now, true, true, room.mode);
          }
        } else {
          state.streak = 0;
          state.magic.lastEvent = eventParts.join('|');
          advance(room.players, state, now, false, true, room.mode);
        }
      } else {
        state.streak = state.roll === 6 ? (state.streak || 0) + 1 : 0;
        const sixBonus = state.roll === 6 && state.streak <= 2;
        const earnedBonus = captured || next === HOME_STEP || sixBonus;
        advance(room.players, state, now, earnedBonus, false, room.mode);
      }
    } else {
      throw Error('Invalid action for this phase.');
    }
  }
  state.revision++;
  return { ...room, state, status: state.phase === 'finished' ? 'finished' : 'playing' };
}

export {
  colorsFor,
  isFourPlayerFfaMode,
  isFourPlayerMode,
  winnerCountForMode,
  payoutsForRoom,
  rankFfaSeats,
  playerAt,
  initialState,
  legalMoves,
  updateGame,
  seatScore,
  TURN_MS,
  TOTAL_MOVES,
  MAX_SKIPS,
};
