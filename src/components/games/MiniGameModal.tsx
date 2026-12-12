import React, { useEffect, useRef, useState } from 'react';
import { Coins, Dices, Gem, Rocket, RotateCw, Trophy, X } from 'lucide-react';
import { GameItem } from '../../types/app';
import { soundFX } from '../../utils/sound';
import { GlossySparkBombSvg } from './mineSweeper/MineSweeperRoom';

interface MiniGameModalProps {
  game: GameItem;
  balance: number;
  onClose: () => void;
  onAdjustBalance: (delta: number, label: string, wagered: number) => void;
  onOpenAddCash: () => void;
}

const STAKES = [1, 2, 5, 10, 50];

export const MiniGameModal: React.FC<MiniGameModalProps> = ({
  game,
  balance,
  onClose,
  onAdjustBalance,
  onOpenAddCash,
}) => {
  const [stake, setStake] = useState<number>(balance >= 2 ? 2 : 1);
  const [statusMsg, setStatusMsg] = useState<string>('Place your stake & play!');

  const canAfford = balance >= stake;

  const StakeBar = ({ disabled }: { disabled?: boolean }) => (
    <div className="mb-3">
      <div className="flex items-center justify-between text-[11px] font-bold text-emerald-100/85 mb-1.5">
        <span>Select Stake</span>
        <span className="text-amber-300 tabular-nums">Wallet: ₹{balance.toFixed(2)}</span>
      </div>
      <div className="grid grid-cols-5 gap-1.5">
        {STAKES.map((s) => (
          <button
            key={s}
            type="button"
            disabled={disabled}
            onClick={() => {
              soundFX.playClick();
              setStake(s);
            }}
            className={`py-1.5 rounded-lg text-xs font-black tabular-nums border transition cursor-pointer ${
              stake === s
                ? 'bg-gradient-to-b from-amber-300 to-amber-500 border-white text-amber-950 shadow'
                : 'bg-black/35 border-emerald-400/25 text-white hover:border-amber-300/60'
            } ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
          >
            ₹{s}
          </button>
        ))}
      </div>
      {!canAfford && (
        <div className="mt-2 flex items-center justify-between rounded-lg bg-rose-950/70 border border-rose-400/40 px-2.5 py-1.5 text-[11px] text-rose-200">
          <span>Not enough balance for ₹{stake}.</span>
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenAddCash();
            }}
            className="px-2 py-0.5 rounded bg-amber-400 text-amber-950 font-black cursor-pointer"
          >
            Add Cash
          </button>
        </div>
      )}
    </div>
  );

  // ---------------- 1. COMING SOON (Stay tuned) ----------------
  if (game.engine === 'coming_soon') {
    return (
      <GameFrame game={game} onClose={onClose}>
        <div className="text-center py-6 space-y-3">
          <img
            src={game.sprite}
            alt={game.title}
            referrerPolicy="no-referrer"
            className="w-36 h-28 mx-auto rounded-xl object-cover border-2 border-amber-300/60 shadow-lg"
          />
          <h3 className="font-arcade text-2xl text-amber-300">Championship Mode Coming Soon!</h3>
          <p className="text-xs text-emerald-100/85 px-4 leading-relaxed">
            Weekly Ludo Knockout Tournaments with ₹50,000 prize pools are unlocking soon. Practice in 2 Players or 4 Players mode right now!
          </p>
          <button
            type="button"
            onClick={onClose}
            className="btn-green-pill-3d px-6 py-2 rounded-full text-sm font-black text-white cursor-pointer"
          >
            Back to Ludo Lobby
          </button>
        </div>
      </GameFrame>
    );
  }

  // ---------------- 2. LUDO MINI RACE ----------------
  if (game.engine === 'ludo') {
    return (
      <GameFrame game={game} onClose={onClose}>
        <LudoMiniGame
          game={game}
          stake={stake}
          canAfford={canAfford}
          StakeBar={StakeBar}
          onAdjustBalance={onAdjustBalance}
        />
      </GameFrame>
    );
  }

  // ---------------- 3. CRASH 999x ----------------
  if (game.engine === 'crash') {
    return (
      <GameFrame game={game} onClose={onClose}>
        <CrashMiniGame
          game={game}
          stake={stake}
          canAfford={canAfford}
          StakeBar={StakeBar}
          onAdjustBalance={onAdjustBalance}
        />
      </GameFrame>
    );
  }

  // ---------------- 4. SLOTS ----------------
  if (game.engine === 'slots') {
    return (
      <GameFrame game={game} onClose={onClose}>
        <SlotsMiniGame
          game={game}
          stake={stake}
          canAfford={canAfford}
          StakeBar={StakeBar}
          onAdjustBalance={onAdjustBalance}
        />
      </GameFrame>
    );
  }

  // ---------------- 5. MINE SWEEPER ----------------
  if (game.engine === 'mines') {
    return (
      <GameFrame game={game} onClose={onClose}>
        <MinesMiniGame
          game={game}
          stake={stake}
          canAfford={canAfford}
          StakeBar={StakeBar}
          onAdjustBalance={onAdjustBalance}
        />
      </GameFrame>
    );
  }

  // ---------------- 6. WIN GO LOTTERY ----------------
  if (game.engine === 'wingo') {
    return (
      <GameFrame game={game} onClose={onClose}>
        <WinGoMiniGame
          game={game}
          stake={stake}
          canAfford={canAfford}
          StakeBar={StakeBar}
          onAdjustBalance={onAdjustBalance}
        />
      </GameFrame>
    );
  }

  // ---------------- 7. PLINKO ----------------
  if (game.engine === 'plinko') {
    return (
      <GameFrame game={game} onClose={onClose}>
        <PlinkoMiniGame
          game={game}
          stake={stake}
          canAfford={canAfford}
          StakeBar={StakeBar}
          onAdjustBalance={onAdjustBalance}
        />
      </GameFrame>
    );
  }

  // ---------------- 8. ROULETTE (Zoo / Car) ----------------
  if (game.engine === 'roulette') {
    return (
      <GameFrame game={game} onClose={onClose}>
        <RouletteMiniGame
          game={game}
          stake={stake}
          canAfford={canAfford}
          StakeBar={StakeBar}
          onAdjustBalance={onAdjustBalance}
        />
      </GameFrame>
    );
  }

  // ---------------- 9. DUEL / CARDS (Dragon vs Tiger, Andar Bahar, Red vs Black, Teenpatti, Rummy, Call Break, Carrom, Cricket) ----------------
  return (
    <GameFrame game={game} onClose={onClose}>
      <DuelMiniGame
        game={game}
        stake={stake}
        canAfford={canAfford}
        statusMsg={statusMsg}
        setStatusMsg={setStatusMsg}
        StakeBar={StakeBar}
        onAdjustBalance={onAdjustBalance}
      />
    </GameFrame>
  );
};

/* ---------------- SHARED GAME FRAME ---------------- */
const GameFrame: React.FC<{
  game: GameItem;
  onClose: () => void;
  children: React.ReactNode;
}> = ({ game, onClose, children }) => (
  <div
    className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-[2px] p-3"
    onClick={onClose}
  >
    <div
      className="relative w-full max-w-[376px] rounded-2xl border-2 border-[#f1bd4f] bg-gradient-to-b from-[#0f5c41] via-[#093d2b] to-[#052318] shadow-[0_20px_50px_rgba(0,0,0,0.85)] overflow-hidden select-none"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between px-3.5 py-2.5 bg-gradient-to-r from-[#0d4d36] via-[#13694a] to-[#0d4d36] border-b border-amber-300/35">
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src={game.sprite}
            alt={game.title}
            referrerPolicy="no-referrer"
            className="w-9 h-9 rounded-full border border-amber-300 object-cover shrink-0"
          />
          <div className="min-w-0">
            <h2 className="font-arcade text-[19px] leading-tight text-[#ffe87a] truncate">
              {game.title}
            </h2>
            <div className="text-[10px] font-bold text-emerald-200/80 uppercase tracking-wider">
              {game.category} Table
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            soundFX.playClick();
            onClose();
          }}
          aria-label="Leave game"
          className="w-8 h-8 rounded-full bg-gradient-to-b from-[#ffe27a] to-[#c77508] border border-amber-100 text-[#5e2200] flex items-center justify-center active:scale-90 transition cursor-pointer shrink-0"
        >
          <X className="w-5 h-5 stroke-[3]" />
        </button>
      </div>
      <div className="p-3.5 max-h-[82dvh] overflow-y-auto modal-scroll">{children}</div>
    </div>
  </div>
);

/* ---------------- LUDO MINI GAME ---------------- */
const LudoMiniGame: React.FC<{
  game: GameItem;
  stake: number;
  canAfford: boolean;
  StakeBar: React.FC<{ disabled?: boolean }>;
  onAdjustBalance: (delta: number, label: string, wagered: number) => void;
}> = ({ game, stake, canAfford, StakeBar, onAdjustBalance }) => {
  const GOAL = 18;
  const is4P = game.id === 'ludo-4p' || game.id === 'ludo-2v2';
  const [inMatch, setInMatch] = useState(false);
  const [playerPos, setPlayerPos] = useState(0);
  const [botPos, setBotPos] = useState(0);
  const [dice, setDice] = useState(6);
  const [turn, setTurn] = useState<'player' | 'bot'>('player');
  const [msg, setMsg] = useState(`Win the ${GOAL}-step Ludo sprint for ${is4P ? '3x' : '1.9x'} payout!`);

  const startMatch = () => {
    if (!canAfford) return;
    soundFX.playClick();
    onAdjustBalance(-stake, `${game.title} Entry`, stake);
    setPlayerPos(0);
    setBotPos(0);
    setTurn('player');
    setInMatch(true);
    setMsg('Your turn! Tap Roll Dice.');
  };

  const rollDice = () => {
    if (!inMatch || turn !== 'player') return;
    soundFX.playClick();
    const roll = Math.floor(Math.random() * 6) + 1;
    setDice(roll);
    const nextPos = Math.min(GOAL, playerPos + roll);
    setPlayerPos(nextPos);

    if (nextPos >= GOAL) {
      const mult = is4P ? 3 : 1.9;
      const prize = Number((stake * mult).toFixed(2));
      soundFX.playWin();
      onAdjustBalance(prize, `${game.title} Victory`, 0);
      setMsg(`You reached Home first! Won ₹${prize.toFixed(2)}!`);
      setInMatch(false);
      return;
    }

    setTurn('bot');
    setMsg(`You rolled ${roll}! Opponent rolling...`);

    setTimeout(() => {
      const botRoll = Math.floor(Math.random() * 6) + 1;
      setDice(botRoll);
      setBotPos((prev) => {
        const nextBot = Math.min(GOAL, prev + botRoll);
        if (nextBot >= GOAL) {
          soundFX.playLoss();
          setMsg(`Opponent rolled ${botRoll} and reached Home! Try again.`);
          setInMatch(false);
        } else {
          setMsg(`Opponent rolled ${botRoll}. Your turn!`);
          setTurn('player');
        }
        return nextBot;
      });
    }, 650);
  };

  return (
    <div>
      <StakeBar disabled={inMatch} />

      <div className="rounded-xl bg-black/35 border border-emerald-400/25 p-3 mb-3 space-y-3">
        {/* Player Track */}
        <div>
          <div className="flex justify-between text-xs font-bold mb-1">
            <span className="text-lime-300">You (Green Token)</span>
            <span className="tabular-nums text-white">{playerPos}/{GOAL}</span>
          </div>
          <div className="h-4 rounded-full bg-emerald-950 border border-emerald-500/40 overflow-hidden p-0.5">
            <div
              className="h-full rounded-full bg-gradient-to-r from-lime-400 to-emerald-400 transition-all duration-300"
              style={{ width: `${Math.max(8, (playerPos / GOAL) * 100)}%` }}
            />
          </div>
        </div>

        {/* Bot Track */}
        <div>
          <div className="flex justify-between text-xs font-bold mb-1">
            <span className="text-rose-300">Opponent (Red Token)</span>
            <span className="tabular-nums text-white">{botPos}/{GOAL}</span>
          </div>
          <div className="h-4 rounded-full bg-emerald-950 border border-rose-500/40 overflow-hidden p-0.5">
            <div
              className="h-full rounded-full bg-gradient-to-r from-rose-500 to-orange-400 transition-all duration-300"
              style={{ width: `${Math.max(8, (botPos / GOAL) * 100)}%` }}
            />
          </div>
        </div>

        {/* Center Die */}
        <div className="flex flex-col items-center pt-1">
          <div className="w-14 h-14 rounded-xl bg-white border-2 border-amber-400 text-slate-900 font-arcade text-3xl flex items-center justify-center shadow-[0_6px_14px_rgba(0,0,0,0.45)]">
            {dice}
          </div>
          <p className="mt-2 text-xs font-semibold text-amber-200 text-center">{msg}</p>
        </div>
      </div>

      {!inMatch ? (
        <button
          type="button"
          disabled={!canAfford}
          onClick={startMatch}
          className="btn-green-pill-3d w-full py-2.5 rounded-xl text-sm font-black text-white flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
        >
          <Trophy className="w-4 h-4" />
          <span>START MATCH (₹{stake})</span>
        </button>
      ) : (
        <button
          type="button"
          disabled={turn !== 'player'}
          onClick={rollDice}
          className="btn-gold-pill-3d w-full py-2.5 rounded-xl text-sm font-black text-amber-950 flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
        >
          <Dices className="w-4 h-4" />
          <span>{turn === 'player' ? 'ROLL DICE' : 'OPPONENT TURN...'}</span>
        </button>
      )}
    </div>
  );
};

/* ---------------- CRASH 999x ---------------- */
const CrashMiniGame: React.FC<{
  game: GameItem;
  stake: number;
  canAfford: boolean;
  StakeBar: React.FC<{ disabled?: boolean }>;
  onAdjustBalance: (delta: number, label: string, wagered: number) => void;
}> = ({ game, stake, canAfford, StakeBar, onAdjustBalance }) => {
  const [phase, setPhase] = useState<'idle' | 'flying' | 'crashed' | 'cashed'>('idle');
  const [mult, setMult] = useState(1.0);
  const [history, setHistory] = useState<number[]>([2.41, 1.38, 5.12, 1.85]);
  const crashAtRef = useRef(2.0);
  const rafRef = useRef<number | null>(null);
  const startRef = useRef(0);

  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const launch = () => {
    if (!canAfford) return;
    soundFX.playClick();
    onAdjustBalance(-stake, `${game.title} Bet`, stake);
    crashAtRef.current = Number((1.15 + Math.random() * 4.5).toFixed(2));
    setMult(1.0);
    setPhase('flying');
    startRef.current = performance.now();

    const step = (now: number) => {
      const elapsed = (now - startRef.current) / 1000;
      const next = Number((1 + elapsed * 0.55 + elapsed * elapsed * 0.18).toFixed(2));
      if (next >= crashAtRef.current) {
        setMult(crashAtRef.current);
        setPhase('crashed');
        setHistory((h) => [crashAtRef.current, ...h.slice(0, 5)]);
        soundFX.playLoss();
        return;
      }
      setMult(next);
      rafRef.current = requestAnimationFrame(step);
    };
    rafRef.current = requestAnimationFrame(step);
  };

  const cashOut = () => {
    if (phase !== 'flying') return;
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    const win = Number((stake * mult).toFixed(2));
    soundFX.playWin();
    onAdjustBalance(win, `${game.title} Cashout ${mult.toFixed(2)}x`, 0);
    setPhase('cashed');
    setHistory((h) => [mult, ...h.slice(0, 5)]);
  };

  return (
    <div>
      <StakeBar disabled={phase === 'flying'} />

      <div className="flex items-center gap-1.5 mb-2 overflow-x-auto pb-1">
        {history.map((v, i) => (
          <span
            key={i}
            className={`px-2 py-0.5 rounded text-[10px] font-black tabular-nums ${
              v >= 2 ? 'bg-emerald-700/80 text-lime-200' : 'bg-rose-900/80 text-rose-200'
            }`}
          >
            {v.toFixed(2)}x
          </span>
        ))}
      </div>

      <div className="relative h-[156px] rounded-xl bg-gradient-to-b from-[#0b1536] via-[#13255c] to-[#09122b] border border-sky-400/35 flex flex-col items-center justify-center mb-3 overflow-hidden">
        <Rocket
          className={`w-10 h-10 mb-1 transition-transform duration-150 ${
            phase === 'flying'
              ? 'text-orange-400 -translate-y-2 scale-110'
              : phase === 'crashed'
              ? 'text-rose-500 rotate-90'
              : 'text-amber-300'
          }`}
        />
        <div
          className={`font-arcade text-4xl tabular-nums ${
            phase === 'crashed'
              ? 'text-rose-400'
              : phase === 'cashed'
              ? 'text-lime-300'
              : 'text-amber-300'
          }`}
        >
          {mult.toFixed(2)}x
        </div>
        <div className="text-[11px] font-bold text-sky-200 mt-1">
          {phase === 'idle' && 'Launch rocket and cash out before crash!'}
          {phase === 'flying' && `Cash out now for ₹${(stake * mult).toFixed(2)}`}
          {phase === 'crashed' && `CRASHED at ${mult.toFixed(2)}x!`}
          {phase === 'cashed' && `Cashed out! Won ₹${(stake * mult).toFixed(2)}!`}
        </div>
      </div>

      {phase === 'flying' ? (
        <button
          type="button"
          onClick={cashOut}
          className="btn-gold-pill-3d w-full py-3 rounded-xl text-base font-black text-amber-950 cursor-pointer tabular-nums"
        >
          CASH OUT ₹{(stake * mult).toFixed(2)}
        </button>
      ) : (
        <button
          type="button"
          disabled={!canAfford}
          onClick={launch}
          className="btn-green-pill-3d w-full py-3 rounded-xl text-sm font-black text-white disabled:opacity-50 cursor-pointer"
        >
          LAUNCH ROCKET (₹{stake})
        </button>
      )}
    </div>
  );
};

/* ---------------- SLOTS ---------------- */
const SlotsMiniGame: React.FC<{
  game: GameItem;
  stake: number;
  canAfford: boolean;
  StakeBar: React.FC<{ disabled?: boolean }>;
  onAdjustBalance: (delta: number, label: string, wagered: number) => void;
}> = ({ game, stake, canAfford, StakeBar, onAdjustBalance }) => {
  const symbolSets: Record<string, string[]> = {
    'golden-fever': ['⛏️', '💰', '💎', '🪙', '7️⃣'],
    'gold-train': ['🚂', '💰', '🔔', '⭐', '7️⃣'],
    'three-wishes': ['🧞', '🪔', '💎', '👑', '7️⃣'],
    'ganesha-gold': ['🐘', '🪷', '🪙', '👑', '7️⃣'],
    'jack-pot': ['🍒', '💎', '🔔', '🪙', '7️⃣'],
  };
  const symbols = symbolSets[game.id] || ['🪙', '💎', '🔔', '⭐', '7️⃣'];

  const [reels, setReels] = useState<string[]>([symbols[0], symbols[2], symbols[4]]);
  const [spinning, setSpinning] = useState(false);
  const [resultText, setResultText] = useState('Match 2 for 2x · Match 3 for 8x Jackpot!');

  const spin = () => {
    if (spinning || !canAfford) return;
    soundFX.playClick();
    onAdjustBalance(-stake, `${game.title} Spin`, stake);
    setSpinning(true);
    setResultText('Spinning reels...');

    setTimeout(() => {
      const r1 = symbols[Math.floor(Math.random() * symbols.length)];
      const r2 = symbols[Math.floor(Math.random() * symbols.length)];
      const r3 = symbols[Math.floor(Math.random() * symbols.length)];
      setReels([r1, r2, r3]);
      setSpinning(false);

      if (r1 === r2 && r2 === r3) {
        const win = stake * 8;
        soundFX.playWin();
        onAdjustBalance(win, `${game.title} 3x Jackpot`, 0);
        setResultText(`MEGA JACKPOT! Won ₹${win.toFixed(2)}!`);
      } else if (r1 === r2 || r2 === r3 || r1 === r3) {
        const win = stake * 2;
        soundFX.playCoin();
        onAdjustBalance(win, `${game.title} 2x Pair`, 0);
        setResultText(`Nice Pair! Won ₹${win.toFixed(2)}!`);
      } else {
        soundFX.playLoss();
        setResultText('No match this spin. Try again!');
      }
    }, 550);
  };

  return (
    <div>
      <StakeBar disabled={spinning} />
      <div className="rounded-xl bg-gradient-to-b from-[#4d1424] via-[#340b18] to-[#20060f] border-2 border-amber-400/70 p-4 mb-3">
        <div className="grid grid-cols-3 gap-2 mb-3">
          {reels.map((sym, idx) => (
            <div
              key={idx}
              className={`h-20 rounded-xl bg-gradient-to-b from-amber-50 to-amber-100 border-2 border-amber-500 flex items-center justify-center text-4xl shadow-inner ${
                spinning ? 'animate-pulse scale-95' : ''
              }`}
            >
              {sym}
            </div>
          ))}
        </div>
        <div className="text-center text-xs font-bold text-amber-200">{resultText}</div>
      </div>

      <button
        type="button"
        disabled={spinning || !canAfford}
        onClick={spin}
        className="btn-gold-pill-3d w-full py-3 rounded-xl text-base font-black text-amber-950 flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
      >
        <RotateCw className={`w-4 h-4 ${spinning ? 'animate-spin' : ''}`} />
        <span>{spinning ? 'SPINNING...' : `SPIN (₹${stake})`}</span>
      </button>
    </div>
  );
};

/* ---------------- MINE SWEEPER ---------------- */
const MinesMiniGame: React.FC<{
  game: GameItem;
  stake: number;
  canAfford: boolean;
  StakeBar: React.FC<{ disabled?: boolean }>;
  onAdjustBalance: (delta: number, label: string, wagered: number) => void;
}> = ({ game, stake, canAfford, StakeBar, onAdjustBalance }) => {
  const [playing, setPlaying] = useState(false);
  const [bombs, setBombs] = useState<number[]>([]);
  const [revealed, setRevealed] = useState<number[]>([]);
  const [boom, setBoom] = useState(false);
  const [msg, setMsg] = useState('Uncover diamonds & cash out before hitting a bomb!');

  const mult = Number((1 + revealed.length * 0.35).toFixed(2));

  const start = () => {
    if (!canAfford) return;
    soundFX.playClick();
    onAdjustBalance(-stake, `${game.title} Entry`, stake);
    const b = new Set<number>();
    while (b.size < 4) b.add(Math.floor(Math.random() * 16));
    setBombs(Array.from(b));
    setRevealed([]);
    setBoom(false);
    setPlaying(true);
    setMsg('Pick a tile! 4 hidden bombs on the 4x4 board.');
  };

  const pickTile = (idx: number) => {
    if (!playing || revealed.includes(idx)) return;
    if (bombs.includes(idx)) {
      soundFX.playLoss();
      setBoom(true);
      setPlaying(false);
      setMsg('BOOM! You hit a mine. Try another round!');
    } else {
      soundFX.playCoin();
      const next = [...revealed, idx];
      setRevealed(next);
      setMsg(`Safe Diamond! Current payout: ₹${(stake * (1 + next.length * 0.35)).toFixed(2)}`);
    }
  };

  const cashOut = () => {
    if (!playing || revealed.length === 0) return;
    const win = Number((stake * mult).toFixed(2));
    soundFX.playWin();
    onAdjustBalance(win, `${game.title} Cashout ${mult}x`, 0);
    setPlaying(false);
    setMsg(`Cashed out ₹${win.toFixed(2)} (${mult}x)!`);
  };

  return (
    <div>
      <StakeBar disabled={playing} />
      <div className="grid grid-cols-4 gap-2 mb-2.5 p-2 rounded-xl bg-black/35 border border-emerald-400/25">
        {Array.from({ length: 16 }, (_, idx) => {
          const isOpen = revealed.includes(idx);
          const isBomb = bombs.includes(idx);
          const roundEnded = !playing && (boom || revealed.length > 0);
          const showBomb = roundEnded && isBomb;
          const isUnpickedSafe = roundEnded && !isBomb && !isOpen;
          return (
            <button
              key={idx}
              type="button"
              onClick={() => pickTile(idx)}
              className={`h-12 rounded-lg border flex items-center justify-center transition cursor-pointer ${
                isOpen
                  ? 'bg-emerald-700/80 border-lime-300 text-amber-300'
                  : showBomb
                  ? 'bg-rose-900/90 border-rose-300'
                  : isUnpickedSafe
                  ? 'bg-emerald-950/75 border-emerald-400/50 text-emerald-300/80'
                  : 'bg-[#0e4a35] border-emerald-400/35 hover:border-amber-300 active:scale-95'
              }`}
            >
              {(isOpen || isUnpickedSafe) && (
                <Gem className={`w-5 h-5 ${isUnpickedSafe ? 'opacity-65' : ''}`} />
              )}
              {showBomb && <GlossySparkBombSvg className="w-10 h-10" />}
            </button>
          );
        })}
      </div>
      <div className="text-center text-xs font-bold text-amber-200 mb-2.5">{msg}</div>
      {playing ? (
        <button
          type="button"
          disabled={revealed.length === 0}
          onClick={cashOut}
          className="btn-gold-pill-3d w-full py-2.5 rounded-xl text-sm font-black text-amber-950 disabled:opacity-50 cursor-pointer tabular-nums"
        >
          CASH OUT ₹{(stake * mult).toFixed(2)} ({mult}x)
        </button>
      ) : (
        <button
          type="button"
          disabled={!canAfford}
          onClick={start}
          className="btn-green-pill-3d w-full py-2.5 rounded-xl text-sm font-black text-white disabled:opacity-50 cursor-pointer"
        >
          START MINES (₹{stake})
        </button>
      )}
    </div>
  );
};

/* ---------------- WIN GO LOTTERY ---------------- */
const WinGoMiniGame: React.FC<{
  game: GameItem;
  stake: number;
  canAfford: boolean;
  StakeBar: React.FC<{ disabled?: boolean }>;
  onAdjustBalance: (delta: number, label: string, wagered: number) => void;
}> = ({ game, stake, canAfford, StakeBar, onAdjustBalance }) => {
  const [pick, setPick] = useState<'Green' | 'Violet' | 'Red'>('Green');
  const [drawn, setDrawn] = useState<{ num: number; color: 'Green' | 'Violet' | 'Red' } | null>(
    null
  );
  const [drawing, setDrawing] = useState(false);

  const play = () => {
    if (drawing || !canAfford) return;
    soundFX.playClick();
    onAdjustBalance(-stake, `${game.title} (${pick})`, stake);
    setDrawing(true);

    setTimeout(() => {
      const num = Math.floor(Math.random() * 10);
      const color: 'Green' | 'Violet' | 'Red' =
        num === 0 || num === 5 ? 'Violet' : num % 2 === 1 ? 'Green' : 'Red';
      setDrawn({ num, color });
      setDrawing(false);

      if (color === pick) {
        const mult = pick === 'Violet' ? 4.5 : 1.95;
        const win = Number((stake * mult).toFixed(2));
        soundFX.playWin();
        onAdjustBalance(win, `${game.title} Win (${color} #${num})`, 0);
      } else {
        soundFX.playLoss();
      }
    }, 550);
  };

  return (
    <div>
      <StakeBar disabled={drawing} />
      <div className="grid grid-cols-3 gap-2 mb-3">
        {(
          [
            { id: 'Green', cls: 'bg-emerald-600 border-lime-300', mult: '1.95x' },
            { id: 'Violet', cls: 'bg-purple-600 border-purple-300', mult: '4.5x' },
            { id: 'Red', cls: 'bg-rose-600 border-rose-300', mult: '1.95x' },
          ] as const
        ).map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => {
              soundFX.playClick();
              setPick(c.id);
            }}
            className={`py-2.5 rounded-xl border-2 text-white font-black text-xs transition cursor-pointer ${
              c.cls
            } ${pick === c.id ? 'ring-2 ring-amber-300 scale-[1.03]' : 'opacity-75'}`}
          >
            <div>{c.id}</div>
            <div className="text-[10px] font-bold opacity-90">{c.mult}</div>
          </button>
        ))}
      </div>

      <div className="rounded-xl bg-black/35 border border-emerald-400/25 p-4 text-center mb-3">
        {drawn ? (
          <div className="flex flex-col items-center">
            <div
              className={`w-16 h-16 rounded-full border-4 border-white/80 flex items-center justify-center font-arcade text-3xl text-white shadow-lg ${
                drawn.color === 'Green'
                  ? 'bg-emerald-500'
                  : drawn.color === 'Violet'
                  ? 'bg-purple-600'
                  : 'bg-rose-500'
              }`}
            >
              {drawn.num}
            </div>
            <div className="mt-2 text-xs font-bold text-amber-200">
              Ball #{drawn.num} ({drawn.color}) · {drawn.color === pick ? 'YOU WON!' : 'Better luck next draw!'}
            </div>
          </div>
        ) : (
          <div className="text-xs font-bold text-emerald-100/80 py-4">
            Pick a color and tap Draw Ball!
          </div>
        )}
      </div>

      <button
        type="button"
        disabled={drawing || !canAfford}
        onClick={play}
        className="btn-gold-pill-3d w-full py-2.5 rounded-xl text-sm font-black text-amber-950 disabled:opacity-50 cursor-pointer"
      >
        {drawing ? 'DRAWING BALL...' : `DRAW BALL (₹${stake})`}
      </button>
    </div>
  );
};

/* ---------------- PLINKO ---------------- */
const PlinkoMiniGame: React.FC<{
  game: GameItem;
  stake: number;
  canAfford: boolean;
  StakeBar: React.FC<{ disabled?: boolean }>;
  onAdjustBalance: (delta: number, label: string, wagered: number) => void;
}> = ({ game, stake, canAfford, StakeBar, onAdjustBalance }) => {
  const buckets = [0.5, 1.2, 2.0, 5.0, 2.0, 1.2, 0.5];
  const [landedIdx, setLandedIdx] = useState<number | null>(null);
  const [dropping, setDropping] = useState(false);

  const drop = () => {
    if (dropping || !canAfford) return;
    soundFX.playClick();
    onAdjustBalance(-stake, `${game.title} Drop`, stake);
    setDropping(true);
    setLandedIdx(null);

    setTimeout(() => {
      const weights = [0, 1, 1, 2, 2, 3, 4, 4, 5, 5, 6];
      const idx = weights[Math.floor(Math.random() * weights.length)];
      setLandedIdx(idx);
      setDropping(false);
      const win = Number((stake * buckets[idx]).toFixed(2));
      onAdjustBalance(win, `${game.title} ${buckets[idx]}x`, 0);
      if (buckets[idx] >= 1) soundFX.playWin();
      else soundFX.playLoss();
    }, 500);
  };

  return (
    <div>
      <StakeBar disabled={dropping} />
      <div className="rounded-xl bg-[#27094d] border border-purple-400/40 p-3 mb-3">
        <div className="flex flex-col items-center gap-2.5 py-2">
          {[3, 4, 5, 6].map((pins) => (
            <div key={pins} className="flex items-center gap-5">
              {Array.from({ length: pins }).map((_, i) => (
                <span key={i} className="w-2.5 h-2.5 rounded-full bg-white shadow-[0_0_6px_#fff]" />
              ))}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1 mt-3">
          {buckets.map((m, idx) => (
            <div
              key={idx}
              className={`py-1.5 rounded text-center text-[10px] font-black tabular-nums border transition ${
                landedIdx === idx
                  ? 'bg-amber-400 text-amber-950 border-white scale-110 shadow-lg'
                  : 'bg-rose-700/80 text-white border-rose-300/40'
              }`}
            >
              {m}x
            </div>
          ))}
        </div>
      </div>

      <button
        type="button"
        disabled={dropping || !canAfford}
        onClick={drop}
        className="btn-gold-pill-3d w-full py-2.5 rounded-xl text-sm font-black text-amber-950 disabled:opacity-50 cursor-pointer"
      >
        {dropping ? 'DROPPING...' : `DROP BALL (₹${stake})`}
      </button>
    </div>
  );
};

/* ---------------- ROULETTE (Zoo / Car) ---------------- */
const RouletteMiniGame: React.FC<{
  game: GameItem;
  stake: number;
  canAfford: boolean;
  StakeBar: React.FC<{ disabled?: boolean }>;
  onAdjustBalance: (delta: number, label: string, wagered: number) => void;
}> = ({ game, stake, canAfford, StakeBar, onAdjustBalance }) => {
  const isCar = game.id === 'car-roulette';
  const items = isCar
    ? [
        { name: 'Porsche', icon: '🏎️', mult: 5 },
        { name: 'BMW', icon: '🚙', mult: 3 },
        { name: 'Audi', icon: '🚗', mult: 3 },
        { name: 'Ferrari', icon: '🏁', mult: 8 },
        { name: 'Benz', icon: '🚘', mult: 4 },
        { name: 'Taxi', icon: '🚕', mult: 2 },
      ]
    : [
        { name: 'Parrot', icon: '🦜', mult: 3 },
        { name: 'Lion', icon: '🦁', mult: 6 },
        { name: 'Panda', icon: '🐼', mult: 4 },
        { name: 'Rabbit', icon: '🐰', mult: 2 },
        { name: 'Eagle', icon: '🦅', mult: 5 },
        { name: 'Shark', icon: '🦈', mult: 8 },
      ];

  const [selected, setSelected] = useState(0);
  const [winner, setWinner] = useState<number | null>(null);
  const [spinning, setSpinning] = useState(false);

  const spin = () => {
    if (spinning || !canAfford) return;
    soundFX.playClick();
    onAdjustBalance(-stake, `${game.title} (${items[selected].name})`, stake);
    setSpinning(true);
    let ticks = 0;
    const target = Math.floor(Math.random() * items.length);
    const interval = setInterval(() => {
      ticks += 1;
      setWinner(ticks % items.length);
      if (ticks > 12 + target) {
        clearInterval(interval);
        setWinner(target);
        setSpinning(false);
        if (target === selected) {
          const win = stake * items[target].mult;
          soundFX.playWin();
          onAdjustBalance(win, `${game.title} ${items[target].name} ${items[target].mult}x`, 0);
        } else {
          soundFX.playLoss();
        }
      }
    }, 80);
  };

  return (
    <div>
      <StakeBar disabled={spinning} />
      <div className="grid grid-cols-3 gap-2 mb-3">
        {items.map((it, idx) => (
          <button
            key={it.name}
            type="button"
            onClick={() => {
              soundFX.playClick();
              setSelected(idx);
            }}
            className={`p-2.5 rounded-xl border-2 text-center transition cursor-pointer ${
              winner === idx
                ? 'bg-amber-400 border-white text-amber-950 scale-105 shadow-lg'
                : selected === idx
                ? 'bg-emerald-700 border-amber-300 text-white'
                : 'bg-black/35 border-emerald-400/25 text-white/90'
            }`}
          >
            <div className="text-2xl">{it.icon}</div>
            <div className="text-[11px] font-black">{it.name}</div>
            <div className="text-[10px] font-bold opacity-85">{it.mult}x</div>
          </button>
        ))}
      </div>
      <button
        type="button"
        disabled={spinning || !canAfford}
        onClick={spin}
        className="btn-green-pill-3d w-full py-2.5 rounded-xl text-sm font-black text-white disabled:opacity-50 cursor-pointer"
      >
        {spinning ? 'SPINNING WHEEL...' : `BET ON ${items[selected].name.toUpperCase()} (₹${stake})`}
      </button>
    </div>
  );
};

/* ---------------- DUEL / CARD TABLE ---------------- */
const DuelMiniGame: React.FC<{
  game: GameItem;
  stake: number;
  canAfford: boolean;
  statusMsg: string;
  setStatusMsg: (m: string) => void;
  StakeBar: React.FC<{ disabled?: boolean }>;
  onAdjustBalance: (delta: number, label: string, wagered: number) => void;
}> = ({ game, stake, canAfford, statusMsg, setStatusMsg, StakeBar, onAdjustBalance }) => {
  const labels: Record<string, [string, string]> = {
    'dragon-tiger': ['DRAGON', 'TIGER'],
    'andar-bahar': ['ANDAR', 'BAHAR'],
    'red-vs-black': ['RED ♥', 'BLACK ♠'],
    'cricket-battle': ['SIX (WIN)', 'OUT (BOWL)'],
    carrom: ['WHITE COIN', 'BLACK COIN'],
    teenpatti: ['PLAYER A', 'PLAYER B'],
    rummy: ['PURE SEQ', 'HIGH HAND'],
    'call-break': ['SPADE TRUMP', 'HIGH CARD'],
  };
  const [leftLabel, rightLabel] = labels[game.id] || ['SIDE A', 'SIDE B'];
  const [side, setSide] = useState<'left' | 'right'>('left');
  const [cards, setCards] = useState<{ l: string; r: string } | null>(null);
  const [dealing, setDealing] = useState(false);

  const ranks = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
  const suits = ['♠', '♥', '♦', '♣'];

  const deal = () => {
    if (dealing || !canAfford) return;
    soundFX.playClick();
    onAdjustBalance(-stake, `${game.title} (${side === 'left' ? leftLabel : rightLabel})`, stake);
    setDealing(true);
    setStatusMsg('Dealing cards...');

    setTimeout(() => {
      const lIdx = Math.floor(Math.random() * ranks.length);
      let rIdx = Math.floor(Math.random() * ranks.length);
      if (rIdx === lIdx) rIdx = (rIdx + 1) % ranks.length;

      const lCard = `${ranks[lIdx]}${suits[Math.floor(Math.random() * 4)]}`;
      const rCard = `${ranks[rIdx]}${suits[Math.floor(Math.random() * 4)]}`;
      setCards({ l: lCard, r: rCard });
      setDealing(false);

      const winner: 'left' | 'right' = lIdx > rIdx ? 'left' : 'right';
      if (winner === side) {
        const win = Number((stake * 1.95).toFixed(2));
        soundFX.playWin();
        onAdjustBalance(win, `${game.title} Win`, 0);
        setStatusMsg(`${winner === 'left' ? leftLabel : rightLabel} Wins! +₹${win.toFixed(2)}`);
      } else {
        soundFX.playLoss();
        setStatusMsg(`${winner === 'left' ? leftLabel : rightLabel} Wins! Try next round.`);
      }
    }, 500);
  };

  return (
    <div>
      <StakeBar disabled={dealing} />
      <div className="grid grid-cols-2 gap-2.5 mb-3">
        <button
          type="button"
          onClick={() => {
            soundFX.playClick();
            setSide('left');
          }}
          className={`p-3 rounded-xl border-2 text-center transition cursor-pointer ${
            side === 'left'
              ? 'bg-gradient-to-b from-amber-500/40 to-amber-900/50 border-amber-300 shadow-lg'
              : 'bg-black/30 border-emerald-400/25'
          }`}
        >
          <div className="text-xs font-black text-amber-200 mb-2">{leftLabel}</div>
          <div className="mx-auto w-14 h-20 rounded-lg bg-white text-slate-900 font-black text-2xl flex items-center justify-center shadow">
            {cards ? cards.l : '?'}
          </div>
          <div className="mt-1.5 text-[10px] font-bold text-emerald-200">1.95x</div>
        </button>

        <button
          type="button"
          onClick={() => {
            soundFX.playClick();
            setSide('right');
          }}
          className={`p-3 rounded-xl border-2 text-center transition cursor-pointer ${
            side === 'right'
              ? 'bg-gradient-to-b from-rose-500/40 to-rose-900/50 border-amber-300 shadow-lg'
              : 'bg-black/30 border-emerald-400/25'
          }`}
        >
          <div className="text-xs font-black text-rose-200 mb-2">{rightLabel}</div>
          <div className="mx-auto w-14 h-20 rounded-lg bg-white text-slate-900 font-black text-2xl flex items-center justify-center shadow">
            {cards ? cards.r : '?'}
          </div>
          <div className="mt-1.5 text-[10px] font-bold text-emerald-200">1.95x</div>
        </button>
      </div>

      <div className="text-center text-xs font-bold text-amber-200 mb-3">{statusMsg}</div>

      <button
        type="button"
        disabled={dealing || !canAfford}
        onClick={deal}
        className="btn-gold-pill-3d w-full py-2.5 rounded-xl text-sm font-black text-amber-950 flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
      >
        <Coins className="w-4 h-4" />
        <span>{dealing ? 'DEALING...' : `PLAY ${side === 'left' ? leftLabel : rightLabel} (₹${stake})`}</span>
      </button>
    </div>
  );
};
