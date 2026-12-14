import React, { useEffect, useMemo, useRef } from 'react';

export interface ChipThrowOptions {
  /** Source DOM element (avatar, balance pill, seat, online badge, dealer, etc.) */
  fromEl?: HTMLElement | null;
  /** Optional explicit normalized fallback origin (0..1 within container) if fromEl is null */
  fromFallback?: { x: number; y: number };
  /** Target DOM element (betting zone, pot, balance, seat, etc.) */
  toEl?: HTMLElement | null;
  /** Optional explicit normalized fallback destination (0..1 within container) if toEl is null */
  toFallback?: { x: number; y: number };
  /** Optional random landing scatter fraction within target element bounds (0..0.42). Default 0.28 */
  scatter?: number;
  /** Optional vertical bias within target element (-0.5..0.5). Default 0 */
  targetBiasY?: number;
  /** Optional horizontal bias within target element (-0.5..0.5). Default 0 */
  targetBiasX?: number;
  /** Image sprite URL for the chip or coin */
  sprite?: string;
  /** Chip denomination value (used to pick sprite if sprite not provided) */
  value?: number;
  /** Visual diameter in px. Default 24 */
  size?: number;
  /** Flight duration in ms. Default 380 */
  duration?: number;
  /** Delay before flight starts in ms (great for rebet cascades). Default 0 */
  delay?: number;
  /** Arc lift in px (perpendicular/upward curve). Default auto based on distance */
  arcHeight?: number;
  /** Keep chip resting on the table after landing? Default true */
  persist?: boolean;
  /** Logical zone tag (for capping per-zone chips and sweeping at round end) */
  zoneKey?: string;
  /** Max landed chips allowed in this zone before oldest is recycled. Default 22 */
  maxZoneChips?: number;
  /** Who owns this chip (used to sweep winning/losing chips cleanly) */
  owner?: 'self' | 'seat' | 'online' | 'dealer';
  /** Optional seat index for owner === 'seat' */
  seatIndex?: number;
  /** Optional fade out after landing if persist is false */
  fadeOutOnLand?: boolean;
  /** Trigger subtle bet-reaction nudge on the source avatar/profile element when chip launches */
  reactOnThrow?: boolean;
  /** Optional override element to animate for bet-reaction (defaults to fromEl when reactOnThrow is true) */
  reactEl?: HTMLElement | null;
}

export interface ChipSweepOptions {
  /** Filter which landed chips to sweep */
  zoneKey?: string;
  /** Only sweep chips matching these zones */
  zoneKeys?: string[];
  /** Exclude chips in these zones */
  excludeZoneKeys?: string[];
  /** Destination element to glide chips into */
  toEl?: HTMLElement | null;
  /** Fallback normalized destination (0..1) */
  toFallback?: { x: number; y: number };
  /** Flight duration in ms. Default 460 */
  duration?: number;
  /** Max chips to animate in this sweep (extras fade cleanly to preserve 60fps). Default 26 */
  maxAnimated?: number;
  /** Stagger interval between chips in ms. Default 12 */
  staggerMs?: number;
}

interface PooledChip {
  id: number;
  el: HTMLDivElement;
  img: HTMLImageElement;
  active: boolean;
  phase: 'idle' | 'flying' | 'landed' | 'sweeping';
  zoneKey: string;
  owner: 'self' | 'seat' | 'online' | 'dealer';
  seatIndex?: number;
  size: number;
  startX: number;
  startY: number;
  ctrlX: number;
  ctrlY: number;
  endX: number;
  endY: number;
  startRot: number;
  endRot: number;
  startTime: number;
  duration: number;
  persist: boolean;
  fadeOutOnLand: boolean;
  landedAt: number;
  currentX: number;
  currentY: number;
  currentRot: number;
  reactEl: HTMLElement | null;
  reactDx: number;
  reactDy: number;
  reacted: boolean;
}

const CHIP_SPRITE_MAP: Record<number, string> = {
  1: '/assets/sprites/dvt/chip_1.png',
  2: '/assets/sprites/dvt/chip_1.png',
  5: '/assets/sprites/dvt/chip_5.png',
  10: '/assets/sprites/dvt/chip_10.png',
  20: '/assets/sprites/dvt/chip_20.png',
  50: '/assets/sprites/dvt/chip_50.png',
  100: '/assets/sprites/dvt/chip_100.png',
  200: '/assets/sprites/dvt/chip_100.png',
  500: '/assets/sprites/dvt/chip_500.png',
  1000: '/assets/sprites/dvt/chip_2000.png',
  2000: '/assets/sprites/dvt/chip_2000.png',
  5000: '/assets/sprites/dvt/chip_5000.png',
  10000: '/assets/sprites/dvt/chip_10000.png',
};

export function getChipSpriteUrl(value: number): string {
  if (CHIP_SPRITE_MAP[value]) return CHIP_SPRITE_MAP[value];
  if (value >= 10000) return CHIP_SPRITE_MAP[10000];
  if (value >= 5000) return CHIP_SPRITE_MAP[5000];
  if (value >= 2000) return CHIP_SPRITE_MAP[2000];
  if (value >= 500) return CHIP_SPRITE_MAP[500];
  if (value >= 100) return CHIP_SPRITE_MAP[100];
  if (value >= 50) return CHIP_SPRITE_MAP[50];
  if (value >= 20) return CHIP_SPRITE_MAP[20];
  if (value >= 10) return CHIP_SPRITE_MAP[10];
  if (value >= 5) return CHIP_SPRITE_MAP[5];
  return CHIP_SPRITE_MAP[1];
}

/** Decompose an amount into up to `maxChips` realistic casino chip values for rebet/payout cascades */
export function decomposeChipDenominations(amount: number, maxChips = 5): number[] {
  const denoms = [10000, 5000, 2000, 500, 100, 50, 20, 10, 5, 1];
  const result: number[] = [];
  let rem = Math.max(1, Math.round(amount));
  for (const d of denoms) {
    while (rem >= d && result.length < maxChips) {
      result.push(d);
      rem -= d;
    }
    if (result.length >= maxChips) break;
  }
  return result.length > 0 ? result : [10];
}

function easeOutCubic(t: number): number {
  const inv = 1 - t;
  return 1 - inv * inv * inv;
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

const MAX_POOL_SIZE = 96;

export class ChipFlightController {
  private layerEl: HTMLDivElement | null = null;
  private pool: PooledChip[] = [];
  private rafId: number | null = null;
  private nextId = 1;
  private destroyed = false;
  private reactMap = new WeakMap<HTMLElement, { lastAt: number; anim?: Animation }>();

  attachLayer(el: HTMLDivElement | null) {
    this.layerEl = el;
    if (!el) {
      this.stopLoop();
      this.pool = [];
    }
  }

  destroy() {
    this.destroyed = true;
    this.stopLoop();
    for (const item of this.pool) {
      if (item.el.parentNode) {
        item.el.parentNode.removeChild(item.el);
      }
    }
    this.pool = [];
    this.layerEl = null;
  }

  private getContainerRect(): DOMRect | null {
    if (!this.layerEl) return null;
    const rect = this.layerEl.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    return rect;
  }

  private resolvePoint(
    containerRect: DOMRect,
    el?: HTMLElement | null,
    fallback?: { x: number; y: number },
    scatter = 0,
    biasX = 0,
    biasY = 0
  ): { x: number; y: number } {
    if (el) {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        const cx = r.left - containerRect.left + r.width * (0.5 + biasX);
        const cy = r.top - containerRect.top + r.height * (0.5 + biasY);
        const rx = scatter > 0 ? (Math.random() * 2 - 1) * r.width * scatter : 0;
        const ry = scatter > 0 ? (Math.random() * 2 - 1) * r.height * scatter : 0;
        return { x: cx + rx, y: cy + ry };
      }
    }
    const fx = fallback?.x ?? 0.5;
    const fy = fallback?.y ?? 0.5;
    const rx = scatter > 0 ? (Math.random() * 2 - 1) * containerRect.width * scatter * 0.25 : 0;
    const ry = scatter > 0 ? (Math.random() * 2 - 1) * containerRect.height * scatter * 0.25 : 0;
    return {
      x: containerRect.width * fx + rx,
      y: containerRect.height * fy + ry,
    };
  }

  private acquireChip(zoneKey: string, maxZoneChips: number): PooledChip | null {
    if (!this.layerEl || this.destroyed) return null;

    // Enforce per-zone cap by recycling the oldest landed chip in the same zone
    if (zoneKey && maxZoneChips > 0) {
      let zoneCount = 0;
      let oldestInZone: PooledChip | null = null;
      for (const c of this.pool) {
        if (c.active && c.zoneKey === zoneKey && (c.phase === 'landed' || c.phase === 'flying')) {
          zoneCount++;
          if (
            c.phase === 'landed' &&
            (!oldestInZone || c.landedAt < oldestInZone.landedAt)
          ) {
            oldestInZone = c;
          }
        }
      }
      if (zoneCount >= maxZoneChips && oldestInZone) {
        return oldestInZone;
      }
    }

    // Reuse an idle node first
    for (const c of this.pool) {
      if (!c.active || c.phase === 'idle') {
        return c;
      }
    }

    // Create new node if under global pool cap
    if (this.pool.length < MAX_POOL_SIZE) {
      const el = document.createElement('div');
      el.style.position = 'absolute';
      el.style.top = '0';
      el.style.left = '0';
      el.style.pointerEvents = 'none';
      el.style.willChange = 'transform, opacity';
      el.style.contain = 'layout style';
      el.style.transformOrigin = 'center center';
      el.style.opacity = '0';
      el.style.visibility = 'hidden';

      const img = document.createElement('img');
      img.alt = '';
      img.draggable = false;
      img.decoding = 'async';
      img.style.width = '100%';
      img.style.height = '100%';
      img.style.objectFit = 'contain';
      img.style.display = 'block';
      img.style.borderRadius = '9999px';
      img.style.boxShadow = '0 2px 4px rgba(0,0,0,0.45)';
      el.appendChild(img);

      this.layerEl.appendChild(el);
      const chip: PooledChip = {
        id: this.nextId++,
        el,
        img,
        active: false,
        phase: 'idle',
        zoneKey: '',
        owner: 'self',
        size: 24,
        startX: 0,
        startY: 0,
        ctrlX: 0,
        ctrlY: 0,
        endX: 0,
        endY: 0,
        startRot: 0,
        endRot: 0,
        startTime: 0,
        duration: 360,
        persist: true,
        fadeOutOnLand: false,
        landedAt: 0,
        currentX: 0,
        currentY: 0,
        currentRot: 0,
        reactEl: null,
        reactDx: 0,
        reactDy: 0,
        reacted: false,
      };
      this.pool.push(chip);
      return chip;
    }

    // Global pool full: recycle the oldest landed chip
    let oldestLanded: PooledChip | null = null;
    for (const c of this.pool) {
      if (c.phase === 'landed' && (!oldestLanded || c.landedAt < oldestLanded.landedAt)) {
        oldestLanded = c;
      }
    }
    return oldestLanded ?? this.pool[0];
  }

  throwChip(opts: ChipThrowOptions): void {
    const containerRect = this.getContainerRect();
    if (!containerRect) return;

    const zoneKey = opts.zoneKey ?? '';
    const maxZoneChips = opts.maxZoneChips ?? 22;
    const chip = this.acquireChip(zoneKey, maxZoneChips);
    if (!chip) return;

    const size = opts.size ?? 24;
    const half = size * 0.5;
    const start = this.resolvePoint(
      containerRect,
      opts.fromEl,
      opts.fromFallback ?? { x: 0.16, y: 0.92 },
      0.06
    );
    const end = this.resolvePoint(
      containerRect,
      opts.toEl,
      opts.toFallback ?? { x: 0.5, y: 0.5 },
      opts.scatter ?? 0.28,
      opts.targetBiasX ?? 0,
      opts.targetBiasY ?? 0
    );

    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const dist = Math.hypot(dx, dy);
    const reduced = prefersReducedMotion();

    const arcHeight =
      opts.arcHeight !== undefined
        ? opts.arcHeight
        : Math.min(54, Math.max(18, dist * 0.19));

    // Quadratic Bezier control point lifted naturally upward with slight horizontal sway
    const midX = (start.x + end.x) * 0.5 + (Math.random() * 2 - 1) * Math.min(18, dist * 0.06);
    const midY = (start.y + end.y) * 0.5 - arcHeight;

    const spriteUrl = opts.sprite ?? getChipSpriteUrl(opts.value ?? 10);
    if (chip.img.getAttribute('src') !== spriteUrl) {
      chip.img.src = spriteUrl;
    }

    chip.el.style.width = `${size}px`;
    chip.el.style.height = `${size}px`;
    chip.size = size;
    chip.active = true;
    chip.phase = 'flying';
    chip.zoneKey = zoneKey;
    chip.owner = opts.owner ?? 'self';
    chip.seatIndex = opts.seatIndex;
    chip.startX = start.x - half;
    chip.startY = start.y - half;
    chip.ctrlX = midX - half;
    chip.ctrlY = midY - half;
    chip.endX = end.x - half;
    chip.endY = end.y - half;
    chip.startRot = (Math.random() * 2 - 1) * 45;
    chip.endRot = chip.startRot + (dx >= 0 ? 1 : -1) * (110 + Math.random() * 90);
    const reactTarget = opts.reactEl ?? (opts.reactOnThrow ? opts.fromEl ?? null : null);
    let reactDx = 0;
    let reactDy = -5.5;
    if (reactTarget) {
      const originPt = opts.reactEl
        ? this.resolvePoint(containerRect, opts.reactEl, undefined, 0)
        : start;
      const rdx = end.x - originPt.x;
      const rdy = end.y - originPt.y;
      const rdist = Math.hypot(rdx, rdy);
      if (rdist > 1) {
        reactDx = (rdx / rdist) * 5.5;
        reactDy = (rdy / rdist) * 5.5;
      }
    }

    const now = performance.now();
    chip.startTime = now + (opts.delay ?? 0);
    chip.duration = reduced ? 70 : opts.duration ?? Math.min(440, Math.max(290, 230 + dist * 0.42));
    chip.persist = opts.persist ?? true;
    chip.fadeOutOnLand = opts.fadeOutOnLand ?? !chip.persist;
    chip.currentX = chip.startX;
    chip.currentY = chip.startY;
    chip.currentRot = chip.startRot;
    chip.reactEl = reactTarget;
    chip.reactDx = reactDx;
    chip.reactDy = reactDy;
    chip.reacted = false;

    chip.el.style.visibility = 'visible';
    chip.el.style.opacity = opts.delay && opts.delay > 0 ? '0' : '0.92';
    chip.el.style.transform = `translate3d(${chip.startX.toFixed(1)}px,${chip.startY.toFixed(1)}px,0) scale(0.76) rotate(${chip.startRot.toFixed(1)}deg)`;

    if (reactTarget && (!opts.delay || opts.delay <= 0)) {
      this.triggerAvatarReact(chip, now);
    }

    this.ensureLoop();
  }

  private triggerAvatarReact(chip: PooledChip, now: number): void {
    chip.reacted = true;
    const el = chip.reactEl;
    if (!el || !el.isConnected || prefersReducedMotion() || typeof el.animate !== 'function') {
      return;
    }
    const prev = this.reactMap.get(el);
    if (prev && now - prev.lastAt < 130) {
      return;
    }
    if (prev?.anim) {
      try {
        prev.anim.cancel();
      } catch {
        // ignore
      }
    }
    try {
      const anim = el.animate(
        [
          { transform: 'translate3d(0px, 0px, 0) scale(1)' },
          {
            transform: `translate3d(${chip.reactDx.toFixed(1)}px, ${chip.reactDy.toFixed(1)}px, 0) scale(1.06)`,
            offset: 0.34,
          },
          {
            transform: `translate3d(${(-chip.reactDx * 0.16).toFixed(1)}px, ${(-chip.reactDy * 0.16).toFixed(1)}px, 0) scale(0.985)`,
            offset: 0.72,
          },
          { transform: 'translate3d(0px, 0px, 0) scale(1)' },
        ],
        {
          duration: 240,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
        }
      );
      this.reactMap.set(el, { lastAt: now, anim });
    } catch {
      // ignore on unsupported environments
    }
  }

  /** Throws a staggered cascade of chips (ideal for Rebet / Repeat / multi-chip payouts) */
  throwBurst(
    amount: number,
    baseOpts: Omit<ChipThrowOptions, 'value' | 'delay'>,
    maxChips = 4,
    staggerMs = 48
  ): void {
    const denoms = decomposeChipDenominations(amount, maxChips);
    denoms.forEach((val, idx) => {
      this.throwChip({
        ...baseOpts,
        value: val,
        delay: idx * staggerMs,
      });
    });
  }

  /** Smoothly sweeps landed chips from matching zone(s) to a winner / dealer / player balance */
  sweepChips(opts: ChipSweepOptions): void {
    const containerRect = this.getContainerRect();
    if (!containerRect) return;

    const now = performance.now();
    const reduced = prefersReducedMotion();
    const maxAnimated = opts.maxAnimated ?? 26;
    const staggerMs = opts.staggerMs ?? 12;
    const duration = reduced ? 80 : opts.duration ?? 450;

    let animatedCount = 0;

    for (const chip of this.pool) {
      if (!chip.active || (chip.phase !== 'landed' && chip.phase !== 'flying')) continue;
      if (opts.zoneKey && chip.zoneKey !== opts.zoneKey) continue;
      if (opts.zoneKeys && !opts.zoneKeys.includes(chip.zoneKey)) continue;
      if (opts.excludeZoneKeys && opts.excludeZoneKeys.includes(chip.zoneKey)) continue;

      if (animatedCount >= maxAnimated) {
        this.releaseChip(chip);
        continue;
      }

      const target = this.resolvePoint(
        containerRect,
        opts.toEl,
        opts.toFallback ?? { x: 0.5, y: 0.1 },
        0.1
      );
      const half = chip.size * 0.5;
      chip.phase = 'sweeping';
      chip.startX = chip.currentX;
      chip.startY = chip.currentY;
      chip.endX = target.x - half;
      chip.endY = target.y - half;
      chip.ctrlX = (chip.startX + chip.endX) * 0.5 + (Math.random() * 2 - 1) * 16;
      chip.ctrlY = (chip.startY + chip.endY) * 0.5 - 26;
      chip.startRot = chip.currentRot;
      chip.endRot = chip.currentRot + (Math.random() > 0.5 ? 120 : -120);
      chip.startTime = now + animatedCount * staggerMs;
      chip.duration = duration;
      chip.persist = false;
      chip.fadeOutOnLand = true;
      animatedCount++;
    }

    if (animatedCount > 0) {
      this.ensureLoop();
    }
  }

  clearZone(zoneKey: string): void {
    for (const chip of this.pool) {
      if (chip.active && chip.zoneKey === zoneKey) {
        this.releaseChip(chip);
      }
    }
  }

  clearAll(): void {
    for (const chip of this.pool) {
      if (chip.active) {
        this.releaseChip(chip);
      }
    }
    this.stopLoop();
  }

  private releaseChip(chip: PooledChip) {
    chip.active = false;
    chip.phase = 'idle';
    chip.zoneKey = '';
    chip.reactEl = null;
    chip.reacted = false;
    chip.el.style.visibility = 'hidden';
    chip.el.style.opacity = '0';
  }

  private ensureLoop() {
    if (this.rafId !== null || this.destroyed) return;
    this.rafId = requestAnimationFrame(this.tick);
  }

  private stopLoop() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private tick = (now: number) => {
    this.rafId = null;
    if (this.destroyed) return;

    let hasActiveMotion = false;

    for (const chip of this.pool) {
      if (!chip.active) continue;
      if (chip.phase !== 'flying' && chip.phase !== 'sweeping') continue;

      const elapsed = now - chip.startTime;
      if (elapsed < 0) {
        hasActiveMotion = true;
        continue;
      }

      if (chip.phase === 'flying' && chip.reactEl && !chip.reacted) {
        this.triggerAvatarReact(chip, now);
      }

      const rawT = Math.min(1, elapsed / Math.max(1, chip.duration));
      const t = easeOutCubic(rawT);
      const inv = 1 - t;

      // Quadratic Bezier interpolation
      const x = inv * inv * chip.startX + 2 * inv * t * chip.ctrlX + t * t * chip.endX;
      const y = inv * inv * chip.startY + 2 * inv * t * chip.ctrlY + t * t * chip.endY;
      const rot = chip.startRot + (chip.endRot - chip.startRot) * t;

      // Smooth arc scale lift mid-flight + crisp landing settle
      let scale: number;
      let opacity: number;
      if (chip.phase === 'flying') {
        const arcLift = Math.sin(rawT * Math.PI) * 0.24;
        if (rawT < 0.85) {
          scale = 0.78 + 0.22 * (rawT / 0.85) + arcLift;
        } else {
          // Subtle tactile landing compression bounce
          const settleT = (rawT - 0.85) / 0.15;
          scale = 1.0 + Math.sin(settleT * Math.PI) * -0.08;
        }
        opacity = rawT < 0.12 ? 0.35 + (rawT / 0.12) * 0.65 : chip.fadeOutOnLand && rawT > 0.78 ? Math.max(0, 1 - (rawT - 0.78) / 0.22) : 1;
      } else {
        // Sweeping back to winner/dealer
        const arcLift = Math.sin(rawT * Math.PI) * 0.16;
        scale = 1.0 - rawT * 0.28 + arcLift;
        opacity = rawT > 0.72 ? Math.max(0, 1 - (rawT - 0.72) / 0.28) : 1;
      }

      chip.currentX = x;
      chip.currentY = y;
      chip.currentRot = rot;
      chip.el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) scale(${scale.toFixed(3)}) rotate(${rot.toFixed(1)}deg)`;
      chip.el.style.opacity = opacity.toFixed(2);

      if (rawT >= 1) {
        if (chip.persist && chip.phase === 'flying') {
          chip.phase = 'landed';
          chip.landedAt = now;
          chip.el.style.transform = `translate3d(${chip.endX.toFixed(1)}px,${chip.endY.toFixed(1)}px,0) scale(1) rotate(${chip.endRot.toFixed(1)}deg)`;
          chip.el.style.opacity = '1';
        } else {
          this.releaseChip(chip);
        }
      } else {
        hasActiveMotion = true;
      }
    }

    if (hasActiveMotion) {
      this.rafId = requestAnimationFrame(this.tick);
    }
  };
}

export function useChipFlightController(): ChipFlightController {
  const controller = useMemo(() => new ChipFlightController(), []);
  useEffect(() => {
    return () => {
      controller.destroy();
    };
  }, [controller]);
  return controller;
}

interface ChipFlightOverlayProps {
  controller: ChipFlightController;
  className?: string;
}

export const ChipFlightOverlay: React.FC<ChipFlightOverlayProps> = ({
  controller,
  className = 'z-[38]',
}) => {
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    controller.attachLayer(ref.current);
    return () => {
      controller.attachLayer(null);
    };
  }, [controller]);

  return (
    <div
      ref={ref}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}
      style={{ contain: 'layout style' }}
    />
  );
};
