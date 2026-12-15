const COLORS = ['yellow', 'blue', 'red', 'green'];
const OFFSET = { yellow: 0, blue: 13, red: 26, green: 39 };
const SAFE = new Set([0, 8, 13, 21, 26, 34, 39, 47]);
const TURN_MS = 60000;
const colorsFor = mode => mode === '1v1' ? ['yellow', 'red'] : COLORS;
const square = (color, step) => step >= 0 && step <= 50 ? (OFFSET[color] + step) % 52 : null;
function playerAt(uid, name, mode, index) {
  return { uid, name, color: colorsFor(mode)[index], team: index % 2 };
}
function initialState(count, now) {
  return { tokens: Array.from({ length: count }, () => [-1, -1, -1, -1]),
    turn: 0, phase: 'roll', roll: 0, revision: 0, deadline: now + TURN_MS, winner: -1 };
}
function legalMoves(tokens, roll) {
  return tokens.flatMap((step, i) =>
    (step === -1 ? roll === 6 : step < 56 && step + roll <= 56) ? [i] : []);
}
function advance(state, count, now, bonus = false) {
  state.turn = bonus ? state.turn : (state.turn + 1) % count;
  state.phase = 'roll'; state.deadline = now + TURN_MS;
}
function updateGame(room, action, uid, revision, tokenId, die, now) {
  const old = room.state;
  if (room.status !== 'playing' || !old) throw Error('Match is not active.');
  if (old.revision !== revision) throw Error('Game changed. Please try again.');
  const seat = room.players.findIndex(p => p.uid === uid);
  if (seat < 0) throw Error('Not a room member.');
  const state = { ...old, tokens: old.tokens.map(row => [...row]) };
  const count = room.players.length;
  if (action === 'timeout') {
    if (now < state.deadline) throw Error('Turn has not expired.');
    advance(state, count, now);
  } else {
    if (seat !== state.turn || now >= state.deadline) throw Error('Not your turn or turn expired.');
    if (action === 'roll' && state.phase === 'roll') {
      state.roll = die;
      if (legalMoves(state.tokens[seat], die).length) {
        state.phase = 'move'; state.deadline = now + TURN_MS;
      } else advance(state, count, now);
    } else if (action === 'move' && state.phase === 'move') {
      if (!Number.isInteger(tokenId) || !legalMoves(state.tokens[seat], state.roll).includes(tokenId))
        throw Error('Invalid token move.');
      const next = state.tokens[seat][tokenId] === -1 ? 0 : state.tokens[seat][tokenId] + state.roll;
      state.tokens[seat][tokenId] = next;
      const dest = square(room.players[seat].color, next);
      let captured = false;
      if (dest !== null && !SAFE.has(dest)) {
        room.players.forEach((p, i) => {
          if (p.team === room.players[seat].team) return;
          state.tokens[i] = state.tokens[i].map(step => {
            if (square(p.color, step) === dest) { captured = true; return -1; }
            return step;
          });
        });
      }
      const team = room.players[seat].team;
      if (room.players.every((p, i) => p.team !== team || state.tokens[i].every(t => t === 56))) {
        state.phase = 'finished'; state.winner = team; state.deadline = 0;
      } else advance(state, count, now, state.roll === 6 || captured || next === 56);
    } else throw Error('Invalid action for this phase.');
  }
  state.revision++;
  return { ...room, state, status: state.phase === 'finished' ? 'finished' : 'playing' };
}
module.exports = { colorsFor, playerAt, initialState, legalMoves, updateGame, TURN_MS };


