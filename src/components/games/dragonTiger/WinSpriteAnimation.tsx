import React, { useEffect, useRef, useState } from 'react';

export interface SpriteSheetConfig {
  src: string;
  cols: number;
  rows: number;
  totalFrames: number;
  fps?: number;
  loop?: boolean;
  startFrame?: number;
  rowBounds?: ReadonlyArray<readonly [number, number]>;
}

export const DVT_WIN_SHEETS = {
  dragon: {
    src: '/assets/aistudio/image_6aaf546c.png',
    cols: 6,
    rows: 7,
    totalFrames: 42,
    fps: 8,
    loop: true,
    startFrame: 0,
    rowBounds: [
      [30, 228],
      [228, 432],
      [432, 640],
      [640, 845],
      [845, 1048],
      [1048, 1230],
      [1230, 1371],
    ],
  },
  tiger: {
    src: '/assets/aistudio/image_6166babb.png',
    cols: 6,
    rows: 5,
    totalFrames: 27,
    fps: 5.5,
    loop: true,
    startFrame: 0,
    rowBounds: [
      [230, 453],
      [453, 688],
      [688, 919],
      [919, 1154],
      [1154, 1372],
    ],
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
  fallbackSrc?: string;
}

export const WinSpriteAnimation: React.FC<WinSpriteAnimationProps> = ({
  sheet,
  className = '',
  glowColor,
  fallbackSrc,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [hasFrame, setHasFrame] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    setHasFrame(false);
    let rafId = 0;
    let mounted = true;
    const fps = sheet.fps ?? 8;
    const frameDuration = 1000 / fps;
    const startFrame = sheet.startFrame ?? 0;
    let startTime = 0;
    let lastDrawn = -1;

    const img = getPreloadedImage(sheet.src);

    const drawFrame = (frameIndex: number) => {
      if (!img.complete || img.naturalWidth === 0) return;

      const cellW = img.naturalWidth / sheet.cols;
      const defaultCellH = img.naturalHeight / sheet.rows;
      const maxRowH = sheet.rowBounds
        ? Math.max(...sheet.rowBounds.map(([y0, y1]) => y1 - y0))
        : defaultCellH;

      const targetW = Math.round(cellW);
      const targetH = Math.round(maxRowH);

      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      const col = frameIndex % sheet.cols;
      const row = Math.floor(frameIndex / sheet.cols);
      const srcX = col * cellW;
      const [srcY, srcH] = sheet.rowBounds?.[row]
        ? [sheet.rowBounds[row][0], sheet.rowBounds[row][1] - sheet.rowBounds[row][0]]
        : [row * defaultCellH, defaultCellH];

      const destY = Math.round((targetH - srcH) / 2);

      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(
        img,
        srcX,
        srcY,
        cellW,
        srcH,
        0,
        destY,
        targetW,
        Math.round(srcH)
      );
    };

    const tick = (now: number) => {
      if (!mounted) return;
      if (img.complete && img.naturalWidth === 0) return;
      if (!startTime) startTime = now;
      const elapsed = now - startTime;
      const rawIdx = startFrame + Math.floor(elapsed / frameDuration);
      const frameIndex =
        sheet.loop !== false
          ? rawIdx % sheet.totalFrames
          : Math.min(sheet.totalFrames - 1, rawIdx);

      if (frameIndex !== lastDrawn && img.complete && img.naturalWidth > 0) {
        drawFrame(frameIndex);
        if (lastDrawn === -1) setHasFrame(true);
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
    <div className={`relative ${className}`} style={glowColor ? { filter: `drop-shadow(0 0 12px ${glowColor})` } : undefined}>
      {!hasFrame && fallbackSrc && (
        <img src={fallbackSrc} alt="" className="absolute inset-0 w-full h-full object-contain animate-dvt-winner-fallback" />
      )}
      <canvas ref={canvasRef} className={`relative w-full h-full object-contain ${hasFrame ? 'visible' : 'invisible'}`} />
    </div>
  );
};
