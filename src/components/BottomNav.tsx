import React from 'react';
import { ModalType } from '../types/app';
import { soundFX } from '../utils/sound';

interface BottomNavProps {
  unreadMailCount: number;
  onOpenModal: (modal: ModalType) => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({ unreadMailCount, onOpenModal }) => {
  const open = (modal: ModalType) => {
    soundFX.playClick();
    onOpenModal(modal);
  };

  return (
    <footer className="relative z-20 shrink-0 h-[62px] min-[375px]:h-[66px] sm:h-[70px] bg-gradient-to-b from-[#0d6042]/95 via-[#07442f] to-[#042c1f] border-t border-emerald-300/30 px-2.5 min-[375px]:px-4 sm:px-6 flex items-center justify-between gap-1 select-none">
      {/* Left 2 icons: Studio & Records */}
      <div className="flex items-center gap-2 min-[375px]:gap-3 sm:gap-5 shrink-0">
        <button
          type="button"
          onClick={() => open('studio')}
          aria-label="Open Studio"
          className="relative w-[42px] h-[42px] min-[375px]:w-[46px] min-[375px]:h-[46px] sm:w-[50px] sm:h-[50px] aspect-square shrink-0 rounded-full bg-[#053524] border border-emerald-200/30 shadow-[inset_0_2px_6px_rgba(0,0,0,0.45),0_2px_6px_rgba(0,0,0,0.3)] flex items-center justify-center hover:brightness-110 active:scale-92 transition cursor-pointer"
        >
          <svg viewBox="0 0 28 28" className="w-[23px] h-[23px] min-[375px]:w-[26px] min-[375px]:h-[26px]">
            {/* TV / Studio frame */}
            <rect x="2.5" y="6.5" width="18.5" height="15.5" rx="2.8" fill="none" stroke="#fff49c" strokeWidth="2.2" />
            {/* Side camera/broadcast wing */}
            <path d="M21 11.2L25.5 8.8V19.6L21 17.2Z" fill="none" stroke="#fff49c" strokeWidth="2" strokeLinejoin="round" />
            {/* Top broadcast antenna */}
            <path d="M8.5 3.2L11.8 6.4L15 3.2" fill="none" stroke="#fff49c" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            {/* Center play triangle */}
            <path d="M9.6 10.7L15.4 14.25L9.6 17.8Z" fill="#fff49c" />
          </svg>
          {unreadMailCount > 0 && (
            <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-[16px] px-1 rounded-full bg-red-500 border border-white text-[9px] leading-none font-black text-white flex items-center justify-center tabular-nums">
              {unreadMailCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => open('records')}
          aria-label="Transaction records"
          className="relative w-[42px] h-[42px] min-[375px]:w-[46px] min-[375px]:h-[46px] sm:w-[50px] sm:h-[50px] aspect-square shrink-0 rounded-full bg-[#053524] border border-emerald-200/30 shadow-[inset_0_2px_6px_rgba(0,0,0,0.45),0_2px_6px_rgba(0,0,0,0.3)] flex items-center justify-center hover:brightness-110 active:scale-92 transition cursor-pointer"
        >
          <svg viewBox="0 0 28 28" className="w-[23px] h-[23px] min-[375px]:w-[26px] min-[375px]:h-[26px]">
            {/* Clipboard body */}
            <rect x="4" y="4.5" width="17" height="21" rx="2.5" fill="#fff49c" />
            {/* Top clip */}
            <rect x="9" y="2" width="7" height="4" rx="1.5" fill="#fff49c" stroke="#053524" strokeWidth="1.2" />
            {/* List lines */}
            <rect x="7.5" y="10" width="10" height="2" rx="1" fill="#053524" />
            <rect x="7.5" y="14.5" width="7" height="2" rx="1" fill="#053524" />
            <rect x="7.5" y="19" width="5.5" height="2" rx="1" fill="#053524" />
            {/* Bottom-right rupee coin badge */}
            <circle cx="20.5" cy="20.5" r="6" fill="#053524" stroke="#fff49c" strokeWidth="1.6" />
            <text
              x="20.5"
              y="23.6"
              textAnchor="middle"
              fill="#fff49c"
              fontSize="9.5"
              fontWeight="900"
              fontFamily="sans-serif"
            >
              ₹
            </text>
          </svg>
        </button>
      </div>

      {/* Center protruding Refer & Earn emblem */}
      <button
        type="button"
        onClick={() => open('refer')}
        aria-label="Refer and Earn"
        className="relative -mt-5 min-[375px]:-mt-6 w-[82px] h-[82px] min-[375px]:w-[90px] min-[375px]:h-[90px] sm:w-[96px] sm:h-[96px] aspect-square shrink-0 rounded-full p-1.5 bg-[radial-gradient(circle_at_50%_26%,#25b478_0%,#0c6d48_58%,#063c27_100%)] border-2 border-[#a7f3d0]/85 shadow-[0_0_22px_rgba(88,242,178,0.5),inset_0_4px_12px_rgba(200,255,230,0.3)] flex flex-col items-center justify-center gap-0.5 active:scale-95 hover:brightness-110 transition cursor-pointer"
      >
        <span className="text-[10px] min-[375px]:text-[11px] sm:text-[11.5px] font-black text-[#fff59d] leading-none tracking-tight drop-shadow-[0_1.5px_2px_rgba(0,0,0,0.9)] whitespace-nowrap">
          Refer &amp; Earn
        </span>
        {/* Custom hands cradling golden ₹ coin SVG */}
        <svg viewBox="0 0 64 46" className="w-[46px] h-[33px] min-[375px]:w-[52px] min-[375px]:h-[37px] shrink-0 drop-shadow-[0_2px_3px_rgba(0,0,0,0.55)]">
          <circle cx="32" cy="16" r="12.5" fill="none" stroke="#ffe873" strokeWidth="3.2" />
          <text
            x="32"
            y="21.5"
            textAnchor="middle"
            fill="#ffe873"
            fontSize="16"
            fontWeight="900"
            fontFamily="sans-serif"
          >
            ₹
          </text>
          {/* Left hand */}
          <path
            d="M7 22 C7 33 16 41 27.5 43 L29.5 36.5 C21 35 15.5 29 13.5 20 Z"
            fill="#ffe873"
          />
          {/* Right hand */}
          <path
            d="M57 22 C57 33 48 41 36.5 43 L34.5 36.5 C43 35 48.5 29 50.5 20 Z"
            fill="#ffe873"
          />
        </svg>
      </button>

      {/* Right 2 icons: Support & Settings */}
      <div className="flex items-center gap-2 min-[375px]:gap-3 sm:gap-5 shrink-0">
        <button
          type="button"
          onClick={() => open('support')}
          aria-label="Customer support"
          className="w-[42px] h-[42px] min-[375px]:w-[46px] min-[375px]:h-[46px] sm:w-[50px] sm:h-[50px] aspect-square shrink-0 rounded-full bg-[#053524] border border-emerald-200/30 shadow-[inset_0_2px_6px_rgba(0,0,0,0.45),0_2px_6px_rgba(0,0,0,0.3)] flex items-center justify-center hover:brightness-110 active:scale-92 transition cursor-pointer"
        >
          <svg viewBox="0 0 28 28" className="w-[23px] h-[23px] min-[375px]:w-[26px] min-[375px]:h-[26px]">
            {/* Headset band */}
            <path
              d="M6.5 14V12.5C6.5 8.1 9.9 4.5 14 4.5C18.1 4.5 21.5 8.1 21.5 12.5V14"
              fill="none"
              stroke="#fff49c"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            {/* Ear cups */}
            <rect x="4" y="11.5" width="3.5" height="7" rx="1.6" fill="#fff49c" />
            <rect x="20.5" y="11.5" width="3.5" height="7" rx="1.6" fill="#fff49c" />
            {/* Face / head */}
            <circle cx="14" cy="13.5" r="5" fill="#fff49c" />
            {/* Boom mic */}
            <path
              d="M21.5 18C21.5 20.5 18.8 22 15.5 22"
              fill="none"
              stroke="#fff49c"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <circle cx="14.5" cy="22" r="1.6" fill="#fff49c" />
            {/* Shoulders */}
            <path d="M8.5 24.5C9.5 21.5 11.5 20.2 14 20.2C16.5 20.2 18.5 21.5 19.5 24.5" fill="#fff49c" />
          </svg>
        </button>

        <button
          type="button"
          onClick={() => open('settings')}
          aria-label="Game settings"
          className="w-[42px] h-[42px] min-[375px]:w-[46px] min-[375px]:h-[46px] sm:w-[50px] sm:h-[50px] aspect-square shrink-0 rounded-full bg-[#053524] border border-emerald-200/30 shadow-[inset_0_2px_6px_rgba(0,0,0,0.45),0_2px_6px_rgba(0,0,0,0.3)] flex items-center justify-center hover:brightness-110 active:scale-92 transition cursor-pointer"
        >
          <svg viewBox="0 0 28 28" className="w-[23px] h-[23px] min-[375px]:w-[26px] min-[375px]:h-[26px]">
            <circle cx="14" cy="14" r="7.5" fill="#fff49c" />
            <rect x="11.7" y="3" width="4.6" height="22" rx="1.3" fill="#fff49c" />
            <rect x="11.7" y="3" width="4.6" height="22" rx="1.3" fill="#fff49c" transform="rotate(45 14 14)" />
            <rect x="11.7" y="3" width="4.6" height="22" rx="1.3" fill="#fff49c" transform="rotate(90 14 14)" />
            <rect x="11.7" y="3" width="4.6" height="22" rx="1.3" fill="#fff49c" transform="rotate(135 14 14)" />
            <circle cx="14" cy="14" r="3.7" fill="#053524" />
          </svg>
        </button>
      </div>
    </footer>
  );
};
