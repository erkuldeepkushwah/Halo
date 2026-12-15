import React, { useEffect, useRef, useState } from 'react';
import { onValue, ref } from 'firebase/database';
import { auth, db } from '../../../firebase';
import { OnlineMatchScene } from './OnlineMatchScene';
import { useAnimatedTokens } from './useAnimatedLudoTokens';
import type { Game, Room } from './onlineLudoStore';
import { secureRoomCall, SECURE_STAKES, type SecureMode, type RoomQuote } from './secureLudoClient';

type Props = {
  mode: SecureMode; onClose: () => void; soundEnabled?: boolean; onToggleSound?: () => void;
  playerStats?: { totalMatches?: number; totalWins?: number; totalLosses?: number };
};
type SecureRoom = Room & { stake: number; code: string };
const key = (uid: string) => 'halo-secure-ludo:' + uid;
function stored(uid?: string) {
  try { return uid ? localStorage.getItem(key(uid)) : null; } catch { return null; }
}
function remember(uid: string, code: string | null) {
  try { if (code) localStorage.setItem(key(uid), code); else localStorage.removeItem(key(uid)); } catch { /* optional */ }
}
export function SecureOnlineLudo({ mode, onClose, soundEnabled = true, onToggleSound = () => {}, playerStats }: Props) {
  const uid = auth.currentUser?.uid;
  const [screen, setScreen] = useState<'options'|'join'|'confirm'|'room'>('options');
  const [stake, setStake] = useState<number>(0);
  const [input, setInput] = useState('');
  const [code, setCode] = useState('');
  const [quote, setQuote] = useState<RoomQuote | null>(null);
  const [room, setRoom] = useState<SecureRoom | null>(null);
  const [balance, setBalance] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [now, setNow] = useState(Date.now());
  const createRequest = useRef<{ stake: number; id: string } | null>(null);
  const busyRef = useRef(false);
  const offset = useRef(0);
  const timeoutAttempt = useRef(0);
  useEffect(() => {
    const stopTime = onValue(ref(db, '.info/serverTimeOffset'), s => { offset.current = Number(s.val()) || 0; });
    const timer = window.setInterval(() => setNow(Date.now() + offset.current), 1000);
    return () => { stopTime(); window.clearInterval(timer); };
  }, []);
  useEffect(() => {
    setBalance(null);
    if (!uid) return;
    return onValue(ref(db, 'haloEconomy/wallets/' + uid), s => {
      const total = s.val()?.total;
      setBalance(Number.isSafeInteger(total) && total >= 0 ? total / 100 : null);
    }, () => setError('Secure wallet unavailable.'));
  }, [uid]);
  useEffect(() => {
    if (!code || screen !== 'room' || !uid) return;
    return onValue(ref(db, 'haloEconomy/rooms/' + code), s => {
      const next = s.val() as SecureRoom | null;
      if (!next?.players?.some(p => p.uid === uid)) {
        remember(uid, null); setRoom(null); setScreen('options'); setError('Room unavailable.'); return;
      }
      setRoom(next);
      if (next.status === 'closed') {
        remember(uid, null); setRoom(null); setScreen('options'); setError('Room closed. Any held entry is refunded by the server.');
      }
    }, () => setError('Room sync unavailable.'));
  }, [code, screen, uid]);
  async function run(data: Record<string, unknown>, done?: (reply: Awaited<ReturnType<typeof secureRoomCall>>) => void) {
    if (busyRef.current) return;
    busyRef.current = true; setBusy(true); setError('');
    try { const result = await secureRoomCall(data); done?.(result); }
    catch (e) { setError(e instanceof Error ? e.message : 'Request failed. Please retry.'); }
    finally { busyRef.current = false; setBusy(false); }
  }
  function open(c: string) {
    if (!uid) return;
    remember(uid, c); setCode(c); setRoom(null); setScreen('room');
  }
  function create() {
    if (!createRequest.current || createRequest.current.stake !== stake)
      createRequest.current = { stake, id: crypto.randomUUID() };
    void run({ action: 'create', mode, stake, requestId: createRequest.current.id }, r => {
      createRequest.current = null; open(r.code);
    });
  }
  function review() {
    void run({ action: 'quote', code: input }, r => {
      if (r.mode !== mode || !SECURE_STAKES.some(s => s === r.stake)) {
        setError('This room has a different mode or entry.'); return;
      }
      setQuote(r as RoomQuote); setScreen('confirm');
    });
  }
  function join() {
    if (!quote) return;
    void run({ action: 'join', code: quote.code, mode, stake: quote.stake }, r => open(r.code));
  }
  const game: Game | undefined = room?.state;
  const { visual, animating } = useAnimatedTokens(game);
  useEffect(() => {
    if (!game || room?.status !== 'playing' || now < game.deadline || busy ||
        Date.now() - timeoutAttempt.current < 5000) return;
    timeoutAttempt.current = Date.now();
    void run({ action: 'timeout', code, revision: game.revision });
  }, [game, room?.status, now, busy, code]);
  if (screen === 'room' && room?.status === 'playing' && game ||
      screen === 'room' && room?.status === 'finished' && game) {
    return <OnlineMatchScene room={room!} visual={visual} animating={animating} now={now} uid={uid}
      busy={busy} error={error} playerStats={playerStats} soundEnabled={soundEnabled} onToggleSound={onToggleSound}
      onAction={(action, tokenId) => { if (game) void run({ action, code, revision: game.revision, tokenId }); }}
      onClose={() => { if (uid && room?.status === 'finished') remember(uid, null); onClose(); }} />;
  }
  const saved = stored(uid);
  return <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 p-3" role="dialog" aria-modal="true" aria-label="Secure Online Ludo">
    <div className="w-full max-w-[440px] max-h-[95dvh] overflow-y-auto rounded-2xl border border-indigo-400/40 bg-[#101944] p-4 text-white shadow-2xl">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-lg font-black">Online Ludo · {mode}</h2>
        <button onClick={onClose} aria-label="Close">✕</button>
      </div>
      <p className="mb-3 text-sm text-indigo-200">Main wallet: {balance === null ? 'Unavailable' : '₹' + balance.toFixed(2)}</p>
      {error && <p role="alert" className="mb-3 rounded bg-red-950 p-2 text-sm">{error}</p>}
      {screen === 'options' && <div className="grid gap-3">
        <label htmlFor="secure-stake">Entry amount</label>
        <select id="secure-stake" value={stake} onChange={e => setStake(Number(e.target.value))} className="rounded bg-[#0a1030] p-3">
          {SECURE_STAKES.map(s => <option key={s} value={s}>{s ? '₹' + s : 'Free'}</option>)}
        </select>
        <button disabled={busy || !uid || balance === null || balance < stake} onClick={create} className="rounded-xl bg-emerald-600 p-3 font-bold disabled:opacity-50">Create Room</button>
        <button disabled={busy || !uid} onClick={() => { setError(''); setScreen('join'); }} className="rounded-xl bg-blue-600 p-3 font-bold">Join Room</button>
        {saved && <button onClick={() => open(saved)} className="rounded-xl bg-white/10 p-3">Resume {saved}</button>}
      </div>}
      {screen === 'join' && <form className="grid gap-3" onSubmit={e => { e.preventDefault(); review(); }}>
        <label htmlFor="secure-code">6-digit room code</label>
        <input id="secure-code" inputMode="numeric" maxLength={6} value={input} onChange={e => setInput(e.target.value.replace(/\D/g, '').slice(0,6))} className="rounded bg-[#0a1030] p-3" />
        <button disabled={busy || !/^[1-9]\d{5}$/.test(input)} className="rounded bg-blue-600 p-3 disabled:opacity-50">Review room</button>
        <button type="button" onClick={() => setScreen('options')}>Back</button>
      </form>}
      {screen === 'confirm' && quote && <div className="grid gap-3">
        <p>{quote.mode} · {quote.stake ? '₹' + quote.stake : 'Free'} entry · {quote.joined}/{quote.capacity} players</p>
        <button disabled={busy || balance === null || balance < quote.stake} onClick={join} className="rounded bg-emerald-600 p-3 disabled:opacity-50">Confirm {quote.stake ? '₹' + quote.stake + ' entry' : 'free entry'}</button>
        <button onClick={() => setScreen('join')}>Back</button>
      </div>}
      {screen === 'room' && !room && <p>Connecting…</p>}
      {screen === 'room' && room?.status === 'waiting' && <div className="grid gap-3">
        <p>Room code</p><strong className="select-all text-3xl tracking-widest">{code}</strong>
        <button onClick={() => void navigator.clipboard.writeText(code).catch(() => setError('Copy unavailable.'))} className="rounded bg-blue-600 p-2">Copy Code</button>
        <p>{room.players.length}/{mode === '1v1' ? 2 : 4} players · {room.stake ? '₹' + room.stake / 100 : 'Free'}</p>
        {room.players.map(p => <p key={p.uid}>{p.name}{p.uid === uid ? ' (You)' : ''}</p>)}
        {room.owner === uid && <button disabled={busy} onClick={() => void run({ action: 'close', code }, () => {
          if (uid) remember(uid, null); setRoom(null); setScreen('options');
        })} className="rounded bg-red-900 p-2">Close room & refund</button>}
      </div>}
    </div>
  </div>;
}
