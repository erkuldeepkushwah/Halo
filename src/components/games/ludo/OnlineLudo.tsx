import React, { useEffect, useMemo, useRef, useState } from 'react';
import { onValue, ref } from 'firebase/database';
import { httpsCallable, getFunctions } from 'firebase/functions';
import { auth, db } from '../../../firebase';
import { LudoBoard } from './LudoBoard';
import { calculateSeatScore, LudoColor, LudoSeat } from './ludoTypes';

type Mode = '1v1' | '2v2';
type RoomPlayer = { uid: string; name: string; color: LudoColor; team: number };
type Game = { tokens: number[][]; turn: number; phase: 'roll' | 'move' | 'finished'; roll: number; revision: number; deadline: number; winner: number };
type Room = { mode: Mode; owner: string; status: 'waiting' | 'playing' | 'finished' | 'closed'; players: RoomPlayer[]; state?: Game };
const callRoom = httpsCallable<Record<string, unknown>, { code: string }>(getFunctions(undefined, 'us-central1'), 'ludoRoom');
const storageKey = () => 'halo-online-ludo:' + (auth.currentUser?.uid || 'guest');
function savedCode() { try { return localStorage.getItem(storageKey()); } catch { return null; } }
function saveCode(code: string | null) {
  try { if (code) localStorage.setItem(storageKey(), code); else localStorage.removeItem(storageKey()); } catch { /* storage unavailable */ }
}
function message(e: unknown) {
  const code = (e as { code?: string } | null)?.code;
  if (code === 'functions/not-found' || code === 'functions/unavailable') return 'Online server unavailable. Check Firebase deployment and connection.';
  return e instanceof Error ? e.message.replace(/^Firebase: /, '') : 'Connection failed. Please try again.';
}

// Render intermediate squares locally; the RTDB snapshot remains authoritative.
function useAnimatedTokens(game: Game | undefined) {
  const previous = useRef<number[][] | null>(null);
  const [visual, setVisual] = useState<number[][] | null>(null);
  const [animating, setAnimating] = useState(false);
  useEffect(() => {
    if (!game) { previous.current = null; setVisual(null); setAnimating(false); return; }
    const target = game.tokens;
    const from = previous.current;
    let frame = 0;
    const copy = (v: number[][]) => v.map(row => [...row]);
    let moving: { seat: number; id: number; start: number; end: number } | null = null;
    if (from) target.forEach((row, seat) => row.forEach((end, id) => {
      const start = from[seat]?.[id];
      if (start !== undefined && start >= 0 && end > start && end - start <= 6)
        moving = { seat, id, start, end };
    }));
    if (!moving) {
      previous.current = copy(target); setVisual(copy(target)); setAnimating(false); return;
    }
    const move = moving as { seat: number; id: number; start: number; end: number };
    const started = performance.now();
    setAnimating(true);
    const draw = (time: number) => {
      const step = Math.min(move.end, move.start + Math.floor((time - started) / 105));
      const next = copy(target);
      next[move.seat][move.id] = step;
      previous.current = next; setVisual(next);
      if (step < move.end) frame = requestAnimationFrame(draw);
      else setAnimating(false);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [game]);
  return { visual, animating };
}

export function OnlineLudo({ mode, onClose }: { mode: Mode; onClose: () => void }) {
  const [screen, setScreen] = useState<'options' | 'join' | 'room'>('options');
  const [code, setCode] = useState('');
  const [input, setInput] = useState('');
  const [room, setRoom] = useState<Room | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [now, setNow] = useState(Date.now());
  const offset = useRef(0);
  const timeoutAttempt = useRef(0);
  const uid = auth.currentUser?.uid;
  const capacity = (room?.mode ?? mode) === '1v1' ? 2 : 4;
  const remembered = savedCode();

  useEffect(() => {
    const stop = onValue(ref(db, '.info/serverTimeOffset'), snap => { offset.current = Number(snap.val()) || 0; });
    const timer = window.setInterval(() => setNow(Date.now() + offset.current), 1000);
    return () => { stop(); window.clearInterval(timer); };
  }, []);
  useEffect(() => {
    if (!code || screen !== 'room') return;
    return onValue(ref(db, 'haloLudoRooms/' + code), snap => {
      const next = snap.val() as Room | null;
      if (!next || !next.players?.some(p => p.uid === uid) || next.status === 'closed') {
        setRoom(null); setError('Room is no longer available.'); saveCode(null); setScreen('options'); return;
      }
      setRoom(next);
    }, e => { setError('Room sync unavailable: ' + message(e)); });
  }, [code, screen, uid]);

  async function run(data: Record<string, unknown>) {
    if (busy) return;
    if (!uid) { setError('Online rooms require a signed-in Halo account.'); return; }
    setBusy(true); setError('');
    try {
      const result = await callRoom(data);
      if (data.action === 'create' || data.action === 'join') {
        saveCode(result.data.code); setCode(result.data.code); setRoom(null); setScreen('room');
      } else if (data.action === 'leave') {
        saveCode(null); setRoom(null); setCode(''); setScreen('options');
      }
    } catch (e) { setError(message(e)); }
    finally { setBusy(false); }
  }
  useEffect(() => {
    if (!room?.state || room.status !== 'playing' || now < room.state.deadline || busy) return;
    if (Date.now() - timeoutAttempt.current < 5000) return;
    timeoutAttempt.current = Date.now();
    void callRoom({ action: 'timeout', code, revision: room.state.revision }).catch(() => {
      // Another client may already have advanced the turn. The listener supplies the latest state.
    });
  }, [room, now, busy, code]);

  const game = room?.state;
  const { visual, animating } = useAnimatedTokens(game);
  const myIndex = room?.players.findIndex(p => p.uid === uid) ?? -1;
  const seats = useMemo<LudoSeat[]>(() => !room || !game ? [] : room.players.map((p, i) => {
    const tokens = (visual?.[i] ?? game.tokens[i]).map((step, id) => ({ id, color: p.color, step }));
    return { color: p.color, name: p.name, avatarIndex: i % 4, isHuman: p.uid === uid,
      moverLabel: p.name, tokens: tokens.filter(t => t.step >= 0),
      score: calculateSeatScore(tokens.map(t => ({ ...t, step: Math.max(0, t.step) }))),
      movesUsed: 0, skips: 0, hasLeft: false, cutsMade: 0, homesReached: tokens.filter(t => t.step === 56).length };
  }), [room, game, uid, visual]);
  const moves = useMemo(() => !game || myIndex < 0 || game.turn !== myIndex || game.phase !== 'move' ? [] :
    game.tokens[myIndex].flatMap((step, i) => (step === -1 ? game.roll === 6 : step < 56 && step + game.roll <= 56) ? [i] : []),
    [game, myIndex]);
  const keys = new Set(moves.map(i => (room?.players[myIndex]?.color || '') + '-' + i));
  const turnColor = room?.players[game?.turn ?? 0]?.color || 'yellow';
  const act = (action: 'roll' | 'move', tokenId?: number) => {
    if (game) void run({ action, code, revision: game.revision, tokenId: tokenId ?? null });
  };
  const copy = async () => {
    try { await navigator.clipboard.writeText(code); setCopied(true); }
    catch { setError('Copy unavailable. Select and copy the room code.'); }
  };
  return <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 p-3" role="dialog" aria-modal="true" aria-label="Online Ludo">
    <div className="w-full max-w-[440px] max-h-[95dvh] overflow-y-auto rounded-2xl border border-indigo-400/40 bg-[#101944] p-4 text-white shadow-2xl">
      <div className="flex items-center justify-between gap-2 mb-4">
        <h2 className="text-lg font-black">Online Ludo · {room?.mode || mode}</h2>
        <button className="rounded-lg bg-white/10 px-3 py-1" onClick={onClose} aria-label="Close online room">✕</button>
      </div>
      {error && <p role="alert" className="mb-3 rounded bg-red-950 p-2 text-sm text-red-200">{error}</p>}
      {screen === 'options' && <div className="grid gap-3">
        <p className="text-sm text-indigo-200">Free private room · {capacity} players{mode === '2v2' ? ' · 2 teams' : ''}</p>
        {!uid && <p className="text-sm text-amber-300">Sign in to play online.</p>}
        <button disabled={busy || !uid} className="rounded-xl bg-emerald-600 p-3 font-bold disabled:opacity-50" onClick={() => void run({ action: 'create', mode })}>Create Room</button>
        <button disabled={busy || !uid} className="rounded-xl bg-blue-600 p-3 font-bold disabled:opacity-50" onClick={() => { setError(''); setScreen('join'); }}>Join Room</button>
        {remembered && uid && <button disabled={busy} className="rounded-xl bg-white/10 p-3 font-bold" onClick={() => void run({ action: 'join', code: remembered, mode })}>Resume room {remembered}</button>}
      </div>}
      {screen === 'join' && <form className="grid gap-3" onSubmit={e => { e.preventDefault(); void run({ action: 'join', code: input, mode }); }}>
        <label className="text-sm" htmlFor="ludo-code">6-digit room code</label>
        <input id="ludo-code" inputMode="numeric" autoComplete="off" maxLength={6} value={input}
          onChange={e => setInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
          className="rounded-xl border border-indigo-400 bg-[#0a1030] p-3 text-center text-2xl tracking-[.3em]" placeholder="000000" />
        <button disabled={busy || !/^[1-9]\d{5}$/.test(input)} className="rounded-xl bg-blue-600 p-3 font-bold disabled:opacity-50">Join</button>
        <button type="button" onClick={() => setScreen('options')}>Back</button>
      </form>}
      {screen === 'room' && !room && <p>Connecting to room…</p>}
      {screen === 'room' && room?.status === 'waiting' && <div className="grid gap-3">
        <p className="text-center text-xs text-indigo-200">Room code</p>
        <strong className="select-all text-center text-3xl tracking-[.2em] text-amber-300">{code}</strong>
        <button className="rounded-xl bg-blue-600 p-2 font-bold" onClick={() => void copy()}>{copied ? 'Copied' : 'Copy Code'}</button>
        <p className="text-sm">Players {room.players.length}/{capacity} · Waiting for players</p>
        {Array.from({ length: capacity }, (_, i) => <div key={i} className="rounded-lg bg-white/10 p-3 text-sm">
          {room.players[i] ? room.players[i].name + (room.players[i].uid === uid ? ' (You)' : '') + (room.mode === '2v2' ? ' · Team ' + (room.players[i].team + 1) : '') : 'Waiting for player…'}
        </div>)}
        <button disabled={busy} onClick={() => void run({ action: 'leave', code })} className="rounded-lg bg-red-900/70 p-2">Leave room</button>
      </div>}
      {screen === 'room' && room && game && <div className="grid gap-3">
        <p className="text-center text-sm text-indigo-200">{room.mode === '2v2' ? 'Team 1: Yellow + Red · Team 2: Blue + Green' : 'Head-to-head'}</p>
        <p className="text-center font-bold">{game.phase === 'finished' ? 'Team ' + (game.winner + 1) + ' wins!' : room.players[game.turn].name + "'s turn · " + Math.max(0, Math.ceil((game.deadline - now) / 1000)) + 's'}</p>
        <div className="relative aspect-square w-full [container-type:size]">
          <LudoBoard seats={seats} activeColor={turnColor} movableTokenKeys={keys} canHumanPick={!busy && !animating && moves.length > 0}
            onSelectToken={(color, id) => { if (color === room.players[myIndex]?.color && moves.includes(id)) act('move', id); }}
            captureFlash={null} highlightDestCoord={null} />
        </div>
        <p className="text-center text-sm">Last roll: {game.roll || '—'}</p>
        {game.phase === 'roll' && game.turn === myIndex && <button disabled={busy || animating} onClick={() => act('roll')} className="rounded-xl bg-amber-500 p-3 font-black text-black">Roll Dice</button>}
        {game.phase === 'move' && game.turn === myIndex && <div className="grid gap-2">
          <p className="text-sm">Choose a pawn</p>
          <div className="flex gap-2">{moves.map(id => <button key={id} disabled={busy || animating} onClick={() => act('move', id)}
            className="flex-1 rounded-lg bg-blue-600 p-2">Pawn {id + 1}</button>)}</div>
        </div>}
        {game.phase === 'finished' && <button className="rounded-xl bg-blue-600 p-3" onClick={() => { saveCode(null); onClose(); }}>Done</button>}
      </div>}
    </div>
  </div>;
}

