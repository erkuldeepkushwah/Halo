import React, { useState } from 'react';
import { Headphones, Smartphone, User, Wrench } from 'lucide-react';
import { soundFX } from '../../utils/sound';
import { AuthModalMode, AuthModals } from './AuthModals';

interface AuthLandingPageProps {
  onGuestLogin: () => void;
  onMobileAuthSuccess: (account: {
    phone: string;
    playerId?: string;
    playerName?: string;
    isNew?: boolean;
  }) => void;
  onOpenSupport: () => void;
}

const LudoCrestArtwork: React.FC = () => (
  <svg
    viewBox="0 0 360 220"
    className="w-[275px] sm:w-[310px] h-auto drop-shadow-[0_12px_18px_rgba(0,0,0,0.32)] select-none"
    role="img"
    aria-label="Ludo Royal Crest"
  >
    <defs>
      <linearGradient id="crownGold" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#fff6a6" />
        <stop offset="48%" stopColor="#ffcc24" />
        <stop offset="100%" stopColor="#c47a00" />
      </linearGradient>
      <linearGradient id="pawnBlue" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#8ce4ff" />
        <stop offset="45%" stopColor="#26a3e8" />
        <stop offset="100%" stopColor="#085999" />
      </linearGradient>
      <linearGradient id="pawnYellow" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#fff8a8" />
        <stop offset="50%" stopColor="#ffcf14" />
        <stop offset="100%" stopColor="#c97d00" />
      </linearGradient>
      <linearGradient id="pawnRed" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#ff9a9a" />
        <stop offset="45%" stopColor="#e61c1c" />
        <stop offset="100%" stopColor="#820606" />
      </linearGradient>
      <linearGradient id="pawnGreen" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#b5ff70" />
        <stop offset="50%" stopColor="#4ec219" />
        <stop offset="100%" stopColor="#1b6b05" />
      </linearGradient>
      <linearGradient id="diceFace" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#ffffff" />
        <stop offset="100%" stopColor="#dce5f2" />
      </linearGradient>
      <linearGradient id="diceSide" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#d2dceb" />
        <stop offset="100%" stopColor="#9aa9be" />
      </linearGradient>
    </defs>

    {/* Ground shadow beneath Ludo board & pawns */}
    <ellipse cx="180" cy="186" rx="135" ry="18" fill="rgba(4,48,30,0.34)" />

    {/* Golden Crown perched over "D" */}
    <g transform="translate(174, 4)">
      <path
        d="M8 38 L2 14 L18 25 L32 6 L46 25 L62 14 L56 38 Z"
        fill="url(#crownGold)"
        stroke="#8c5000"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <rect
        x="8"
        y="36"
        width="48"
        height="8"
        rx="3"
        fill="url(#crownGold)"
        stroke="#8c5000"
        strokeWidth="1.8"
      />
      <circle cx="2" cy="13" r="3.2" fill="#ffe978" stroke="#8c5000" strokeWidth="1.2" />
      <circle cx="32" cy="5" r="3.8" fill="#ffe978" stroke="#8c5000" strokeWidth="1.2" />
      <circle cx="62" cy="13" r="3.2" fill="#ffe978" stroke="#8c5000" strokeWidth="1.2" />
      <circle cx="20" cy="40" r="2.2" fill="#1aa7ff" />
      <circle cx="32" cy="40" r="2.5" fill="#e62222" />
      <circle cx="44" cy="40" r="2.2" fill="#2cc249" />
    </g>

    {/* 4 Letter Circles: L U D O */}
    {[
      { x: 93, y: 74, letter: 'L', stroke: '#2299e6', fill: '#1f8ed6' },
      { x: 147, y: 74, letter: 'U', stroke: '#e02826', fill: '#d61c1a' },
      { x: 201, y: 74, letter: 'D', stroke: '#56c421', fill: '#4eb81b' },
      { x: 255, y: 74, letter: 'O', stroke: '#f0b913', fill: '#e8ad09' },
    ].map((item) => (
      <g key={item.letter}>
        <circle
          cx={item.x}
          cy={item.y}
          r="24.5"
          fill="#ffffff"
          stroke={item.stroke}
          strokeWidth="3.5"
        />
        <text
          x={item.x}
          y={item.y + 12}
          textAnchor="middle"
          fontFamily="'Montserrat', 'Fredoka', sans-serif"
          fontWeight="900"
          fontSize="33"
          fill={item.fill}
        >
          {item.letter}
        </text>
      </g>
    ))}

    {/* 3D Perspective Ludo Board */}
    <g>
      {/* Board outer slab / thickness */}
      <polygon
        points="82,175 278,175 256,118 104,118"
        fill="#1a2634"
        stroke="#0e1721"
        strokeWidth="2.5"
      />
      {/* Inner board surface */}
      <polygon points="87,171 273,171 253,121 107,121" fill="#f7f9fc" />

      {/* Top-Left Red Home */}
      <polygon points="107,121 163,121 157,143 98,143" fill="#e52421" stroke="#222" strokeWidth="1.2" />
      <polygon points="114,125 154,125 150,139 108,139" fill="#ffffff" />
      <ellipse cx="123" cy="130" rx="5" ry="2.8" fill="#e52421" />
      <ellipse cx="141" cy="130" rx="5" ry="2.8" fill="#e52421" />
      <ellipse cx="121" cy="136" rx="5" ry="2.8" fill="#e52421" />
      <ellipse cx="139" cy="136" rx="5" ry="2.8" fill="#e52421" />

      {/* Top-Right Green Home */}
      <polygon points="197,121 253,121 262,143 203,143" fill="#46ba1e" stroke="#222" strokeWidth="1.2" />
      <polygon points="205,125 245,125 251,139 209,139" fill="#ffffff" />
      <ellipse cx="220" cy="130" rx="5" ry="2.8" fill="#46ba1e" />
      <ellipse cx="238" cy="130" rx="5" ry="2.8" fill="#46ba1e" />
      <ellipse cx="222" cy="136" rx="5" ry="2.8" fill="#46ba1e" />
      <ellipse cx="240" cy="136" rx="5" ry="2.8" fill="#46ba1e" />

      {/* Bottom-Left Blue Home */}
      <polygon points="95,149 156,149 151,171 87,171" fill="#239be8" stroke="#222" strokeWidth="1.2" />
      <polygon points="103,153 148,153 144,167 97,167" fill="#ffffff" />
      <ellipse cx="115" cy="158" rx="6" ry="3.2" fill="#239be8" />
      <ellipse cx="134" cy="158" rx="6" ry="3.2" fill="#239be8" />
      <ellipse cx="112" cy="164" rx="6" ry="3.2" fill="#239be8" />
      <ellipse cx="132" cy="164" rx="6" ry="3.2" fill="#239be8" />

      {/* Bottom-Right Yellow Home */}
      <polygon points="204,149 265,149 273,171 209,171" fill="#f7c812" stroke="#222" strokeWidth="1.2" />
      <polygon points="211,153 256,153 262,167 215,167" fill="#ffffff" />
      <ellipse cx="226" cy="158" rx="6" ry="3.2" fill="#f7c812" />
      <ellipse cx="245" cy="158" rx="6" ry="3.2" fill="#f7c812" />
      <ellipse cx="228" cy="164" rx="6" ry="3.2" fill="#f7c812" />
      <ellipse cx="248" cy="164" rx="6" ry="3.2" fill="#f7c812" />

      {/* Center Blue Vertical Path */}
      <polygon points="171,149 189,149 191,171 169,171" fill="#239be8" opacity="0.88" />
      {/* Center grid lines */}
      <line x1="163" y1="121" x2="151" y2="171" stroke="#334155" strokeWidth="1.2" />
      <line x1="197" y1="121" x2="209" y2="171" stroke="#334155" strokeWidth="1.2" />
      <line x1="173" y1="121" x2="169" y2="171" stroke="#334155" strokeWidth="1" />
      <line x1="187" y1="121" x2="191" y2="171" stroke="#334155" strokeWidth="1" />
      <line x1="95" y1="149" x2="265" y2="149" stroke="#334155" strokeWidth="1.1" />
      <line x1="160" y1="156" x2="200" y2="156" stroke="#334155" strokeWidth="1" />
      <line x1="157" y1="163" x2="203" y2="163" stroke="#334155" strokeWidth="1" />
    </g>

    {/* Back-Left Red Pawn */}
    <g transform="translate(82, 92)">
      <path
        d="M12 16 L3 42 C3 48 25 48 25 42 L16 16 Z"
        fill="url(#pawnRed)"
        stroke="#4f0404"
        strokeWidth="1.8"
      />
      <circle cx="14" cy="12" r="9.5" fill="url(#pawnRed)" stroke="#4f0404" strokeWidth="1.8" />
      <ellipse cx="11" cy="9" rx="3" ry="2" fill="rgba(255,255,255,0.45)" />
    </g>

    {/* Back-Right Green Pawn */}
    <g transform="translate(242, 92)">
      <path
        d="M12 16 L3 42 C3 48 25 48 25 42 L16 16 Z"
        fill="url(#pawnGreen)"
        stroke="#104203"
        strokeWidth="1.8"
      />
      <circle cx="14" cy="12" r="9.5" fill="url(#pawnGreen)" stroke="#104203" strokeWidth="1.8" />
      <ellipse cx="11" cy="9" rx="3" ry="2" fill="rgba(255,255,255,0.48)" />
    </g>

    {/* Back Dice */}
    <g transform="translate(188, 102) rotate(12)">
      <rect
        x="0"
        y="0"
        width="30"
        height="30"
        rx="7"
        fill="url(#diceFace)"
        stroke="#4a586e"
        strokeWidth="1.8"
      />
      <circle cx="9" cy="10" r="2.6" fill="#1e293b" />
      <circle cx="21" cy="10" r="2.6" fill="#1e293b" />
      <circle cx="15" cy="20" r="2.6" fill="#1e293b" />
    </g>

    {/* Front Center Tumbling 3D Dice */}
    <g transform="translate(148, 96) rotate(-14)">
      {/* Bottom/Right 3D edge */}
      <path
        d="M6 34 L34 46 C39 48 44 44 45 38 L49 14 C49 9 45 6 40 7 L14 2 Z"
        fill="url(#diceSide)"
        stroke="#273244"
        strokeWidth="2"
      />
      {/* Top bright face */}
      <path
        d="M3 16 C3 10 8 5 14 5 L34 9 C40 10 42 16 40 22 L31 37 C28 42 22 43 17 40 L6 33 C2 30 2 22 3 16 Z"
        fill="url(#diceFace)"
        stroke="#273244"
        strokeWidth="2"
      />
      {/* Center pip (1 on top face) */}
      <ellipse cx="21" cy="22" rx="4.2" ry="3.3" fill="#0f172a" />
      {/* Side pips (5 on right face) */}
      <circle cx="38" cy="22" r="2.1" fill="#0f172a" />
      <circle cx="43" cy="26" r="2.1" fill="#0f172a" />
      <circle cx="35" cy="31" r="2.1" fill="#0f172a" />
      <circle cx="41" cy="35" r="2.1" fill="#0f172a" />
      <circle cx="38" cy="39" r="2" fill="#0f172a" />
    </g>

    {/* Front-Left Large Blue Pawn */}
    <g transform="translate(46, 108)">
      <path
        d="M21 26 L5 74 C5 84 47 84 47 74 L31 26 Z"
        fill="url(#pawnBlue)"
        stroke="#04294a"
        strokeWidth="2.4"
      />
      <circle cx="26" cy="21" r="16.5" fill="url(#pawnBlue)" stroke="#04294a" strokeWidth="2.4" />
      <ellipse cx="20" cy="15" rx="5.5" ry="3.5" fill="rgba(255,255,255,0.52)" />
    </g>

    {/* Front-Right Large Yellow Pawn */}
    <g transform="translate(262, 108)">
      <path
        d="M21 26 L5 74 C5 84 47 84 47 74 L31 26 Z"
        fill="url(#pawnYellow)"
        stroke="#663900"
        strokeWidth="2.4"
      />
      <circle cx="26" cy="21" r="16.5" fill="url(#pawnYellow)" stroke="#663900" strokeWidth="2.4" />
      <ellipse cx="20" cy="15" rx="5.5" ry="3.5" fill="rgba(255,255,255,0.62)" />
    </g>
  </svg>
);

export const AuthLandingPage: React.FC<AuthLandingPageProps> = ({
  onGuestLogin,
  onMobileAuthSuccess,
  onOpenSupport,
}) => {
  const [authModal, setAuthModal] = useState<AuthModalMode | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const flashToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((curr) => (curr === msg ? null : curr));
    }, 2600);
  };

  return (
    <div className="w-full h-[100dvh] max-h-[100dvh] lobby-felt-bg flex items-center justify-center sm:py-3 sm:px-4 overflow-hidden">
      {/* Main Responsive Container matching Lobby Frame */}
      <div className="relative w-full sm:max-w-[460px] md:max-w-[540px] h-[100dvh] max-h-[100dvh] sm:h-[850px] sm:max-h-[94dvh] sm:rounded-[26px] sm:border-[3px] sm:border-emerald-300/30 sm:shadow-[0_24px_70px_rgba(0,0,0,0.7)] lobby-felt-bg overflow-hidden flex flex-col justify-between select-none">
        {/* Soft Floating Bokeh Orbs matching Reference Bottom Glow */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden z-0">
          <div className="bokeh-orb absolute w-24 h-24 bottom-[4%] left-[24%]" />
          <div
            className="bokeh-orb absolute w-16 h-16 bottom-[6%] right-[6%]"
            style={{ animationDelay: '1.2s' }}
          />
          <div
            className="bokeh-orb absolute w-20 h-20 top-[44%] left-[12%]"
            style={{ animationDelay: '2.2s' }}
          />
          <div
            className="bokeh-orb absolute w-14 h-14 top-[36%] right-[16%]"
            style={{ animationDelay: '0.7s' }}
          />
        </div>

        {/* Top-Right Utility Buttons: CS 7x24 & Restore */}
        <div className="relative z-10 flex justify-end px-4 pt-5">
          <div className="flex flex-col items-center gap-3.5">
            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                onOpenSupport();
              }}
              className="flex flex-col items-center gap-1 active:scale-92 transition cursor-pointer group"
            >
              <span className="w-[46px] h-[46px] rounded-full bg-[#084530]/85 border border-emerald-200/20 shadow-[0_4px_10px_rgba(0,0,0,0.3)] flex items-center justify-center text-white group-hover:brightness-115">
                <Wrench className="w-6 h-6 stroke-[2.2]" />
              </span>
              <span className="text-[12px] font-semibold text-white/95 drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)]">
                CS 7x24
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                setAuthModal('retrieve');
              }}
              className="flex flex-col items-center gap-1 active:scale-92 transition cursor-pointer group"
            >
              <span className="w-[46px] h-[46px] rounded-full bg-[#084530]/85 border border-emerald-200/20 shadow-[0_4px_10px_rgba(0,0,0,0.3)] flex items-center justify-center text-white group-hover:brightness-115">
                <Headphones className="w-6 h-6 stroke-[2.2]" />
              </span>
              <span className="text-[12px] font-semibold text-white/95 drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)]">
                Restore
              </span>
            </button>
          </div>
        </div>

        {/* Center Hero Ludo Logo */}
        <div className="relative z-10 -mt-12 flex flex-col items-center justify-center px-6">
          <LudoCrestArtwork />
        </div>

        {/* Lower Action Buttons: Bind Mobile & Guest */}
        <div className="relative z-10 flex flex-col items-center gap-4 px-8 mb-14">
          {/* Yellow Glossy Bind Mobile Button */}
          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              setAuthModal('login');
            }}
            className="relative w-full max-w-[244px] h-[68px] rounded-[13px] border-[2.5px] border-white/95 shadow-[0_7px_16px_rgba(0,0,0,0.35),inset_0_2px_0_rgba(255,255,255,0.6)] overflow-hidden flex items-center pl-5 pr-4 gap-4 active:scale-[0.97] hover:brightness-105 transition cursor-pointer"
            style={{
              background:
                'linear-gradient(180deg, #ffe24d 0%, #ffd21f 48%, #f2a900 50%, #e08e00 100%)',
            }}
          >
            {/* Soft Top Gloss Reflection */}
            <span className="pointer-events-none absolute inset-x-1 top-0.5 h-[44%] rounded-t-[9px] bg-gradient-to-b from-white/35 to-white/5" />
            <span className="relative z-10 flex items-center justify-center w-10 h-11 shrink-0 text-white drop-shadow-[0_2px_2px_rgba(140,70,0,0.5)]">
              <Smartphone className="w-10 h-10 stroke-[2]" />
            </span>
            <span
              className="relative z-10 text-left text-[21px] font-extrabold text-white leading-[1.08] tracking-tight"
              style={{ textShadow: '0 2px 3px rgba(138,72,0,0.55)' }}
            >
              Bind
              <br />
              Mobile
            </span>
          </button>

          {/* Purple Glossy Guest Button */}
          <button
            type="button"
            onClick={() => {
              soundFX.playWin();
              onGuestLogin();
            }}
            className="relative w-full max-w-[244px] h-[68px] rounded-[13px] border-[2.5px] border-white/95 shadow-[0_7px_16px_rgba(0,0,0,0.35),inset_0_2px_0_rgba(255,255,255,0.5)] overflow-hidden flex items-center pl-5 pr-4 gap-4 active:scale-[0.97] hover:brightness-105 transition cursor-pointer"
            style={{
              background:
                'linear-gradient(180deg, #aba3ff 0%, #9086f2 48%, #7769de 50%, #6858cc 100%)',
            }}
          >
            {/* Soft Top Gloss Reflection */}
            <span className="pointer-events-none absolute inset-x-1 top-0.5 h-[44%] rounded-t-[9px] bg-gradient-to-b from-white/30 to-white/5" />
            <span className="relative z-10 flex items-center justify-center w-10 h-10 rounded-full bg-white/90 text-[#6c5bd4] shadow-[0_2px_4px_rgba(40,25,110,0.35)] shrink-0">
              <User className="w-6 h-6 stroke-[2.5]" />
            </span>
            <span
              className="relative z-10 text-left text-[24px] font-extrabold text-white leading-none tracking-tight"
              style={{ textShadow: '0 2px 3px rgba(48,32,125,0.55)' }}
            >
              Guest
            </span>
          </button>
        </div>

        {/* Bottom-Left Version String matching Screenshot */}
        <div className="relative z-10 px-3 pb-2.5 text-left">
          <span className="text-[13px] font-medium text-white/75 tracking-tight">
            Version: V1.4.291
          </span>
        </div>

        {/* Inline Toast */}
        {toastMsg && (
          <div className="pointer-events-none absolute bottom-12 inset-x-0 z-[98] flex justify-center px-4">
            <div className="px-4 py-2 rounded-full bg-black/90 border border-amber-300/75 text-xs font-extrabold text-amber-200 shadow-xl text-center">
              {toastMsg}
            </div>
          </div>
        )}
      </div>

      {/* Login / Register / Retrieve Password Modal (NO OTP) */}
      {authModal && (
        <AuthModals
          initialMode={authModal}
          onClose={() => setAuthModal(null)}
          onAuthSuccess={(acc) => {
            setAuthModal(null);
            onMobileAuthSuccess(acc);
          }}
          onToast={flashToast}
        />
      )}
    </div>
  );
};
