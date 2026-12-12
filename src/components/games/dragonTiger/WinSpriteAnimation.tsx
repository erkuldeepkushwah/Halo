import React, { useEffect, useRef } from 'react';

export type DvtWinnerType = 'dragon' | 'tiger' | 'tie';

interface SheetMeta {
  src: string;
  cols: number;
  rows: number;
  keyMode: 'white' | 'black';
}

const WIN_SHEET_META: Record<'dragon' | 'tiger', SheetMeta> = {
  dragon: {
    src: '/assets/aistudio/IMG-20261212-WA0006_43c4533a.jpg',
    cols: 4,
    rows: 4,
    keyMode: 'white',
  },
  tiger: {
    src: '/assets/aistudio/IMG-20261212-WA0005_70eb2280.jpg',
    cols: 4,
    rows: 4,
    keyMode: 'black',
  },
};

interface ProcessedSheet {
  canvas: HTMLCanvasElement;
  cols: number;
  rows: number;
  cellW: number;
  cellH: number;
  totalFrames: number;
}

const processedCache = new Map<'dragon' | 'tiger', ProcessedSheet>();
const loadingPromises = new Map<'dragon' | 'tiger', Promise<ProcessedSheet | null>>();

/**
 * Processes a 4x4 sprite sheet ONCE into an offscreen alpha-matted canvas so runtime
 * rendering is a pure GPU-friendly drawImage blit with zero per-frame pixel manipulation.
 */
function buildProcessedSheet(img: HTMLImageElement, meta: SheetMeta): ProcessedSheet {
  // Normalize to crisp 224px per cell (896x896 total) for fast mobile texture upload
  const cellSize = 224;
  const w = cellSize * meta.cols;
  const h = cellSize * meta.rows;

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    return { canvas, cols: meta.cols, rows: meta.rows, cellW: cellSize, cellH: cellSize, totalFrames: meta.cols * meta.rows };
  }

  ctx.drawImage(img, 0, 0, w, h);
  const imageData = ctx.getImageData(0, 0, w, h);
  const data = imageData.data;

  if (meta.keyMode === 'black') {
    // Soft black-matte keying for the blazing fire tiger on pure black
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const maxC = r > g ? (r > b ? r : b) : g > b ? g : b;

      if (maxC <= 14) {
        data[i + 3] = 0;
      } else if (maxC < 88) {
        const t = (maxC - 14) / 74;
        // Smoothstep ramp for silky fire wisps
        const alpha = t * t * (3 - 2 * t);
        const boost = 1 / Math.max(alpha, 0.28);
        data[i] = Math.min(255, Math.round(r * boost));
        data[i + 1] = Math.min(255, Math.round(g * boost));
        data[i + 2] = Math.min(255, Math.round(b * boost));
        data[i + 3] = Math.round(alpha * 255);
      } else {
        data[i + 3] = 255;
      }
    }
  } else {
    // White-matte keying for the luminous blue/cyan dragon on pure white:
    // Step 1: Per-cell border-seeded BFS removes all exterior white background cleanly
    // while keeping interior cream fur & bright highlights intact.
    const totalPixels = w * h;
    const isBg = new Uint8Array(totalPixels);
    const visited = new Uint8Array(totalPixels);
    const queue = new Int32Array(cellSize * cellSize);

    const isWhiteBgPixel = (idx: number) => {
      const p = idx * 4;
      const r = data[p];
      const g = data[p + 1];
      const b = data[p + 2];
      const maxC = r > g ? (r > b ? r : b) : g > b ? g : b;
      const minC = r < g ? (r < b ? r : b) : g < b ? g : b;
      const sat = maxC - minC;
      const lum = (r + g + b) / 3;
      return lum > 226 && sat < 34;
    };

    for (let row = 0; row < meta.rows; row++) {
      for (let col = 0; col < meta.cols; col++) {
        const x0 = col * cellSize;
        const y0 = row * cellSize;
        const x1 = x0 + cellSize - 1;
        const y1 = y0 + cellSize - 1;

        let head = 0;
        let tail = 0;

        const enqueueIfWhite = (gx: number, gy: number) => {
          const idx = gy * w + gx;
          if (visited[idx]) return;
          visited[idx] = 1;
          if (isWhiteBgPixel(idx)) {
            isBg[idx] = 1;
            queue[tail++] = idx;
          }
        };

        for (let x = x0; x <= x1; x++) {
          enqueueIfWhite(x, y0);
          enqueueIfWhite(x, y1);
        }
        for (let y = y0; y <= y1; y++) {
          enqueueIfWhite(x0, y);
          enqueueIfWhite(x1, y);
        }

        // Also seed near-pure white pixels inside the center hole of the coiled dragon (frames 0-8)
        const cx = x0 + (cellSize >> 1);
        const cy = y0 + Math.round(cellSize * 0.38);
        for (let dy = -12; dy <= 12; dy += 4) {
          for (let dx = -12; dx <= 12; dx += 4) {
            const idx = (cy + dy) * w + (cx + dx);
            if (!visited[idx]) {
              const p = idx * 4;
              const r = data[p];
              const g = data[p + 1];
              const b = data[p + 2];
              const maxC = Math.max(r, g, b);
              const minC = Math.min(r, g, b);
              if (minC > 240 && maxC - minC < 14) {
                visited[idx] = 1;
                isBg[idx] = 1;
                queue[tail++] = idx;
              }
            }
          }
        }

        while (head < tail) {
          const cur = queue[head++];
          const cyPos = Math.floor(cur / w);
          const cxPos = cur - cyPos * w;

          if (cxPos > x0) {
            const n = cur - 1;
            if (!visited[n]) {
              visited[n] = 1;
              if (isWhiteBgPixel(n)) {
                isBg[n] = 1;
                queue[tail++] = n;
              }
            }
          }
          if (cxPos < x1) {
            const n = cur + 1;
            if (!visited[n]) {
              visited[n] = 1;
              if (isWhiteBgPixel(n)) {
                isBg[n] = 1;
                queue[tail++] = n;
              }
            }
          }
          if (cyPos > y0) {
            const n = cur - w;
            if (!visited[n]) {
              visited[n] = 1;
              if (isWhiteBgPixel(n)) {
                isBg[n] = 1;
                queue[tail++] = n;
              }
            }
          }
          if (cyPos < y1) {
            const n = cur + w;
            if (!visited[n]) {
              visited[n] = 1;
              if (isWhiteBgPixel(n)) {
                isBg[n] = 1;
                queue[tail++] = n;
              }
            }
          }
        }
      }
    }

    // Step 2: Apply clean transparency + soft cyan-glow un-premultiplication on fringe pixels
    for (let i = 0; i < totalPixels; i++) {
      const p = i * 4;
      if (isBg[i]) {
        data[p + 3] = 0;
        continue;
      }

      const r = data[p];
      const g = data[p + 1];
      const b = data[p + 2];
      const maxC = r > g ? (r > b ? r : b) : g > b ? g : b;
      const minC = r < g ? (r < b ? r : b) : g < b ? g : b;
      const chroma = maxC - minC;
      const darkness = 255 - (r + g + b) / 3;

      // Soften bright pale-cyan outer halo against white background
      if (minC > 195 && darkness < 68) {
        const strength = Math.min(1, (chroma * 1.9 + darkness * 1.7) / 135);
        const alpha = strength * strength * (3 - 2 * strength);
        if (alpha < 0.04) {
          data[p + 3] = 0;
        } else {
          // Un-premultiply white halo so outer mist stays pure icy blue/cyan on dark felt
          const invA = 1 / Math.max(alpha, 0.22);
          data[p] = Math.max(0, Math.min(255, Math.round(255 - (255 - r) * invA)));
          data[p + 1] = Math.max(0, Math.min(255, Math.round(255 - (255 - g) * invA)));
          data[p + 2] = Math.max(0, Math.min(255, Math.round(255 - (255 - b) * invA)));
          data[p + 3] = Math.round(alpha * 255);
        }
      }
    }
  }

  ctx.putImageData(imageData, 0, 0);
  return {
    canvas,
    cols: meta.cols,
    rows: meta.rows,
    cellW: cellSize,
    cellH: cellSize,
    totalFrames: meta.cols * meta.rows,
  };
}

function loadProcessedSheet(variant: 'dragon' | 'tiger'): Promise<ProcessedSheet | null> {
  const cached = processedCache.get(variant);
  if (cached) return Promise.resolve(cached);

  const inflight = loadingPromises.get(variant);
  if (inflight) return inflight;

  const meta = WIN_SHEET_META[variant];
  const promise = new Promise<ProcessedSheet | null>((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      try {
        const processed = buildProcessedSheet(img, meta);
        processedCache.set(variant, processed);
        resolve(processed);
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = meta.src;
  });

  loadingPromises.set(variant, promise);
  return promise;
}

/** Preloads and alpha-mattes both Dragon & Tiger 4x4 celebration sheets on room mount */
export function preloadDragonTigerWinSprites(): void {
  void loadProcessedSheet('dragon');
  void loadProcessedSheet('tiger');
}

interface SparkParticle {
  angle: number;
  radius: number;
  speed: number;
  size: number;
  alpha: number;
  drift: number;
  hue: 'primary' | 'white';
}

interface DragonTigerWinCelebrationProps {
  winner: DvtWinnerType;
  payout?: number;
}

/**
 * Modern, GPU-composited + requestAnimationFrame winning celebration overlay for Dragon VS Tiger.
 * Renders the smoothly crossfaded 4x4 Dragon/Tiger roar sprite sheet (or golden Tie burst),
 * shockwave energy rings, radiant beams, and floating sparks on a single high-FPS canvas.
 */
export const DragonTigerWinCelebration: React.FC<DragonTigerWinCelebrationProps> = ({
  winner,
  payout = 0,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let cancelled = false;
    let rafId = 0;
    let sheet: ProcessedSheet | null =
      winner === 'dragon' || winner === 'tiger' ? processedCache.get(winner) ?? null : null;

    if ((winner === 'dragon' || winner === 'tiger') && !sheet) {
      void loadProcessedSheet(winner).then((loaded) => {
        if (!cancelled) sheet = loaded;
      });
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cssSize = 260;
    canvas.width = Math.round(cssSize * dpr);
    canvas.height = Math.round(cssSize * dpr);

    // Pre-allocate lightweight spark particles (zero GC allocations during animation)
    const particles: SparkParticle[] = Array.from({ length: 28 }, (_, idx) => ({
      angle: (idx / 28) * Math.PI * 2 + Math.random() * 0.25,
      radius: 26 + Math.random() * 34,
      speed: 44 + Math.random() * 68,
      size: 1.8 + Math.random() * 2.8,
      alpha: 0.65 + Math.random() * 0.35,
      drift: (Math.random() - 0.5) * 1.4,
      hue: idx % 3 === 0 ? 'white' : 'primary',
    }));

    const palette =
      winner === 'dragon'
        ? {
            core: 'rgba(56, 189, 248, 0.52)',
            mid: 'rgba(37, 99, 235, 0.22)',
            ring: '#7dd3fc',
            ray: 'rgba(125, 211, 252, 0.20)',
            spark: '#60efff',
          }
        : winner === 'tiger'
        ? {
            core: 'rgba(251, 146, 60, 0.54)',
            mid: 'rgba(220, 38, 38, 0.22)',
            ring: '#fde047',
            ray: 'rgba(253, 186, 116, 0.22)',
            spark: '#ffb703',
          }
        : {
            core: 'rgba(52, 211, 153, 0.52)',
            mid: 'rgba(250, 204, 21, 0.24)',
            ring: '#fde047',
            ray: 'rgba(110, 231, 183, 0.22)',
            spark: '#fde047',
          };

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const startTime = performance.now();

    const drawFrame = (now: number) => {
      if (cancelled) return;
      const elapsedSec = (now - startTime) / 1000;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cssSize, cssSize);

      const cx = cssSize * 0.5;
      const cy = cssSize * 0.5;

      // Smooth spring-like entrance scale (0 -> 1 over 0.34s)
      const introT = Math.min(1, elapsedSec / 0.34);
      const easeOutBack = 1 + 1.15 * Math.pow(introT - 1, 3) + 0.5 * Math.pow(introT - 1, 2);
      const introScale = reducedMotion ? 1 : Math.max(0.15, easeOutBack);
      const breathe = reducedMotion ? 1 : 1 + Math.sin(elapsedSec * 5.2) * 0.025;

      // 1. Soft radial energy aura (no expensive CSS blur!)
      const auraR = 114 * introScale * breathe;
      const auraGrad = ctx.createRadialGradient(cx, cy, 8, cx, cy, auraR);
      auraGrad.addColorStop(0, palette.core);
      auraGrad.addColorStop(0.52, palette.mid);
      auraGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = auraGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, auraR, 0, Math.PI * 2);
      ctx.fill();

      // 2. Smoothly rotating light beams
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(reducedMotion ? 0 : elapsedSec * 0.55);
      const rayCount = 10;
      for (let i = 0; i < rayCount; i++) {
        const a = (i / rayCount) * Math.PI * 2;
        ctx.fillStyle = palette.ray;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, 118 * introScale, a, a + 0.14);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // 3. Expanding shockwave rings
      if (!reducedMotion) {
        for (let rIdx = 0; rIdx < 2; rIdx++) {
          const cycle = (elapsedSec * 0.95 + rIdx * 0.5) % 1;
          const ringEase = 1 - Math.pow(1 - cycle, 3);
          const ringRadius = 36 + ringEase * 84;
          const ringAlpha = (1 - cycle) * 0.58;
          ctx.save();
          ctx.strokeStyle = palette.ring;
          ctx.globalAlpha = ringAlpha;
          ctx.lineWidth = 2.6 * (1 - cycle * 0.6);
          ctx.beginPath();
          ctx.arc(cx, cy, ringRadius, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      }

      // 4. Main Sprite Sheet Animation (14.5 fps with silky sub-frame crossfade) or Tie Emblem
      if (sheet) {
        const fps = reducedMotion ? 6 : 14.5;
        // Play forward smoothly 0 -> 15, then breathe gently between roaring frames 12..15 -> loop cleanly
        const rawFrame = elapsedSec * fps;
        let floatIdx: number;
        if (rawFrame < 15) {
          floatIdx = rawFrame;
        } else {
          // Smooth oscillating roar hold on frames 12..15 so the beast stays facing & roaring!
          const holdPhase = (rawFrame - 15) % 6;
          floatIdx = holdPhase < 3 ? 15 - holdPhase * 0.85 : 12.45 + (holdPhase - 3) * 0.85;
        }

        const idxA = Math.max(0, Math.min(sheet.totalFrames - 1, Math.floor(floatIdx)));
        const idxB = Math.max(0, Math.min(sheet.totalFrames - 1, idxA + 1));
        const blend = floatIdx - idxA;

        const drawSize = (winner === 'dragon' ? 196 : 204) * introScale * breathe;
        const dx = cx - drawSize * 0.5;
        const dy = cy - drawSize * 0.5;

        const colA = idxA % sheet.cols;
        const rowA = Math.floor(idxA / sheet.cols);

        ctx.save();
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.globalAlpha = 1 - blend * 0.45;
        ctx.drawImage(
          sheet.canvas,
          colA * sheet.cellW,
          rowA * sheet.cellH,
          sheet.cellW,
          sheet.cellH,
          dx,
          dy,
          drawSize,
          drawSize
        );

        if (blend > 0.04 && idxB !== idxA) {
          const colB = idxB % sheet.cols;
          const rowB = Math.floor(idxB / sheet.cols);
          ctx.globalAlpha = blend * 0.72;
          ctx.drawImage(
            sheet.canvas,
            colB * sheet.cellW,
            rowB * sheet.cellH,
            sheet.cellW,
            sheet.cellH,
            dx,
            dy,
            drawSize,
            drawSize
          );
        }
        ctx.restore();
      } else if (winner === 'tie') {
        // Sleek golden-emerald interlocking emblem for Tie 1:9
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(introScale * breathe, introScale * breathe);

        const grad = ctx.createRadialGradient(0, 0, 8, 0, 0, 56);
        grad.addColorStop(0, '#fef08a');
        grad.addColorStop(0.55, '#10b981');
        grad.addColorStop(1, '#065f46');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, 50, 0, Math.PI * 2);
        ctx.fill();

        ctx.lineWidth = 4;
        ctx.strokeStyle = '#fde047';
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.font = '900 22px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('1 : 9', 0, -4);
        ctx.font = '800 11px system-ui, -apple-system, sans-serif';
        ctx.fillStyle = '#fef08a';
        ctx.fillText('TIE WIN', 0, 16);
        ctx.restore();
      }

      // 5. Floating radiant sparks
      if (!reducedMotion) {
        ctx.save();
        for (const p of particles) {
          const life = (elapsedSec * (p.speed / 95) + p.radius / 120) % 1;
          const r = 24 + life * 96;
          const ang = p.angle + elapsedSec * p.drift;
          const px = cx + Math.cos(ang) * r;
          const py = cy + Math.sin(ang) * r - life * 16;
          const fade = Math.sin(life * Math.PI) * p.alpha;
          ctx.globalAlpha = fade;
          ctx.fillStyle = p.hue === 'white' ? '#ffffff' : palette.spark;
          ctx.beginPath();
          ctx.arc(px, py, p.size * (1 - life * 0.45), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      rafId = requestAnimationFrame(drawFrame);
    };

    rafId = requestAnimationFrame(drawFrame);
    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
    };
  }, [winner]);

  const crestConfig =
    winner === 'dragon'
      ? {
          title: 'DRAGON WINS',
          gradient: 'from-[#0c4a6e]/95 via-[#0284c7]/95 to-[#0c4a6e]/95',
          border: 'border-[#7dd3fc]/90',
          text: 'text-[#e0f2fe]',
        }
      : winner === 'tiger'
      ? {
          title: 'TIGER WINS',
          gradient: 'from-[#7c2d12]/95 via-[#ea580c]/95 to-[#7c2d12]/95',
          border: 'border-[#fde047]/90',
          text: 'text-[#fef3c7]',
        }
      : {
          title: 'TIE WINS · 1:9',
          gradient: 'from-[#064e3b]/95 via-[#059669]/95 to-[#064e3b]/95',
          border: 'border-[#fde047]/90',
          text: 'text-[#ecfdf5]',
        };

  return (
    <div
      aria-live="polite"
      className="pointer-events-none absolute inset-0 z-[44] flex flex-col items-center justify-center"
      style={{ contain: 'layout style' }}
    >
      <div className="relative flex flex-col items-center justify-center animate-dvt-celebration-in">
        <canvas
          ref={canvasRef}
          className="w-[228px] h-[228px] sm:w-[252px] sm:h-[252px]"
          style={{ willChange: 'transform, opacity' }}
        />

        {/* Crisp Modern Victory Crest Ribbon */}
        <div
          className={`-mt-6 px-5 py-1.5 rounded-full bg-gradient-to-r ${crestConfig.gradient} border ${crestConfig.border} shadow-[0_8px_24px_rgba(0,0,0,0.6)] flex items-center gap-2`}
        >
          <span
            className={`font-arcade text-[17px] sm:text-[19px] tracking-[0.12em] leading-none ${crestConfig.text}`}
            style={{ textShadow: '0 2px 4px rgba(0,0,0,0.75)' }}
          >
            {crestConfig.title}
          </span>
        </div>

        {payout > 0 && (
          <div className="mt-1.5 px-3.5 py-0.5 rounded-full bg-gradient-to-b from-[#fef08a] to-[#f59e0b] border border-white/80 shadow-[0_4px_14px_rgba(0,0,0,0.55)]">
            <span className="text-[13px] font-black text-[#451a03] tabular-nums tracking-tight">
              +₹{payout.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
