import React, { useEffect, useRef, useState } from 'react';
import { HelpCircle, Menu, Share2, X } from 'lucide-react';
import { PlayerState, TigerKingEntry } from '../../types/app';
import { soundFX } from '../../utils/sound';

const KYC_STORAGE_KEY = 'royal_ludo_kyc_v1';

interface RankingEntry {
  rank: number;
  name: string;
  totalBet: string;
  bonus: string;
  vip: number;
  avatar: string;
  ringClass: string;
  badgeBg: string;
  crown?: boolean;
  isSelf?: boolean;
}

const RANKING_5000_LIST: RankingEntry[] = [
  {
    rank: 1,
    name: 'akq',
    totalBet: '₹95,410',
    bonus: '₹ 5,000',
    vip: 6,
    avatar: '/assets/sprites/dvt/seat_1.png',
    ringClass: 'from-amber-200 via-yellow-400 to-orange-500',
    badgeBg: 'bg-orange-600',
    crown: true,
  },
  {
    rank: 2,
    name: 'Mgvasan',
    totalBet: '₹58,532',
    bonus: '₹ 3,000',
    vip: 8,
    avatar: '/assets/sprites/avatar.png',
    ringClass: 'from-yellow-200 via-amber-400 to-red-500',
    badgeBg: 'bg-red-600',
    crown: true,
  },
  {
    rank: 3,
    name: 'Sikkandar',
    totalBet: '₹36,235',
    bonus: '₹ 1,000',
    vip: 6,
    avatar: '/assets/sprites/dvt/seat_5.png',
    ringClass: 'from-amber-200 via-yellow-400 to-orange-500',
    badgeBg: 'bg-orange-600',
    crown: true,
  },
  {
    rank: 4,
    name: 'Phone_4627959',
    totalBet: '₹11,718.5',
    bonus: '₹ 30',
    vip: 2,
    avatar: '/assets/sprites/dvt/seat_2.png',
    ringClass: 'from-yellow-200 via-amber-400 to-yellow-600',
    badgeBg: 'bg-amber-600',
  },
  {
    rank: 5,
    name: 'Phone_4594938',
    totalBet: '₹8,129',
    bonus: '₹ 30',
    vip: 3,
    avatar: '/assets/sprites/dvt/seat_3.png',
    ringClass: 'from-sky-200 via-blue-400 to-indigo-600',
    badgeBg: 'bg-blue-600',
  },
  {
    rank: 6,
    name: 'Rajesh_9082',
    totalBet: '₹6,450',
    bonus: '₹ 30',
    vip: 4,
    avatar: '/assets/sprites/dvt/seat_4.png',
    ringClass: 'from-purple-300 via-fuchsia-400 to-purple-700',
    badgeBg: 'bg-purple-600',
  },
  {
    rank: 7,
    name: 'Vikram_771',
    totalBet: '₹4,920',
    bonus: '₹ 30',
    vip: 2,
    avatar: '/assets/sprites/dvt/seat_6.png',
    ringClass: 'from-amber-200 via-amber-400 to-amber-600',
    badgeBg: 'bg-amber-600',
  },
  {
    rank: 8,
    name: 'Deepak_5512',
    totalBet: '₹3,210',
    bonus: '₹ 30',
    vip: 1,
    avatar: '/assets/sprites/dvt/seat_1.png',
    ringClass: 'from-sky-200 via-sky-400 to-blue-600',
    badgeBg: 'bg-sky-600',
  },
  {
    rank: 9,
    name: 'Neha_Queen',
    totalBet: '₹2,640',
    bonus: '₹ 30',
    vip: 3,
    avatar: '/assets/sprites/dvt/seat_2.png',
    ringClass: 'from-sky-200 via-blue-400 to-indigo-600',
    badgeBg: 'bg-blue-600',
  },
  {
    rank: 10,
    name: 'Arjun_990',
    totalBet: '₹1,890',
    bonus: '₹ 30',
    vip: 1,
    avatar: '/assets/sprites/dvt/seat_3.png',
    ringClass: 'from-slate-200 via-slate-400 to-slate-600',
    badgeBg: 'bg-slate-600',
  },
];

const TIGER_KING_LIST: Array<RankingEntry & { betNum: number }> = [
  {
    rank: 1,
    name: 'Player_4605114',
    betNum: 85000,
    totalBet: '₹85,000',
    bonus: '₹ 10,000',
    vip: 1,
    avatar: '/assets/sprites/avatar.png',
    ringClass: 'from-sky-100 via-sky-300 to-blue-500',
    badgeBg: 'bg-sky-600',
  },
  {
    rank: 2,
    name: 'Player_4615901',
    betNum: 84000,
    totalBet: '₹84,000',
    bonus: '₹ 2,000',
    vip: 1,
    avatar: '/assets/sprites/avatar.png',
    ringClass: 'from-sky-100 via-sky-300 to-blue-500',
    badgeBg: 'bg-sky-600',
  },
  {
    rank: 3,
    name: 'AdhEeRa',
    betNum: 28673,
    totalBet: '₹28,673',
    bonus: '₹ 1,000',
    vip: 8,
    avatar: '/assets/sprites/dvt/seat_2.png',
    ringClass: 'from-yellow-200 via-amber-400 to-orange-600',
    badgeBg: 'bg-red-600',
    crown: true,
  },
  {
    rank: 4,
    name: 'Phone_4581976',
    betNum: 26615,
    totalBet: '₹26,615',
    bonus: '₹ 30',
    vip: 5,
    avatar: '/assets/sprites/dvt/seat_5.png',
    ringClass: 'from-sky-100 via-indigo-300 to-purple-600',
    badgeBg: 'bg-purple-600',
    crown: true,
  },
  {
    rank: 5,
    name: 'Player_4026425',
    betNum: 19326,
    totalBet: '₹19,326',
    bonus: '₹ 30',
    vip: 2,
    avatar: '/assets/sprites/dvt/seat_5.png',
    ringClass: 'from-yellow-200 via-amber-400 to-orange-500',
    badgeBg: 'bg-amber-600',
  },
  {
    rank: 6,
    name: 'Player_4489210',
    betNum: 14820,
    totalBet: '₹14,820',
    bonus: '₹ 30',
    vip: 3,
    avatar: '/assets/sprites/dvt/seat_3.png',
    ringClass: 'from-sky-200 via-blue-400 to-indigo-600',
    badgeBg: 'bg-blue-600',
  },
  {
    rank: 7,
    name: 'Manju_King',
    betNum: 11450,
    totalBet: '₹11,450',
    bonus: '₹ 30',
    vip: 6,
    avatar: '/assets/sprites/dvt/seat_1.png',
    ringClass: 'from-amber-200 via-orange-400 to-red-600',
    badgeBg: 'bg-orange-600',
    crown: true,
  },
  {
    rank: 8,
    name: 'Phone_4190822',
    betNum: 9260,
    totalBet: '₹9,260',
    bonus: '₹ 30',
    vip: 4,
    avatar: '/assets/sprites/dvt/seat_4.png',
    ringClass: 'from-purple-200 via-fuchsia-400 to-purple-700',
    badgeBg: 'bg-purple-600',
  },
  {
    rank: 9,
    name: 'Vishal_T88',
    betNum: 7540,
    totalBet: '₹7,540',
    bonus: '₹ 30',
    vip: 3,
    avatar: '/assets/sprites/dvt/seat_6.png',
    ringClass: 'from-sky-200 via-cyan-400 to-blue-600',
    badgeBg: 'bg-sky-600',
  },
  {
    rank: 10,
    name: 'Player_3981204',
    betNum: 5410,
    totalBet: '₹5,410',
    bonus: '₹ 30',
    vip: 2,
    avatar: '/assets/sprites/dvt/seat_3.png',
    ringClass: 'from-amber-200 via-amber-400 to-amber-600',
    badgeBg: 'bg-amber-600',
  },
];

function tigerKingBonusForRank(rank: number): string {
  if (rank === 1) return '₹ 10,000';
  if (rank === 2) return '₹ 2,000';
  if (rank === 3) return '₹ 1,000';
  return '₹ 30';
}

function ranking5000BonusForRank(rank: number): string {
  if (rank === 1) return '₹ 5,000';
  if (rank === 2) return '₹ 3,000';
  if (rank === 3) return '₹ 1,000';
  return '₹ 30';
}

function parseRupeeNum(val: string): number {
  const n = Number(val.replace(/[^0-9.]/g, ''));
  return Number.isFinite(n) ? n : 0;
}

function rankSquareColor(rank: number): string {
  if (rank === 1) return 'bg-[#db3b5d]';
  if (rank === 2) return 'bg-[#f49c00]';
  if (rank === 3) return 'bg-[#7d36f0]';
  if (rank === 4 || rank === 5) return 'bg-[#3ea5eb]';
  return 'bg-[#357ca8]';
}

function formatCountdown(secs: number): string {
  const h = Math.floor(secs / 3600)
    .toString()
    .padStart(2, '0');
  const m = Math.floor((secs % 3600) / 60)
    .toString()
    .padStart(2, '0');
  const s = (secs % 60).toString().padStart(2, '0');
  return `${h}:${m}:${s} end`;
}

/* =========================================================
   1. RANKING (₹5000) & TIGER KING (₹10,000) EXACT MODAL
   Matches Reference Tiger King & Ranking Screenshots
   ========================================================= */
export const EventRankingModal: React.FC<{
  variant: 'ranking' | 'tiger_king';
  player: PlayerState;
  playerTotalBet: number;
  tigerKingEntries?: TigerKingEntry[];
  onClose: () => void;
}> = ({ variant, player, playerTotalBet, tigerKingEntries, onClose }) => {
  const isTigerKing = variant === 'tiger_king';
  const [secondsLeft, setSecondsLeft] = useState(
    isTigerKing ? 3 * 3600 + 2 * 60 + 17 : 4 * 3600 + 10 * 60 + 28
  );
  const [showRules, setShowRules] = useState(false);
  const [showPrevWinners, setShowPrevWinners] = useState(false);
  const selfRowRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const iv = setInterval(() => {
      setSecondsLeft((s) => (s > 1 ? s - 1 : 4 * 3600 + 59 * 60));
    }, 1000);
    return () => clearInterval(iv);
  }, []);

  // Compute player's best score from total winning (persisted + live session + tx history) & total bet
  const liveSelfWon = tigerKingEntries?.find((e) => e.isSelf)?.totalWon ?? 0;
  const txTotalWon = (player.transactions || [])
    .filter((t) => t.type === 'win' && t.amount > 0)
    .reduce((sum, t) => sum + t.amount, 0);
  const playerTotalWinning = Math.max(
    player.totalWinningAmount ?? 0,
    liveSelfWon,
    txTotalWon
  );
  const selfScore = Math.round(Math.max(playerTotalWinning, playerTotalBet));
  const selfDisplayName = `Player_${(player.playerId || '4406874').replace(/\D/g, '').slice(0, 7) || '4406874'}`;

  // Build dynamic Top 10 list (merges live room winners & player whenever their winning/bet beats #10)
  const buildRankedTop10 = (): RankingEntry[] => {
    type ScoredRow = RankingEntry & { scoreNum: number };
    const basePool: ScoredRow[] = isTigerKing
      ? TIGER_KING_LIST.map((r) => ({ ...r, scoreNum: r.betNum }))
      : RANKING_5000_LIST.map((r) => ({ ...r, scoreNum: parseRupeeNum(r.totalBet) }));

    const combined: ScoredRow[] = [...basePool];

    // Also merge live Dragon vs Tiger room players if their session winning climbs into Top 10
    if (isTigerKing && tigerKingEntries && tigerKingEntries.length > 0) {
      const existingNames = new Set(combined.map((r) => r.name.toLowerCase()));
      for (const entry of tigerKingEntries) {
        if (entry.isSelf) continue;
        const won = Math.round(entry.totalWon || 0);
        if (won > 0 && !existingNames.has(entry.name.toLowerCase())) {
          existingNames.add(entry.name.toLowerCase());
          combined.push({
            rank: 0,
            name: entry.name,
            scoreNum: won,
            totalBet: `₹${won.toLocaleString('en-IN')}`,
            bonus: '₹ 30',
            vip: entry.vip,
            avatar: entry.avatar,
            ringClass: entry.ringClass,
            badgeBg: entry.badgeBg,
            crown: entry.vip >= 5,
          });
        }
      }
    }

    // Add current player into candidate pool if score > 0
    if (selfScore > 0) {
      combined.push({
        rank: 0,
        name: selfDisplayName,
        scoreNum: selfScore,
        totalBet: `₹${selfScore.toLocaleString('en-IN')}`,
        bonus: '₹ 30',
        vip: player.vipLevel,
        avatar: '/assets/sprites/avatar.png',
        ringClass:
          player.vipLevel >= 5
            ? 'from-yellow-200 via-amber-400 to-orange-600'
            : 'from-amber-100 via-yellow-300 to-amber-500',
        badgeBg: player.vipLevel >= 5 ? 'bg-orange-600' : 'bg-amber-600',
        isSelf: true,
      });
    }

    return combined
      .sort((a, b) => b.scoreNum - a.scoreNum || (b.isSelf ? 1 : 0) - (a.isSelf ? 1 : 0))
      .slice(0, 10)
      .map((row, idx) => {
        const rank = idx + 1;
        return {
          ...row,
          rank,
          crown: row.crown || (row.isSelf && rank <= 3),
          bonus: isTigerKing ? tigerKingBonusForRank(rank) : ranking5000BonusForRank(rank),
        };
      });
  };

  const list: RankingEntry[] = buildRankedTop10();
  const selfInTop10 = list.find((r) => r.isSelf);
  const topPrize = isTigerKing ? '₹ 10,000' : '₹5000';
  const tenthThreshold = isTigerKing ? 5410 : 1890;

  const selfRankLabel = selfInTop10
    ? String(selfInTop10.rank)
    : selfScore >= 1000
    ? String(
        Math.max(
          11,
          Math.min(
            20,
            20 - Math.floor(((selfScore - 1000) / Math.max(1, tenthThreshold - 1000)) * 9)
          )
        )
      )
    : '20+';

  // Auto-scroll player's ranked row into view when they make the Top 10
  useEffect(() => {
    if (selfInTop10 && selfRowRef.current) {
      selfRowRef.current.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }, [selfInTop10?.rank]);

  return (
    <div
      className="fixed inset-0 z-[75] flex items-center justify-center bg-black/78 backdrop-blur-[2px] p-3 select-none"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-[366px] pt-6"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top-Right Floating X Button Outside Card */}
        <button
          type="button"
          onClick={() => {
            soundFX.playClick();
            onClose();
          }}
          aria-label="Close Ranking"
          className="absolute right-0 -top-2 z-40 w-9 h-9 flex items-center justify-center text-[#ffebb5] hover:text-white active:scale-90 transition cursor-pointer"
        >
          <X className="w-7 h-7 stroke-[3]" />
        </button>

        {/* Glowing Purple + Gold Bulb Marquee Header */}
        <div className="relative z-30 mx-auto w-[91%] -mb-5 rounded-[12px] bg-gradient-to-b from-[#7d2c80] via-[#621f66] to-[#49124d] border-[3px] border-[#ffeb59] shadow-[0_0_20px_rgba(255,235,89,0.75)] py-2 text-center">
          {/* Perimeter Glowing Light Bulbs */}
          {[7, 19.3, 31.6, 43.9, 56.1, 68.4, 80.7, 93].map((pct) => (
            <React.Fragment key={pct}>
              <span
                className="pointer-events-none absolute -top-[5px] w-2 h-2 rounded-full bg-[#fffde0] shadow-[0_0_8px_2px_#ffe652]"
                style={{ left: `${pct}%`, transform: 'translateX(-50%)' }}
              />
              <span
                className="pointer-events-none absolute -bottom-[5px] w-2 h-2 rounded-full bg-[#fffde0] shadow-[0_0_8px_2px_#ffe652]"
                style={{ left: `${pct}%`, transform: 'translateX(-50%)' }}
              />
            </React.Fragment>
          ))}
          <span className="pointer-events-none absolute -left-[5px] top-1/2 -translate-y-1/2 w-2 h-2 rounded-full bg-[#fffde0] shadow-[0_0_8px_2px_#ffe652]" />
          <span className="pointer-events-none absolute -right-[5px] top-1/2 -translate-y-1/2 w-2 h-2 rounded-full bg-[#fffde0] shadow-[0_0_8px_2px_#ffe652]" />

          <h2
            className="font-arcade text-[32px] leading-none tracking-wide"
            style={{
              background: 'linear-gradient(180deg, #fff69e 0%, #ffc71f 55%, #f07e00 100%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              filter: 'drop-shadow(0 2px 0 #571b04)',
            }}
          >
            {isTigerKing ? 'Tiger King' : 'Ranking'}
          </h2>
        </div>

        {/* Main Chocolate-Brown Wooden Container */}
        <div className="relative rounded-[10px] bg-gradient-to-b from-[#652510] via-[#581f0d] to-[#461708] border-[2px] border-[#96512e] pt-8 pb-3 px-3 shadow-[0_24px_60px_rgba(0,0,0,0.88)]">
          {/* Promo Hero Banner */}
          {isTigerKing ? (
            <div className="relative rounded-[6px] bg-[#551e0c] border border-[#b56d49]/75 px-3 py-2.5 text-center mb-2.5">
              <button
                type="button"
                onClick={() => {
                  soundFX.playClick();
                  setShowRules((v) => !v);
                }}
                aria-label="Tiger King Rules"
                className="absolute right-2 top-2 text-[#f7d8b5] hover:text-white active:scale-90 transition cursor-pointer"
              >
                <HelpCircle className="w-5 h-5" />
              </button>
              <div className="text-[14.5px] font-semibold text-[#f7d6bc] leading-snug">
                The more you bet,
              </div>
              <div className="text-[14.5px] font-semibold text-[#f7d6bc] leading-snug flex items-center justify-center gap-1.5 mt-0.5">
                <span>Have a chance to get</span>
                <span
                  className="text-[18px] font-black italic text-[#ffe23b] tabular-nums"
                  style={{ textShadow: '0 0 10px rgba(255,180,20,0.6), 0 1.5px 0 #5e2200' }}
                >
                  {topPrize}
                </span>
              </div>
              <div className="text-[13px] font-semibold text-[#f5cfb2] tabular-nums mt-0.5">
                {formatCountdown(secondsLeft)}
              </div>
            </div>
          ) : (
            <div className="relative rounded-lg overflow-hidden border border-[#b06d49]/70 mb-2.5 w-full aspect-[842/188] bg-[#3b0b1d]">
              <img
                src="/assets/sprites/events/ranking_banner.jpg"
                alt="Ranking ₹5000"
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain object-center block"
              />
              <div className="absolute inset-x-0 bottom-[3px] flex justify-center pointer-events-none">
                <span className="px-3 py-[1px] rounded bg-[#4a0b1d]/95 text-[11px] font-bold text-[#f7d8c4] tabular-nums">
                  {formatCountdown(secondsLeft)}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  soundFX.playClick();
                  setShowRules((v) => !v);
                }}
                aria-label="Ranking Rules"
                className="absolute right-1.5 top-1.5 w-7 h-7 rounded-full cursor-pointer"
              />
            </div>
          )}

          {/* Optional Rules Popover */}
          {showRules && (
            <div className="mb-2.5 rounded-lg bg-[#381207] border border-amber-400/50 p-2.5 text-[11px] text-amber-100/90 leading-relaxed">
              <div className="font-black text-amber-300 mb-1">
                {isTigerKing ? 'Tiger King Daily Event Rules' : 'Daily Betting Ranking Rules'}
              </div>
              <p>
                1. Place bets in {isTigerKing ? 'Dragon VS Tiger' : 'any Multiplayer or Slot game'} to climb the Top 10 Bet List.
              </p>
              <p>2. Rewards are settled when the daily countdown ends (Rank 1: ₹10,000, Rank 2: ₹2,000, Rank 3: ₹1,000).</p>
              <p>3. Reach ₹1,000 total bet in a cycle to unlock the ₹30 participation bonus!</p>
            </div>
          )}

          {/* Centered Title + Right Menu Icon */}
          <div className="relative flex items-center justify-center mb-2">
            <div className="px-5 pb-1 border-b border-[#c98f6d]/80 text-[16px] font-semibold text-[#f5d5bb]">
              {showPrevWinners ? 'Yesterday Top 10' : 'Top 10 Bet List'}
            </div>
            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                setShowPrevWinners((v) => !v);
              }}
              aria-label="Toggle Previous List"
              className="absolute right-1 w-7 h-7 rounded-full border border-[#d69f7e] text-[#f5d5bb] flex items-center justify-center active:scale-90 transition cursor-pointer"
            >
              <Menu className="w-4 h-4" />
            </button>
          </div>

          {/* Table Column Header Strip */}
          <div className="grid grid-cols-[46px_1fr_96px] items-center bg-[#7b3a24] px-2.5 py-1.5 text-[13.5px] font-semibold text-[#f3ccb0]">
            <span>NO.</span>
            <span className="text-center">Total Bet</span>
            <span className="text-right">Add Bonus</span>
          </div>

          {/* Scrollable Top 10 Rows */}
          <div className="max-h-[330px] overflow-y-auto modal-scroll bg-[#5c2411] py-1.5 space-y-2">
            {list.map((row, index) => (
              <div
                key={`${row.name}-${index}`}
                ref={row.isSelf ? selfRowRef : undefined}
                className={`flex items-center overflow-hidden pr-3.5 h-[60px] border ${
                  row.isSelf
                    ? 'bg-[#6e3914] border-amber-300/95 shadow-[inset_0_0_14px_rgba(255,215,64,0.22)]'
                    : 'bg-[#421608] border-[#5f2612]/70'
                }`}
              >
                {/* Left Colored Rank Block */}
                <div
                  className={`w-[42px] self-stretch ${rankSquareColor(
                    row.rank
                  )} flex items-center justify-center text-[22px] font-black text-white shrink-0`}
                >
                  {row.rank}
                </div>

                {/* Avatar + Ornate VIP Ring + VIP Badge */}
                <div className="relative ml-2.5 mr-2.5 w-12 h-12 shrink-0 flex items-center justify-center">
                  {/* Winged accent for VIP >= 5 */}
                  {row.vip >= 5 && (
                    <span className="pointer-events-none absolute inset-x-[-5px] top-1/2 -translate-y-1/2 flex justify-between text-[12px] leading-none opacity-90">
                      <span className={row.vip >= 8 ? 'text-amber-300' : 'text-sky-200'}>✦</span>
                      <span className={row.vip >= 8 ? 'text-amber-300' : 'text-sky-200'}>✦</span>
                    </span>
                  )}
                  <div
                    className={`w-10 h-10 rounded-full p-[2.5px] bg-gradient-to-b ${row.ringClass} shadow-[0_2px_6px_rgba(0,0,0,0.6)]`}
                  >
                    <img
                      src={row.avatar}
                      alt={row.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full rounded-full object-cover"
                    />
                  </div>
                  {row.crown && (
                    <span className="absolute -top-1 left-1/2 -translate-x-1/2 text-[10px] leading-none drop-shadow">
                      👑
                    </span>
                  )}
                  <span
                    className={`absolute -bottom-0.5 left-1/2 -translate-x-1/2 min-w-[18px] h-[16px] px-1 rounded-full ${row.badgeBg} border border-amber-200 text-[9.5px] font-black text-white flex items-center justify-center shadow`}
                  >
                    {row.vip}
                  </span>
                </div>

                {/* Name + Total Bet / Winning */}
                <div className="flex-1 min-w-0 leading-tight">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      className={`text-[13px] font-semibold truncate ${
                        row.isSelf ? 'text-[#fff3c4]' : 'text-[#e3a082]'
                      }`}
                    >
                      {showPrevWinners ? `${row.name}_prev` : row.name}
                    </span>
                    {row.isSelf && (
                      <span className="shrink-0 px-1.5 py-[1px] rounded bg-amber-400 text-[#4a1800] text-[9px] font-black uppercase tracking-wide">
                        YOU
                      </span>
                    )}
                  </div>
                  <div
                    className={`text-[13px] font-bold tabular-nums mt-0.5 ${
                      row.isSelf ? 'text-[#ffe48f]' : 'text-[#d48e70]'
                    }`}
                  >
                    {row.totalBet}
                  </div>
                </div>

                {/* Gold Add Bonus Prize */}
                <div className="text-[17.5px] font-black text-[#ffe42e] tabular-nums whitespace-nowrap pl-2">
                  {row.bonus}
                </div>
              </div>
            ))}
          </div>

          {/* Sticky Bottom Current Player Row (Shows Live Rank or 20+) */}
          <div className="mt-1 rounded-[4px] bg-gradient-to-r from-[#bd6346] via-[#cc6f50] to-[#bd6346] border-t border-[#eb9f81]/50 px-2.5 py-2 flex items-center gap-2 shadow-[0_4px_12px_rgba(0,0,0,0.45)]">
            <div
              className={`w-[38px] text-center text-[16px] font-black shrink-0 ${
                selfInTop10
                  ? 'rounded py-0.5 bg-[#ffe42e] text-[#4a1800] shadow'
                  : 'text-white'
              }`}
            >
              {selfInTop10 ? `#${selfInTop10.rank}` : selfRankLabel}
            </div>

            <div className="relative w-11 h-11 shrink-0 flex items-center justify-center">
              <div className="w-10 h-10 rounded-full p-[2px] bg-gradient-to-b from-slate-100 via-slate-300 to-slate-500 shadow">
                <img
                  src="/assets/sprites/avatar.png"
                  alt={player.playerName}
                  referrerPolicy="no-referrer"
                  className="w-full h-full rounded-full object-cover"
                />
              </div>
              <span className="absolute -bottom-0.5 left-1/2 -translate-x-1/2 min-w-[17px] h-[15px] px-1 rounded-full bg-slate-600 border border-slate-200 text-[9px] font-black text-white flex items-center justify-center">
                {player.vipLevel}
              </span>
            </div>

            <div className="flex-1 min-w-0 leading-tight">
              <div className="text-[13px] font-semibold text-[#ffe8d6] truncate">
                {selfDisplayName}
              </div>
              <div className="text-[13px] font-bold text-[#ffe8d6] tabular-nums mt-0.5">
                ₹{selfScore.toLocaleString('en-IN')}
              </div>
            </div>

            <div className="text-right leading-tight shrink-0 pr-0.5">
              <div className="text-[12px] font-semibold text-[#ffe8d6]">
                {selfInTop10
                  ? `Rank #${selfInTop10.rank} Bonus`
                  : selfScore >= 1000
                  ? 'Bonus unlocked'
                  : 'Bet ₹1000 can get'}
              </div>
              <div className="text-[17.5px] font-black text-[#ffe42e] tabular-nums">
                {selfInTop10 ? selfInTop10.bonus : '₹30'}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

/* =========================================================
   2. GIFT CODE MODAL (Exact copy of Screenshot 19-49-39)
   ========================================================= */
const VALID_GIFT_CODES: Record<string, number> = {
  FREE50: 50,
  BONUS100: 100,
  LUDO777: 77,
  TIGER100: 100,
  WELCOME: 25,
  ROYAL200: 200,
};

export const GiftCodeModal: React.FC<{
  redeemedCodes: string[];
  onRedeemCode: (code: string, reward: number) => void;
  onClose: () => void;
}> = ({ redeemedCodes, onRedeemCode, onClose }) => {
  const [code, setCode] = useState('');
  const [status, setStatus] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const handleConfirm = () => {
    const clean = code.trim().toUpperCase();
    if (!clean) {
      soundFX.playLoss();
      setStatus({ type: 'err', text: 'Please enter a Gift Code first.' });
      return;
    }
    if (redeemedCodes.includes(clean)) {
      soundFX.playLoss();
      setStatus({ type: 'err', text: 'This Gift Code has already been claimed!' });
      return;
    }
    const reward = VALID_GIFT_CODES[clean] ?? (clean.length >= 6 ? 20 : 0);
    if (reward <= 0) {
      soundFX.playLoss();
      setStatus({ type: 'err', text: 'Invalid code! Try FREE50, BONUS100 or LUDO777.' });
      return;
    }
    soundFX.playWin();
    onRedeemCode(clean, reward);
    setCode('');
    setStatus({ type: 'ok', text: `Success! +₹${reward.toFixed(2)} credited to wallet!` });
  };

  return (
    <div
      className="fixed inset-0 z-[75] flex items-center justify-center bg-black/70 backdrop-blur-[2px] p-4 select-none"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-[356px] rounded-[14px] overflow-hidden bg-[#9c1d17] border border-[#e35742]/60 shadow-[0_24px_60px_rgba(0,0,0,0.85)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Red Header Strip with Gold Title + Gold X */}
        <div className="relative bg-gradient-to-b from-[#cc2c23] to-[#b5231b] py-3.5 text-center border-b border-[#e84b3a]/40">
          <h3 className="text-[21px] font-black text-[#ffdf61] tracking-wide drop-shadow-[0_1px_2px_rgba(0,0,0,0.5)]">
            Gift Code
          </h3>
          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              onClose();
            }}
            aria-label="Close Gift Code"
            className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#ffda63] hover:text-white active:scale-90 transition cursor-pointer"
          >
            <X className="w-6 h-6 stroke-[3.5]" />
          </button>
        </div>

        {/* Body */}
        <div className="px-6 pt-8 pb-7">
          <input
            type="text"
            value={code}
            onChange={(e) => {
              setCode(e.target.value);
              setStatus(null);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleConfirm();
            }}
            placeholder="Enter Gift Code"
            className="w-full h-12 rounded-md bg-[#631512] border border-[#4a0e0c] px-4 text-[15px] font-semibold text-[#ffe8d1] placeholder:text-[#b5665d] focus:outline-none focus:border-amber-400 shadow-inner"
          />

          {status && (
            <div
              className={`mt-2.5 text-center text-[11.5px] font-extrabold ${
                status.type === 'ok' ? 'text-lime-300' : 'text-amber-200'
              }`}
            >
              {status.text}
            </div>
          )}

          <div className="mt-7 flex justify-center">
            <button
              type="button"
              onClick={handleConfirm}
              className="w-[162px] h-12 rounded-lg bg-gradient-to-b from-[#2fd137] via-[#22b829] to-[#17961e] border border-[#7cff7a]/50 text-[18px] font-extrabold text-white shadow-[0_4px_0_#0e6113,0_8px_18px_rgba(0,0,0,0.4)] active:translate-y-0.5 transition cursor-pointer"
            >
              Confirm
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

/* =========================================================
   3. FREE CASH ₹200.00 MODAL (Exact copy of Screenshot 19-49-20)
   ========================================================= */
export const FreeCashModal: React.FC<{
  invitesCount: number;
  claimed: boolean;
  onShareInvite: () => void;
  onClaimReward: () => void;
  onOpenBindPhone: () => void;
  onClose: () => void;
}> = ({
  invitesCount,
  claimed,
  onShareInvite,
  onClaimReward,
  onOpenBindPhone,
  onClose,
}) => {
  const [phoneBound, setPhoneBound] = useState(false);
  const [hint, setHint] = useState<string | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(KYC_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed?.mobileVerified) setPhoneBound(true);
      }
    } catch {
      // ignore
    }
  }, []);

  const canClaim = !claimed && phoneBound && invitesCount >= 2;

  const handleGetRewarded = () => {
    if (claimed) {
      setHint('₹200.00 Free Cash has already been claimed!');
      return;
    }
    if (!phoneBound) {
      soundFX.playLoss();
      setHint('Step 1: Please bind your phone number first!');
      return;
    }
    if (invitesCount < 2) {
      soundFX.playLoss();
      setHint(`Step 2: Invite ${2 - invitesCount} more friend(s) to unlock ₹200.00!`);
      return;
    }
    soundFX.playWin();
    onClaimReward();
    setHint('Congratulations! ₹200.00 Free Cash added to your wallet!');
  };

  return (
    <div
      className="fixed inset-0 z-[75] flex items-center justify-center bg-black/75 backdrop-blur-[2px] p-3 select-none"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-[366px] pt-7"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Giant Glowing Gold FREE CASH Title Across Top Arch */}
        <div className="pointer-events-none relative z-30 text-center -mb-5">
          <span
            className="font-arcade text-[42px] leading-none tracking-wide"
            style={{
              background: 'linear-gradient(180deg, #ffffff 0%, #fff49e 42%, #ffae19 100%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              filter: 'drop-shadow(0 3px 0 #8a2300) drop-shadow(0 0 12px rgba(255,190,40,0.85))',
            }}
          >
            FREE CASH
          </span>
        </div>

        {/* Upper Magenta-Burgundy Card with Glowing Bulbs */}
        <div className="relative rounded-t-[24px] bg-gradient-to-b from-[#a31854] via-[#801040] to-[#5e0b30] border-t-[3px] border-x-[3px] border-[#ff5ca1] px-3.5 pt-7 pb-3.5 shadow-[0_16px_45px_rgba(0,0,0,0.75)]">
          {/* Glowing Cyan Close X */}
          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              onClose();
            }}
            aria-label="Close Free Cash"
            className="absolute right-2.5 top-2.5 z-40 w-8 h-8 rounded-full bg-gradient-to-b from-[#49d9ff] to-[#1289e0] border-2 border-[#c2f2ff] text-white flex items-center justify-center shadow-[0_0_12px_rgba(73,217,255,0.8)] active:scale-90 transition cursor-pointer"
          >
            <X className="w-5 h-5 stroke-[3]" />
          </button>

          {/* Left Pink Neon Free CASH Arrow Tag */}
          <div className="pointer-events-none absolute -left-2 top-8 z-30 -rotate-6 rounded-r-xl rounded-l-md bg-gradient-to-b from-[#ff529d] to-[#d91a6d] border-2 border-[#ffc7e0] px-2 py-1 shadow-[0_0_14px_rgba(255,82,157,0.9)] leading-none text-center">
            <div className="text-[11px] font-black text-white">Free</div>
            <div className="text-[11px] font-black text-[#fff08a]">CASH</div>
          </div>

          {/* Side Bulb Dots */}
          {[22, 48, 74].map((topPct) => (
            <React.Fragment key={topPct}>
              <span
                className="pointer-events-none absolute -left-[4px] w-2 h-2 rounded-full bg-[#ffd6e8] shadow-[0_0_8px_#ff78b4]"
                style={{ top: `${topPct}%` }}
              />
              <span
                className="pointer-events-none absolute -right-[4px] w-2 h-2 rounded-full bg-[#ffd6e8] shadow-[0_0_8px_#ff78b4]"
                style={{ top: `${topPct}%` }}
              />
            </React.Fragment>
          ))}

          {/* Chest Artwork + Activated Cash ₹200.00 */}
          <div className="flex items-center gap-2 mb-3">
            <div className="w-[46%] aspect-[410/285] rounded-xl overflow-hidden shadow-lg relative shrink-0">
              <img
                src="/assets/sprites/events/freecash_chest.jpg"
                alt="Gold Coin Chest"
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain object-center block"
              />
            </div>

            <div className="flex-1 text-center">
              <div className="text-[14px] font-extrabold text-white drop-shadow">
                Activated Cash
              </div>
              <div
                className="mt-1 font-arcade text-[34px] leading-none tabular-nums"
                style={{
                  background: 'linear-gradient(180deg, #fff9a6 0%, #ffd426 55%, #e88a00 100%)',
                  WebkitBackgroundClip: 'text',
                  WebkitTextFillColor: 'transparent',
                  filter: 'drop-shadow(0 2px 0 #591b00)',
                }}
              >
                ₹200.00
              </div>
            </div>
          </div>

          {/* 2 Side-by-Side Glossy Buttons */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => {
                soundFX.playCoin();
                onShareInvite();
                setHint(
                  invitesCount + 1 >= 2
                    ? '2/2 friends invited! Now bind phone & tap Get Rewarded.'
                    : `Invite link copied! Friend #${Math.min(2, invitesCount + 1)} counted.`
                );
              }}
              className="h-11 rounded-lg bg-gradient-to-b from-[#9eff45] via-[#6de01f] to-[#4ab50d] border border-[#dbff9e] px-2 flex items-center justify-center gap-1.5 shadow-[0_3px_0_#2b6e05] active:translate-y-0.5 transition cursor-pointer"
            >
              <Share2 className="w-4 h-4 text-[#0d3b02] shrink-0 stroke-[2.8]" />
              <span className="text-[10.5px] font-black italic text-[#0d3b02] leading-tight text-left">
                Share to friends help you get cash
              </span>
            </button>

            <button
              type="button"
              onClick={handleGetRewarded}
              className={`h-11 rounded-lg border px-2 flex items-center justify-center text-[14.5px] font-black italic shadow-[0_3px_0_#1b4f9c] active:translate-y-0.5 transition cursor-pointer ${
                canClaim
                  ? 'bg-gradient-to-b from-[#66f0ff] via-[#2ec4ff] to-[#1284e8] border-white text-white animate-pulse'
                  : 'bg-gradient-to-b from-[#82cfff] via-[#5fa8f2] to-[#3f82db] border-[#cceaff] text-white'
              }`}
            >
              {claimed ? 'Claimed ✓' : 'Get Rewarded'}
            </button>
          </div>
        </div>

        {/* Lower Purple/Navy Conditions Base */}
        <div className="rounded-b-[18px] bg-gradient-to-b from-[#4d3c9e] via-[#342a78] to-[#231d59] border-x-[2px] border-b-[2px] border-[#6a58bd] px-3.5 pt-3 pb-3.5 shadow-[0_18px_40px_rgba(0,0,0,0.75)]">
          <div className="rounded-lg bg-[#1c2359]/95 border border-[#404e9e]/60 px-3 py-2.5 space-y-1 text-[12px] font-semibold text-[#8fc4f7]">
            <div className="flex items-center justify-between gap-2">
              <span>
                1.You must first bind the phone ;{' '}
                <span className={phoneBound ? 'text-lime-300 font-black' : 'text-[#a3d4ff]'}>
                  ({phoneBound ? 1 : 0}/1)
                </span>
              </span>
              {!phoneBound && (
                <button
                  type="button"
                  onClick={() => {
                    soundFX.playClick();
                    onOpenBindPhone();
                  }}
                  className="px-2 py-0.5 rounded bg-amber-400 text-[#3b1a00] text-[10px] font-black cursor-pointer shrink-0"
                >
                  Bind
                </button>
              )}
            </div>
            <div>
              2.Invite <span className="text-[#ffe44d] font-black">2</span> friends and recharge!{' '}
              <span className={invitesCount >= 2 ? 'text-lime-300 font-black' : 'text-[#a3d4ff]'}>
                ({Math.min(2, invitesCount)}/2)
              </span>
            </div>
            <div className="text-[#78aee3] text-[11.5px]">
              Note: Only valid for inviting new device users
            </div>
          </div>

          {hint && (
            <div className="mt-2 text-center text-[11px] font-extrabold text-amber-200">
              {hint}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
