import { useEffect, useRef, useState } from 'react';
import { soundFX } from '../../../utils/sound';
import type { Game } from './onlineLudoStore';
// Render intermediate squares locally; the RTDB snapshot remains authoritative.
export function useAnimatedTokens(game: Game | undefined) {
  const previous = useRef<number[][] | null>(null);
  const [visual, setVisual] = useState<number[][] | null>(null);
  const [animating, setAnimating] = useState(false);
  useEffect(() => {
    if (!game) { previous.current = null; setVisual(null); setAnimating(false); return; }
    const target = game.tokens;
    const from = previous.current;
    let frame = 0;
    const copy = (v: number[][]) => v.map(row => [...row]);
    let moving: { seat: number; id: number; start: number; end: number } | null = null;
    if (from) target.forEach((row, seat) => row.forEach((end, id) => {
      const start = from[seat]?.[id];
      if (start !== undefined && start >= 0 && end > start && end - start <= 6)
        moving = { seat, id, start, end };
    }));
    if (!moving) {
      previous.current = copy(target); setVisual(copy(target)); setAnimating(false); return;
    }
    const move = moving as { seat: number; id: number; start: number; end: number };
    const started = performance.now();
    let lastStep = move.start;
    setAnimating(true);
    const draw = (time: number) => {
      const step = Math.min(move.end, move.start + Math.floor((time - started) / 105));
      if (step > lastStep) { soundFX.playLudo('step'); lastStep = step; }
      const next = copy(target);
      next[move.seat][move.id] = step;
      previous.current = next; setVisual(next);
      if (step < move.end) frame = requestAnimationFrame(draw);
      else setAnimating(false);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [game]);
  return { visual, animating };
}


