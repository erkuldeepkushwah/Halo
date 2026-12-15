import React, { useEffect, useMemo, useRef, useState } from 'react';
import { X, Trophy } from 'lucide-react';
import { soundFX } from '../../../utils/sound';
import { LudoMatchScene } from './LudoMatchScene';
import { CountdownAvatar } from './LudoPieces';
import { calculateSeatScore, getTokenGridCoord, COLOR_THEME, type Coord, type LudoColor, type LudoSeat } from './ludoTypes';
import type { Room, Game } from './onlineLudoStore';

const colors: LudoColor[] = ['yellow', 'blue', 'red', 'green'];
type Modal = 'rules' | 'rank' | 'history' | 'leave' | 'result' | null;
type Roll = { revision: number; color: LudoColor; value: number; name: string };

export function OnlineMatchScene({ room, visual, animating, now, uid, busy, soundEnabled, error, playerStats,
  onToggleSound, onAction, onClose, practice = false }: {
  practice?: boolean; room: Room; visual: number[][] | null; animating: boolean; now: number; uid: string | undefined;
  busy: boolean; soundEnabled: boolean; error: string;
  playerStats?: { totalMatches?: number; totalWins?: number; totalLosses?: number }; onToggleSound: () => void;
  onAction: (action: 'roll' | 'move', id?: number) => void; onClose: () => void;
}) {
  const game = room.state!;
  const myIndex = room.players.findIndex(p => p.uid === uid);
  // Rotate colors into the viewer's perspective so their controls are always at bottom left.
  const myColor = room.players[myIndex]?.color ?? 'yellow';
  const display = (color: LudoColor): LudoColor =>
    colors[(colors.indexOf(color) - colors.indexOf(myColor) + 4) % 4];
  const [modal, setModal] = useState<Modal>(null);
  const [inspected, setInspected] = useState<LudoColor | null>(null);
  const [history, setHistory] = useState<Roll[]>([]);
  const [lastDice, setLastDice] = useState<Partial<Record<LudoColor, number>>>({});
  const [flash, setFlash] = useState<{ coord: Coord; id: number } | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const [bonus, setBonus] = useState(false);
  const previous = useRef<Game | null>(null);
  const flashTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const bannerTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const timeLeft = game.phase === 'finished' ? 0 : Math.max(0, Math.ceil((game.deadline - now) / 1000));
  const seats = useMemo<LudoSeat[]>(() => room.players.map((p, i) => {
    const color = display(p.color);
    const tokens = (visual?.[i] ?? game.tokens[i]).map((step, id) => ({ id, color, step }));
    return { color, name: p.name, avatarIndex: p.uid === uid ? 0 : (i % 3) + 1,
      isHuman: p.uid === uid, moverLabel: ['First Mover', 'Second Mover', 'Third Mover', 'Fourth Mover'][i],
      tokens, score: calculateSeatScore(tokens.map(t => ({ ...t, step: Math.max(0, t.step) }))),
      movesUsed: 0, skips: 0, hasLeft: false, cutsMade: 0, homesReached: tokens.filter(t => t.step === 56).length };
  }), [room, game, visual, uid, myColor]);
  const humanSeat = seats[myIndex];
  const activeSeat = seats[game.turn];
  const phase = game.phase === 'finished' ? 'finished' : animating ? 'animating' :
    game.phase === 'roll' ? 'waiting_roll' : 'choose_token';
  const movable = new Set<string>();
  if (game.phase === 'move' && game.turn === myIndex) {
    game.tokens[myIndex].forEach((step, id) => {
      if (step === -1 ? game.roll === 6 : step < 56 && step + game.roll <= 56)
        movable.add(`${humanSeat.color}-${id}`);
    });
  }
  const ranked = [...seats].sort((a, b) => b.score - a.score || b.homesReached - a.homesReached);
  const rank = Math.max(1, ranked.findIndex(s => s.isHuman) + 1);
  const inspectedSeat = seats.find(s => s.color === inspected);
  const ownHistory = history.filter(r => r.color === humanSeat?.color).slice(-9).reverse().map(r => r.value);

  useEffect(() => {
    const old = previous.current;
    previous.current = game;
    if (!old) {
      if (game.phase === 'move' && room.players[game.turn]) {
        setLastDice({ [display(room.players[game.turn].color)]: game.roll });
      }
      if (game.phase === 'finished') setModal('result');
      return;
    }
    if (game.revision <= old.revision) return;
    if (old.phase === 'roll' && old.deadline > now && game.roll >= 1) {
      const p = room.players[old.turn];
      if (p) {
        const color = display(p.color);
        setLastDice(v => ({ ...v, [color]: game.roll }));
        setHistory(v => [...v.slice(-199), { revision: game.revision, color, value: game.roll, name: p.name }]);
        soundFX.playLudo('roll');
      }
    }
    if (old.phase === 'move') {
      let captured = false;
      game.tokens.forEach((row, i) => row.forEach((step, id) => {
        if (step === -1 && old.tokens[i]?.[id] >= 0) captured = true;
      }));
      const mover = room.players[old.turn];
      const moved = game.tokens[old.turn]?.find((step, id) => step > old.tokens[old.turn][id]);
      if (captured && mover && moved !== undefined) {
        const coord = getTokenGridCoord(display(mover.color), moved);
        if (coord) {
          setFlash({ coord, id: Date.now() });
          if (flashTimer.current) clearTimeout(flashTimer.current);
          flashTimer.current = setTimeout(() => setFlash(null), 1100);
        }
        soundFX.playLudo('capture');
      } else if (moved === 56) soundFX.playLudoLanding();
      const extra = game.phase === 'roll' && game.turn === old.turn;
      setBonus(extra);
      if (extra) {
        setBanner(captured ? 'GOTI CUT! · BONUS SPIN' : moved === 56 ? 'HOME! · BONUS SPIN' : 'ROLLED 6 · EXTRA TURN');
        if (bannerTimer.current) clearTimeout(bannerTimer.current);
        bannerTimer.current = setTimeout(() => setBanner(null), 1800);
      }
    } else setBonus(false);
    if (game.phase === 'finished') {
      setModal('result');
      if (room.players[myIndex]?.team === game.winner) soundFX.playWin(); else soundFX.playLoss();
    }
  }, [game, room, now, myColor]);

  useEffect(() => {
    if (game.phase === 'roll' && game.turn === myIndex) soundFX.playLudoTurn();
    return () => soundFX.stopLudoTurn();
  }, [game.phase, game.turn, myIndex]);
  useEffect(() => {
    if (game.turn === myIndex && timeLeft > 0 && timeLeft <= 4) soundFX.playLudoCountdown(timeLeft);
    return () => soundFX.stopLudoCountdown();
  }, [timeLeft, game.turn, myIndex]);
  useEffect(() => () => {
    if (flashTimer.current) clearTimeout(flashTimer.current);
    if (bannerTimer.current) clearTimeout(bannerTimer.current);
  }, []);

  if (!humanSeat || !activeSeat) return <p>Connecting to match…</p>;
  return <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/85">
    <div className="relative w-full sm:max-w-[420px] h-[100dvh] max-h-[100dvh] sm:h-[850px] sm:max-h-[94dvh] sm:rounded-[26px] sm:border-[3px] sm:border-indigo-400/35 bg-[radial-gradient(ellipse_at_50%_22%,#20108a_0%,#130d63_48%,#070a3b_100%)] text-white flex flex-col overflow-hidden shadow-[0_24px_70px_rgba(0,0,0,0.85)]">
      <LudoMatchScene seats={seats} activeSeat={activeSeat} humanSeat={humanSeat} phase={phase}
        isBonusSpin={bonus} humanMovesLeft={0} humanLiveRank={rank} humanLivePrize={0}
        badgeValue={timeLeft + 's'} badgeLabel="TIME LEFT" sequenceEmpty="No rolls yet"
        timeLeft={timeLeft} soundEnabled={soundEnabled} lastDiceByColor={lastDice}
        currentDice={game.roll || 1} canHumanRoll={!busy && !animating && game.turn === myIndex && game.phase === 'roll'}
        canHumanPick={!busy && !animating && movable.size > 0} movableTokenKeys={movable}
        captureFlash={flash} bannerText={banner} upcomingMoves={ownHistory} showYardTokens
        onLeave={() => setModal(game.phase === 'finished' ? 'result' : 'leave')}
        onToggleSound={onToggleSound} onRules={() => setModal('rules')} onRank={() => setModal('rank')}
        onInspect={color => { setInspected(color); setModal(null); }} onRoll={() => onAction('roll')}
        onMove={(color, id) => { if (color === humanSeat.color && movable.has(color + '-' + id)) onAction('move', id); }}
        onViewAll={() => setModal('history')} />
      {error && <div role="alert" className="absolute bottom-3 left-3 right-3 z-40 rounded-xl bg-red-950 p-3 text-sm text-red-100 shadow-lg">{error}</div>}
      {(modal || inspectedSeat) && <div className="absolute inset-0 z-50 bg-black/75 backdrop-blur-[2px] flex items-center justify-center p-4"
        onClick={() => { setModal(null); setInspected(null); }}>
        <div className="w-full max-w-[356px] max-h-[85%] overflow-y-auto rounded-2xl bg-gradient-to-b from-[#1a2980] to-[#0f174a] border-2 border-amber-300/60 p-4 text-white shadow-2xl"
          onClick={e => e.stopPropagation()}>
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-arcade text-xl text-amber-300">
              {inspectedSeat ? 'Player Profile' : modal === 'rules' ? 'Ludo Rules' : modal === 'rank' ? 'Live Rank' :
                modal === 'history' ? 'Roll History' : modal === 'leave' ? 'Back to Lobby?' : 'Match Result'}
            </h3>
            <button aria-label="Close dialog" className="w-7 h-7 rounded-full bg-white/15 flex items-center justify-center"
              onClick={() => { setModal(null); setInspected(null); }}><X className="w-4 h-4" /></button>
          </div>
          {inspectedSeat && <div className="grid gap-3">
            <div className="flex items-center gap-3">
              <CountdownAvatar avatarIndex={inspectedSeat.avatarIndex} color={inspectedSeat.color}
                isActive={false} timeLeft={0} hasLeft={false} size={66} showTimerBadge={false} />
              <div><b>{inspectedSeat.name}{inspectedSeat.isHuman ? ' (You)' : ''}</b>
                <p className="text-xs text-indigo-200 capitalize">{inspectedSeat.color} · Score {inspectedSeat.score}</p></div>
            </div>
            {inspectedSeat.isHuman && playerStats && <div className="grid grid-cols-3 gap-2 text-center">
              {([['Total', playerStats.totalMatches], ['Win', playerStats.totalWins], ['Lose', playerStats.totalLosses]] as const).map(([label, value]) =>
                <div key={label} className="rounded-xl border border-indigo-300/30 bg-black/35 p-2">
                  <div className="text-[10px] font-bold uppercase text-sky-200">{label}</div>
                  <div className="text-xl font-black">{value ?? 0}</div>
                </div>)}
            </div>}
            <div className="rounded-xl bg-black/30 p-3 text-sm">Home: {inspectedSeat.homesReached}/4
              {room.mode === '2v2' && <> · Team {room.players[seats.indexOf(inspectedSeat)].team + 1}</>}
            </div>
          </div>}
          {modal === 'rules' && <ul className="space-y-2 text-xs text-indigo-100 leading-relaxed">
            <li>Roll a 6 to bring a pawn out of the yard. Move one legal pawn by the rolled number.</li>
            <li>Start and star squares are safe. Landing on an opponent elsewhere sends their pawn back to the yard.</li>
            <li>A 6, capture or home grants another turn. Exact rolls are needed to reach home.</li>
            <li>Each roll or move has a 60-second limit. In 2 vs 2, both teammates must bring all four pawns home to win.</li>
            <li>{practice ? 'Local practice with CPU opponents. No cash prizes.' : 'Online rooms are free play. Rolls are generated on the client.'}</li>
          </ul>}
          {(modal === 'rank' || modal === 'result') && <div className="space-y-2">
            {modal === 'result' && <p className="text-center font-black text-amber-300"><Trophy className="inline w-5 h-5 mr-1" />
              Team {(game.winner ?? 0) + 1} wins!</p>}
            {ranked.map((s, i) => <div key={s.color} className={`flex justify-between rounded-xl border px-3 py-2 text-sm ${s.isHuman ? 'border-amber-300 bg-amber-400/20' : 'border-indigo-300/30 bg-black/25'}`}>
              <b>#{i + 1} {s.name}{s.isHuman ? ' (You)' : ''}</b><span>{s.score} pts</span>
            </div>)}
            {modal === 'result' && <button onClick={onClose} className="w-full rounded-xl bg-amber-400 p-2 font-black text-amber-950">Back to Lobby</button>}
          </div>}
          {modal === 'history' && <div className="grid gap-1.5 text-sm">
            <p className="text-xs text-indigo-200">Rolls observed in this session</p>
            {history.length ? [...history].reverse().map(r => <div key={r.revision} className="flex justify-between rounded-lg bg-black/30 p-2"><span>{r.name}</span><b>{r.value}</b></div>) : <p>No rolls yet.</p>}
          </div>}
          {modal === 'leave' && <div className="grid gap-3 text-xs">
            <p>{practice ? 'Leaving ends this local practice match.' : 'The match stays active. Resume this room before your turn expires.'}</p>
            <div className="grid grid-cols-2 gap-2">
              <button onClick={() => setModal(null)} className="rounded-xl bg-white/15 p-2 font-bold">Stay & Play</button>
              <button onClick={onClose} className="rounded-xl bg-red-700 p-2 font-bold">Back to Lobby</button>
            </div>
          </div>}
        </div>
      </div>}
    </div>
  </div>;
}
