import React from 'react';
import { LudoColor } from './ludoTypes';

/** Glossy blue bubble +1 icon matching user's exact asset */
export const MagicPlusOneIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <img
    src="/assets/ludo/magic_plus1.png"
    alt="+1 Extra Move"
    draggable={false}
    className={`${className} object-contain select-none pointer-events-none`}
  />
);

/** Glossy blue bubble Dice icon matching user's exact asset */
export const MagicDiceIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <img
    src="/assets/ludo/magic_dice.png"
    alt="Magic Dice"
    draggable={false}
    className={`${className} object-contain select-none pointer-events-none`}
  />
);

/** Glossy blue bubble Breaker fence icon matching user's exact asset */
export const MagicBreakerIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <img
    src="/assets/ludo/magic_breaker.png"
    alt="Breaker"
    draggable={false}
    className={`${className} object-contain select-none pointer-events-none`}
  />
);

const BARRIER_TINT: Record<LudoColor, string> = {
  yellow: '#facc15',
  blue: '#3b82f6',
  red: '#ef4444',
  green: '#22c55e',
};

/** Placed Breaker barricade on an active perimeter square */
export const BoardBreakerBarrier: React.FC<{ ownerColor: LudoColor }> = ({ ownerColor }) => (
  <div className="relative w-[94%] h-[94%] flex items-center justify-center pointer-events-none">
    <div
      className="w-full h-full rounded-[4px] border-[1.8px] shadow-[0_2px_6px_rgba(0,0,0,0.65)] flex items-center justify-center bg-gradient-to-b from-[#78350f]/95 to-[#451a03]/95"
      style={{ borderColor: BARRIER_TINT[ownerColor] }}
    >
      <img
        src="/assets/ludo/magic_breaker.png"
        alt="Breaker Wall"
        draggable={false}
        className="w-[82%] h-[82%] object-contain drop-shadow-[0_1px_1px_rgba(0,0,0,0.75)]"
      />
    </div>
    <span
      className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full border border-white shadow"
      style={{ backgroundColor: BARRIER_TINT[ownerColor] }}
    />
  </div>
);
