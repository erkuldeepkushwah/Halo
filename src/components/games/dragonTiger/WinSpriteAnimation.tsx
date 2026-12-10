import React, { useEffect, useRef } from 'react';

export interface SpriteSheetConfig {
  src: string;
  cols: number;
  rows: number;
  totalFrames: number;
  fps?: number;
  loop?: boolean;
  startFrame?: number;
}

export const DVT_WIN_SHEETS = {
  dragonBox: {
    src: '/assets/sprites/dvt/dragon_anim_6x7.webp',
    cols: 6,
    rows: 7,
    totalFrames: 42,
    fps: 18,
    loop: true,
    startFrame: 0,
  },
  tigerBox: {
    src: '/assets/sprites/dvt/tiger_anim_6x4.webp',
    cols: 6,
    rows: 4,
    totalFrames: 24,
    fps: 14,
    loop: true,
    startFrame: 0,
  },
  dragonHd: {
    src: '/assets/sprites/dvt/dragon_win_hd.webp',
    cols: 4,
    rows: 4,
    totalFrames: 16,
    fps: 11,
    loop: true,
    startFrame: 0,
  },
  tigerHd: {
    src: '/assets/sprites/dvt/tiger_win_hd.webp',
    cols: 4,
    rows: 4,
    totalFrames: 16,
    fps: 11,
    loop: true,
    startFrame: 0,
  },
} as const satisfies Record<string, SpriteSheetConfig>;

const imageCache = new Map<string, HTMLImageElement>();

function getPreloadedImage(src: string, onLoad?: () => void): HTMLImageElement {
  let img = imageCache.get(src);
  if (!img) {
    img = new Image();
    img.decoding = 'async';
    img.src = src;
    imageCache.set(src, img);
  }
  if (onLoad) {
    if (img.complete && img.naturalWidth > 0) {
      onLoad();
    } else {
      img.addEventListener('load', onLoad, { once: true });
    }
  }
  return img;
}

export function preloadDvtWinSprites(): void {
  Object.values(DVT_WIN_SHEETS).forEach((cfg) => {
    getPreloadedImage(cfg.src);
  });
}

interface WinSpriteAnimationProps {
  sheet: SpriteSheetConfig;
  className?: string;
  glowColor?: string;
}

export const WinSpriteAnimation: React.FC<WinSpriteAnimationProps> = ({
  sheet,
  className = '',
  glowColor,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let mounted = true;
    const fps = sheet.fps ?? 16;
    const frameDuration = 1000 / fps;
    const startFrame = sheet.startFrame ?? 0;
    let startTime = 0;
    let lastDrawn = -1;

    const img = getPreloadedImage(sheet.src);

    const drawFrame = (frameIndex: number) => {
      if (!img.complete || img.naturalWidth === 0) return;
      const cellW = img.naturalWidth / sheet.cols;
      const cellH = img.naturalHeight / sheet.rows;

      if (canvas.width !== Math.round(cellW) || canvas.height !== Math.round(cellH)) {
        canvas.width = Math.round(cellW);
        canvas.height = Math.round(cellH);
      }

      const col = frameIndex % sheet.cols;
      const row = Math.floor(frameIndex / sheet.cols);

      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(
        img,
        col * cellW,
        row * cellH,
        cellW,
        cellH,
        0,
        0,
        canvas.width,
        canvas.height
      );
    };

    const tick = (now: number) => {
      if (!mounted) return;
      if (!startTime) startTime = now;
      const elapsed = now - startTime;
      const rawIdx = startFrame + Math.floor(elapsed / frameDuration);
      const frameIndex =
        sheet.loop !== false
          ? rawIdx % sheet.totalFrames
          : Math.min(sheet.totalFrames - 1, rawIdx);

      if (frameIndex !== lastDrawn && img.complete && img.naturalWidth > 0) {
        drawFrame(frameIndex);
        lastDrawn = frameIndex;
      }

      if (sheet.loop !== false || frameIndex < sheet.totalFrames - 1) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      mounted = false;
      cancelAnimationFrame(rafId);
    };
  }, [sheet]);

  return (
    <canvas
      ref={canvasRef}
      className={className}
      style={
        glowColor
          ? { filter: `drop-shadow(0 0 16px ${glowColor}) drop-shadow(0 0 6px ${glowColor})` }
          : undefined
      }
    />
  );
};
