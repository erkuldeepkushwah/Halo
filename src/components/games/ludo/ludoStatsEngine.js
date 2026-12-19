import { isFourPlayerFfaMode, rankFfaSeats, seatScore, winnerCountForMode } from './onlineLudoEngine.js';

// Store only final board data, not player names, wallets or contact information.
export function onlineStatRecords(room) {
  const game = room?.state;
  if (room?.status !== 'finished' || game?.phase !== 'finished') return {};
  const count = room.mode === '1v1' ? 2 : 4;
  if (room.players.length !== count) return {};
  const tokens = Array.from({ length: count }, (_, i) =>
    Array.from({ length: 4 }, (_, j) => game.tokens[i][j]));
  const skips = Array.from({ length: count }, (_, i) => game.skips[i]);
  const finishOrder = Array.from({ length: 4 }, (_, i) => game.finishOrder?.[i] ?? -1);
  return Object.fromEntries(room.players.map((player, seat) => [player.uid, {
    seat, mode: room.mode, variant: room.variant === 'magic' ? 'magic' : 'classic',
    createdAt: room.createdAt, winner: game.winner,
    tokens, skips, finishOrder, score: seatScore(tokens[seat]),
  }]));
}

const empty = () => ({ total: 0, win: 0, lose: 0, score: 0, best: 0 });

function add(stats, won, score) {
  stats.total++;
  stats[won ? 'win' : 'lose']++;
  stats.score += score;
  stats.best = Math.max(stats.best, score);
}

export function summarizeLudoStats(history) {
  const online = empty();
  const practice = empty();
  for (const result of Object.values(history?.online ?? {})) {
    const count = result.mode === '1v1' ? 2 : 4;
    const seat = result.seat;
    if (!Number.isInteger(seat) || seat < 0 || seat >= count) continue;
    const players = Array.from({ length: count }, (_, i) => ({ team: i % 2 }));
    const won = isFourPlayerFfaMode(result.mode)
      ? rankFfaSeats(players, result).indexOf(seat) < winnerCountForMode(result.mode)
      : seat % 2 === result.winner;
    add(online, won, result.score);
  }
  for (const result of Object.values(history?.practice ?? {})) {
    add(practice, result.won === true, result.score);
  }
  return {
    total: online.total + practice.total,
    win: online.win + practice.win,
    lose: online.lose + practice.lose,
    score: online.score + practice.score,
    best: Math.max(online.best, practice.best),
    online, practice,
  };
}
