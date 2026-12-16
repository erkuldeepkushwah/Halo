import React from 'react';
import { CATEGORY_META, LOBBY_ORDER } from '../data/lobbyData';
import { LobbyCategory } from '../types/app';
import { soundFX } from '../utils/sound';

interface CategorySwitcherProps {
  category: LobbyCategory;
  onChangeCategory: (cat: LobbyCategory) => void;
  onOpenLuckySpin?: () => void;
  hasFreeLuckySpin?: boolean;
}

const CategoryIcon: React.FC<{ category: LobbyCategory }> = ({ category }) => {
  switch (category) {
    case 'ludo':
      return (
        <div className="flex items-center justify-center gap-1.5">
          <div className="w-[22px] h-[22px] rounded-[4px] bg-white border border-slate-300 shadow-sm grid grid-cols-2 place-items-center p-1 gap-0.5">
            <span className="w-1.5 h-1.5 rounded-full bg-slate-900" />
            <span className="w-1.5 h-1.5 rounded-full bg-slate-900" />
            <span className="w-1.5 h-1.5 rounded-full bg-slate-900" />
            <span className="w-1.5 h-1.5 rounded-full bg-slate-900" />
          </div>
          <div className="w-[22px] h-[22px] rounded-[4px] bg-white border border-slate-300 shadow-sm flex items-center justify-around px-1">
            <span className="w-1.5 h-1.5 rounded-full bg-slate-900" />
            <span className="w-1.5 h-1.5 rounded-full bg-slate-900" />
          </div>
        </div>
      );
    case 'multipayer':
      return (
        <div className="flex items-center justify-center -space-x-1">
          {['A', 'A', 'A'].map((ch, idx) => (
            <div
              key={idx}
              className={`w-[17px] h-[22px] rounded-[3px] bg-white border border-slate-300 flex items-center justify-center text-[11px] font-black leading-none shadow-sm ${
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
        <div className="flex items-center justify-center -space-x-1">
          {[
            { sym: '♦', cls: 'text-red-600' },
            { sym: '♣', cls: 'text-slate-900' },
            { sym: '♥', cls: 'text-red-600' },
            { sym: '♠', cls: 'text-slate-900' },
          ].map((c, idx) => (
            <div
              key={idx}
              className="w-[15px] h-[21px] rounded-[3px] bg-white border border-slate-300 flex items-center justify-center text-[11px] font-black leading-none shadow-sm"
            >
              <span className={c.cls}>{c.sym}</span>
            </div>
          ))}
        </div>
      );
    case 'slots':
      return (
        <div className="flex items-center justify-center gap-1">
          <div className="px-1.5 py-0.5 rounded-[4px] bg-white border border-emerald-700 text-[12px] leading-none font-black text-emerald-700 tracking-widest shadow-sm">
            777
          </div>
          <span className="w-1.5 h-3.5 rounded-full bg-white border border-emerald-800 inline-block" />
        </div>
      );
    case 'lottery':
      return (
        <div className="flex items-center justify-center -space-x-1">
          <span className="w-5 h-5 rounded-full bg-purple-600 border border-white/75 text-[10px] leading-none font-black text-white flex items-center justify-center shadow">
            5
          </span>
          <span className="w-5 h-5 rounded-full bg-emerald-500 border border-white/75 text-[10px] leading-none font-black text-white flex items-center justify-center shadow z-10">
            9
          </span>
          <span className="w-5 h-5 rounded-full bg-rose-500 border border-white/75 text-[10px] leading-none font-black text-white flex items-center justify-center shadow">
            2
          </span>
        </div>
      );
  }
};

export const CategorySwitcher: React.FC<CategorySwitcherProps> = ({
  category,
  onChangeCategory,
  onOpenLuckySpin,
  hasFreeLuckySpin,
}) => {
  const currentIdx = LOBBY_ORDER.indexOf(category);

  const cycle = (dir: -1 | 1) => {
    soundFX.playClick();
    const nextIdx = (currentIdx + dir + LOBBY_ORDER.length) % LOBBY_ORDER.length;
    onChangeCategory(LOBBY_ORDER[nextIdx]);
  };

  return (
    <div className="relative z-20 shrink-0 flex items-center justify-between px-2 sm:px-5 pb-6 sm:pb-7 pt-1 select-none">
      {/* Left symmetrical spacer balancing the Lucky Spin dock */}
      <div className="w-[44px] min-[375px]:w-[48px] sm:w-[56px] shrink-0" aria-hidden="true" />

      {/* Center switcher group */}
      <div className="flex items-center justify-center gap-2 sm:gap-4 min-w-0">
        {/* Left animated chevrons <<<< */}
        <button
          type="button"
          onClick={() => cycle(-1)}
          aria-label="Previous game lobby"
          className="flex items-center px-1 sm:px-2 py-2 cursor-pointer active:scale-90 transition-transform focus-visible:outline-2 focus-visible:outline-amber-300 rounded-lg shrink-0"
        >
          {[4, 3, 2, 1].map((seq) => (
            <svg
              key={seq}
              viewBox="0 0 12 20"
              className={`w-3 h-4 sm:w-3.5 sm:h-5 -mx-0.5 text-[#ffe14d] drop-shadow-[0_1px_2px_rgba(0,0,0,0.6)] chevron-seq-${seq}`}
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

        {/* Center gold-bordered category pill with cleanly separated label below */}
        <button
          type="button"
          onClick={() => cycle(1)}
          aria-label={`Current lobby ${CATEGORY_META[category].label}, click for next`}
          className="relative flex flex-col items-center cursor-pointer active:scale-95 transition-transform focus-visible:outline-2 focus-visible:outline-amber-300 rounded-2xl shrink-0"
        >
          <div className="w-[106px] sm:w-[122px] h-[42px] sm:h-[46px] rounded-full p-[3px] bg-gradient-to-b from-[#ffe88c] via-[#d99326] to-[#7d4206] shadow-[0_5px_12px_rgba(0,0,0,0.45)]">
            <div className="w-full h-full rounded-full bg-gradient-to-b from-[#11693e] via-[#1c8a47] to-[#2ea438] flex items-center justify-center pb-1.5 shadow-inner">
              <CategoryIcon category={category} />
            </div>
          </div>
          <span className="relative -mt-2.5 z-10 inline-block lobby-game-title-font text-[13px] sm:text-[14.5px] leading-none tracking-wide whitespace-nowrap">
            <span aria-hidden="true" className="lobby-game-title-stroke select-none">
              {CATEGORY_META[category].label}
            </span>
            <span className="absolute inset-0 lobby-game-title-fill">
              {CATEGORY_META[category].label}
            </span>
          </span>
        </button>

        {/* Right animated chevrons >>>> */}
        <button
          type="button"
          onClick={() => cycle(1)}
          aria-label="Next game lobby"
          className="flex items-center px-1 sm:px-2 py-2 cursor-pointer active:scale-90 transition-transform focus-visible:outline-2 focus-visible:outline-amber-300 rounded-lg shrink-0"
        >
          {[1, 2, 3, 4].map((seq) => (
            <svg
              key={seq}
              viewBox="0 0 12 20"
              className={`w-3 h-4 sm:w-3.5 sm:h-5 -mx-0.5 text-[#ffe14d] drop-shadow-[0_1px_2px_rgba(0,0,0,0.6)] chevron-seq-${seq}`}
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

      {/* Right docked Lucky Spin shortcut (non-overlapping with lobby grid & bottom nav) */}
      <div className="w-[44px] min-[375px]:w-[48px] sm:w-[56px] shrink-0 flex justify-center">
        {onOpenLuckySpin && (
          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              onOpenLuckySpin();
            }}
            aria-label="Open Lucky Spin"
            className="flex flex-col items-center group cursor-pointer active:scale-92 transition-transform focus-visible:outline-2 focus-visible:outline-amber-300 rounded-xl"
          >
            <div className="relative w-[42px] h-[42px] sm:w-[48px] sm:h-[48px] aspect-square rounded-full p-[2.5px] bg-gradient-to-b from-[#fff2a6] via-[#f59e0b] to-[#92400e] shadow-[0_5px_14px_rgba(0,0,0,0.5)]">
              <div className="w-full h-full rounded-full bg-[#4c1d95] p-[2px] flex items-center justify-center overflow-hidden">
                <svg viewBox="0 0 40 40" className="w-full h-full animate-sunburst">
                  <path d="M20 20 L20 2 A18 18 0 0 1 38 20 Z" fill="#38bdf8" />
                  <path d="M20 20 L38 20 A18 18 0 0 1 20 38 Z" fill="#1d4ed8" />
                  <path d="M20 20 L20 38 A18 18 0 0 1 2 20 Z" fill="#38bdf8" />
                  <path d="M20 20 L2 20 A18 18 0 0 1 20 2 Z" fill="#1d4ed8" />
                </svg>
                <span className="absolute w-3 h-3 sm:w-3.5 sm:h-3.5 rounded-full bg-gradient-to-b from-[#ff6b4a] to-[#b91c1c] border border-amber-200" />
              </div>
              {hasFreeLuckySpin && (
                <span className="notif-ring absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-red-500 border border-white" />
              )}
            </div>
            <span className="promo-label-shadow mt-1 text-[8.5px] sm:text-[9.5px] leading-none font-black text-[#ffe67a] whitespace-nowrap">
              Lucky Spin
            </span>
          </button>
        )}
      </div>
    </div>
  );
};
