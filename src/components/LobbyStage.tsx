import React from 'react';
import { Lock } from 'lucide-react';
import { CATEGORY_META, DISABLED_GAME_IDS, GAMES_BY_CATEGORY } from '../data/lobbyData';
import { GameItem, LobbyCategory } from '../types/app';
import { soundFX } from '../utils/sound';

interface LobbyStageProps {
  category: LobbyCategory;
  onSelectGame: (game: GameItem) => void;
}

const LudoHeader: React.FC = () => {
  const letters = [
    { ch: 'L', color: 'text-[#1e88e5]', ring: 'border-[#42a5f5]' },
    { ch: 'U', color: 'text-[#e53935]', ring: 'border-[#ef5350]' },
    { ch: 'D', color: 'text-[#43a047]', ring: 'border-[#66bb6a]' },
    { ch: 'O', color: 'text-[#f9a825]', ring: 'border-[#fdd835]' },
  ];

  return (
    <div className="flex items-center justify-center gap-2.5 sm:gap-3 mb-4 mt-1">
      {letters.map((l) => (
        <div
          key={l.ch}
          className={`w-[42px] h-[42px] sm:w-[48px] sm:h-[48px] aspect-square rounded-full bg-gradient-to-b from-white via-slate-50 to-slate-200 border-[3px] ${l.ring} shadow-[0_4px_10px_rgba(0,0,0,0.35),inset_0_-3px_4px_rgba(0,0,0,0.12)] flex items-center justify-center`}
        >
          <span
            className={`font-arcade text-[25px] sm:text-[28px] leading-none pt-[2px] ${l.color}`}
            style={{
              textShadow: '0 2px 0 rgba(0,0,0,0.18)',
            }}
          >
            {l.ch}
          </span>
        </div>
      ))}
    </div>
  );
};

const FlagBadge: React.FC<{ type: 'NEW' | 'HOT' }> = ({ type }) => {
  const isHot = type === 'HOT';
  return (
    <div
      className={`absolute -top-1 -right-1.5 z-20 px-2.5 py-[2px] text-[9.5px] sm:text-[10px] leading-tight font-black italic tracking-wide text-white shadow-[0_2px_6px_rgba(0,0,0,0.45)] pointer-events-none ${
        isHot
          ? 'bg-gradient-to-r from-[#ff2e2e] via-[#ff4b3e] to-[#ff6f61]'
          : 'bg-gradient-to-r from-[#22b83a] via-[#34d04b] to-[#5be368]'
      }`}
      style={{
        clipPath: 'polygon(6% 0%, 100% 0%, 92% 84%, 14% 84%, 0% 100%, 4% 80%)',
      }}
    >
      {type}
    </div>
  );
};

export const LobbyStage: React.FC<LobbyStageProps> = ({ category, onSelectGame }) => {
  const games = GAMES_BY_CATEGORY[category];
  const meta = CATEGORY_META[category];

  const handleClick = (game: GameItem) => {
    if (DISABLED_GAME_IDS.has(game.id)) {
      soundFX.playLoss();
    } else {
      soundFX.playClick();
    }
    onSelectGame(game);
  };

  const multiGridClass =
    category === 'slots'
      ? 'grid-cols-2 md:grid-cols-4 max-w-[300px] sm:max-w-[340px] md:max-w-[700px]'
      : category === 'competition'
        ? 'grid-cols-3 max-w-[372px] sm:max-w-[420px] md:max-w-[540px]'
        : 'grid-cols-3 md:grid-cols-4 max-w-[372px] sm:max-w-[420px] md:max-w-[700px]';

  return (
    <main className="relative z-10 flex-1 min-h-0 overflow-y-auto modal-scroll px-3 sm:px-6 pt-2 pb-4 select-none flex flex-col">
      {/* Category Header */}
      {category === 'ludo' ? (
        <LudoHeader />
      ) : (
        <h1 className="arcade-category-title text-center text-[28px] sm:text-[34px] md:text-[38px] leading-none mb-4 mt-0.5 tracking-wide shrink-0">
          {meta.headerTitle}
        </h1>
      )}

      {/* LUDO Rounded Cards (2x2 on mobile, 4-across on desktop) */}
      {category === 'ludo' && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5 sm:gap-4 w-full max-w-[360px] sm:max-w-[400px] md:max-w-[740px] mx-auto my-auto">
          {games.map((game) => (
            <button
              key={game.id}
              type="button"
              onClick={() => handleClick(game)}
              className="group relative w-full aspect-[412/335] rounded-[18px] p-0.5 flex items-center justify-center overflow-hidden shadow-[0_8px_18px_rgba(0,0,0,0.38)] active:scale-95 hover:scale-[1.02] transition-transform cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-300"
            >
              <img
                src={game.sprite}
                alt={game.title}
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain object-center rounded-[16px] block"
              />
            </button>
          ))}
        </div>
      )}

      {/* LOTTERY 2-Column Centered Circular Grid */}
      {category === 'lottery' && (
        <div className="grid grid-cols-2 gap-5 sm:gap-8 w-full max-w-[290px] sm:max-w-[340px] md:max-w-[400px] mx-auto my-auto">
          {games.map((game) => {
            const isDisabled = DISABLED_GAME_IDS.has(game.id);
            return (
              <button
                key={game.id}
                type="button"
                aria-disabled={isDisabled}
                onClick={() => handleClick(game)}
                className={`group relative flex flex-col items-center justify-start p-1.5 rounded-2xl transition-transform focus-visible:outline-2 focus-visible:outline-amber-300 ${
                  isDisabled
                    ? 'cursor-not-allowed active:scale-97'
                    : 'cursor-pointer active:scale-94 hover:scale-[1.03]'
                }`}
              >
                <div
                  className={`relative w-[104px] h-[104px] sm:w-[118px] sm:h-[118px] md:w-[128px] md:h-[128px] aspect-square shrink-0 rounded-full p-[3.5px] shadow-[0_8px_18px_rgba(0,0,0,0.45)] ${
                    isDisabled
                      ? 'bg-gradient-to-b from-slate-300/70 via-slate-500/70 to-slate-800/80'
                      : 'bg-gradient-to-b from-[#fff2a6] via-[#e29f2c] to-[#8a4d09]'
                  }`}
                >
                  {game.badge && !isDisabled && <FlagBadge type={game.badge} />}
                  <div className="w-full h-full rounded-full overflow-hidden bg-[#12261e] flex items-center justify-center relative">
                    <img
                      src={game.sprite}
                      alt={game.title}
                      referrerPolicy="no-referrer"
                      className={`w-full h-full object-cover object-center scale-[1.01] block ${
                        isDisabled ? 'grayscale-[60%] opacity-65' : ''
                      }`}
                    />
                    {isDisabled && (
                      <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                        <span className="w-8 h-8 rounded-full bg-black/75 border border-white/35 flex items-center justify-center text-white/90 shadow-md">
                          <Lock className="w-4 h-4" />
                        </span>
                      </div>
                    )}
                  </div>
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[22%] rounded-b-full bg-gradient-to-t from-black/45 to-transparent" />
                </div>

                <span
                  className={`game-label-stroke mt-2 text-[14px] sm:text-[15.5px] leading-[1.15] text-center w-full max-w-[132px] min-h-[32px] flex items-start justify-center ${
                    isDisabled ? 'opacity-75' : ''
                  }`}
                >
                  {game.title}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* MULTIPAYER / COMPETITION / SLOTS Circular Medallion Grid */}
      {category !== 'ludo' && category !== 'lottery' && (
        <div className={`grid ${multiGridClass} gap-x-2.5 gap-y-3 sm:gap-x-4 sm:gap-y-4 w-full mx-auto my-auto`}>
          {games.map((game) => {
            const isDisabled = DISABLED_GAME_IDS.has(game.id);
            return (
              <button
                key={game.id}
                type="button"
                aria-disabled={isDisabled}
                onClick={() => handleClick(game)}
                className={`group relative flex flex-col items-center justify-start p-1 sm:p-1.5 rounded-2xl transition-transform focus-visible:outline-2 focus-visible:outline-amber-300 ${
                  isDisabled
                    ? 'cursor-not-allowed active:scale-97'
                    : 'cursor-pointer active:scale-94 hover:scale-[1.04]'
                }`}
              >
                {/* Gold circular medallion frame with anchored HOT/NEW badge */}
                <div
                  className={`relative w-[88px] h-[88px] sm:w-[100px] sm:h-[100px] md:w-[112px] md:h-[112px] aspect-square shrink-0 rounded-full p-[3px] shadow-[0_7px_16px_rgba(0,0,0,0.45)] ${
                    isDisabled
                      ? 'bg-gradient-to-b from-slate-300/70 via-slate-500/70 to-slate-800/80'
                      : 'bg-gradient-to-b from-[#fff1a8] via-[#df9c2c] to-[#8d4f0a]'
                  }`}
                >
                  {game.badge && !isDisabled && <FlagBadge type={game.badge} />}
                  <div className="w-full h-full rounded-full overflow-hidden bg-[#1a1025] flex items-center justify-center relative">
                    <img
                      src={game.sprite}
                      alt={game.title}
                      referrerPolicy="no-referrer"
                      className={`w-full h-full object-cover object-center scale-[1.01] block ${
                        isDisabled ? 'grayscale-[60%] opacity-65' : ''
                      }`}
                    />
                    {isDisabled && (
                      <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                        <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-black/75 border border-white/35 flex items-center justify-center text-white/90 shadow-md">
                          <Lock className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                        </span>
                      </div>
                    )}
                  </div>
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[20%] rounded-b-full bg-gradient-to-t from-black/45 to-transparent" />
                </div>

                {/* Crisp title cleanly below the medallion so artwork is never obscured */}
                <span
                  className={`game-label-stroke mt-1.5 text-[12.5px] sm:text-[14px] leading-[1.15] text-center px-0.5 w-full max-w-[110px] sm:max-w-[122px] min-h-[30px] flex items-start justify-center ${
                    isDisabled ? 'opacity-75' : ''
                  }`}
                >
                  {game.title}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </main>
  );
};
