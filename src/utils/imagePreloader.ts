import { GAMES_BY_CATEGORY } from '../data/lobbyData';

// Keep decoded HTMLImageElement references warm in memory for instant 0ms swaps
const loadedUrls = new Set<string>();
const warmImageCache = new Map<string, HTMLImageElement>();

const PRIORITY_LOBBY_ASSETS: string[] = [
  '/assets/sprites/avatar.png',
  '/assets/sprites/promo_free_gift.png',
  '/assets/sprites/promo_scratch.png',
  '/assets/sprites/promo_week.png',
  '/assets/sprites/promo_bonus.png',
  '/assets/sprites/promo_vip.png',
  '/assets/sprites/promo_more.png',
  '/assets/sprites/events/more_tiger.jpg',
  '/assets/sprites/events/more_spin.jpg',
];

const MODAL_ASSETS_MAP: Record<string, string[]> = {
  free_gift: [
    '/assets/sprites/modal_gift_suitcase.png',
    '/assets/sprites/modal_gift_chest.png',
    '/assets/sprites/modal_gift_cash.png',
    '/assets/sprites/modal_gift_vip.png',
  ],
  daily_bonus: [
    '/assets/sprites/card_silver.png',
    '/assets/sprites/card_gold.png',
    '/assets/sprites/card_diamond.png',
  ],
  vip: [
    '/assets/sprites/modal_vip_crown.png',
    '/assets/sprites/modal_vip_vault.png',
    '/assets/sprites/modal_vip_coins.png',
  ],
  scratch_card: ['/assets/sprites/modal_scratch_box.png'],
  lucky_spin: [
    '/assets/sprites/events/lucky_bg_scene.jpg',
    '/assets/sprites/events/wheel_outer_rim.png',
    '/assets/sprites/events/wheel_center_hub.png',
    '/assets/sprites/events/wheel_coins_cash.png',
    '/assets/sprites/events/icon_iphone.png',
    '/assets/sprites/events/icon_puzzle.png',
    '/assets/sprites/events/icon_ticket.png',
  ],
  refer: [
    '/assets/sprites/refer/discount_banner.jpg',
    '/assets/sprites/refer/rookie_medal.png',
    '/assets/sprites/refer/step_1.png',
    '/assets/sprites/refer/step_2.png',
    '/assets/sprites/refer/step_3.png',
  ],
  ranking: ['/assets/sprites/events/ranking_banner.jpg'],
  tiger_king: ['/assets/sprites/events/ranking_banner.jpg'],
  free_cash: ['/assets/sprites/events/freecash_chest.jpg'],
};

const GAME_ASSETS_MAP: Record<string, string[]> = {
  'dragon-tiger': [
    '/assets/sprites/dvt/board_bg_full.webp',
    '/assets/sprites/dvt/board_dragon_wm.png',
    '/assets/sprites/dvt/board_tiger_wm.png',
    '/assets/sprites/dvt/clash_dragon.webp',
    '/assets/sprites/dvt/clash_tiger.webp',
    '/assets/sprites/dvt/card_back.png',
    '/assets/sprites/dvt/jackpot_badge.png',
    '/assets/sprites/dvt/jackpot_winner.png',
    '/assets/sprites/dvt/start_betting_plaque.webp',
    '/assets/sprites/dvt/stop_betting_plaque.webp',
    '/assets/sprites/dvt/chip_1.png',
    '/assets/sprites/dvt/chip_10.png',
    '/assets/sprites/dvt/chip_50.png',
    '/assets/sprites/dvt/chip_100.png',
    '/assets/sprites/dvt/chip_500.png',
  ],
  'car-roulette': [
    '/assets/sprites/car/track_bg.jpg',
    '/assets/sprites/car/car_showdown.png',
    '/assets/sprites/car/header_sign.png',
    '/assets/sprites/car/logo_ferrari.png',
    '/assets/sprites/car/logo_lambo.png',
    '/assets/sprites/car/logo_porsche.png',
    '/assets/sprites/car/logo_maserati.png',
    '/assets/sprites/car/logo_bmw.png',
    '/assets/sprites/car/logo_mercedes.png',
    '/assets/sprites/car/logo_lexus.png',
    '/assets/sprites/car/logo_vw.png',
  ],
  'zoo-roulette': [
    '/assets/sprites/zoo/zoo_header.jpg',
    '/assets/sprites/zoo/zoo_arena_top.jpg',
    '/assets/sprites/zoo/animal_lion.png',
    '/assets/sprites/zoo/animal_panda.png',
    '/assets/sprites/zoo/animal_monkey.png',
    '/assets/sprites/zoo/animal_rabbit.png',
    '/assets/sprites/zoo/animal_eagle.png',
    '/assets/sprites/zoo/animal_peacock.png',
    '/assets/sprites/zoo/animal_pigeon.png',
    '/assets/sprites/zoo/animal_swallow.png',
    '/assets/sprites/zoo/animal_shark.png',
    '/assets/sprites/zoo/animal_goldshark.png',
  ],
  'cricket-battle': [
    '/assets/sprites/cricket/stadium_bg.png',
    '/assets/sprites/cricket/team_csk.png',
    '/assets/sprites/cricket/team_mi.png',
    '/assets/sprites/cricket/team_rcb.png',
    '/assets/sprites/cricket/team_kkr.png',
    '/assets/sprites/cricket/team_dc.png',
    '/assets/sprites/cricket/team_srh.png',
    '/assets/sprites/cricket/team_pbks.png',
    '/assets/sprites/cricket/team_lsg.png',
  ],
  'ganesha-gold': [
    '/assets/sprites/ganesha/ganesha_hero.jpg',
    '/assets/sprites/ganesha/spin_btn.png',
    '/assets/sprites/ganesha/sym_wild.png',
    '/assets/sprites/ganesha/sym_scatter.png',
    '/assets/sprites/ganesha/sym_lady.png',
    '/assets/sprites/ganesha/sym_diya.png',
    '/assets/sprites/ganesha/sym_flowers.png',
    '/assets/sprites/ganesha/sym_haldi.png',
  ],
  teenpatti: [
    '/assets/sprites/teenpatti/dealer.png',
    '/assets/sprites/teenpatti/blue_card_back.png',
    '/assets/sprites/teenpatti/gold_coin.png',
    '/assets/sprites/dvt/seat_frame_2.png',
    '/assets/sprites/dvt/seat_frame_3.png',
    '/assets/sprites/dvt/seat_frame_4.png',
    '/assets/sprites/dvt/jackpot_badge.png',
  ],
  crash: [
    '/assets/sprites/crash/space_bg.jpg',
    '/assets/sprites/crash/rocket.png',
  ],
  'andar-bahar': [
    '/assets/sprites/dvt/card_back.png',
    '/assets/sprites/dvt/jackpot_badge.png',
    '/assets/sprites/dvt/chip_10.png',
    '/assets/sprites/dvt/chip_50.png',
    '/assets/sprites/dvt/chip_100.png',
  ],
  'red-black': [
    '/assets/sprites/dvt/card_back.png',
    '/assets/sprites/dvt/jackpot_badge.png',
    '/assets/sprites/dvt/chip_10.png',
    '/assets/sprites/dvt/chip_50.png',
    '/assets/sprites/dvt/chip_100.png',
  ],
};

export function preloadImage(url: string): Promise<void> {
  if (!url || typeof window === 'undefined') return Promise.resolve();
  if (loadedUrls.has(url)) return Promise.resolve();
  loadedUrls.add(url);

  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.referrerPolicy = 'no-referrer';
    warmImageCache.set(url, img);

    const done = () => resolve();
    img.onload = () => {
      if (typeof img.decode === 'function') {
        img.decode().catch(() => {}).finally(done);
      } else {
        done();
      }
    };
    img.onerror = done;
    img.src = url;
  });
}

async function preloadBatch(urls: string[], concurrency = 6): Promise<void> {
  const queue = urls.filter((u) => !loadedUrls.has(u));
  if (queue.length === 0) return;

  let index = 0;
  const worker = async () => {
    while (index < queue.length) {
      const next = queue[index++];
      if (next) await preloadImage(next);
    }
  };

  const workers = Array.from({ length: Math.min(concurrency, queue.length) }, () => worker());
  await Promise.all(workers);
}

export function preloadGameAssets(gameId: string): void {
  const list = GAME_ASSETS_MAP[gameId];
  if (list && list.length > 0) {
    void preloadBatch(list, 6);
  }
}

export function preloadModalAssets(modalId: string): void {
  const list = MODAL_ASSETS_MAP[modalId];
  if (list && list.length > 0) {
    void preloadBatch(list, 6);
  }
}

let bootStarted = false;

/**
 * Progressive, non-blocking sprite preloader:
 * 1. Immediately warms visible lobby icons & all lobby category cards.
 * 2. During idle frames, warms modal graphics & active game room assets
 *    so photos appear instantaneously with zero pop-in delay.
 */
export function startAppImagePreloader(): void {
  if (bootStarted || typeof window === 'undefined') return;
  bootStarted = true;

  const allLobbyGameSprites = Object.values(GAMES_BY_CATEGORY)
    .flat()
    .map((g) => g.sprite);

  const tier1 = Array.from(new Set([...PRIORITY_LOBBY_ASSETS, ...allLobbyGameSprites]));
  const tier2 = Array.from(
    new Set([
      ...Object.values(MODAL_ASSETS_MAP).flat(),
      ...Object.values(GAME_ASSETS_MAP).flat(),
    ])
  );

  const scheduleIdle = (fn: () => void, delayMs: number) => {
    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
    };
    if (typeof win.requestIdleCallback === 'function') {
      win.requestIdleCallback(fn, { timeout: delayMs });
    } else {
      window.setTimeout(fn, delayMs);
    }
  };

  // Tier 1: warm all lobby & promo icons right after initial mount
  void preloadBatch(tier1, 8).then(() => {
    // Tier 2: warm modal & game room assets smoothly in the background
    scheduleIdle(() => {
      void preloadBatch(tier2, 5);
    }, 300);
  });
}
