import React from 'react';
import { LudoColor } from './ludoTypes';

/** 3D angled white dice icon matching reference HUD & board pickups */
export const MagicDiceIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="md-top" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#ffffff" />
        <stop offset="100%" stopColor="#e2e8f0" />
      </linearGradient>
      <linearGradient id="md-side" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#cbd5e1" />
        <stop offset="100%" stopColor="#94a3b8" />
      </linearGradient>
    </defs>
    {/* Die body */}
    <g transform="rotate(-12 20 20)">
      <rect
        x="6"
        y="7"
        width="28"
        height="26"
        rx="6"
        fill="url(#md-side)"
        stroke="#475569"
        strokeWidth="1.6"
      />
      <rect
        x="6"
        y="5.5"
        width="26"
        height="24"
        rx="5.5"
        fill="url(#md-top)"
        stroke="#64748b"
        strokeWidth="1.2"
      />
      {/* Pips (5 face) */}
      <circle cx="12.5" cy="12" r="2.2" fill="#1e293b" />
      <circle cx="25.5" cy="12" r="2.2" fill="#1e293b" />
      <circle cx="19" cy="17.5" r="2.3" fill="#dc2626" />
      <circle cx="12.5" cy="23" r="2.2" fill="#1e293b" />
      <circle cx="25.5" cy="23" r="2.2" fill="#1e293b" />
    </g>
  </svg>
);

/** Golden yellow picket fence / Breaker icon matching reference screenshot */
export const MagicBreakerIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="mb-gold" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#fff394" />
        <stop offset="45%" stopColor="#facc15" />
        <stop offset="100%" stopColor="#ca8a04" />
      </linearGradient>
    </defs>
    {/* Horizontal crossbars */}
    <rect x="4" y="16" width="32" height="4.2" rx="1.2" fill="#b45309" stroke="#78350f" strokeWidth="1" />
    <rect x="4" y="26" width="32" height="4.2" rx="1.2" fill="#b45309" stroke="#78350f" strokeWidth="1" />
    {/* 4 pointed fence slats */}
    {[7, 14.2, 21.4, 28.6].map((x, idx) => (
      <path
        key={idx}
        d={`M${x} 34 L${x} 11 L${x + 2.2} 6 L${x + 4.4} 11 L${x + 4.4} 34 Z`}
        fill="url(#mb-gold)"
        stroke="#78350f"
        strokeWidth="1.25"
        strokeLinejoin="round"
      />
    ))}
    {/* Front highlight crossbar */}
    <rect x="5" y="20.5" width="30" height="3.2" rx="1" fill="#fde047" stroke="#92400e" strokeWidth="0.9" />
  </svg>
);

const BARRIER_TINT: Record<LudoColor, string> = {
  yellow: '#facc15',
  blue: '#3b82f6',
  red: '#ef4444',
  green: '#22c55e',
};

/** Wooden Breaker barricade placed on an active perimeter square */
export const BoardBreakerBarrier: React.FC<{ ownerColor: LudoColor }> = ({ ownerColor }) => (
  <div className="relative w-[92%] h-[92%] flex items-center justify-center pointer-events-none">
    <div
      className="w-full h-full rounded-[4px] border-[1.5px] shadow-[0_2px_6px_rgba(0,0,0,0.65)] flex items-center justify-center bg-gradient-to-b from-[#92400e]/95 to-[#451a03]/95"
      style={{ borderColor: BARRIER_TINT[ownerColor] }}
    >
      <MagicBreakerIcon className="w-[82%] h-[82%] drop-shadow-[0_1px_1px_rgba(0,0,0,0.75)]" />
    </div>
    <span
      className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full border border-white shadow"
      style={{ backgroundColor: BARRIER_TINT[ownerColor] }}
    />
  </div>
);
