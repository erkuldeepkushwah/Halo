import React from 'react';
import {
  CouplePortraitAvatar,
  Player01BoyAvatar,
  WitchGirlAvatar,
} from './LudoPieces';

export interface MatchResultRow {
  id: string;
  name: string;
  isHuman: boolean;
  isBot?: boolean;
  score: number;
  avatarIndex: number;
  avatarUrl?: string;
  payout?: number;
  hasLeft?: boolean;
}

interface MatchResultScreenProps {
  rankings: MatchResultRow[];
  didWin: boolean;
  prizeWon?: number;
  onGoToLobby: () => void;
}

const RANK_SUFFIXES = ['st', 'nd', 'rd', 'th'] as const;

function getRankParts(rank: number): { num: string; suffix: string } {
  const suffix = RANK_SUFFIXES[Math.min(rank - 1, 3)] ?? 'th';
  return { num: String(rank), suffix };
}

/** Subtle royal-blue geometric triangle mosaic matching the reference result screen */
const TRIANGLE_MOSAIC_BG = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='44' height='40' viewBox='0 0 44 40'%3E%3Cpolygon points='22,0 44,40 0,40' fill='%23ffffff' fill-opacity='0.045'/%3E%3Cpolygon points='0,0 22,0 11,20' fill='%23000000' fill-opacity='0.07'/%3E%3Cpolygon points='22,0 44,0 33,20' fill='%23ffffff' fill-opacity='0.025'/%3E%3C/svg%3E")`;

const ResultSeatAvatar: React.FC<{
  avatarIndex: number;
  isHuman: boolean;
  avatarUrl?: string;
}> = ({ avatarIndex, isHuman, avatarUrl }) => {
  if (avatarUrl) {
    return (
      <img
        src={avatarUrl}
        alt={isHuman ? "You" : "Player"}
        referrerPolicy="no-referrer"
        className="w-full h-full object-cover block"
      />
    );
  }
  if (avatarIndex === 0) return <WitchGirlAvatar />;
  if (avatarIndex === 1) return <CouplePortraitAvatar />;
  if (avatarIndex === 2) return <Player01BoyAvatar />;
  return (
    <svg viewBox="0 0 100 100" className="w-full h-full" aria-hidden="true">
      <rect width="100" height="100" fill="#dbeafe" />
      <path d="M18 102 C20 75 34 69 50 69 C66 69 80 75 82 102 Z" fill="#2563eb" />
      <rect x="43" y="57" width="14" height="15" rx="5" fill="#eab38a" />
      <ellipse cx="50" cy="44" rx="18" ry="20" fill="#f3c19d" />
      <path
        d="M31 41 C31 21 69 21 69 41 C65 32 57 30 50 30 C43 30 35 32 31 41 Z"
        fill="#311b47"
      />
      <circle cx="42.5" cy="45" r="2.5" fill="#1f1135" />
      <circle cx="57.5" cy="45" r="2.5" fill="#1f1135" />
      <path
        d="M44 55 Q50 59 56 55"
        fill="none"
        stroke="#9a3412"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
  );
};

/** Glossy 3D Outcome Crest (neutral-sad face on loss, smiling crown/celebration face on win) */
const OutcomeFaceEmblem: React.FC<{ didWin: boolean }> = ({ didWin }) => (
  <div className="relative flex items-center justify-center">
    {/* Left & right comic swirls matching the screenshot */}
    <svg
      viewBox="0 0 180 76"
      className="w-[164px] h-[68px] overflow-visible drop-shadow-[0_6px_12px_rgba(0,0,0,0.45)]"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="result-face-grad" cx="38%" cy="28%" r="70%">
          <stop offset="0%" stopColor="#fff39e" />
          <stop offset="45%" stopColor="#ffd147" />
          <stop offset="85%" stopColor="#f59e0b" />
          <stop offset="100%" stopColor="#c96a06" />
        </radialGradient>
        <radialGradient id="result-face-shine" cx="35%" cy="25%" r="45%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.65" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
        </radialGradient>
      </defs>

      {didWin ? (
        <>
          {/* Festive golden celebration swirls */}
          <path
            d="M28 46 C34 32, 46 34, 43 43 C41 49, 34 45, 38 39 C41 34, 48 31, 52 24"
            fill="none"
            stroke="#fde047"
            strokeWidth="3.2"
            strokeLinecap="round"
            opacity="0.88"
          />
          <path
            d="M152 46 C146 32, 134 34, 137 43 C139 49, 146 45, 142 39 C139 34, 132 31, 128 24"
            fill="none"
            stroke="#fde047"
            strokeWidth="3.2"
            strokeLinecap="round"
            opacity="0.88"
          />
          <circle cx="42" cy="18" r="3" fill="#fde047" opacity="0.9" />
          <circle cx="138" cy="18" r="3" fill="#38bdf8" opacity="0.9" />
          <circle cx="26" cy="30" r="2.2" fill="#4ade80" opacity="0.85" />
          <circle cx="154" cy="30" r="2.2" fill="#f472b6" opacity="0.85" />
        </>
      ) : (
        <>
          {/* Soft muted blue-gray comic swirls flanking the face like the screenshot */}
          <path
            d="M27 45 C36 47, 46 42, 49 34 C51 28, 44 26, 42 31 C40 35, 46 38, 52 30"
            fill="none"
            stroke="#5a6fa8"
            strokeWidth="3.2"
            strokeLinecap="round"
            opacity="0.82"
          />
          <path
            d="M132 34 C139 30, 145 37, 141 44 C137 49, 129 46, 130 40 C131 36, 136 37, 136 41"
            fill="none"
            stroke="#5a6fa8"
            strokeWidth="3.2"
            strokeLinecap="round"
            opacity="0.82"
          />
        </>
      )}

      {/* Main 3D Emoji Sphere */}
      <circle cx="90" cy="38" r="30" fill="url(#result-face-grad)" />
      <circle cx="90" cy="38" r="30" fill="url(#result-face-shine)" />
      <circle
        cx="90"
        cy="38"
        r="29"
        fill="none"
        stroke="#ffe98a"
        strokeOpacity="0.5"
        strokeWidth="1.4"
      />

      {didWin ? (
        <>
          {/* Happy smiling eyes + joyful smile */}
          <path
            d="M75 33 Q80 26 85 33"
            fill="none"
            stroke="#522b08"
            strokeWidth="3.6"
            strokeLinecap="round"
          />
          <path
            d="M95 33 Q100 26 105 33"
            fill="none"
            stroke="#522b08"
            strokeWidth="3.6"
            strokeLinecap="round"
          />
          <path
            d="M74 44 Q90 58 106 44 Z"
            fill="#6b2f06"
          />
          <path
            d="M80 48 Q90 53 100 48"
            fill="none"
            stroke="#f87171"
            strokeWidth="3"
            strokeLinecap="round"
          />
        </>
      ) : (
        <>
          {/* Exact neutral-disappointed expression from screenshot */}
          <ellipse cx="79.5" cy="33" rx="3.4" ry="4.4" fill="#522b08" />
          <ellipse cx="100.5" cy="33" rx="3.4" ry="4.4" fill="#522b08" />
          <line
            x1="76"
            y1="47.5"
            x2="104"
            y2="47.5"
            stroke="#522b08"
            strokeWidth="3.6"
            strokeLinecap="round"
          />
        </>
      )}
    </svg>
  </div>
);

/** Folded Satin Ribbon Banner matching the screenshot */
const OutcomeRibbon: React.FC<{ label: string; didWin: boolean }> = ({ label, didWin }) => (
  <div className="relative -mt-2.5 z-20 flex items-center justify-center select-none">
    {/* Left folded ribbon tail */}
    <svg
      viewBox="0 0 38 30"
      className="w-[34px] h-[27px] -mr-3 translate-y-[7px] drop-shadow-[0_3px_5px_rgba(0,0,0,0.45)]"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`rib-left-${didWin ? 'w' : 'l'}`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor={didWin ? '#0ea5e9' : '#2563eb'} />
          <stop offset="65%" stopColor={didWin ? '#1d4ed8' : '#1d4ed8'} />
          <stop offset="100%" stopColor="#0f286e" />
        </linearGradient>
      </defs>
      <polygon
        points="2,4 38,4 38,26 4,26 13,15"
        fill={`url(#rib-left-${didWin ? 'w' : 'l'})`}
      />
      <polygon points="24,26 38,26 38,20" fill="#081847" />
    </svg>

    {/* Center ribbon body */}
    <div
      className={`relative z-10 min-w-[152px] px-7 py-1.5 rounded-[4px] text-center shadow-[0_6px_14px_rgba(0,0,0,0.42)] border-t border-white/40 ${
        didWin
          ? 'bg-gradient-to-r from-[#1d4ed8] via-[#38bdf8] to-[#1d4ed8]'
          : 'bg-gradient-to-r from-[#2457c5] via-[#5fa0ff] to-[#2457c5]'
      }`}
    >
      <span
        className="text-[19px] font-extrabold text-white tracking-tight leading-none whitespace-nowrap"
        style={{ textShadow: '0 1.5px 3px rgba(6, 20, 68, 0.55)' }}
      >
        {label}
      </span>
    </div>

    {/* Right folded ribbon tail */}
    <svg
      viewBox="0 0 38 30"
      className="w-[34px] h-[27px] -ml-3 translate-y-[7px] drop-shadow-[0_3px_5px_rgba(0,0,0,0.45)]"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`rib-right-${didWin ? 'w' : 'l'}`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#0f286e" />
          <stop offset="35%" stopColor={didWin ? '#1d4ed8' : '#1d4ed8'} />
          <stop offset="100%" stopColor={didWin ? '#0ea5e9' : '#2563eb'} />
        </linearGradient>
      </defs>
      <polygon
        points="0,4 36,4 25,15 34,26 0,26"
        fill={`url(#rib-right-${didWin ? 'w' : 'l'})`}
      />
      <polygon points="0,26 14,26 0,20" fill="#081847" />
    </svg>
  </div>
);

export const MatchResultScreen: React.FC<MatchResultScreenProps> = ({
  rankings,
  didWin,
  prizeWon = 0,
  onGoToLobby,
}) => {
  const ribbonText =
    didWin && prizeWon > 0
      ? `You won ₹${prizeWon}!`
      : didWin
      ? 'You won!'
      : 'You lost';

  return (
    <div
      className="absolute inset-0 z-50 flex flex-col px-4 pt-6 pb-5 select-none overflow-hidden"
      style={{
        backgroundColor: '#12267a',
        backgroundImage: `${TRIANGLE_MOSAIC_BG}, radial-gradient(ellipse at 50% 0%, #1c3ca8 0%, #12267a 52%, #0c1b5c 100%)`,
      }}
    >
      {/* Top Emblem + Ribbon overlapping the top of the royal-blue panel */}
      <div className="relative z-20 flex flex-col items-center -mb-[15px] shrink-0">
        <OutcomeFaceEmblem didWin={didWin} />
        <OutcomeRibbon label={ribbonText} didWin={didWin} />
      </div>

      {/* Main Tall Royal-Blue Leaderboard Panel (matches screenshot proportion) */}
      <div
        className="relative z-10 flex-1 min-h-0 rounded-[20px] px-3.5 pt-8 pb-5 flex flex-col overflow-y-auto shadow-[0_14px_34px_rgba(4,12,48,0.45),inset_0_1px_0_rgba(147,197,253,0.28)]"
        style={{
          backgroundImage: `${TRIANGLE_MOSAIC_BG}, linear-gradient(180deg, #1b50d8 0%, #1744bd 42%, #13359c 100%)`,
        }}
      >
        {/* Subtle right-aligned Score column label */}
        <div className="flex justify-end pr-4 mb-1.5">
          <span className="text-[12.5px] font-semibold text-[#8bb6ff] tracking-wide">
            Score
          </span>
        </div>

        {/* Ranked Player Rows */}
        <div className="space-y-2.5">
          {rankings.map((entry, idx) => {
            const rank = idx + 1;
            const { num, suffix } = getRankParts(rank);
            const isFirst = rank === 1;
            const isHuman = entry.isHuman;

            return (
              <div
                key={entry.id}
                className={`h-[56px] rounded-[13px] px-3 flex items-center gap-3 transition-colors ${
                  isHuman
                    ? 'bg-gradient-to-r from-[#00a6e6] via-[#0099f0] to-[#02b1f2] border-[1.5px] border-[#78e4ff] shadow-[0_4px_16px_rgba(0,174,240,0.38)]'
                    : 'bg-[#102d8a]/92 border border-[#2a4eb8]/45'
                }`}
              >
                {/* Rank Badge (Metallic Gold italic 1st, crisp italic white 2nd/3rd/4th) */}
                <div className="w-[34px] shrink-0 flex items-baseline justify-center italic font-black leading-none tabular-nums">
                  {isFirst ? (
                    <span
                      className="inline-flex items-start"
                      style={{
                        background:
                          'linear-gradient(180deg, #fff6b3 0%, #ffd038 45%, #e5830b 100%)',
                        WebkitBackgroundClip: 'text',
                        backgroundClip: 'text',
                        color: 'transparent',
                        filter: 'drop-shadow(0 1.5px 2px rgba(72, 29, 0, 0.7))',
                      }}
                    >
                      <span className="text-[20px]">{num}</span>
                      <span className="text-[10.5px] mt-[1px] ml-[0.5px]">{suffix}</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-start text-white">
                      <span className="text-[17px]">{num}</span>
                      <span className="text-[10px] mt-[1px] ml-[0.5px]">{suffix}</span>
                    </span>
                  )}
                </div>

                {/* Circular Avatar */}
                <div className="w-[42px] h-[42px] rounded-full overflow-hidden border-[2px] border-white/90 bg-white shadow-sm shrink-0">
                  <ResultSeatAvatar
                    avatarIndex={entry.avatarIndex}
                    isHuman={isHuman}
                    avatarUrl={entry.avatarUrl}
                  />
                </div>

                {/* Player Name */}
                <div className="flex-1 min-w-0">
                  <div
                    className={`truncate text-[15px] leading-tight ${
                      isHuman
                        ? 'font-extrabold text-white'
                        : 'font-medium text-[#dbe8ff]'
                    }`}
                  >
                    {isHuman ? 'You' : entry.name}
                  </div>
                  {entry.isBot && <div className="text-[10px] font-semibold text-sky-200">Bot</div>}
                  {entry.hasLeft && (
                    <div className="text-[10.5px] font-semibold text-rose-200/90 leading-tight mt-0.5">
                      Left match
                    </div>
                  )}
                </div>

                {/* Score (+ optional prize won) */}
                <div className="text-right pr-1.5 shrink-0">
                  <div className="text-[17px] font-extrabold text-white tabular-nums leading-tight">
                    {entry.score}
                  </div>
                  {entry.payout && entry.payout > 0 ? (
                    <div
                      className={`text-[11px] font-extrabold tabular-nums leading-tight ${
                        isHuman ? 'text-[#fef08a]' : 'text-emerald-300'
                      }`}
                    >
                      +₹{entry.payout}
                    </div>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Bottom Full-Width Glossy Golden-Yellow Pill Button ("Go to lobby") */}
      <div className="pt-4 shrink-0">
        <button
          type="button"
          onClick={onGoToLobby}
          className="w-full h-[54px] rounded-full bg-gradient-to-b from-[#ffd54a] via-[#ffbe24] to-[#f79d15] border border-[#ffe88c]/85 text-[17px] font-extrabold text-[#4a2600] shadow-[inset_0_2px_2px_rgba(255,255,255,0.65),0_6px_18px_rgba(0,0,0,0.38)] hover:brightness-105 active:scale-[0.98] transition-all cursor-pointer"
        >
          Go to lobby
        </button>
      </div>
    </div>
  );
};
