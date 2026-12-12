import React from 'react';
import { CATEGORY_META, GAMES_BY_CATEGORY } from '../data/lobbyData';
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
    <div className="flex items-center justify-center gap-2.5 mb-4 mt-1">
      {letters.map((l) => (
        <div
          key={l.ch}
          className={`w-[46px] h-[46px] rounded-full bg-gradient-to-b from-white via-slate-50 to-slate-200 border-[3px] ${l.ring} shadow-[0_4px_10px_rgba(0,0,0,0.35),inset_0_-3px_4px_rgba(0,0,0,0.12)] flex items-center justify-center`}
        >
          <span
            className={`font-arcade text-[28px] leading-none ${l.color}`}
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
      className={`absolute -top-1 -right-2 z-20 px-2.5 py-[2px] text-[10px] font-black italic tracking-wide text-white shadow-[0_2px_6px_rgba(0,0,0,0.45)] ${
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
    soundFX.playClick();
    onSelectGame(game);
  };

  return (
    <main className="relative z-10 flex-1 overflow-y-auto px-3.5 pt-2 pb-4 select-none">
      {/* Category Header */}
      {category === 'ludo' ? (
        <LudoHeader />
      ) : (
        <h1 className="arcade-category-title text-center text-[32px] sm:text-[34px] leading-none mb-4 mt-0.5 tracking-wide">
          {meta.headerTitle}
        </h1>
      )}

      {/* LUDO 2x2 Rounded Square Grid */}
      {category === 'ludo' && (
        <div className="grid grid-cols-2 gap-3.5 max-w-[356px] mx-auto">
          {games.map((game) => (
            <button
              key={game.id}
              type="button"
              onClick={() => handleClick(game)}
              className="group relative rounded-[18px] overflow-hidden shadow-[0_8px_18px_rgba(0,0,0,0.38)] active:scale-95 hover:scale-[1.02] transition-transform cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-300"
            >
              <img
                src={game.sprite}
                alt={game.title}
                referrerPolicy="no-referrer"
                className="w-full aspect-[412/335] object-cover block"
              />
              <div className="pointer-events-none absolute inset-0 rounded-[18px] ring-1 ring-inset ring-amber-200/35 group-hover:ring-amber-200/80 transition-all" />
            </button>
          ))}
        </div>
      )}

      {/* LOTTERY 2-Column Centered Circular Grid */}
      {category === 'lottery' && (
        <div className="grid grid-cols-2 gap-x-7 gap-y-5 max-w-[300px] mx-auto mt-3">
          {games.map((game) => (
            <button
              key={game.id}
              type="button"
              onClick={() => handleClick(game)}
              className="group relative flex flex-col items-center cursor-pointer active:scale-94 hover:scale-[1.03] transition-transform focus-visible:outline-2 focus-visible:outline-amber-300 rounded-full"
            >
              {game.badge && <FlagBadge type={game.badge} />}
              <div className="relative w-[114px] h-[114px] rounded-full p-[3.5px] bg-gradient-to-b from-[#fff2a6] via-[#e29f2c] to-[#8a4d09] shadow-[0_8px_18px_rgba(0,0,0,0.45)]">
                <div
                  className={`w-full h-full rounded-full overflow-hidden ${
                    game.id === 'mine-sweeper'
                      ? 'bg-gradient-to-b from-[#fff8eb] via-[#fef3c7] to-[#fde68a]'
                      : 'bg-emerald-950'
                  }`}
                >
                  <img
                    src={game.sprite}
                    alt={game.title}
                    referrerPolicy="no-referrer"
                    className={
                      game.id === 'mine-sweeper'
                        ? 'w-full h-full object-contain p-2.5 mix-blend-multiply -translate-y-0.5'
                        : 'w-full h-full object-cover scale-[1.06] object-top'
                    }
                  />
                </div>
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-8 rounded-b-full bg-gradient-to-t from-black/65 via-black/25 to-transparent" />
              </div>
              <span className="game-label-stroke -mt-6 relative z-10 text-[17px] leading-[1.05] text-center max-w-[120px]">
                {game.title}
              </span>
            </button>
          ))}
        </div>
      )}

      {/* MULTIPAYER / COMPETITION / SLOTS 3-Column Circular Grid */}
      {category !== 'ludo' && category !== 'lottery' && (
        <div className="grid grid-cols-3 gap-x-2.5 gap-y-5 max-w-[380px] mx-auto">
          {games.map((game) => (
            <button
              key={game.id}
              type="button"
              onClick={() => handleClick(game)}
              className="group relative flex flex-col items-center cursor-pointer active:scale-94 hover:scale-[1.04] transition-transform focus-visible:outline-2 focus-visible:outline-amber-300 rounded-2xl"
            >
              {game.badge && <FlagBadge type={game.badge} />}

              {/* Gold circular medallion frame */}
              <div className="relative w-[96px] h-[96px] sm:w-[104px] sm:h-[104px] rounded-full p-[3px] bg-gradient-to-b from-[#fff1a8] via-[#df9c2c] to-[#8d4f0a] shadow-[0_7px_16px_rgba(0,0,0,0.45)]">
                <div className="w-full h-full rounded-full overflow-hidden bg-[#1a1025]">
                  <img
                    src={game.sprite}
                    alt={game.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover scale-[1.08] object-top"
                  />
                </div>
                {/* Soft bottom scrim so crisp overlaid title always reads cleanly */}
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-7 rounded-b-full bg-gradient-to-t from-black/75 via-black/30 to-transparent" />
              </div>

              {/* Bold gold-orange outlined title overlapping bottom edge like reference */}
              <span className="game-label-stroke -mt-6 relative z-10 text-[15px] leading-[1.05] text-center px-0.5 max-w-[112px]">
                {game.title}
              </span>
            </button>
          ))}
        </div>
      )}
    </main>
  );
};
