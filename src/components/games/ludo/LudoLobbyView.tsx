import './LudoLobby.css';
import { OnlineLudo } from './OnlineLudo';
import { SecureOnlineLudo } from './SecureOnlineLudo';
import React, { useEffect, useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronUp,
  Clock,
  Filter,
  HelpCircle,
  Users,
  Wallet,
} from 'lucide-react';
import {
  ContestFilter,
  LUDO_CONTESTS,
  LudoContest,
} from './ludoTypes';
import { soundFX } from '../../../utils/sound';

interface LudoLobbyViewProps {
  balance: number;
  soundEnabled?: boolean;
  playerStats?: { totalMatches?: number; totalWins?: number; totalLosses?: number };
  onToggleSound?: () => void;
  initialFilter: ContestFilter;
  gameMode?: 'ludo' | 'snakes';
  joinedContestId?: string | null;
  joinedSecondsLeft?: number | null;
  onBack: () => void;
  onJoinContest: (contest: LudoContest, remainingSec: number) => void;
  onOpenAddCash: () => void;
  onOpenRefer: () => void;
  onOpenRules: () => void;
}

const MATCH_COUNTDOWN_SECONDS = 60;

function getJoinedCount(contestId: string, round: number, elapsed: number): number {
  let seed = [...contestId].reduce(
    (hash, char) => Math.imul(hash ^ char.charCodeAt(0), 16777619),
    2166136261
  );
  seed = (seed ^ Math.imul(round + 1, 0x9e3779b1)) >>> 0;
  let nextJoinAt = 2 + (seed % 4);
  let count = 0;

  while (elapsed >= nextJoinAt) {
    count += 1;
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    nextJoinAt += 2 + (seed % 4);
  }

  return count;
}

const FILTER_TABS: { id: ContestFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: '1v1', label: '1v1 Battle' },
  { id: '1winner', label: '1 Winner' },
  { id: '2winners', label: '2 Winners' },
  { id: '3winners', label: '3 Winners' },
];

export const LudoLobbyView: React.FC<LudoLobbyViewProps> = ({
  balance,
  soundEnabled = true,
  playerStats,
  onToggleSound,
  initialFilter,
  gameMode = 'ludo',
  joinedContestId = null,
  joinedSecondsLeft = null,
  onBack,
  onJoinContest,
  onOpenAddCash,
  onOpenRefer,
  onOpenRules,
}) => {
  const [onlineMode, setOnlineMode] = useState<'1v1' | '2v2' | null>(null);
  const [filter, setFilter] = useState<ContestFilter>(initialFilter);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const [firstCountdowns] = useState(() => {
    const seconds = Array.from({ length: 55 }, (_, index) => index + 5);
    for (let index = seconds.length - 1; index > 0; index -= 1) {
      const swapIndex = Math.floor(Math.random() * (index + 1));
      [seconds[index], seconds[swapIndex]] = [seconds[swapIndex], seconds[index]];
    }
    return Object.fromEntries(LUDO_CONTESTS.map((contest, index) => [contest.id, seconds[index]]));
  });

  // Live 1s countdown ticker for tournament start timers
  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(id);
  }, []);

  const visibleContests =
    filter === 'all'
      ? LUDO_CONTESTS
      : LUDO_CONTESTS.filter((c) => c.filterKey === filter);

  const action = (callback: () => void) => () => {
    soundFX.playClick();
    callback();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85">
      <div className="ninja-lobby" data-game={gameMode}>
        <header>
          <button onClick={action(onBack)} aria-label="Back to main lobby"><ChevronLeft /></button>
          {gameMode === 'snakes' ? (
            <div className="flex items-center gap-2 mr-auto min-w-0">
              <img
                src="/assets/snakes-ladders/snakes-joined-clear.webp"
                alt="Snakes and Ladders"
                onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = "/assets/snakes-ladders/snakes-logo-new.webp"; }}
                referrerPolicy="no-referrer"
                className="w-9 h-7 rounded-md object-cover border border-amber-300/75 shadow shrink-0"
              />
              <span className="font-arcade text-[15px] tracking-wide text-[#ffe87a] truncate drop-shadow">
                SNAKES &amp; LADDERS
              </span>
            </div>
          ) : (
            <div className="ninja-brand" role="img" aria-label="Ludo Ninja" />
          )}
          <button className="ninja-help" onClick={action(onOpenRules)} aria-label="How to play"><HelpCircle /></button>
          <button className="ninja-wallet" onClick={action(onOpenAddCash)}>
            <Wallet /> ₹{balance.toFixed(2)}
          </button>
        </header>
        <nav aria-label="Contest filters">
          <button aria-label="Show all contests" onClick={action(() => setFilter('all'))}><Filter /></button>
          {FILTER_TABS.map(tab => (
            <button key={tab.id} aria-pressed={filter === tab.id}
              onClick={action(() => setFilter(tab.id))}>
              {tab.label}
            </button>
          ))}
        </nav>
        <div className="ninja-list">
          {gameMode === 'ludo' && <section className="mt-3 rounded-xl border border-emerald-400/40 bg-emerald-950/60 p-3">
            <h3 className="text-sm font-black text-white">Play Online</h3>
            <div className="mt-2 flex gap-2">
              {(['1v1', '2v2'] as const).map(mode => <button key={mode} type="button" className="flex-1 rounded-lg bg-emerald-600 py-2 text-sm font-bold text-white" onClick={action(() => setOnlineMode(mode))}>
                {mode === '1v1' ? '1 vs 1' : '2 vs 2'}
              </button>)}
            </div>
          </section>}
          <button className="ninja-invite" aria-label="Invite friends and earn up to ₹10,000"
            onClick={action(onOpenRefer)} />
          {visibleContests.map((contest) => {
            const isJoinedThis = joinedContestId === contest.id;
            const anotherJoined = Boolean(joinedContestId && !isJoinedThis);
            const firstCountdown = firstCountdowns[contest.id] ?? MATCH_COUNTDOWN_SECONDS;
            const firstMatchStarted = tick >= firstCountdown;
            const matchElapsed = Math.max(0, tick - firstCountdown);
            const matchRound = firstMatchStarted
              ? 1 + Math.floor(matchElapsed / MATCH_COUNTDOWN_SECONDS)
              : 0;
            const elapsedInRound = firstMatchStarted
              ? matchElapsed % MATCH_COUNTDOWN_SECONDS
              : tick;
            const baseRemSec = firstMatchStarted
              ? MATCH_COUNTDOWN_SECONDS - elapsedInRound
              : firstCountdown - tick;
            const remSec =
              isJoinedThis && joinedSecondsLeft !== null ? joinedSecondsLeft : baseRemSec;
            const joined = getJoinedCount(contest.id, matchRound, elapsedInRound);
            const isExpanded = expandedId === contest.id;
            const canAfford = balance >= contest.entry;

            return (
              <article key={contest.id + '-' + matchRound} data-match-round={matchRound} data-joined={isJoinedThis}>
                <h3 data-tone={contest.tagColor}>{contest.tag}</h3>
                <div className="ninja-row">
                  <div>
                    <button aria-expanded={isExpanded}
                      onClick={action(() => setExpandedId(isExpanded ? null : contest.id))}>
                      Prize Pool {isExpanded ? <ChevronUp /> : <ChevronDown />}
                    </button>
                    <strong>₹{contest.prizePool}</strong>
                  </div>
                  <div>
                    <time><Clock />00m {String(remSec).padStart(2, '0')}s</time>
                    <small>{isJoinedThis
                      ? remSec > 5 ? 'Match starts soon...' : 'Finding players...'
                      : `${contest.playerCount} Players · ${gameMode === 'snakes' ? '18 Moves' : '24 Steps'}`}</small>
                  </div>
                  <div>
                    {isJoinedThis ? 'Status' : 'Entry'}
                    <button className="ninja-entry" disabled={isJoinedThis || anotherJoined}
                      onClick={action(() => {
                        if (!canAfford) onOpenAddCash();
                        else onJoinContest(contest, baseRemSec);
                      })}>
                      {isJoinedThis ? 'Joined' : `₹${contest.entry}`}
                    </button>
                  </div>
                </div>
                {isExpanded && (
                  <div className="ninja-payouts">
                    <b>Rank Payouts</b>
                    {contest.payouts.map(p => (
                      <div key={p.rank}><span>Rank {p.rank}</span><b>₹{p.amount}</b></div>
                    ))}
                  </div>
                )}
                <footer><Users /> {joined} Joined</footer>
              </article>
            );
          })}
        </div>
      </div>
      {onlineMode && (import.meta.env.VITE_SECURE_LUDO_ENABLED === 'true' ? <SecureOnlineLudo mode={onlineMode} onClose={() => setOnlineMode(null)} soundEnabled={soundEnabled} onToggleSound={onToggleSound} playerStats={playerStats} /> : <OnlineLudo mode={onlineMode} onClose={() => setOnlineMode(null)} soundEnabled={soundEnabled} onToggleSound={onToggleSound} playerStats={playerStats} />)}
    </div>
  );
};


