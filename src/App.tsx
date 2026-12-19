import { onAuthStateChanged, type User } from 'firebase/auth';
import { accountKey, auth, db } from './firebase';
import { onValue, ref, runTransaction } from 'firebase/database';
import { GUEST_SESSION, guestActive, selectGuest } from './guest';
import { usePlayer } from './usePlayer';
import { useReferrals } from './useReferrals';
import { creditWallet, spendWallet, withdrawWallet, refundEntryWallet, validAmount, type GameBalanceAdjuster } from './wallet';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BottomNav } from './components/BottomNav';
import { CategorySwitcher } from './components/CategorySwitcher';
import { LobbyStage } from './components/LobbyStage';
import { PromoStrip } from './components/PromoStrip';
import { PresenceOverlay } from './components/SmoothTransition';
import { TopBar } from './components/TopBar';
import { MiniGameModal } from './components/games/MiniGameModal';
import { AndarBaharRoom } from './components/games/andarBahar/AndarBaharRoom';
import { CarRouletteRoom } from './components/games/carRoulette/CarRouletteRoom';
import { CrashRoom } from './components/games/crash/CrashRoom';
import { CricketBattleRoom } from './components/games/cricketBattle/CricketBattleRoom';
import { DragonVsTigerRoom } from './components/games/dragonTiger/DragonVsTigerRoom';
import { GaneshaGoldRoom } from './components/games/ganeshaGold/GaneshaGoldRoom';
import { LudoNinjaRoom } from './components/games/ludo/LudoNinjaRoom';
import { OnlineLudo } from './components/games/ludo/OnlineLudo';
import { SnakesLaddersRoom } from './components/games/snakesLadders/SnakesLaddersRoom';
import { MineSweeperRoom } from './components/games/mineSweeper/MineSweeperRoom';
import { RedVsBlackRoom } from './components/games/redBlack/RedVsBlackRoom';
import { TeenPattiRoom } from './components/games/teenPatti/TeenPattiRoom';
import { ZooRouletteRoom } from './components/games/zooRoulette/ZooRouletteRoom';
import { AuthLandingPage } from './components/auth/AuthLandingPage';
import { AuthProgress, type AuthModalMode } from './components/auth/AuthModals';
import { AddCashModal } from './components/modals/AddCashModal';
import { BonusPotModal } from './components/modals/BonusPotModal';
import { DailyBonusCardModal } from './components/modals/DailyBonusCardModal';
import { EventRankingModal, FreeCashModal, GiftCodeModal } from './components/modals/EventModals';
import { FreeGiftPackModal } from './components/modals/FreeGiftPackModal';
import { LuckySpinPage } from './components/modals/LuckySpinPage';
import { MyProfilePage } from './components/modals/MyProfilePage';
import { ReferEarnPage } from './components/modals/ReferEarnPage';
import { ScratchCardModal } from './components/modals/ScratchCardModal';
import { StudioModal } from './components/modals/StudioModal';
import { UtilityModals } from './components/modals/UtilityModals';
import { VipModal } from './components/modals/VipModal';
import { WithdrawKycModal } from './components/modals/WithdrawKycModal';
import {
  DAILY_BONUS_CARDS,
  DISABLED_GAME_IDS,
  INITIAL_PLAYER_STATE,
  LOBBY_ORDER,
  VIP_TIERS,
} from './data/lobbyData';
import {
  ActiveDailyCardsMap,
  DailyCardId,
  GameItem,
  LobbyCategory,
  ModalType,
  PlayerState,
  TransactionRecord,
  TigerKingEntry,
} from './types/app';
import {
  accumulateGullakBalance,
  applyDailyScratchClaim,
  applyTigerKingBetMilestone,
  collectGullakToWallet,
  validateGiftPackPurchase,
} from './utils/rewardsLogic';
import { startAppImagePreloader } from './utils/imagePreloader';
import { soundFX } from './utils/sound';

interface EventProgressState {
  redeemedCodes: string[];
  freeCashInvites: number;
  freeCashClaimed: boolean;
}

function computeVipLevel(totalRecharged: number): number {
  let lvl = 0;
  for (const tier of VIP_TIERS) {
    if (totalRecharged >= tier.required) {
      lvl = tier.level;
    }
  }
  return lvl;
}

function nowTimeLabel(): string {
  const d = new Date();
  return `${d.getHours().toString().padStart(2, '0')}:${d
    .getMinutes()
    .toString()
    .padStart(2, '0')}`;
}

function extractGameName(label: string): string {
  const prefixes: Array<[string, string]> = [
    ['Dragon VS Tiger', 'Dragon VS Tiger'],
    ['Lucky 3Patti', 'Lucky 3Patti'],
    ['Cricket Battle', 'Cricket Battle'],
    ['CRASH', 'CRASH'],
    ['Car Roulette', 'Car Roulette'],
    ['Zoo Roulette', 'Zoo Roulette'],
    ['Andar & Bahar', 'Andar & Bahar'],
    ['Red VS Black', 'Red VS Black'],
    ['Ganesha Gold', 'Ganesha Gold'],
    ['Bomb Blast', 'Mine Sweeper'],
    ['Teen Patti', 'Teen Patti'],
    ['Ludo Ninja', 'Ludo Ninja'],
    ['Online Ludo', 'Online Ludo'],
    ['Snakes & Ladders', 'Snakes & Ladders'],
    ['Lucky Spin', 'Lucky Spin'],
  ];
  for (const [prefix, displayName] of prefixes) {
    if (label.startsWith(prefix)) return displayName;
  }
  return label.split('(')[0].trim() || 'Game Match';
}

export default function App() {
  const [user, setUser] = useState<User | null>();
  const [pendingMode, setPendingMode] = useState<AuthModalMode | null>(null);
  const [guest, setGuest] = useState(guestActive);
  const changeGuest = (active: boolean) => {
    selectGuest(active);
    setGuest(active);
  };
  useEffect(() => {
    try {
      // Legacy login stored plaintext passwords. Never upload those credentials.
      localStorage.removeItem('royal_ludo_accounts_v1');
      localStorage.removeItem('royal_ludo_remember_v1');
      localStorage.removeItem('royal_ludo_session_v1');
    } catch { /* Browser storage may be disabled. */ }
    const syncGuest = (event: StorageEvent) => {
      if (event.key === GUEST_SESSION || event.key === null) setGuest(guestActive());
    };
    window.addEventListener('storage', syncGuest);
    const unsubscribe = onAuthStateChanged(auth, current => {
      if (current?.isAnonymous) {
        void auth.signOut();
        return;
      }
      if (current) changeGuest(false);
      else setPendingMode(null);
      setUser(current);
    });
    return () => {
      window.removeEventListener('storage', syncGuest);
      unsubscribe();
    };
  }, []);
  if (user === undefined) return <div className="lobby-felt-bg h-[100dvh] grid place-items-center text-white">Restoring session…</div>;
  const local = !user && guest;
  return <Lobby key={user?.uid ?? (local ? 'guest' : 'signed-out')}
    pendingMode={pendingMode} onAuthPending={setPendingMode}
    user={user} guest={local} changeGuest={changeGuest} />;
}

function Lobby({ user, guest, changeGuest, pendingMode, onAuthPending }: {
  pendingMode: AuthModalMode | null;
  onAuthPending: (mode: AuthModalMode | null) => void;
  user: User | null;
  guest: boolean;
  changeGuest: (active: boolean) => void;
}) {
  const { player, setPlayer, ready, saving, error, logout, temporary } = usePlayer(user, guest);
  const referral = useReferrals(user, ready);
  useEffect(() => {
    if (user && ready && pendingMode) onAuthPending(null);
  }, [user, ready, pendingMode, onAuthPending]);
  const EVENT_STORAGE_KEY = accountKey('royal_ludo_events_v1');
  const [authSupportOpen, setAuthSupportOpen] = useState(false);

  const [tigerKingEntries, setTigerKingEntries] = useState<TigerKingEntry[]>([]);

  useEffect(() => {
    if (!user || guest) {
      setTigerKingEntries([]);
      return;
    }
    const entriesRef = ref(db, 'tigerKingEntries');
    return onValue(
      entriesRef,
      (snapshot) => {
        const stored = (snapshot.val() ?? {}) as Record<
          string,
          Omit<TigerKingEntry, 'id' | 'isSelf'> & { sessionWon?: number; updatedAt?: number }
        >;
        const entries: TigerKingEntry[] = Object.entries(stored)
          .map(([uid, row]) => ({ ...row, id: uid, isSelf: uid === user.uid }))
          .filter((row) => Number.isFinite(row.totalWon) && row.totalWon > 0);
        setTigerKingEntries(entries);
      },
      () => setTigerKingEntries([])
    );
  }, [guest, user?.uid]);

  const saveTigerKingEntry = useCallback((entries: TigerKingEntry[]) => {
    const mine = entries.find((entry) => entry.isSelf);
    if (!mine) return;
    if (!user || guest) {
      setTigerKingEntries(entries);
      return;
    }

    const uid = user.uid;
    setTigerKingEntries((current) => [
      ...current.filter((entry) => entry.id !== uid && !entry.isSelf),
      { ...mine, id: uid, isSelf: true },
    ]);
    void runTransaction(
      ref(db, `tigerKingEntries/${uid}`),
      (current) => {
        const previousSessionWon = Math.max(0, Number(current?.sessionWon) || 0);
        const sessionWon = Math.max(0, Number(mine.totalWon) || 0);
        const addedWon =
          sessionWon >= previousSessionWon
            ? sessionWon - previousSessionWon
            : sessionWon;
        return {
          name: mine.name,
          totalWon: Math.max(0, Number(current?.totalWon) || 0) + addedWon,
          sessionWon,
          vip: mine.vip,
          avatar: mine.avatar,
          ringClass: mine.ringClass,
          badgeBg: mine.badgeBg,
          updatedAt: Date.now(),
        };
      },
      { applyLocally: false }
    ).catch(() => {
      // RTDB rules can reject leaderboard writes until the matching rules are deployed.
    });
  }, [guest, user?.uid]);

  const [category, setCategory] = useState<LobbyCategory>('multipayer');
  const [categoryDir, setCategoryDir] = useState<number>(1);
  const [activeModal, setActiveModal] = useState<ModalType>(null);
  const [activeGame, setActiveGame] = useState<GameItem | null>(null);
  const [gameMinimized, setGameMinimized] = useState(false);
  const [gameRoundActive, setGameRoundActive] = useState(false);
  const minimizeCommittedGame = () => {
    setGameRoundActive(true);
    setGameMinimized(true);
  };
  const openJoinedRound = useCallback(() => {
    setGameMinimized(false);
  }, []);
  const closeCommittedGame = () => {
    setGameMinimized(false);
    setGameRoundActive(false);
    setActiveGame(null);
  };
  const [unavailableGame, setUnavailableGame] = useState<GameItem | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [vipToast, setVipToast] = useState<{ name: string; vip: number; text: string } | null>(
    null
  );

  const handleCategoryChange = (nextCategory: LobbyCategory) => {
    const prevIdx = LOBBY_ORDER.indexOf(category);
    const nextIdx = LOBBY_ORDER.indexOf(nextCategory);
    if (prevIdx !== -1 && nextIdx !== -1 && prevIdx !== nextIdx) {
      const forwardDist = (nextIdx - prevIdx + LOBBY_ORDER.length) % LOBBY_ORDER.length;
      setCategoryDir(forwardDist <= LOBBY_ORDER.length / 2 ? 1 : -1);
    }
    setCategory(nextCategory);
  };

  const [eventState, setEventState] = useState<EventProgressState>(() => {
    try {
      const saved = (guest || user) && localStorage.getItem(EVENT_STORAGE_KEY);
      if (saved) return JSON.parse(saved) as EventProgressState;
    } catch {
      // ignore storage errors
    }
    return {
      redeemedCodes: [],
      freeCashInvites: 0,
      freeCashClaimed: false,
    };
  });

  const touchStartX = useRef<number | null>(null);

  useEffect(() => {
    soundFX.enabled = player.soundEnabled;
  }, [player.soundEnabled]);

  useEffect(() => {
    const track = !user && !guest ? null
      : !activeGame || gameMinimized ? 'lobby'
      : activeGame.id === 'car-roulette' ? 'car-race'
      : activeGame.id === 'cricket-battle' ? 'cricket'
      : null;
    soundFX.setBackground(track);
    return () => soundFX.setBackground(null);
  }, [user, guest, activeGame?.id, gameMinimized]);

  useEffect(() => {
    if (!user && !guest) return;
    try {
      localStorage.setItem(EVENT_STORAGE_KEY, JSON.stringify(eventState));
    } catch {
      // ignore storage quota errors
    }
  }, [eventState]);

  useEffect(() => {
    startAppImagePreloader();
  }, []);

  // Occasional authentic VIP entry greeting toast (just like reference screenshot 6)
  useEffect(() => {
    const greetings = [
      { name: 'Good 275299', vip: 5, text: "I'm here,hello everyone." },
      { name: 'Aniket Singh', vip: 5, text: 'Ready for Andar & Bahar!' },
      { name: 'Raaziya Fa...', vip: 4, text: 'Good luck at the tables!' },
    ];
    let idx = 0;
    const timer = setInterval(() => {
      setVipToast(greetings[idx % greetings.length]);
      idx += 1;
      setTimeout(() => setVipToast(null), 4200);
    }, 22000);
    return () => clearInterval(timer);
  }, []);

  const flashToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((curr) => (curr === msg ? null : curr));
    }, 2600);
  };

  const addTx = (
    prev: PlayerState,
    type: TransactionRecord['type'],
    title: string,
    amount: number,
    details?: Pick<TransactionRecord, 'withdrawableDelta' | 'entryId'>
  ) => [
    {
      id: `tx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      type,
      title,
      amount,
      timestamp: `Today ${nowTimeLabel()}`,
      ...details,
    },
    ...(prev.transactions || []).slice(0, 49),
  ];

  const handleAdjustBalance: GameBalanceAdjuster = (delta, label, wagered, options) => {
    delta = Number(delta.toFixed(2));
    if (!validAmount(Math.abs(delta))) return;
    void setPlayer((prev) => {
      const isRefund = options?.kind === 'refund' || label.toLowerCase().includes('refund');
      const isBonus = options?.kind === 'bonus';
      const winningCredit = delta > 0 && !isRefund && !isBonus ? delta : 0;
      const wallet = delta < 0
        ? spendWallet(prev, -delta)
        : isRefund && options?.entryId
          ? refundEntryWallet(prev, prev.transactions || [], options.entryId, delta)
          : creditWallet(prev, delta, winningCredit);
      if (!wallet) return prev;
      const safeWagered = Number.isFinite(wagered) && wagered > 0 ? wagered : 0;
      const gullakUpdate = accumulateGullakBalance(prev.gullakBalance || 0, safeWagered);
      const nextCashback =
        delta < 0 && prev.vipLevel >= 4
          ? Number((prev.vipCashbackAvailable + Math.abs(delta) * 0.05).toFixed(2))
          : prev.vipCashbackAvailable;

      const shouldLogMatch = !isRefund && !isBonus && delta !== 0;
      const nextGameHistory = shouldLogMatch
        ? [
            {
              id: `gp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              gameName: extractGameName(label),
              detail: label,
              betAmount: safeWagered > 0 ? safeWagered : delta < 0 ? Math.abs(delta) : 0,
              netAmount: delta,
              result: (delta >= 0 ? 'win' : 'loss') as 'win' | 'loss',
              timestamp: `Today ${nowTimeLabel()}`,
            },
            ...(prev.gameHistory || []).slice(0, 49),
          ]
        : prev.gameHistory || [];

      const tkMilestone =
        safeWagered > 0
          ? applyTigerKingBetMilestone(
              prev.luckySpinWagerTotal || 0,
              safeWagered,
              prev.tigerKingBetMilestonesClaimed || 0
            )
          : null;
      const tkBonus = tkMilestone ? tkMilestone.bonusAwarded : 0;
      const finalWallet = creditWallet(wallet, tkBonus);
      let nextTransactions = addTx(prev, isRefund ? 'refund' : isBonus ? 'bonus' : delta > 0 ? 'win' : 'bet', label, delta, {
        withdrawableDelta: Number((wallet.withdrawableBalance - prev.withdrawableBalance).toFixed(2)),
        ...(options?.entryId ? { entryId: options.entryId } : {}),
      });
      if (tkBonus > 0) {
        nextTransactions = [
          {
            id: `tx-tk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            type: 'bonus' as const,
            title: `Tiger King ₹1,000 Bet Bonus (+₹${tkBonus})`,
            amount: tkBonus,
            timestamp: `Today ${nowTimeLabel()}`,
          },
          ...nextTransactions.slice(0, 49),
        ];
      }

      return {
        ...prev,
        ...finalWallet,
        gullakBalance: gullakUpdate.nextGullakBalance,
        gullakTotalWagered: Number(((prev.gullakTotalWagered || 0) + safeWagered).toFixed(2)),
        vipCashbackAvailable: nextCashback,
        luckySpinWagerTotal: tkMilestone
          ? tkMilestone.nextTotalBet
          : Number((prev.luckySpinWagerTotal + safeWagered).toFixed(2)),
        tigerKingBetMilestonesClaimed: tkMilestone
          ? tkMilestone.nextClaimedMilestones
          : prev.tigerKingBetMilestonesClaimed || 0,
        gameHistory: nextGameHistory,
        transactions: nextTransactions,
      };
    });
  };

  const lastMilestone = useRef<number | null>(null);
  useEffect(() => {
    if (!ready) return;
    const count = player.tigerKingBetMilestonesClaimed || 0;
    if (lastMilestone.current !== null && count > lastMilestone.current) {
      flashToast('Tiger King Bet Bonus credited to your normal game balance!');
    }
    lastMilestone.current = count;
  }, [ready, player.tigerKingBetMilestonesClaimed]);

  const handleRecordMatchOutcome = (won: boolean) => {
    setPlayer((prev) => ({
      ...prev,
      totalMatches: (prev.totalMatches || 0) + 1,
      totalWins: (prev.totalWins || 0) + (won ? 1 : 0),
      totalLosses: (prev.totalLosses || 0) + (won ? 0 : 1),
    }));
  };

  const handleWithdraw = async (amount: number, _destination: string): Promise<boolean> => {
    if (!validAmount(amount)) return false;
    const ok = await setPlayer((prev) => {
      const wallet = withdrawWallet(prev, amount);
      if (!wallet) return prev;
      return {
        ...prev,
        ...wallet,
        transactions: addTx(prev, 'withdraw', 'Demo withdrawal', -amount, { withdrawableDelta: -amount }),
      };
    });
    if (ok) flashToast(`Demo withdrawal ₹${amount.toFixed(2)} recorded.`);
    return ok;
  };

  const handleCollectGullak = () => {
    const check = collectGullakToWallet(player.balance, player.gullakBalance || 0);
    if (!check.ok) {
      flashToast('Gullak needs at least ₹0.01 to collect!');
      return;
    }
    setPlayer((prev) => {
      const res = collectGullakToWallet(prev.balance, prev.gullakBalance || 0);
      if (!res.ok) return prev;
      return {
        ...prev,
        balance: res.nextWalletBalance,
        gullakBalance: res.remainingGullak,
        gullakTotalCollected: Number(((prev.gullakTotalCollected || 0) + res.collected).toFixed(2)),
        transactions: addTx(prev, 'bonus', 'Gullak 0.5% Cashback Collected', res.collected),
      };
    });
    flashToast(`Collected ₹${check.collected.toFixed(2)} from Gullak Piggy Bank!`);
  };

  const handleClaimVipDay = (day: number, reward: number) => {
    setPlayer((prev) => {
      if (prev.vipClaimedDays.includes(day)) return prev;
      return {
        ...prev,
        balance: Number((prev.balance + reward).toFixed(2)),
        vipClaimedDays: [...prev.vipClaimedDays, day],
        transactions: addTx(prev, 'bonus', `VIP Day ${day} Reward`, reward),
      };
    });
    flashToast(`Claimed VIP Day ${day} reward (+₹${reward})!`);
  };

  const handleClaimVipCashback = () => {
    if (player.vipCashbackAvailable <= 0) {
      flashToast('Upgrade to VIP4 & play games to earn permanent cashback!');
      return;
    }
    const amt = player.vipCashbackAvailable;
    setPlayer((prev) => ({
      ...prev,
      balance: Number((prev.balance + amt).toFixed(2)),
      vipCashbackAvailable: 0,
      transactions: addTx(prev, 'bonus', 'VIP Cashback Vault', amt),
    }));
    flashToast(`Claimed ₹${amt.toFixed(2)} from VIP Vault!`);
  };

  const handleBuyDailyCard = (cardId: DailyCardId): { ok: boolean; message: string } => {
    const card = DAILY_BONUS_CARDS.find((c) => c.id === cardId);
    if (!card) return { ok: false, message: 'Invalid reward card.' };

    const activeCards = player.activeDailyCards || {
      silver: null,
      gold: null,
      diamond: null,
    };
    if (activeCards[cardId]) {
      return { ok: false, message: `${card.name} is already active.` };
    }
    if (player.balance < card.price) {
      flashToast('Insufficient Balance!');
      return {
        ok: false,
        message: `Insufficient Balance! Need ₹${card.price.toLocaleString('en-IN')}, wallet has ₹${player.balance.toFixed(2)}.`,
      };
    }

    setPlayer((prev) => {
      const prevCards = prev.activeDailyCards || { silver: null, gold: null, diamond: null };
      if (prev.balance < card.price || prevCards[cardId]) return prev;
      return {
        ...prev,
        ...spendWallet(prev, card.price)!,
        activeDailyCard: cardId,
        dailyCardDaysLeft: 7,
        dailyCardClaimedToday: false,
        activeDailyCards: {
          ...prevCards,
          [cardId]: { daysLeft: 7, claimedToday: false },
        },
        transactions: addTx(prev, 'purchase', `${card.name} Purchase`, -card.price),
      };
    });

    const msg = `${card.name} purchased! ₹${card.price.toLocaleString('en-IN')} deducted from wallet.`;
    flashToast(msg);
    return { ok: true, message: msg };
  };

  const handleBuyAllDailyCards = (): { ok: boolean; message: string } => {
    const activeCards = player.activeDailyCards || {
      silver: null,
      gold: null,
      diamond: null,
    };
    const unownedCards = DAILY_BONUS_CARDS.filter((c) => !activeCards[c.id]);
    if (unownedCards.length === 0) {
      return { ok: false, message: 'All 3 reward cards are already active!' };
    }
    const totalPrice = unownedCards.reduce((sum, c) => sum + c.price, 0);
    if (player.balance < totalPrice) {
      flashToast('Insufficient Balance!');
      return {
        ok: false,
        message: `Insufficient Balance! Need ₹${totalPrice.toLocaleString('en-IN')}, wallet has ₹${player.balance.toFixed(2)}.`,
      };
    }

    setPlayer((prev) => {
      const prevCards = prev.activeDailyCards || { silver: null, gold: null, diamond: null };
      const stillUnowned = DAILY_BONUS_CARDS.filter((c) => !prevCards[c.id]);
      const cost = stillUnowned.reduce((sum, c) => sum + c.price, 0);
      if (stillUnowned.length === 0 || prev.balance < cost) return prev;

      const updatedCards: ActiveDailyCardsMap = { ...prevCards };
      for (const c of stillUnowned) {
        updatedCards[c.id] = { daysLeft: 7, claimedToday: false };
      }

      const txTitle =
        stillUnowned.length === 3
          ? 'All 3 Reward Cards Bundle'
          : `Reward Cards (${stillUnowned.map((c) => c.id.toUpperCase()).join(' + ')})`;

      return {
        ...prev,
        ...spendWallet(prev, cost)!,
        activeDailyCard: stillUnowned[stillUnowned.length - 1].id,
        dailyCardDaysLeft: 7,
        dailyCardClaimedToday: false,
        activeDailyCards: updatedCards,
        transactions: addTx(prev, 'purchase', txTitle, -cost),
      };
    });

    const msg = `Activated ${unownedCards.length} reward card${
      unownedCards.length > 1 ? 's' : ''
    }! ₹${totalPrice.toLocaleString('en-IN')} deducted.`;
    flashToast(msg);
    return { ok: true, message: msg };
  };

  const handleClaimDailyCard = (cardId: DailyCardId) => {
    const card = DAILY_BONUS_CARDS.find((c) => c.id === cardId);
    if (!card) return;
    const status = player.activeDailyCards?.[cardId];
    if (!status || status.claimedToday || status.daysLeft <= 0) return;

    setPlayer((prev) => {
      const prevCards = prev.activeDailyCards || { silver: null, gold: null, diamond: null };
      const current = prevCards[cardId];
      if (!current || current.claimedToday || current.daysLeft <= 0) return prev;
      const nextDays = current.daysLeft - 1;
      return {
        ...prev,
        balance: Number((prev.balance + card.dailyBonus).toFixed(2)),
        activeDailyCards: {
          ...prevCards,
          [cardId]: nextDays > 0 ? { daysLeft: nextDays, claimedToday: true } : null,
        },
        transactions: addTx(prev, 'bonus', `${card.name} Daily Bonus`, card.dailyBonus),
      };
    });
    flashToast(`Claimed ₹${card.dailyBonus} from ${card.name}!`);
  };

  const handleBuyGiftPack = (
    packId: string,
    price: number,
    cash: number,
    vip: number
  ): { ok: boolean; message: string } => {
    const check = validateGiftPackPurchase({
      walletBalance: player.balance,
      packId,
      price,
      alreadyBoughtIds: player.freeGiftPacksBought,
    });

    if (!check.ok) {
      if (check.code === 'INSUFFICIENT_BALANCE') {
        flashToast('Insufficient Balance!');
      }
      return { ok: false, message: check.message };
    }

    setPlayer((prev) => {
      const liveCheck = validateGiftPackPurchase({
        walletBalance: prev.balance,
        packId,
        price,
        alreadyBoughtIds: prev.freeGiftPacksBought,
      });
      if (!liveCheck.ok) return prev;

      const nextBought = [...prev.freeGiftPacksBought, packId];
      const all5Done = nextBought.length === 5;
      const nextRecharged = prev.totalRecharged + price;

      return {
        ...prev,
        ...spendWallet(prev, price)!,
        totalRecharged: nextRecharged,
        vipPoints: prev.vipPoints + vip,
        vipLevel: computeVipLevel(nextRecharged),
        freeGiftPacksBought: nextBought,
        transactions: addTx(
          prev,
          'purchase',
          all5Done ? `Gift Card Pack ₹${price} (+₹2399 Chest Bonus)` : `Gift Card Pack ₹${price}`,
          -price
        ),
      };
    });

    const msg = `Purchased Gift Card Pack! ₹${price.toLocaleString('en-IN')} deducted from wallet (+₹${cash} Bonus & +${vip} VIP).`;
    flashToast(msg);
    return { ok: true, message: msg };
  };

  const handleScratchComplete = (amount: number, dateKey: string) => {
    setPlayer((prev) => {
      const res = applyDailyScratchClaim(prev, amount, dateKey);
      if (!res.ok) return prev;
      return {
        ...prev,
        balance: res.nextBalance,
        scratchValidityStartDate: res.validityStartDate,
        scratchLastClaimedDate: res.scratchLastClaimedDate,
        scratchDaysClaimed: res.scratchDaysClaimed,
        scratchCardsUsed: res.scratchCardsUsed,
        scratchTodayReward: { date: dateKey, amount: res.creditedAmount },
        transactions: addTx(prev, 'bonus', `Daily Scratch Card (Day ${res.scratchDaysClaimed}/30)`, res.creditedAmount),
      };
    });
    flashToast(`Scratch Card Win: +₹${amount.toFixed(2)} credited to wallet!`);
  };

  const handleCompleteLuckySpin = (result: {
    mode: 'Free' | 'Ticket' | '₹100' | '₹300';
    cost: number;
    prizeLabel: string;
    rewardType: 'cash' | 'puzzle' | 'phone';
    amount: number;
    usedDailyFree: boolean;
    usedTicket: boolean;
  }) => {
    const now = new Date();
    const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
      now.getDate()
    ).padStart(2, '0')}`;

    setPlayer((prev) => {
      if (result.cost > 0 && prev.balance < result.cost) return prev;
      if (result.usedTicket && prev.luckySpinTickets <= 0) return prev;
      const cashWin = result.rewardType === 'cash' ? result.amount : 0;
      const netDelta = Number((cashWin - result.cost).toFixed(2));
      const debited = result.cost > 0 ? spendWallet(prev, result.cost) : prev;
      if (!debited) return prev;
      const wallet = creditWallet(debited, cashWin, result.cost > 0 ? cashWin : 0);
      const record = {
        id: `spin-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        mode: result.mode,
        prizeLabel: result.prizeLabel,
        rewardType: result.rewardType,
        amount: result.amount,
        timestamp: `Today ${nowTimeLabel()}`,
      };
      return {
        ...prev,
        ...wallet,
        luckySpinTickets: result.usedTicket
          ? Math.max(0, prev.luckySpinTickets - 1)
          : prev.luckySpinTickets,
        luckySpinPuzzles:
          result.rewardType === 'puzzle'
            ? prev.luckySpinPuzzles + result.amount
            : prev.luckySpinPuzzles,
        luckySpinPhones:
          result.rewardType === 'phone'
            ? prev.luckySpinPhones + result.amount
            : prev.luckySpinPhones,
        luckySpinStreak: result.usedDailyFree
          ? Math.min(7, prev.luckySpinStreak + 1)
          : prev.luckySpinStreak,
        luckySpinLastFreeDate: result.usedDailyFree ? todayKey : prev.luckySpinLastFreeDate,
        luckySpinRecords: [record, ...prev.luckySpinRecords.slice(0, 29)],
        transactions:
          netDelta !== 0
            ? addTx(
                prev,
                result.cost === 0 ? 'bonus' : netDelta >= 0 ? 'win' : 'bet',
                `Lucky Spin (${result.mode}): ${result.prizeLabel}`,
                netDelta,
                { withdrawableDelta: Number((wallet.withdrawableBalance - prev.withdrawableBalance).toFixed(2)) }
              )
            : prev.transactions,
      };
    });
    flashToast(`Lucky Spin: ${result.prizeLabel}!`);
  };

  const handleClaimLuckyChallenge = (challengeId: string, ticketReward: number) => {
    setPlayer((prev) => {
      if (prev.luckySpinClaimedChallenges.includes(challengeId)) return prev;
      return {
        ...prev,
        luckySpinTickets: prev.luckySpinTickets + ticketReward,
        luckySpinClaimedChallenges: [...prev.luckySpinClaimedChallenges, challengeId],
      };
    });
    flashToast(`Claimed +${ticketReward} Lucky Spin Ticket!`);
  };

  const handleConvertLuckyItems = (
    action: 'puzzle_to_phone' | 'puzzle_to_cash' | 'phone_to_cash',
    count: number
  ) => {
    setPlayer((prev) => {
      if (action === 'puzzle_to_phone') {
        if (prev.luckySpinPuzzles < count) return prev;
        return {
          ...prev,
          luckySpinPuzzles: prev.luckySpinPuzzles - count,
          luckySpinPhones: prev.luckySpinPhones + 1,
        };
      }
      if (action === 'puzzle_to_cash') {
        if (prev.luckySpinPuzzles < count) return prev;
        const cash = 15 * count;
        return {
          ...prev,
          luckySpinPuzzles: prev.luckySpinPuzzles - count,
          balance: Number((prev.balance + cash).toFixed(2)),
          transactions: addTx(prev, 'bonus', `Converted ${count} Puzzle Piece`, cash),
        };
      }
      if (prev.luckySpinPhones < count) return prev;
      const cash = 120000 * count;
      return {
        ...prev,
        luckySpinPhones: prev.luckySpinPhones - count,
        balance: Number((prev.balance + cash).toFixed(2)),
        transactions: addTx(prev, 'bonus', `Redeemed iPhone 17 Pro Max`, cash),
      };
    });
    flashToast(
      action === 'puzzle_to_phone'
        ? 'Assembled iPhone 17 Pro Max!'
        : action === 'puzzle_to_cash'
        ? 'Converted puzzle shard to ₹15!'
        : 'Redeemed iPhone 17 Pro Max for ₹1,20,000!'
    );
  };

  const handleSwipeStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
  };

  const handleSwipeEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const dx = e.changedTouches[0].clientX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(dx) < 48) return;
    const idx = LOBBY_ORDER.indexOf(category);
    const dir = dx < 0 ? 1 : -1;
    soundFX.playClick();
    setCategoryDir(dir);
    setCategory(LOBBY_ORDER[(idx + dir + LOBBY_ORDER.length) % LOBBY_ORDER.length]);
  };

  const unreadMailCount = player.mails.filter((m) => !m.read).length;
  const nowDate = new Date();
  const todayKey = `${nowDate.getFullYear()}-${String(nowDate.getMonth() + 1).padStart(
    2,
    '0'
  )}-${String(nowDate.getDate()).padStart(2, '0')}`;
  const hasFreeLuckySpin =
    (player.luckySpinLastFreeDate !== todayKey && player.luckySpinStreak < 7) ||
    player.luckySpinTickets > 0;

  if (user && (!ready || error)) {
    return (
      <main className="h-[100dvh] lobby-felt-bg flex flex-col items-center justify-center text-white px-6 text-center gap-4">
        <p role="status">
          {error || (pendingMode ? <AuthProgress mode={pendingMode} /> : 'Loading your profile and balance…')}
        </p>
        {error && <button className="btn-gold-pill-3d px-6 py-2 text-amber-950" onClick={() => location.reload()}>Retry</button>}
        {error && <button onClick={async () => {
          if (await logout()) changeGuest(true);
        }}>Logout &amp; play as Guest</button>}
        {error && <button onClick={() => void logout()}>Logout</button>}
      </main>
    );
  }

  if (!user && !guest) {
    return (
      <>
        <AuthLandingPage
          onAuthPending={onAuthPending}
          onGuestLogin={() => changeGuest(true)}
          onOpenSupport={() => setAuthSupportOpen(true)}
        />
        {authSupportOpen && (
          <UtilityModals
            modal="support"
            player={player}
            onClose={() => setAuthSupportOpen(false)}
            onWithdraw={handleWithdraw}
            onClaimMail={() => {}}
            onMarkMailRead={() => {}}
            onToggleSound={() =>
              setPlayer((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }))
            }
            onUpdateName={(name) => setPlayer((prev) => ({ ...prev, playerName: name }))}
            onOpenModal={() => {}}
          />
        )}
      </>
    );
  }

  return (
    <div className="w-full h-full max-h-full lobby-felt-bg flex items-center justify-center sm:py-3 sm:px-4 overflow-hidden">
      {/* Main Responsive Lobby Container (fills 100% on phone, balanced arcade dashboard on tablet & desktop) */}
      <div
        onTouchStart={handleSwipeStart}
        onTouchEnd={handleSwipeEnd}
        className="relative w-full sm:max-w-[460px] md:max-w-[720px] lg:max-w-[840px] h-full max-h-full sm:h-[850px] sm:max-h-[94%] sm:rounded-[26px] sm:border-[3px] sm:border-emerald-300/30 sm:shadow-[0_24px_70px_rgba(0,0,0,0.7)] lobby-felt-bg overflow-hidden flex flex-col"
      >
        {/* Soft Floating Bokeh Orbs */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden z-0">
          <div className="bokeh-orb absolute w-24 h-24 top-[36%] left-[32%]" />
          <div
            className="bokeh-orb absolute w-16 h-16 top-[52%] right-[16%]"
            style={{ animationDelay: '1.6s' }}
          />
          <div
            className="bokeh-orb absolute w-28 h-28 bottom-[26%] -left-6"
            style={{ animationDelay: '2.8s' }}
          />
          <div
            className="bokeh-orb absolute w-10 h-10 top-[20%] left-[22%]"
            style={{ animationDelay: '0.8s' }}
          />
          <div
            className="bokeh-orb absolute w-14 h-14 bottom-[34%] right-[30%]"
            style={{ animationDelay: '3.4s' }}
          />
        </div>

        {/* Persistent Top Header + Live Winner Ticker */}
        <TopBar player={player} onOpenModal={setActiveModal} vipToast={vipToast} />

        {/* Persistent 6-Icon Promo Bar */}
        <PromoStrip player={player} onOpenModal={setActiveModal} />

        {gameMinimized && activeGame && (
          <button
            type="button"
            className="mx-3 my-1 shrink-0 rounded-xl border border-amber-300/70 bg-[#20365b] px-3 py-2 text-center text-xs font-bold text-white"
            onClick={() => setGameMinimized(false)}
          >
            {gameRoundActive ? 'Round in progress' : 'Round completed'} · Resume{' '}
            {activeGame.id === 'dragon-tiger'
              ? 'Dragon Tiger'
              : activeGame.id === 'snakes-ladders'
              ? 'Snakes & Ladders'
              : 'Ludo'}
          </button>
        )}

        {/* Dynamic Center Lobby Grid (LUDO / MULTIPAYER / COMPETITION / SLOTS / LOTTERY) */}
        <LobbyStage
          category={category}
          onSelectGame={(game) => {
            if (DISABLED_GAME_IDS.has(game.id)) {
              setUnavailableGame(game);
              flashToast('Currently Not Available');
              return;
            }
            if (gameMinimized && activeGame) {
              const sameLudoRoom =
                (activeGame.id === 'ludo-2p' || activeGame.id === 'ludo-4p') &&
                (game.id === 'ludo-2p' || game.id === 'ludo-4p');
              if (game.id === activeGame.id || sameLudoRoom) {
                setGameMinimized(false);
                return;
              }
              if (gameRoundActive) {
                flashToast('Your round is still active. Resume it before joining another game.');
                return;
              }
            }
            setGameMinimized(false);
            setGameRoundActive(false);
            setActiveGame(game);
          }}
        />

        {/* Bottom Category Switcher (<<<< [Badge] >>>>) + Docked Lucky Spin Shortcut */}
        <CategorySwitcher
          category={category}
          onChangeCategory={handleCategoryChange}
          onOpenLuckySpin={(!activeGame || (gameMinimized && !gameRoundActive)) && !activeModal ? () => setActiveModal('lucky_spin') : undefined}
          hasFreeLuckySpin={hasFreeLuckySpin}
        />

        {/* Persistent Bottom Nav Bar with Protruding Refer & Earn */}
        <BottomNav unreadMailCount={unreadMailCount} onOpenModal={setActiveModal} />

        {temporary && <span role="alert" className="fixed top-2 left-1/2 -translate-x-1/2 z-[130] rounded-lg bg-black/90 text-white p-2 text-xs">Guest progress can’t be saved on this device.</span>}
        {saving && <span role="status" className="fixed top-2 left-1/2 -translate-x-1/2 z-[130] rounded-full bg-black/80 text-white px-3 py-1 text-xs">Saving…</span>}
        {/* Floating Feedback Toast */}
        <PresenceOverlay
          show={Boolean(toastMsg)}
          contentKey={toastMsg}
          enterClass="anim-toast-enter"
          exitClass="anim-toast-exit"
          exitMs={150}
          className="pointer-events-none fixed bottom-24 inset-x-0 z-[100] flex justify-center px-3"
        >
          <div className="px-4 py-2 rounded-full bg-black/90 border border-amber-300/75 text-xs font-extrabold text-amber-200 shadow-xl text-center max-w-[92vw] leading-snug">
            {toastMsg}
          </div>
        </PresenceOverlay>
      </div>

      {/* Smooth Page Transition Layer for Full-Screen Game Rooms */}
      <PresenceOverlay
        show={Boolean(activeGame)}
        contentKey={activeGame?.id}
        enterClass="anim-game-enter"
        exitClass="anim-game-exit"
        exitMs={180}
        className={`fixed inset-0 z-[70] ${gameMinimized ? 'hidden' : ''}`}
      >
        {activeGame && (
          <>
            {activeGame.id === 'dragon-tiger' && (
              <DragonVsTigerRoom
                player={player}
                isVisible={!gameMinimized}
                onMinimize={minimizeCommittedGame}
                onRoundStart={openJoinedRound}
                onRoundActiveChange={setGameRoundActive}
                onExit={closeCommittedGame}
                onAdjustBalance={handleAdjustBalance}
                onOpenLobbyModal={setActiveModal}
                onTigerKingUpdate={saveTigerKingEntry}
                onToggleSound={() =>
                  setPlayer((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }))
                }
              />
            )}

            {activeGame.id === 'cricket-battle' && (
              <CricketBattleRoom
                player={player}
                onExit={() => setActiveGame(null)}
                onAdjustBalance={handleAdjustBalance}
                onOpenLobbyModal={setActiveModal}
                onToggleSound={() =>
                  setPlayer((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }))
                }
              />
            )}

            {activeGame.id === 'crash' && (
              <CrashRoom
                player={player}
                onExit={() => setActiveGame(null)}
                onAdjustBalance={handleAdjustBalance}
                onOpenLobbyModal={setActiveModal}
                onToggleSound={() =>
                  setPlayer((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }))
                }
              />
            )}

            {activeGame.id === 'car-roulette' && (
              <CarRouletteRoom
                player={player}
                onExit={() => setActiveGame(null)}
                onAdjustBalance={handleAdjustBalance}
                onOpenLobbyModal={setActiveModal}
                onToggleSound={() =>
                  setPlayer((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }))
                }
              />
            )}

            {activeGame.id === 'zoo-roulette' && (
              <ZooRouletteRoom
                player={player}
                onExit={() => setActiveGame(null)}
                onAdjustBalance={handleAdjustBalance}
                onOpenLobbyModal={setActiveModal}
                onToggleSound={() =>
                  setPlayer((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }))
                }
              />
            )}

            {activeGame.id === 'andar-bahar' && (
              <AndarBaharRoom
                player={player}
                onExit={() => setActiveGame(null)}
                onAdjustBalance={handleAdjustBalance}
                onOpenLobbyModal={setActiveModal}
                onToggleSound={() =>
                  setPlayer((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }))
                }
              />
            )}

            {activeGame.id === 'red-vs-black' && (
              <RedVsBlackRoom
                player={player}
                onExit={() => setActiveGame(null)}
                onAdjustBalance={handleAdjustBalance}
                onOpenLobbyModal={setActiveModal}
                onToggleSound={() =>
                  setPlayer((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }))
                }
              />
            )}

            {activeGame.id === 'ganesha-gold' && (
              <GaneshaGoldRoom
                player={player}
                onExit={() => setActiveGame(null)}
                onAdjustBalance={handleAdjustBalance}
                onOpenLobbyModal={setActiveModal}
                onToggleSound={() =>
                  setPlayer((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }))
                }
              />
            )}

            {activeGame.id === 'mine-sweeper' && (
              <MineSweeperRoom
                player={player}
                onExit={() => setActiveGame(null)}
                onAdjustBalance={handleAdjustBalance}
                onOpenLobbyModal={setActiveModal}
                onToggleSound={() =>
                  setPlayer((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }))
                }
              />
            )}

            {activeGame.id === 'teenpatti' && (
              <TeenPattiRoom
                player={player}
                onExit={() => setActiveGame(null)}
                onAdjustBalance={handleAdjustBalance}
                onOpenLobbyModal={setActiveModal}
                onToggleSound={() =>
                  setPlayer((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }))
                }
              />
            )}

            {(activeGame.id === 'ludo-2p' ||
              activeGame.id === 'ludo-4p') && (
              <LudoNinjaRoom
                player={player}
                initialMode={activeGame.id}
                isVisible={!gameMinimized}
                onMinimize={minimizeCommittedGame}
                onRoundStart={openJoinedRound}
                onRoundActiveChange={setGameRoundActive}
                onExit={closeCommittedGame}
                onAdjustBalance={handleAdjustBalance}
                onRecordMatchOutcome={handleRecordMatchOutcome}
                onOpenLobbyModal={setActiveModal}
                onToggleSound={() =>
                  setPlayer((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }))
                }
              />
            )}

            {activeGame.id === 'ludo-2v2' && (
              <OnlineLudo
                mode="1v1"
                balance={player.balance}
                avatarUrl={player.avatarUrl}
                soundEnabled={player.soundEnabled}
                onToggleSound={() =>
                  setPlayer((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }))
                }
                playerStats={{
                  total: player.totalMatches || 0,
                  win: player.totalWins || 0,
                  lose: player.totalLosses || 0,
                }}
                onRecordMatchOutcome={handleRecordMatchOutcome}
                onOpenAddCash={() => setActiveModal('add_cash')}
                onAdjustBalance={handleAdjustBalance}
                onClose={closeCommittedGame}
              />
            )}

            {activeGame.id === 'snakes-ladders' && (
              <SnakesLaddersRoom
                player={player}
                isVisible={!gameMinimized}
                onMinimize={minimizeCommittedGame}
                onRoundStart={openJoinedRound}
                onRoundActiveChange={setGameRoundActive}
                onExit={closeCommittedGame}
                onAdjustBalance={handleAdjustBalance}
                onRecordMatchOutcome={handleRecordMatchOutcome}
                onOpenLobbyModal={setActiveModal}
                onToggleSound={() =>
                  setPlayer((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }))
                }
              />
            )}

            {![
              'dragon-tiger',
              'cricket-battle',
              'crash',
              'car-roulette',
              'zoo-roulette',
              'andar-bahar',
              'red-vs-black',
              'ganesha-gold',
              'mine-sweeper',
              'teenpatti',
              'ludo-2p',
              'ludo-4p',
              'ludo-2v2',
              'snakes-ladders',
            ].includes(activeGame.id) && (
              <MiniGameModal
                game={activeGame}
                balance={player.balance}
                onClose={() => setActiveGame(null)}
                onAdjustBalance={handleAdjustBalance}
                onOpenAddCash={() => setActiveModal('add_cash')}
              />
            )}
          </>
        )}
      </PresenceOverlay>

      {/* Smooth Page Transition Layer for Modals & Full-Screen Pages (above game rooms) */}
      <PresenceOverlay
        show={Boolean(activeModal)}
        contentKey={activeModal}
        enterClass="anim-modal-enter"
        exitClass="anim-modal-exit"
        exitMs={170}
        className="fixed inset-0 z-[85]"
      >
        {activeModal && (
          <>
            {activeModal === 'bonus_pot' && (
              <BonusPotModal
                player={player}
                onClose={() => setActiveModal(null)}
                onCollectGullak={handleCollectGullak}
              />
            )}

            {activeModal === 'vip' && (
              <VipModal
                player={player}
                onClose={() => setActiveModal(null)}
                onOpenAddCash={() => setActiveModal('add_cash')}
                onClaimVipDay={handleClaimVipDay}
                onClaimCashback={handleClaimVipCashback}
              />
            )}

            {activeModal === 'daily_bonus' && (
              <DailyBonusCardModal
                player={player}
                onClose={() => setActiveModal(null)}
                onBuyCard={handleBuyDailyCard}
                onBuyAllCards={handleBuyAllDailyCards}
                onClaimDailyCard={handleClaimDailyCard}
              />
            )}

            {activeModal === 'free_gift' && (
              <FreeGiftPackModal
                player={player}
                onClose={() => setActiveModal(null)}
                referralCode={referral.code}
                referralsCount={Object.keys(referral.claims).length}
                onBuyPack={handleBuyGiftPack}
              />
            )}

            {activeModal === 'scratch_card' && (
              <ScratchCardModal
                player={player}
                onClose={() => setActiveModal(null)}
                onScratchComplete={handleScratchComplete}
              />
            )}

            {activeModal === 'refer' && (
              <ReferEarnPage
                player={player}
                onClose={() => setActiveModal(null)}
                onOpenModal={setActiveModal}
                code={referral.code}
                claims={referral.claims}
                error={referral.error}
                guest={guest}
                onRetry={referral.retry}
              />
            )}

            {activeModal === 'add_cash' && (
              <AddCashModal
                player={player}
                onClose={() => setActiveModal(null)}
                onOpenModal={setActiveModal}
              />
            )}

            {activeModal === 'withdraw' && (
              <WithdrawKycModal
                player={player}
                onClose={() => setActiveModal(null)}
                onWithdraw={handleWithdraw}
              />
            )}

            {(activeModal === 'ranking' || activeModal === 'tiger_king') && (
              <EventRankingModal
                variant={activeModal}
                player={player}
                playerTotalBet={player.luckySpinWagerTotal || 0}
                tigerKingEntries={tigerKingEntries}
                onClose={() => setActiveModal(null)}
              />
            )}

            {activeModal === 'gift_code' && (
              <GiftCodeModal
                redeemedCodes={eventState.redeemedCodes}
                onRedeemCode={(code, reward) => {
                  setEventState((prev) => ({
                    ...prev,
                    redeemedCodes: [...prev.redeemedCodes, code],
                  }));
                  setPlayer((prev) => ({
                    ...prev,
                    balance: Number((prev.balance + reward).toFixed(2)),
                    transactions: addTx(prev, 'bonus', `Gift Code (${code})`, reward),
                  }));
                  flashToast(`Gift Code ${code} redeemed: +₹${reward}!`);
                }}
                onClose={() => setActiveModal(null)}
              />
            )}

            {activeModal === 'free_cash' && (
              <FreeCashModal
                invitesCount={eventState.freeCashInvites}
                claimed={eventState.freeCashClaimed}
                onShareInvite={() => {
                  setEventState((prev) => ({
                    ...prev,
                    freeCashInvites: Math.min(2, prev.freeCashInvites + 1),
                  }));
                }}
                onClaimReward={() => {
                  if (eventState.freeCashClaimed) return;
                  setEventState((prev) => ({ ...prev, freeCashClaimed: true }));
                  setPlayer((prev) => ({
                    ...prev,
                    balance: Number((prev.balance + 200).toFixed(2)),
                    transactions: addTx(prev, 'bonus', 'FREE CASH ₹200 Reward', 200),
                  }));
                  flashToast('₹200.00 FREE CASH credited to your wallet!');
                }}
                onOpenBindPhone={() => setActiveModal('withdraw')}
                onClose={() => setActiveModal(null)}
              />
            )}

            {activeModal === 'lucky_spin' && (
              <LuckySpinPage
                player={player}
                onClose={() => setActiveModal(null)}
                onOpenSupport={() => setActiveModal('support')}
                onOpenAddCash={() => setActiveModal('add_cash')}
                onAdjustBalance={handleAdjustBalance}
              />
            )}

            {(activeModal === 'profile' || activeModal === 'settings') && (
              <MyProfilePage
                player={player}
                boundPhone={player.boundPhone || null}
                language={player.language || 'EN'}
                avatarUrl={player.avatarUrl || '/assets/sprites/avatar.png'}
                onClose={() => setActiveModal(null)}
                onOpenSupport={() => setActiveModal('support')}
                onOpenVip={() => setActiveModal('vip')}
                onToggleSound={() =>
                  setPlayer((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }))
                }
                onUpdateName={(name) => {
                  setPlayer((prev) => ({ ...prev, playerName: name }));
                }}
                onChangeLanguage={(lang) => {
                  setPlayer((prev) => ({ ...prev, language: lang }));
                }}
                onChangeAvatar={(avatar) => {
                  setPlayer((prev) => ({ ...prev, avatarUrl: avatar }));
                }}
                onLogout={() => guest ? changeGuest(false) : void logout()}
                onToast={flashToast}
              />
            )}

            {activeModal === 'studio' && (
              <StudioModal
                unreadMailCount={unreadMailCount}
                onClose={() => setActiveModal(null)}
                onOpenMail={() => setActiveModal('mail')}
                onToast={flashToast}
              />
            )}

            {![
              'bonus_pot',
              'vip',
              'daily_bonus',
              'free_gift',
              'scratch_card',
              'lucky_spin',
              'ranking',
              'tiger_king',
              'gift_code',
              'free_cash',
              'refer',
              'add_cash',
              'withdraw',
              'profile',
              'settings',
              'studio',
            ].includes(activeModal) && (
              <UtilityModals
                modal={activeModal}
                player={player}
                onClose={() => setActiveModal(null)}
                onWithdraw={handleWithdraw}
                onClaimMail={(mailId) => {
                  const target = player.mails.find((m) => m.id === mailId);
                  if (!target || target.claimed || !target.reward) return;
                  setPlayer((prev) => ({
                    ...prev,
                    balance: Number((prev.balance + (target.reward || 0)).toFixed(2)),
                    mails: prev.mails.map((m) =>
                      m.id === mailId ? { ...m, read: true, claimed: true } : m
                    ),
                    transactions: addTx(prev, 'bonus', `Mail Reward: ${target.title}`, target.reward!),
                  }));
                  flashToast(`Claimed ₹${target.reward.toFixed(2)} mail reward!`);
                }}
                onMarkMailRead={(mailId) => {
                  setPlayer((prev) => ({
                    ...prev,
                    mails: prev.mails.map((m) => (m.id === mailId ? { ...m, read: true } : m)),
                  }));
                }}
                onToggleSound={() => {
                  setPlayer((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }));
                }}
                onUpdateName={(name) => {
                  setPlayer((prev) => ({ ...prev, playerName: name }));
                }}
                onOpenModal={setActiveModal}
              />
            )}
          </>
        )}
      </PresenceOverlay>

      {/* Disabled Game Alert Popup with Smooth Transition */}
      <PresenceOverlay
        show={Boolean(unavailableGame)}
        contentKey={unavailableGame?.id}
        enterClass="anim-modal-enter"
        exitClass="anim-modal-exit"
        exitMs={170}
        className="fixed inset-0 z-[95]"
      >
        {unavailableGame && (
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="unavailable-title"
            className="fixed inset-0 flex items-center justify-center bg-black/80 p-4"
            onClick={() => setUnavailableGame(null)}
          >
            <div
              className="w-full max-w-[310px] rounded-2xl border-2 border-[#e5b34b] bg-gradient-to-b from-[#115e42] via-[#0b422f] to-[#06261b] p-5 text-center shadow-[0_20px_44px_rgba(0,0,0,0.85)] select-none"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="mx-auto mb-2.5 w-11 h-11 rounded-full bg-amber-500/20 border border-amber-300/60 flex items-center justify-center text-amber-300 text-xl font-black">
                !
              </div>
              <h2
                id="unavailable-title"
                className="font-arcade text-[20px] tracking-wide text-[#ffe87a] mb-1"
              >
                Currently Not Available
              </h2>
              <p className="text-xs font-semibold text-emerald-100/90 leading-relaxed mb-4">
                {unavailableGame.title} is currently not available. Please try another game from the
                lobby.
              </p>
              <button
                type="button"
                onClick={() => {
                  soundFX.playClick();
                  setUnavailableGame(null);
                }}
                className="btn-gold-pill-3d w-full py-2.5 rounded-xl text-sm font-black text-amber-950 active:scale-95 transition cursor-pointer"
              >
                OK
              </button>
            </div>
          </div>
        )}
      </PresenceOverlay>
    </div>
  );
}

