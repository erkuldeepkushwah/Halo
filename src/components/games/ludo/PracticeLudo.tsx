import React, { useEffect, useState } from 'react';
import { OnlineMatchScene } from './OnlineMatchScene';
import { playerAt, initialState, legalMoves, updateGame } from './onlineLudoEngine.js';
import type { Mode, Room } from './onlineLudoStore';

const YOU = 'practice-you';

function newPractice(mode: Mode): Room {
  const count = mode === '1v1' ? 2 : 4;
  const players = Array.from({ length: count }, (_, i) =>
    playerAt(i === 0 ? YOU : 'practice-cpu-' + i, i === 0 ? 'You' : 'CPU ' + i, mode, i)
  ) as Room['players'];
  return { mode, owner: YOU, createdAt: Date.now(), status: 'playing',
    players, state: initialState(count, Date.now()) as Room['state'] };
}

function step(room: Room, action: 'roll' | 'move' | 'timeout', uid: string, tokenId?: number): Room {
  if (!room.state || room.status !== 'playing') return room;
  try {
    return updateGame(room, action, uid, room.state.revision, tokenId ?? null,
      action === 'roll' ? Math.floor(Math.random() * 6) + 1 : 0, Date.now()) as unknown as Room;
  } catch { return room; }
}

/** Local-only practice. No Firebase writes, wallet changes, or cash prizes. */
export function PracticeLudo({ mode, onClose, soundEnabled, onToggleSound }: {
  mode: Mode; onClose: () => void; soundEnabled: boolean; onToggleSound: () => void;
}) {
  const [room, setRoom] = useState<Room>(() => newPractice(mode));
  const game = room.state!;
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  useEffect(() => {
    if (room.status !== 'playing') return;
    const active = room.players[game.turn];
    if (!active) return;
    const revision = game.revision;
    const timeout = Date.now() >= game.deadline;
    if (active.uid === YOU && !timeout) return;
    const timer = window.setTimeout(() => setRoom(current => {
      const state = current.state;
      if (!state || current.status !== 'playing' || state.revision !== revision) return current;
      if (Date.now() >= state.deadline) return step(current, 'timeout', active.uid);
      if (active.uid === YOU) return current;
      if (state.phase === 'roll') return step(current, 'roll', active.uid);
      if (state.phase === 'move') {
        const moves = legalMoves(state.tokens[state.turn], state.roll);
        if (moves.length) return step(current, 'move', active.uid, moves[Math.floor(Math.random() * moves.length)]);
      }
      return current;
    }), timeout ? 100 : 750);
    return () => window.clearTimeout(timer);
  }, [room, game, now]);
  return <OnlineMatchScene room={room} visual={null} animating={false} now={now} uid={YOU}
    busy={false} error="" soundEnabled={soundEnabled} onToggleSound={onToggleSound}
    practice onClose={onClose} onAction={(action, id) => setRoom(current => step(current, action, YOU, id))} />;
}
