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
  initialFilter: ContestFilter;
  joinedContestId?: string | null;
  joinedSecondsLeft?: number | null;
  onBack: () => void;
  onJoinContest: (contest: LudoContest, remainingSec: number) => void;
  onOpenAddCash: () => void;
  onOpenRefer: () => void;
  onOpenRules: () => void;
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
  initialFilter,
  joinedContestId = null,
  joinedSecondsLeft = null,
  onBack,
  onJoinContest,
  onOpenAddCash,
  onOpenRefer,
  onOpenRules,
}) => {
  const [filter, setFilter] = useState<ContestFilter>(initialFilter);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  // Live 1s countdown ticker for tournament start timers
  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(id);
  }, []);

  const visibleContests =
    filter === 'all'
      ? LUDO_CONTESTS
      : LUDO_CONTESTS.filter((c) => c.filterKey === filter);

  const tagBgClass = (color: LudoContest['tagColor']) => {
    if (color === 'emerald') return 'bg-gradient-to-r from-[#10b981] to-[#34d399] text-[#052e16]';
    if (color === 'amber') return 'bg-gradient-to-r from-[#f59e0b] to-[#fbbf24] text-[#451a03]';
    if (color === 'blue') return 'bg-gradient-to-r from-[#60a5fa] to-[#38bdf8] text-[#082f49]';
    return 'bg-gradient-to-r from-[#7dd3fc] to-[#38bdf8] text-[#082f49]';
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85">
      <div className="relative w-full sm:max-w-[420px] h-[100dvh] max-h-[100dvh] sm:h-[850px] sm:max-h-[94dvh] sm:rounded-[26px] sm:border-[3px] sm:border-indigo-400/30 bg-gradient-to-b from-[#0b133d] via-[#0d174a] to-[#080e2e] text-white flex flex-col overflow-hidden shadow-[0_24px_70px_rgba(0,0,0,0.85)]">
        {/* Top Bar (matches Screenshot 1) */}
        <div className="flex items-center justify-between px-3.5 pt-3 pb-2.5 bg-[#091033] border-b border-indigo-400/15 shrink-0">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                onBack();
              }}
              aria-label="Back to main lobby"
              className="w-8 h-8 rounded-full flex items-center justify-center text-white/90 hover:bg-white/10 active:scale-90 transition cursor-pointer"
            >
              <ChevronLeft className="w-6 h-6 stroke-[2.5]" />
            </button>
            <div className="w-8 h-8 rounded-lg overflow-hidden border border-indigo-300/40 bg-gradient-to-br from-purple-600 to-indigo-800 flex items-center justify-center shadow">
              <img
                src="/assets/sprites/ludo_2p.png"
                alt="Ludo Ninja"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <span className="font-extrabold text-[15px] tracking-wider uppercase text-white">
              NINJA
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                onOpenRules();
              }}
              aria-label="How to play Ludo Ninja"
              className="w-8 h-8 rounded-full border border-amber-300/60 bg-amber-400/10 text-amber-300 flex items-center justify-center active:scale-90 transition cursor-pointer"
            >
              <HelpCircle className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                onOpenAddCash();
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-gradient-to-b from-[#f7c96b] to-[#d9922c] border border-[#fde68a] text-[#3b1c00] font-extrabold text-xs tabular-nums shadow active:scale-95 transition cursor-pointer"
            >
              <Wallet className="w-3.5 h-3.5" />
              <span>₹{balance.toFixed(2)}</span>
            </button>
          </div>
        </div>

        {/* Horizontal Filter Bar */}
        <div className="flex items-center gap-2 px-3.5 py-2.5 overflow-x-auto shrink-0 border-b border-indigo-400/10">
          <span className="w-8 h-8 rounded-full bg-[#182463] border border-indigo-400/30 flex items-center justify-center text-amber-300 shrink-0">
            <Filter className="w-3.5 h-3.5" />
          </span>
          {FILTER_TABS.map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  soundFX.playClick();
                  setFilter(tab.id);
                }}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 transition cursor-pointer ${
                  active
                    ? 'bg-[#1c2b75] text-white border-[1.5px] border-white shadow-[0_0_10px_rgba(255,255,255,0.2)]'
                    : 'bg-[#131e54] text-indigo-200/80 border border-indigo-400/20 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto modal-scroll px-3.5 py-3 space-y-3">
          {/* Invite Friends Promo Banner (matches Screenshot 1) */}
          <div className="relative rounded-2xl overflow-hidden bg-gradient-to-r from-[#8b72f4] via-[#a385ff] to-[#b594ff] p-3.5 shadow-[0_8px_22px_rgba(79,70,229,0.35)] border border-white/25">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-12 h-12 rounded-xl bg-white/20 border border-white/40 flex items-center justify-center shrink-0 overflow-hidden">
                  <img
                    src="/assets/sprites/refer/rookie_medal.png"
                    alt="Invite reward"
                    referrerPolicy="no-referrer"
                    className="w-10 h-10 object-contain"
                  />
                </div>
                <div className="min-w-0">
                  <div className="text-[11px] font-bold text-white/95 leading-tight">
                    Friends invite karo,
                  </div>
                  <div
                    className="font-arcade text-[23px] leading-tight text-[#ffe14d]"
                    style={{ textShadow: '0 2px 0 #7c2d12' }}
                  >
                    ₹10,000
                  </div>
                  <div className="text-[11px] font-bold text-white/95 leading-none">
                    tak Kamao!
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  soundFX.playClick();
                  onOpenRefer();
                }}
                className="px-3.5 py-2 rounded-full bg-gradient-to-b from-[#ffe259] to-[#f59e0b] border border-[#fef08a] text-[#5c2200] font-black text-[11px] uppercase tracking-wide shadow-[0_3px_0_#92400e] active:scale-95 transition whitespace-nowrap shrink-0 cursor-pointer"
              >
                INVITE NOW
              </button>
            </div>
          </div>

          {/* Rules quick note */}
          <div className="flex items-center justify-between text-[11px] text-indigo-200/80 px-1">
            <span>24 Shared Moves · Same 1–6 (×4) Deck</span>
            <span className="text-amber-300 font-bold">30s Timer · Cut = Bonus Spin</span>
          </div>

          {/* Contest Cards */}
          {visibleContests.map((contest) => {
            const isJoinedThis = joinedContestId === contest.id;
            const anotherJoined = Boolean(joinedContestId && !isJoinedThis);
            const baseRemSec = 30 - ((tick + contest.countdownOffsetSec) % 30);
            const remSec =
              isJoinedThis && joinedSecondsLeft !== null ? joinedSecondsLeft : baseRemSec;
            const joined =
              contest.joinedBase + ((tick + contest.countdownOffsetSec) % 7) + (isJoinedThis ? 1 : 0);
            const isExpanded = expandedId === contest.id;
            const canAfford = balance >= contest.entry;

            return (
              <div
                key={contest.id}
                className={`relative rounded-2xl bg-gradient-to-b from-[#2042a8] via-[#1a338a] to-[#122261] border shadow-[0_8px_20px_rgba(0,0,0,0.45)] overflow-hidden transition ${
                  isJoinedThis
                    ? 'border-emerald-400/90 ring-2 ring-emerald-400/35'
                    : 'border-[#4f7bf5]/45'
                }`}
              >
                {/* Top Center Winner Tag */}
                <div className="flex justify-center">
                  <div
                    className={`px-5 py-1 rounded-b-xl font-black text-[11px] tracking-wider uppercase shadow ${tagBgClass(
                      contest.tagColor
                    )}`}
                  >
                    {contest.tag}
                  </div>
                </div>

                {/* Main Row */}
                <div className="px-3.5 pt-2 pb-3 flex items-center justify-between gap-2">
                  {/* Prize Pool */}
                  <div className="flex flex-col items-start">
                    <button
                      type="button"
                      onClick={() => {
                        soundFX.playClick();
                        setExpandedId(isExpanded ? null : contest.id);
                      }}
                      className="flex items-center gap-1 text-[11px] font-semibold text-indigo-100/85 mb-1 cursor-pointer"
                    >
                      <span>Prize Pool</span>
                      {isExpanded ? (
                        <ChevronUp className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5" />
                      )}
                    </button>
                    <div className="min-w-[88px] px-3 py-1.5 rounded-full bg-[#0d194a] border border-indigo-400/25 text-center font-black text-[16px] text-white tabular-nums">
                      ₹{contest.prizePool}
                    </div>
                  </div>

                  {/* Center Countdown & Player Count */}
                  <div className="flex flex-col items-center gap-1">
                    <div
                      className={`flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#0d194a]/90 border text-[11px] font-extrabold tabular-nums ${
                        isJoinedThis
                          ? 'border-emerald-400/70 text-emerald-300 animate-pulse'
                          : 'border-rose-400/30 text-rose-400'
                      }`}
                    >
                      <Clock className="w-3 h-3" />
                      <span>00m {String(remSec).padStart(2, '0')}s</span>
                    </div>
                    <span className="text-[10px] font-bold text-sky-200/85">
                      {isJoinedThis
                        ? remSec > 5
                          ? 'Match starts soon...'
                          : 'Finding players...'
                        : `${contest.playerCount} Players · 24 Steps`}
                    </span>
                  </div>

                  {/* Entry CTA */}
                  <div className="flex flex-col items-center">
                    <span className="text-[11px] font-semibold text-indigo-100/85 mb-1">
                      {isJoinedThis ? 'Status' : 'Entry'}
                    </span>
                    <button
                      type="button"
                      disabled={isJoinedThis || anotherJoined}
                      onClick={() => {
                        if (isJoinedThis || anotherJoined) return;
                        soundFX.playClick();
                        if (!canAfford) {
                          onOpenAddCash();
                        } else {
                          onJoinContest(contest, baseRemSec);
                        }
                      }}
                      className={`min-w-[86px] px-3.5 py-1.5 rounded-full font-black text-[14px] tabular-nums transition ${
                        isJoinedThis
                          ? 'bg-gradient-to-b from-[#34d399] to-[#059669] text-[#022c22] border border-emerald-200 shadow-[0_3px_0_#064e3b] cursor-default'
                          : anotherJoined
                          ? 'bg-slate-600/60 text-slate-300 border border-slate-400/30 opacity-55 cursor-not-allowed'
                          : contest.entry === 0
                          ? 'bg-gradient-to-b from-[#6ee7b7] to-[#10b981] text-[#052e16] border border-emerald-200 shadow-[0_3px_0_rgba(120,53,15,0.85)] active:scale-95 cursor-pointer'
                          : canAfford
                          ? 'bg-gradient-to-b from-[#f9c96c] to-[#e09934] text-[#3d1c00] border border-amber-100 shadow-[0_3px_0_rgba(120,53,15,0.85)] active:scale-95 cursor-pointer'
                          : 'bg-gradient-to-b from-[#fbbf24] to-[#d97706] text-[#451a03] border border-amber-200 shadow-[0_3px_0_rgba(120,53,15,0.85)] active:scale-95 cursor-pointer'
                      }`}
                    >
                      {isJoinedThis
                        ? 'Joined'
                        : contest.entry === 0
                        ? 'FREE'
                        : `₹${contest.entry}`}
                    </button>
                  </div>
                </div>

                {/* Expandable Prize Breakdown */}
                {isExpanded && (
                  <div className="mx-3 mb-2.5 px-3 py-2 rounded-xl bg-[#0a133c]/90 border border-indigo-400/25 space-y-1">
                    <div className="text-[10px] font-bold text-indigo-200 uppercase tracking-wider">
                      Rank Payouts
                    </div>
                    {contest.payouts.map((p) => (
                      <div
                        key={p.rank}
                        className="flex items-center justify-between text-xs font-bold"
                      >
                        <span className="text-sky-200">Rank {p.rank}</span>
                        <span className="text-amber-300 tabular-nums">₹{p.amount}</span>
                      </div>
                    ))}
                  </div>
                )}

                {/* Card Footer */}
                <div className="px-3.5 py-1.5 bg-[#0f1c54]/85 border-t border-indigo-300/15 flex items-center justify-between text-[10.5px] font-semibold text-indigo-200/85">
                  <span className="flex items-center gap-1 tabular-nums">
                    <Users className="w-3.5 h-3.5 text-sky-300" />
                    {joined} Joined
                  </span>
                  <span>
                    {contest.bonusUse > 0
                      ? `Use upto ₹${contest.bonusUse.toFixed(2)} Bonus`
                      : 'Practice & Win Real Coins'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
