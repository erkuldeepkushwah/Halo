import React from 'react';
import { ClipboardList, Headphones, Mail, Settings } from 'lucide-react';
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
    <footer className="relative z-20 shrink-0 h-[66px] bg-gradient-to-b from-[#0b583d]/95 via-[#07422e] to-[#042c1f] border-t border-emerald-300/25 px-3 flex items-center justify-between select-none">
      {/* Left 2 icons: Mail & Records */}
      <div className="flex items-center gap-4">
        <button
          type="button"
          onClick={() => open('mail')}
          aria-label="Inbox messages"
          className="relative w-[44px] h-[44px] rounded-full bg-[#053222] border border-emerald-300/35 shadow-[inset_0_2px_6px_rgba(0,0,0,0.45)] flex items-center justify-center text-[#fff29a] hover:brightness-110 active:scale-92 transition cursor-pointer"
        >
          <Mail className="w-5 h-5 fill-[#fff29a] text-[#07422e]" strokeWidth={2} />
          {unreadMailCount > 0 && (
            <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-[16px] px-1 rounded-full bg-red-500 border border-white text-[9px] font-black text-white flex items-center justify-center">
              {unreadMailCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => open('records')}
          aria-label="Transaction records"
          className="relative w-[44px] h-[44px] rounded-full bg-[#053222] border border-emerald-300/35 shadow-[inset_0_2px_6px_rgba(0,0,0,0.45)] flex items-center justify-center text-[#fff29a] hover:brightness-110 active:scale-92 transition cursor-pointer"
        >
          <ClipboardList className="w-5 h-5 text-[#fff29a]" strokeWidth={2.2} />
          <span className="absolute bottom-1.5 right-1.5 w-3.5 h-3.5 rounded-full bg-amber-300 text-[#053222] text-[8px] font-black flex items-center justify-center">
            ₹
          </span>
        </button>
      </div>

      {/* Center oversized protruding Refer & Earn emblem */}
      <button
        type="button"
        onClick={() => open('refer')}
        aria-label="Refer and Earn"
        className="relative -mt-6 w-[92px] h-[92px] rounded-full bg-gradient-to-b from-[#178a5b] via-[#0c5d3e] to-[#063a26] border-2 border-[#7cf2c1]/80 shadow-[0_0_20px_rgba(64,230,164,0.45),inset_0_4px_12px_rgba(170,255,220,0.3)] flex flex-col items-center justify-center active:scale-95 hover:brightness-110 transition cursor-pointer"
      >
        <span className="text-[11px] font-extrabold text-[#fff6a3] leading-none tracking-tight drop-shadow-[0_1.5px_2px_rgba(0,0,0,0.85)] mb-1">
          Refer &amp; Earn
        </span>
        {/* Custom hands cradling golden ₹ coin SVG matching reference */}
        <svg viewBox="0 0 64 46" className="w-[54px] h-[38px] drop-shadow-[0_2px_3px_rgba(0,0,0,0.5)]">
          <circle cx="32" cy="16" r="12" fill="none" stroke="#ffe873" strokeWidth="3" />
          <text
            x="32"
            y="21"
            textAnchor="middle"
            fill="#ffe873"
            fontSize="15"
            fontWeight="900"
            fontFamily="sans-serif"
          >
            ₹
          </text>
          {/* Left hand */}
          <path
            d="M8 22 C8 32 16 40 27 42 L29 36 C21 35 16 29 14 20 Z"
            fill="#ffe873"
          />
          {/* Right hand */}
          <path
            d="M56 22 C56 32 48 40 37 42 L35 36 C43 35 48 29 50 20 Z"
            fill="#ffe873"
          />
        </svg>
      </button>

      {/* Right 2 icons: Support & Settings */}
      <div className="flex items-center gap-4">
        <button
          type="button"
          onClick={() => open('support')}
          aria-label="Customer support"
          className="w-[44px] h-[44px] rounded-full bg-[#053222] border border-emerald-300/35 shadow-[inset_0_2px_6px_rgba(0,0,0,0.45)] flex items-center justify-center text-[#fff29a] hover:brightness-110 active:scale-92 transition cursor-pointer"
        >
          <Headphones className="w-5 h-5 text-[#fff29a]" strokeWidth={2.2} />
        </button>

        <button
          type="button"
          onClick={() => open('settings')}
          aria-label="Game settings"
          className="w-[44px] h-[44px] rounded-full bg-[#053222] border border-emerald-300/35 shadow-[inset_0_2px_6px_rgba(0,0,0,0.45)] flex items-center justify-center text-[#fff29a] hover:brightness-110 active:scale-92 transition cursor-pointer"
        >
          <Settings className="w-5 h-5 text-[#fff29a]" strokeWidth={2.2} />
        </button>
      </div>
    </footer>
  );
};
