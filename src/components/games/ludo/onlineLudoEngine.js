import { createMatchDeck, randomInt, dieForSeat, TOTAL_MOVES } from './matchDice.js';

const COLORS = ['yellow', 'blue', 'red', 'green'];
const OFFSET = { yellow: 0, blue: 13, red: 26, green: 39 };
const SAFE = new Set([0, 8, 13, 21, 26, 34, 39, 47]);
const TURN_MS = 60000;
const MAX_SKIPS = 3;
const HOME_STEP = 56;
const HOME_BONUS_POINTS = 56;

const colorsFor = mode => mode === '1v1' ? ['yellow', 'red'] : COLORS;
const square = (color, step) => step >= 0 && step <= 50 ? (OFFSET[color] + step) % 52 : null;

function playerAt(uid, name, mode, index) {
  return { uid, name, color: colorsFor(mode)[index], team: index % 2 };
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

function initialState(count, now, deck = newOnlineDeck()) {
  return {
    tokens: Array.from({ length: count }, () => [0, 0, 0, 0]),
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
}

function legalMoves(tokens, roll) {
  return tokens.flatMap((step, i) => (step >= 0 && step < HOME_STEP && step + roll <= HOME_STEP ? [i] : []));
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

function nextEligibleTurn(state, count, fromIdx) {
  for (let offset = 1; offset <= count; offset++) {
    const idx = (fromIdx + offset) % count;
    if ((state.skips[idx] || 0) < MAX_SKIPS && (state.movesUsed[idx] || 0) < TOTAL_MOVES) {
      return idx;
    }
  }
  return -1;
}

function advance(players, state, now, grantBonus = false) {
  const count = players.length;

  // Check if an entire team left due to 3 skips
  const activeTeams = new Set(
    players.filter((_, i) => (state.skips[i] || 0) < MAX_SKIPS).map((p) => p.team)
  );
  if (activeTeams.size === 1) {
    state.phase = 'finished';
    state.winner = [...activeTeams][0];
    state.deadline = 0;
    state.bonus = false;
    return;
  }

  // Check if any team brought all pawns Home (56)
  for (const team of [0, 1]) {
    if (players.every((p, i) => p.team !== team || state.tokens[i].every((t) => t >= HOME_STEP))) {
      state.phase = 'finished';
      state.winner = team;
      state.deadline = 0;
      state.bonus = false;
      return;
    }
  }

  if (grantBonus && (state.skips[state.turn] || 0) < MAX_SKIPS) {
    state.phase = 'roll';
    state.bonus = true;
    state.deadline = now + TURN_MS;
    return;
  }

  const nextIdx = nextEligibleTurn(state, count, state.turn);
  if (nextIdx === -1) {
    state.phase = 'finished';
    state.winner = winnerByScore(players, state);
    state.deadline = 0;
    state.bonus = false;
    return;
  }

  state.turn = nextIdx;
  state.phase = 'roll';
  state.bonus = false;
  state.streak = 0;
  state.deadline = now + TURN_MS;
}

function updateGame(room, action, uid, revision, tokenId, die, now) {
  const old = room.state;
  if (room.status !== 'playing' || !old) throw Error('Match is not active.');
  if (old.revision !== revision) throw Error('Game changed. Please try again.');
  const seat = room.players.findIndex(p => p.uid === uid);
  if (seat < 0) throw Error('Not a room member.');
  const count = room.players.length;
  const state = {
    ...old,
    tokens: old.tokens.map(row => [...row]),
    movesUsed: Array.isArray(old.movesUsed) ? [...old.movesUsed] : Array(count).fill(0),
    skips: Array.isArray(old.skips) ? [...old.skips] : Array(count).fill(0),
    bonus: Boolean(old.bonus),
    streak: Number(old.streak) || 0,
  };

  if (action === 'timeout') {
    if (now < state.deadline) throw Error('Turn has not expired.');
    const timedOutSeat = state.turn;
    state.skips[timedOutSeat] = Math.min(MAX_SKIPS, (state.skips[timedOutSeat] || 0) + 1);
    if (!state.bonus) {
      state.movesUsed[timedOutSeat] = Math.min(TOTAL_MOVES, (state.movesUsed[timedOutSeat] || 0) + 1);
    }
    advance(room.players, state, now, false);
  } else {
    if (seat !== state.turn || now >= state.deadline) throw Error('Not your turn or turn expired.');
    if (action === 'roll' && state.phase === 'roll') {
      const used = state.movesUsed[seat] || 0;
      if (!state.bonus && used >= TOTAL_MOVES) throw Error('No regular moves left.');
      const rolled = state.bonus ? die : dieForSeat(resolveOnlineDeck(state.deck, count), seat, used);
      state.roll = rolled;
      if (legalMoves(state.tokens[seat], rolled).length) {
        state.phase = 'move';
        state.deadline = now + TURN_MS;
      } else {
        if (!state.bonus) {
          state.movesUsed[seat] = Math.min(TOTAL_MOVES, used + 1);
        }
        advance(room.players, state, now, false);
      }
    } else if (action === 'move' && state.phase === 'move') {
      if (!Number.isInteger(tokenId) || !legalMoves(state.tokens[seat], state.roll).includes(tokenId)) {
        throw Error('Invalid token move.');
      }
      if (!state.bonus) {
        state.movesUsed[seat] = Math.min(TOTAL_MOVES, (state.movesUsed[seat] || 0) + 1);
      }
      const next = state.tokens[seat][tokenId] + state.roll;
      state.tokens[seat][tokenId] = next;
      const dest = square(room.players[seat].color, next);
      let captured = false;
      if (dest !== null && !SAFE.has(dest)) {
        room.players.forEach((p, i) => {
          if (p.team === room.players[seat].team) return;
          state.tokens[i] = state.tokens[i].map(step => {
            if (step <= 50 && square(p.color, step) === dest) {
              captured = true;
              return 0;
            }
            return step;
          });
        });
      }
      state.streak = state.roll === 6 ? (state.streak || 0) + 1 : 0;
      const sixBonus = state.roll === 6 && state.streak <= 2;
      const earnedBonus = captured || next === HOME_STEP || sixBonus;
      advance(room.players, state, now, earnedBonus);
    } else {
      throw Error('Invalid action for this phase.');
    }
  }
  state.revision++;
  return { ...room, state, status: state.phase === 'finished' ? 'finished' : 'playing' };
}

export {
  colorsFor,
  playerAt,
  initialState,
  legalMoves,
  updateGame,
  seatScore,
  TURN_MS,
  TOTAL_MOVES,
  MAX_SKIPS,
};
