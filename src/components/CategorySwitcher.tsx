import React from 'react';
import { CATEGORY_META, LOBBY_ORDER } from '../data/lobbyData';
import { LobbyCategory } from '../types/app';
import { soundFX } from '../utils/sound';

interface CategorySwitcherProps {
  category: LobbyCategory;
  onChangeCategory: (cat: LobbyCategory) => void;
}

const CategoryIcon: React.FC<{ category: LobbyCategory }> = ({ category }) => {
  switch (category) {
    case 'ludo':
      return (
        <div className="flex items-center gap-1">
          <div className="w-6 h-6 rounded-[4px] bg-white border border-slate-300 shadow-sm grid grid-cols-2 p-1 gap-0.5">
            <span className="w-1.5 h-1.5 rounded-full bg-slate-900" />
            <span className="w-1.5 h-1.5 rounded-full bg-slate-900" />
            <span className="w-1.5 h-1.5 rounded-full bg-slate-900" />
            <span className="w-1.5 h-1.5 rounded-full bg-slate-900" />
          </div>
          <div className="w-6 h-6 rounded-[4px] bg-white border border-slate-300 shadow-sm flex items-center justify-around px-1">
            <span className="w-1.5 h-1.5 rounded-full bg-slate-900" />
            <span className="w-1.5 h-1.5 rounded-full bg-slate-900" />
          </div>
        </div>
      );
    case 'multipayer':
      return (
        <div className="flex items-center -space-x-1">
          {['A', 'A', 'A'].map((ch, idx) => (
            <div
              key={idx}
              className={`w-[18px] h-[22px] rounded-[3px] bg-white border border-slate-300 flex items-center justify-center text-[11px] font-black shadow-sm ${
                idx === 1 ? 'text-red-600 -translate-y-0.5 z-10' : 'text-slate-900'
              }`}
            >
              {ch}
            </div>
          ))}
        </div>
      );
    case 'competition':
      return (
        <div className="flex items-center -space-x-1">
          {[
            { sym: '♦', cls: 'text-red-600' },
            { sym: '♣', cls: 'text-slate-900' },
            { sym: '♥', cls: 'text-red-600' },
            { sym: '♠', cls: 'text-slate-900' },
          ].map((c, idx) => (
            <div
              key={idx}
              className="w-[15px] h-[21px] rounded-[3px] bg-white border border-slate-300 flex items-center justify-center text-[11px] font-black shadow-sm"
            >
              <span className={c.cls}>{c.sym}</span>
            </div>
          ))}
        </div>
      );
    case 'slots':
      return (
        <div className="flex items-center gap-0.5">
          <div className="px-1.5 py-0.5 rounded-[4px] bg-white border border-emerald-700 text-[12px] font-black text-emerald-700 tracking-widest shadow-sm">
            777
          </div>
          <span className="w-1.5 h-3.5 rounded-full bg-white border border-emerald-800 inline-block" />
        </div>
      );
    case 'lottery':
      return (
        <div className="flex items-center -space-x-1">
          <span className="w-5 h-5 rounded-full bg-purple-600 border border-white/70 text-[10px] font-black text-white flex items-center justify-center shadow">
            5
          </span>
          <span className="w-5 h-5 rounded-full bg-emerald-500 border border-white/70 text-[10px] font-black text-white flex items-center justify-center shadow translate-y-1 z-10">
            9
          </span>
          <span className="w-5 h-5 rounded-full bg-rose-500 border border-white/70 text-[10px] font-black text-white flex items-center justify-center shadow">
            2
          </span>
        </div>
      );
  }
};

export const CategorySwitcher: React.FC<CategorySwitcherProps> = ({
  category,
  onChangeCategory,
}) => {
  const currentIdx = LOBBY_ORDER.indexOf(category);

  const cycle = (dir: -1 | 1) => {
    soundFX.playClick();
    const nextIdx = (currentIdx + dir + LOBBY_ORDER.length) % LOBBY_ORDER.length;
    onChangeCategory(LOBBY_ORDER[nextIdx]);
  };

  return (
    <div className="relative z-20 shrink-0 flex items-center justify-center gap-4 pb-2 pt-1 select-none">
      {/* Left animated chevrons <<<< */}
      <button
        type="button"
        onClick={() => cycle(-1)}
        aria-label="Previous game lobby"
        className="flex items-center px-2 py-2 cursor-pointer active:scale-90 transition-transform focus-visible:outline-2 focus-visible:outline-amber-300 rounded-lg"
      >
        {[4, 3, 2, 1].map((seq) => (
          <svg
            key={seq}
            viewBox="0 0 12 20"
            className={`w-3.5 h-5 -mx-0.5 text-[#ffe14d] drop-shadow-[0_1px_2px_rgba(0,0,0,0.6)] chevron-seq-${seq}`}
            fill="none"
          >
            <path
              d="M9 2L2 10L9 18"
              stroke="currentColor"
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        ))}
      </button>

      {/* Center gold-bordered category pill */}
      <button
        type="button"
        onClick={() => cycle(1)}
        aria-label={`Current lobby ${CATEGORY_META[category].label}, click for next`}
        className="relative flex flex-col items-center cursor-pointer active:scale-95 transition-transform focus-visible:outline-2 focus-visible:outline-amber-300 rounded-full"
      >
        <div className="w-[104px] h-[46px] rounded-full p-[3px] bg-gradient-to-b from-[#ffe88c] via-[#d99326] to-[#7d4206] shadow-[0_5px_12px_rgba(0,0,0,0.45)]">
          <div className="w-full h-full rounded-full bg-gradient-to-b from-[#11693e] via-[#1c8a47] to-[#2ea438] flex items-center justify-center pb-1.5 shadow-inner">
            <CategoryIcon category={category} />
          </div>
        </div>
        <span className="game-label-stroke -mt-3 text-[13px] tracking-wide whitespace-nowrap">
          {CATEGORY_META[category].label}
        </span>
      </button>

      {/* Right animated chevrons >>>> */}
      <button
        type="button"
        onClick={() => cycle(1)}
        aria-label="Next game lobby"
        className="flex items-center px-2 py-2 cursor-pointer active:scale-90 transition-transform focus-visible:outline-2 focus-visible:outline-amber-300 rounded-lg"
      >
        {[1, 2, 3, 4].map((seq) => (
          <svg
            key={seq}
            viewBox="0 0 12 20"
            className={`w-3.5 h-5 -mx-0.5 text-[#ffe14d] drop-shadow-[0_1px_2px_rgba(0,0,0,0.6)] chevron-seq-${seq}`}
            fill="none"
          >
            <path
              d="M3 2L10 10L3 18"
              stroke="currentColor"
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        ))}
      </button>
    </div>
  );
};
