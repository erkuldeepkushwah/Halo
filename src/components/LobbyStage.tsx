import React from 'react';
import { CATEGORY_META, GAMES_BY_CATEGORY } from '../data/lobbyData';
import { GameItem, LobbyCategory } from '../types/app';
import { soundFX } from '../utils/sound';

interface LobbyStageProps {
  category: LobbyCategory;
  onSelectGame: (game: GameItem) => void;
}

/** Split lobby game titles into the exact 1- or 2-line stacks shown in the reference mobile app */
function getTitleLines(title: string): string[] {
  const customMap: Record<string, string[]> = {
    'Zoo Roulette': ['Zoo', 'Roulette'],
    'Andar & Bahar': ['Andar &', 'Bahar'],
    'Car Roulette': ['Car', 'Roulette'],
    'Cricket Battle': ['Cricket', 'Battle'],
    'Dragon VS tiger': ['Dragon', 'VS tiger'],
    'Red VS Blacke': ['Red VS', 'Blacke'],
    CRASH: ['CRASH'],
    'Call Break': ['Call', 'Break'],
    'Jack Pot': ['Jack', 'Pot'],
    'Golden Fever': ['Golden', 'Fever'],
    'Gold Train': ['Gold', 'Train'],
    'Three Wishes': ['Three', 'Wishes'],
    'Ganesha Gold': ['Ganesha', 'Gold'],
    'Mine Sweeper': ['Mine', 'Sweeper'],
    'Win Go': ['Win Go'],
  };
  if (customMap[title]) return customMap[title];
  const words = title.trim().split(/\s+/);
  if (words.length <= 1) return [title];
  return [words.slice(0, -1).join(' '), words[words.length - 1]];
}

const LobbyGameTitle: React.FC<{ title: string; large?: boolean }> = ({ title, large = false }) => {
  const lines = getTitleLines(title);
  const isSingleLine = lines.length === 1;
  const isAllCaps = title === title.toUpperCase() && title.length <= 7;

  return (
    <div
      className={`pointer-events-none absolute left-1/2 -translate-x-1/2 z-20 flex flex-col items-center justify-center w-[124%] ${
        isSingleLine
          ? large
            ? '-bottom-[3px] sm:-bottom-[4px]'
            : '-bottom-[2px] sm:-bottom-[3px]'
          : large
          ? '-bottom-[12px] sm:-bottom-[14px]'
          : '-bottom-[11px] sm:-bottom-[13px]'
      }`}
    >
      {lines.map((line, i) => (
        <span
          key={`${line}-${i}`}
          className={`relative inline-block lobby-game-title-font whitespace-nowrap leading-[0.94] ${
            i > 0 ? '-mt-[1px]' : ''
          } ${
            large
              ? isAllCaps
                ? 'text-[20px] sm:text-[23px]'
                : 'text-[17.5px] sm:text-[20px]'
              : isAllCaps
              ? 'text-[18.5px] sm:text-[21px] md:text-[22px]'
              : 'text-[16px] sm:text-[18px] md:text-[19px]'
          }`}
        >
          <span aria-hidden="true" className="lobby-game-title-stroke select-none">
            {line}
          </span>
          <span className="absolute inset-0 lobby-game-title-fill">{line}</span>
        </span>
      ))}
    </div>
  );
};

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
      className={`absolute -top-2 -right-3 z-30 px-2.5 sm:px-3 pt-[2px] pb-[5px] text-[10.5px] sm:text-[11.5px] leading-none font-black tracking-wide text-white shadow-[0_2px_6px_rgba(0,0,0,0.45)] pointer-events-none ${
        isHot
          ? 'bg-gradient-to-r from-[#ff2e2e] via-[#ff4b3e] to-[#ff695c]'
          : 'bg-gradient-to-r from-[#24bd3c] via-[#3bd14f] to-[#5ee369]'
      }`}
      style={{
        clipPath: 'polygon(8% 0%, 100% 0%, 91% 80%, 18% 80%, 2% 100%, 5% 76%)',
      }}
    >
      {type}
    </div>
  );
};

export const LobbyStage: React.FC<LobbyStageProps> = ({ category, onSelectGame }) => {
  const games =
    category === 'slots'
      ? [...GAMES_BY_CATEGORY.slots, ...GAMES_BY_CATEGORY.lottery]
      : GAMES_BY_CATEGORY[category];
  const meta = CATEGORY_META[category];

  const handleClick = (game: GameItem) => {
    soundFX.playClick();
    onSelectGame(game);
  };

  const multiGridClass =
    category === 'slots'
      ? 'grid-cols-3 max-w-[376px] sm:max-w-[424px] md:max-w-[540px]'
      : category === 'competition'
        ? 'grid-cols-3 max-w-[376px] sm:max-w-[424px] md:max-w-[540px]'
        : 'grid-cols-3 md:grid-cols-4 max-w-[376px] sm:max-w-[424px] md:max-w-[700px]';

  return (
    <main className="relative z-10 flex-1 min-h-0 overflow-y-auto modal-scroll px-3 sm:px-6 pt-1.5 pb-4 select-none flex flex-col">
      {/* Category Header */}
      {category === 'ludo' ? (
        <LudoHeader />
      ) : (
        <div className="flex justify-center mb-3.5 mt-0.5 shrink-0">
          <h1 className="relative inline-block arcade-category-title text-center text-[30px] sm:text-[36px] md:text-[40px] leading-none">
            <span aria-hidden="true" className="arcade-category-stroke select-none">
              {meta.headerTitle}
            </span>
            <span className="absolute inset-0 arcade-category-fill">{meta.headerTitle}</span>
          </h1>
        </div>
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
        <div className="grid grid-cols-2 gap-x-6 gap-y-7 sm:gap-8 w-full max-w-[296px] sm:max-w-[346px] md:max-w-[408px] mx-auto my-auto">
          {games.map((game) => (
            <button
              key={game.id}
              type="button"
              onClick={() => handleClick(game)}
              aria-label={game.title}
              className="group relative flex flex-col items-center justify-start pt-1.5 pb-4 rounded-2xl transition-transform cursor-pointer active:scale-94 hover:scale-[1.03] focus-visible:outline-2 focus-visible:outline-amber-300"
            >
              <div className="relative w-[108px] h-[108px] sm:w-[122px] sm:h-[122px] md:w-[132px] md:h-[132px] aspect-square shrink-0 rounded-full p-[3.5px] bg-gradient-to-b from-[#fff2a6] via-[#e29f2c] to-[#8a4d09] shadow-[0_8px_18px_rgba(0,0,0,0.45)]">
                {game.badge && <FlagBadge type={game.badge} />}
                <div className="relative w-full h-full rounded-full overflow-hidden bg-[#12261e] flex items-center justify-center">
                  <img
                    src={game.sprite}
                    alt={game.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover object-top origin-top scale-[1.22] block"
                  />
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[28%] bg-gradient-to-t from-[#3a1504]/85 via-[#2a0f03]/35 to-transparent" />
                </div>
                <LobbyGameTitle title={game.title} large />
              </div>
            </button>
          ))}
        </div>
      )}

      {/* MULTIPAYER / COMPETITION / SLOTS Circular Medallion Grid */}
      {category !== 'ludo' && category !== 'lottery' && (
        <div
          className={`grid ${multiGridClass} gap-x-3 gap-y-6 sm:gap-x-4 sm:gap-y-7 w-full mx-auto my-auto pt-1 pb-3`}
        >
          {games.map((game) => (
            <button
              key={game.id}
              type="button"
              onClick={() => handleClick(game)}
              aria-label={game.title}
              className="group relative flex flex-col items-center justify-start pt-1 pb-3.5 rounded-2xl transition-transform cursor-pointer active:scale-94 hover:scale-[1.04] focus-visible:outline-2 focus-visible:outline-amber-300"
            >
              {/* Gold circular medallion frame with anchored HOT/NEW badge + overlapping arcade title */}
              <div className="relative w-[96px] h-[96px] sm:w-[108px] sm:h-[108px] md:w-[116px] md:h-[116px] aspect-square shrink-0 rounded-full p-[3.5px] bg-gradient-to-b from-[#fff1a8] via-[#df9c2c] to-[#8d4f0a] shadow-[0_7px_16px_rgba(0,0,0,0.45)]">
                {game.badge && <FlagBadge type={game.badge} />}
                <div className="relative w-full h-full rounded-full overflow-hidden bg-[#1a1025] flex items-center justify-center">
                  <img
                    src={game.sprite}
                    alt={game.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover object-top origin-top scale-[1.22] block"
                  />
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[28%] bg-gradient-to-t from-[#3a1504]/85 via-[#2a0f03]/35 to-transparent" />
                </div>
                <LobbyGameTitle title={game.title} />
              </div>
            </button>
          ))}
        </div>
      )}
    </main>
  );
};
