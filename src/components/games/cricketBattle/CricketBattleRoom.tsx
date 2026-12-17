import { boardPhoto } from '../shared/boardPhoto';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { List, MessageCircle, TrendingUp, Users, X } from 'lucide-react';
import { ModalType, PlayerState } from '../../../types/app';
import { soundFX } from '../../../utils/sound';
import {
  BetChipsModal,
  DvtMenuModal,
  EmoteDrawer,
  Lucky3PattiModal,
  PlayerInfoModal,
  PlayersListModal,
} from '../dragonTiger/DvtSubModals';
import {
  CasinoChip,
  OnlinePlayerEntry,
  TableSeat,
  createInitialOnlinePlayers,
  createInitialSeatsFrom,
  createReplacementOnlinePlayer,
  createReplacementSeat,
  pickCrowdChip,
  pickSeatChip,
} from '../dragonTiger/dvtData';
import {
  BOARD_TRACK_24,
  CRICKET_SEATS,
  CRICKET_TEAMS,
  CRICKET_TEAM_MAP,
  CricketTeamId,
  INITIAL_CRICKET_HISTORY,
  pickWeightedSlotIndex,
} from './cricketData';
import { ChipFlightOverlay, useChipFlightController } from '../shared/ChipFlightLayer';
import { runRafStepSequence } from '../shared/rafUtils';

type CricketPhase = 'betting' | 'spinning' | 'result';

interface CricketBattleRoomProps {
  player: PlayerState;
  onExit: () => void;
  onAdjustBalance: (delta: number, label: string, wagered: number) => void;
  onOpenLobbyModal: (modal: ModalType) => void;
  onToggleSound: () => void;
}

const EMPTY_TEAM_NUMS = (): Record<CricketTeamId, number> => ({
  mi: 0,
  dc: 0,
  lsg: 0,
  rcb: 0,
  srh: 0,
  pbks: 0,
  kkr: 0,
  csk: 0,
});

function createInitialPools(): Record<CricketTeamId, number> {
  return {
    mi: 133,
    dc: 176,
    lsg: 220,
    rcb: 485,
    srh: 320,
    pbks: 426,
    kkr: 1480,
    csk: 2456,
  };
}

const CricketTrendModal: React.FC<{
  history: CricketTeamId[];
  onClose: () => void;
}> = ({ history, onClose }) => {
  const total = Math.max(1, history.length);
  return (
    <div className="fixed inset-0 z-[70] bg-black/75 flex items-center justify-center p-3">
      <div className="w-full max-w-[385px] rounded-2xl bg-[#181d30] border-2 border-[#47537a] shadow-2xl overflow-hidden">
        <div className="relative bg-[#111524] py-3 px-4 border-b border-white/10 text-center">
          <h3 className="text-[19px] font-black text-white tracking-wide">Cricket Trend</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close trend"
            className="absolute right-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full border-2 border-white/80 text-white flex items-center justify-center active:scale-90 transition cursor-pointer"
          >
            <X className="w-4 h-4 stroke-[3]" />
          </button>
        </div>

        <div className="p-3 space-y-3">
          {/* Team Win Frequency Stats */}
          <div className="grid grid-cols-4 gap-2">
            {CRICKET_TEAMS.map((team) => {
              const count = history.filter((h) => h === team.id).length;
              const pct = Math.round((count / total) * 100);
              return (
                <div
                  key={team.id}
                  className="rounded-xl bg-[#222942] border border-white/10 p-1.5 flex flex-col items-center text-center"
                >
                  <img
                    src={team.logo}
                    alt={team.shortName}
                    referrerPolicy="no-referrer"
                    className="w-8 h-8 object-contain"
                  />
                  <span className="text-[10px] font-black text-amber-300 leading-tight mt-0.5">
                    x{team.multiplier}
                  </span>
                  <span className="text-[10px] font-bold text-slate-300 tabular-nums">
                    {count} ({pct}%)
                  </span>
                </div>
              );
            })}
          </div>

          {/* Recent 24-Round Road Grid */}
          <div className="rounded-xl bg-[#111626] border border-white/10 p-2.5">
            <div className="text-[11px] font-extrabold text-amber-200 mb-2 text-center">
              Last {history.length} Rounds Road
            </div>
            <div className="grid grid-cols-6 gap-1.5">
              {history.slice(-24).map((tid, idx, arr) => {
                const team = CRICKET_TEAM_MAP[tid];
                const isLatest = idx === arr.length - 1;
                return (
                  <div
                    key={idx}
                    className={`relative rounded-lg bg-[#107c67]/70 border ${
                      isLatest ? 'border-amber-300 ring-1 ring-amber-300' : 'border-emerald-300/25'
                    } p-1 flex items-center justify-center`}
                  >
                    {isLatest && (
                      <span className="absolute -top-2 right-0 px-1 rounded bg-red-600 text-[7px] font-black text-amber-200 leading-tight">
                        NEW
                      </span>
                    )}
                    <img
                      src={team.logo}
                      alt={team.shortName}
                      referrerPolicy="no-referrer"
                      className="w-7 h-7 object-contain"
                    />
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export const CricketBattleRoom: React.FC<CricketBattleRoomProps> = ({
  player,
  onExit,
  onAdjustBalance,
  onOpenLobbyModal,
  onToggleSound,
}) => {
  const [phase, setPhase] = useState<CricketPhase>('betting');
  const [timer, setTimer] = useState<number>(12);
  const [period, setPeriod] = useState<number>(202612092359);
  const [history, setHistory] = useState<CricketTeamId[]>(INITIAL_CRICKET_HISTORY);

  // Roulette wheel state (0..23 clockwise)
  const [activeSlot, setActiveSlot] = useState<number>(2);
  const [trailSlots, setTrailSlots] = useState<number[]>([2]);
  const [winnerTeam, setWinnerTeam] = useState<CricketTeamId | null>(null);
  const [showVictoryPopup, setShowVictoryPopup] = useState<boolean>(false);

  // Betting state
  const [chipSlots, setChipSlots] = useState<number[]>([1, 5, 10, 20]);
  const [selectedChip, setSelectedChip] = useState<number>(1);
  const [myBets, setMyBets] = useState<Record<CricketTeamId, number>>(EMPTY_TEAM_NUMS);
  const [lastRoundBets, setLastRoundBets] = useState<Record<CricketTeamId, number>>(
    EMPTY_TEAM_NUMS
  );
  const [tablePools, setTablePools] = useState<Record<CricketTeamId, number>>(createInitialPools);

  // Banners, emotes & modals
  const [drawingNotice, setDrawingNotice] = useState<string | null>(null);
  const [roomToast, setRoomToast] = useState<string | null>(null);
  const [activeEmote, setActiveEmote] = useState<string | null>(null);
  const [subModal, setSubModal] = useState<
    null | 'trend' | 'chips' | 'emote' | 'jackpot' | 'players' | 'menu'
  >(null);
  const [selectedPlayerInfo, setSelectedPlayerInfo] = useState<{
    id: string;
    name: string;
    region: string;
    vip: number;
    balance: number;
    sprite: string;
    ringClass: string;
    badgeBg: string;
  } | null>(null);
  const [seats, setSeats] = useState<TableSeat[]>(() => createInitialSeatsFrom(CRICKET_SEATS));
  const [onlinePlayers, setOnlinePlayers] = useState<OnlinePlayerEntry[]>(() =>
    createInitialOnlinePlayers()
  );
  const [seatWinFloats, setSeatWinFloats] = useState<Record<string, number>>({});
  const [otherWinFloat, setOtherWinFloat] = useState<number | null>(null);
  const [otherThrowPulse, setOtherThrowPulse] = useState<boolean>(false);
  const [justJoinedSeats, setJustJoinedSeats] = useState<Record<string, boolean>>({});

  const [magicFx, setMagicFx] = useState<{ icon: string; seatId: string; text: string } | null>(
    null
  );
  const [balancePulse, setBalancePulse] = useState<boolean>(false);
  const [winFloatAmt, setWinFloatAmt] = useState<number | null>(null);

  // Stable refs for timers
  const myBetsRef = useRef(myBets);
  myBetsRef.current = myBets;
  const activeSlotRef = useRef(activeSlot);
  activeSlotRef.current = activeSlot;
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const timerRef = useRef(timer);
  timerRef.current = timer;
  const seatsRef = useRef<TableSeat[]>(seats);
  const onlinePlayersRef = useRef<OnlinePlayerEntry[]>(onlinePlayers);
  const seatBetsRef = useRef<Record<string, Record<CricketTeamId, number>>>({});
  const seatTotalWonRef = useRef<Record<string, number>>({});
  const chipFlight = useChipFlightController();
  const onlinePlayersBtnRef = useRef<HTMLButtonElement | null>(null);
  const playerCardRef = useRef<HTMLDivElement | null>(null);
  const avatarRef = useRef<HTMLDivElement | null>(null);
  const stadiumCenterRef = useRef<HTMLDivElement | null>(null);
  const seatRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const zoneRefs = useRef<Record<CricketTeamId, HTMLButtonElement | null>>({
    mi: null,
    dc: null,
    lsg: null,
    rcb: null,
    srh: null,
    pbks: null,
    kkr: null,
    csk: null,
  });
  const onAdjustRef = useRef(onAdjustBalance);
  onAdjustRef.current = onAdjustBalance;
  const spinTimeoutRef = useRef<number | null>(null);
  const cancelSpinRef = useRef<(() => void) | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    const rafId = requestAnimationFrame(() => {
      if (!mountedRef.current) return;
      const teams: CricketTeamId[] = ['mi', 'dc', 'lsg', 'rcb', 'srh', 'pbks', 'kkr', 'csk'];
      const vals = [1, 5, 10, 20, 50, 100];
      teams.forEach((teamId, idx) => {
        chipFlight.throwChip({
          fromEl: onlinePlayersBtnRef.current,
          fromFallback: { x: 0.78, y: 0.85 },
          toEl: zoneRefs.current[teamId],
          value: vals[idx % vals.length],
          size: 19,
          scatter: 0.25,
          duration: 240,
          delay: idx * 35,
          zoneKey: teamId,
          maxZoneChips: 12,
          owner: 'online',
        });
      });
    });
    return () => {
      mountedRef.current = false;
      cancelAnimationFrame(rafId);
      cancelSpinRef.current?.();
      cancelSpinRef.current = null;
      if (spinTimeoutRef.current) window.clearTimeout(spinTimeoutRef.current);
      chipFlight.clearAll();
    };
  }, [chipFlight]);

  const flashToast = useCallback((msg: string) => {
    setRoomToast(msg);
    setTimeout(() => {
      setRoomToast((c) => (c === msg ? null : c));
    }, 2500);
  }, []);

  const flashDrawingNotice = useCallback((msg: string) => {
    setDrawingNotice(msg);
    setTimeout(() => {
      setDrawingNotice((c) => (c === msg ? null : c));
    }, 2000);
  }, []);

  // All 6 Seated Players + Online Players (2000-5000 balance) continuously betting every round
  useEffect(() => {
    if (phase !== 'betting') return;
    const weightedTeams: CricketTeamId[] = [
      'csk', 'csk', 'csk', 'csk', 'kkr', 'kkr', 'kkr',
      'pbks', 'pbks', 'srh', 'srh', 'rcb', 'lsg', 'dc', 'mi',
    ];

    const iv = window.setInterval(() => {
      if (phaseRef.current !== 'betting' || timerRef.current <= 1) return;

      const deltaPools = EMPTY_TEAM_NUMS();
      let seatsChanged = false;
      let onlineChanged = false;
      let otherThrew = false;

      const activeSeats = seatsRef.current.filter((s) => s.balance >= 1);
      const activeOnline = onlinePlayersRef.current.filter((p) => p.balance >= 1);
      const sumBets = (rec?: Record<CricketTeamId, number>) =>
        rec ? Object.values(rec).reduce((a, b) => a + b, 0) : 0;

      for (let k = 0; k < 3; k += 1) {
        const unbetSeats = activeSeats.filter((s) => sumBets(seatBetsRef.current[s.id]) === 0);
        const unbetOnline = activeOnline.filter((p) => sumBets(seatBetsRef.current[p.id]) === 0);

        let targetType: 'seat' | 'online' | 'crowd' = 'crowd';
        if (unbetSeats.length > 0 && (unbetOnline.length === 0 || k % 2 === 0)) {
          targetType = 'seat';
        } else if (unbetOnline.length > 0) {
          targetType = 'online';
        } else if (activeSeats.length > 0 && (activeOnline.length === 0 || Math.random() < 0.55)) {
          targetType = 'seat';
        } else if (activeOnline.length > 0) {
          targetType = 'online';
        }

        const teamId = weightedTeams[Math.floor(Math.random() * weightedTeams.length)];

        if (targetType === 'seat') {
          const seat =
            unbetSeats.length > 0
              ? unbetSeats[Math.floor(Math.random() * unbetSeats.length)]
              : activeSeats[Math.floor(Math.random() * activeSeats.length)];
          if (seat && seat.balance >= 1) {
            const val = pickSeatChip(seat.balance);
            if (val > 0) {
              seat.balance = Math.max(0, seat.balance - val);
              seatsChanged = true;
              if (!seatBetsRef.current[seat.id]) {
                seatBetsRef.current[seat.id] = EMPTY_TEAM_NUMS();
              }
              seatBetsRef.current[seat.id][teamId] += val;
              deltaPools[teamId] += val;
              const idx = seatsRef.current.findIndex((s) => s.id === seat.id);
              chipFlight.throwChip({
                fromEl: seatRefs.current[seat.id],
                fromFallback: { x: seat.side === 'left' ? 0.08 : 0.92, y: 0.34 },
                toEl: zoneRefs.current[teamId],
                value: val,
                size: 19,
                scatter: 0.24,
                delay: k * 65,
                zoneKey: teamId,
                maxZoneChips: 12,
                owner: 'seat',
                seatIndex: idx,
                reactOnThrow: true,
              });
              continue;
            }
          }
        }

        if (targetType === 'online') {
          const op =
            unbetOnline.length > 0
              ? unbetOnline[Math.floor(Math.random() * unbetOnline.length)]
              : activeOnline[Math.floor(Math.random() * activeOnline.length)];
          if (op && op.balance >= 1) {
            const val = pickSeatChip(op.balance);
            if (val > 0) {
              op.balance = Math.max(0, op.balance - val);
              onlineChanged = true;
              otherThrew = true;
              if (!seatBetsRef.current[op.id]) {
                seatBetsRef.current[op.id] = EMPTY_TEAM_NUMS();
              }
              seatBetsRef.current[op.id][teamId] += val;
              deltaPools[teamId] += val;
              chipFlight.throwChip({
                fromEl: onlinePlayersBtnRef.current,
                fromFallback: { x: 0.78, y: 0.85 },
                toEl: zoneRefs.current[teamId],
                value: val,
                size: 19,
                scatter: 0.24,
                delay: k * 65,
                zoneKey: teamId,
                maxZoneChips: 12,
                owner: 'online',
              });
              continue;
            }
          }
        }

        const val = pickCrowdChip(CRICKET_TEAM_MAP[teamId].multiplier >= 15);
        otherThrew = true;
        if (!seatBetsRef.current.other) {
          seatBetsRef.current.other = EMPTY_TEAM_NUMS();
        }
        seatBetsRef.current.other[teamId] += val;
        deltaPools[teamId] += val;
        chipFlight.throwChip({
          fromEl: onlinePlayersBtnRef.current,
          fromFallback: { x: 0.78, y: 0.85 },
          toEl: zoneRefs.current[teamId],
          value: val,
          size: 19,
          scatter: 0.24,
          delay: k * 65,
          zoneKey: teamId,
          maxZoneChips: 12,
          owner: 'online',
        });
      }

      if (seatsChanged) {
        setSeats(seatsRef.current.map((s) => ({ ...s })));
      }
      if (onlineChanged) {
        setOnlinePlayers(onlinePlayersRef.current.map((p) => ({ ...p })));
      }
      if (otherThrew) {
        setOtherThrowPulse(true);
        window.setTimeout(() => {
          if (mountedRef.current) setOtherThrowPulse(false);
        }, 250);
      }

      setTablePools((prev) => ({
        mi: prev.mi + deltaPools.mi,
        dc: prev.dc + deltaPools.dc,
        lsg: prev.lsg + deltaPools.lsg,
        rcb: prev.rcb + deltaPools.rcb,
        srh: prev.srh + deltaPools.srh,
        pbks: prev.pbks + deltaPools.pbks,
        kkr: prev.kkr + deltaPools.kkr,
        csk: prev.csk + deltaPools.csk,
      }));
    }, 520);

    return () => window.clearInterval(iv);
  }, [phase, chipFlight]);

  // Smooth decelerating 24-slot perimeter spin routine
  const runRouletteSpin = useCallback(() => {
    const targetSlot = pickWeightedSlotIndex();
    const startSlot = activeSlotRef.current;
    const distanceToTarget = (targetSlot - startSlot + 24) % 24;
    // 2 full laps (48) + exact offset to target slot
    const totalSteps = 48 + (distanceToTarget === 0 ? 24 : distanceToTarget);
    let current = startSlot;

    cancelSpinRef.current?.();
    cancelSpinRef.current = runRafStepSequence(
      totalSteps,
      (stepIdx) => {
        if (stepIdx === 0) return 80;
        const remaining = totalSteps - stepIdx;
        let delay = 52;
        if (remaining <= 16) delay = 70 + (16 - remaining) * 14;
        if (remaining <= 6) delay = 195 + (6 - remaining) * 34;
        return delay;
      },
      (stepIdx) => {
        if (!mountedRef.current) return;
        current = (current + 1) % 24;
        setActiveSlot(current);
        setTrailSlots([
          current,
          (current + 23) % 24,
          (current + 22) % 24,
          (current + 21) % 24,
        ]);

        const step = stepIdx + 1;
        if (step % 2 === 0 || step > totalSteps - 10) {
          soundFX.playClick();
        }
      },
      () => {
        if (!mountedRef.current) return;
        // Landed on exact winning slot!
        const winTeamId = BOARD_TRACK_24[targetSlot].teamId;
        const winTeam = CRICKET_TEAM_MAP[winTeamId];
        setTrailSlots([targetSlot]);
        setWinnerTeam(winTeamId);
        setPhase('result');
        setShowVictoryPopup(true);
        setHistory((h) => [...h.slice(-29), winTeamId]);

        // Settle all 6 seated players
        const nextSeatWins: Record<string, number> = {};
        const winningSeatIds: string[] = [];
        let anySeatWon = false;
        seatsRef.current.forEach((seat) => {
          const stake = seatBetsRef.current[seat.id]?.[winTeamId] ?? 0;
          if (stake > 0) {
            const winPay = stake * winTeam.multiplier;
            seat.balance += winPay;
            seatTotalWonRef.current[seat.id] = (seatTotalWonRef.current[seat.id] ?? 0) + winPay;
            nextSeatWins[seat.id] = winPay;
            winningSeatIds.push(seat.id);
            anySeatWon = true;
          }
        });
        if (anySeatWon) {
          setSeats(seatsRef.current.map((s) => ({ ...s })));
        }
        setSeatWinFloats(nextSeatWins);

        // Settle online players + crowd
        let totalOnlineWin = 0;
        onlinePlayersRef.current.forEach((op) => {
          const stake = seatBetsRef.current[op.id]?.[winTeamId] ?? 0;
          if (stake > 0) {
            const winPay = stake * winTeam.multiplier;
            op.balance += winPay;
            op.totalWon = (op.totalWon ?? 0) + winPay;
            op.lastWin = winPay;
            totalOnlineWin += winPay;
          } else {
            op.lastWin = 0;
          }
        });
        setOnlinePlayers(onlinePlayersRef.current.map((p) => ({ ...p })));

        const crowdStake = seatBetsRef.current.other?.[winTeamId] ?? 0;
        const totalOtherWin = totalOnlineWin + crowdStake * winTeam.multiplier;
        if (totalOtherWin > 0) {
          setOtherWinFloat(totalOtherWin);
        }

        // Settle player bets
        const bets = myBetsRef.current;
        const totalStaked = Object.values(bets).reduce((a, b) => a + b, 0);
        const winBet = bets[winTeamId] || 0;
        const playerPayout = winBet > 0 ? winBet * winTeam.multiplier : 0;
        if (totalStaked > 0) {
          setLastRoundBets({ ...bets });
          setBalancePulse(true);
          window.setTimeout(() => {
            if (mountedRef.current) setBalancePulse(false);
          }, 600);
        }
        if (playerPayout > 0) {
          soundFX.playWin();
          onAdjustRef.current(
            playerPayout,
            `Cricket Battle (${winTeam.shortName} x${winTeam.multiplier})`,
            0
          );
          setWinFloatAmt(playerPayout);
          window.setTimeout(() => {
            if (mountedRef.current) setWinFloatAmt(null);
          }, 2550);
          flashToast(`YOU WON ₹${playerPayout.toFixed(2)} ON ${winTeam.shortName}!`);
        } else if (totalStaked > 0) {
          soundFX.playLoss();
        }

        // Smooth GPU chip settlement sweeps
        chipFlight.sweepChips({
          excludeZoneKeys: [winTeamId],
          toEl: stadiumCenterRef.current,
          toFallback: { x: 0.5, y: 0.34 },
          duration: 420,
        });

        window.setTimeout(() => {
          if (!mountedRef.current) return;
          if (playerPayout > 0) {
            chipFlight.sweepChips({
              zoneKey: winTeamId,
              toEl: avatarRef.current,
              toFallback: { x: 0.5, y: 0.86 },
              duration: 480,
            });
            chipFlight.throwBurst(
              playerPayout,
              {
                fromEl: zoneRefs.current[winTeamId],
                toEl: avatarRef.current,
                toFallback: { x: 0.5, y: 0.86 },
                size: 21,
                persist: false,
                fadeOutOnLand: true,
                owner: 'self',
              },
              5,
              55
            );
          } else if (winningSeatIds.length > 0) {
            chipFlight.sweepChips({
              zoneKey: winTeamId,
              toEl: seatRefs.current[winningSeatIds[0]],
              duration: 460,
            });
          } else if (totalOtherWin > 0) {
            chipFlight.sweepChips({
              zoneKey: winTeamId,
              toEl: onlinePlayersBtnRef.current,
              duration: 460,
            });
          } else {
            chipFlight.sweepChips({
              zoneKey: winTeamId,
              toEl: stadiumCenterRef.current,
              duration: 420,
            });
          }

          winningSeatIds.slice(0, 3).forEach((sid, idx) => {
            chipFlight.throwChip({
              fromEl: zoneRefs.current[winTeamId],
              toEl: seatRefs.current[sid],
              value: 100,
              size: 19,
              delay: idx * 70,
              persist: false,
              fadeOutOnLand: true,
              owner: 'seat',
            });
          });
        }, 320);

        // Hold sunburst victory popup, then launch fresh round & replace busted players
        spinTimeoutRef.current = window.setTimeout(() => {
          if (!mountedRef.current) return;
          setShowVictoryPopup(false);
          setWinnerTeam(null);
          chipFlight.clearAll();
          setTablePools(EMPTY_TEAM_NUMS());
          setMyBets(EMPTY_TEAM_NUMS());
          seatBetsRef.current = {};
          setSeatWinFloats({});
          setOtherWinFloat(null);
          setWinFloatAmt(null);

          const activeNames = new Set([
            ...seatsRef.current.map((s) => s.name),
            ...onlinePlayersRef.current.map((p) => p.name),
          ]);
          const exitedNames: string[] = [];
          const joinedSeats: TableSeat[] = [];

          seatsRef.current = seatsRef.current.map((seat) => {
            if (seat.balance < 1) {
              exitedNames.push(seat.name);
              activeNames.delete(seat.name);
              seatTotalWonRef.current[seat.id] = 0;
              const replacement = createReplacementSeat(seat, activeNames);
              activeNames.add(replacement.name);
              joinedSeats.push(replacement);
              return replacement;
            }
            return seat;
          });

          const exitedOnline: string[] = [];
          const joinedOnline: OnlinePlayerEntry[] = [];
          onlinePlayersRef.current = onlinePlayersRef.current.map((op) => {
            if (op.balance < 1) {
              exitedOnline.push(op.name);
              activeNames.delete(op.name);
              const replacement = createReplacementOnlinePlayer(activeNames);
              activeNames.add(replacement.name);
              joinedOnline.push(replacement);
              return replacement;
            }
            return op;
          });

          if (joinedSeats.length > 0) {
            setSeats(seatsRef.current.map((s) => ({ ...s })));
            const joinedMap: Record<string, boolean> = {};
            joinedSeats.forEach((p) => {
              joinedMap[p.id] = true;
            });
            setJustJoinedSeats(joinedMap);
            window.setTimeout(() => {
              if (mountedRef.current) setJustJoinedSeats({});
            }, 2600);
            const newest = joinedSeats[0];
            flashToast(`${exitedNames[0]} exited · ${newest.fullName} joined (₹${newest.balance})`);
          }
          if (joinedOnline.length > 0) {
            setOnlinePlayers(onlinePlayersRef.current.map((p) => ({ ...p })));
            if (joinedSeats.length === 0) {
              const newestOp = joinedOnline[0];
              flashToast(`${exitedOnline[0]} exited · ${newestOp.name} joined (₹${newestOp.balance})`);
            }
          }

          setPeriod((p) => p + 1);
          setPhase('betting');
          setTimer(14);
        }, 3200);
      }
    );
  }, [flashToast, chipFlight]);

  // Countdown loop for Betting phase -> triggers Roulette Spin at 0
  useEffect(() => {
    if (phase !== 'betting') return;
    const iv = window.setInterval(() => {
      setTimer((prev) => {
        if (prev > 1) return prev - 1;
        setPhase('spinning');
        runRouletteSpin();
        return 0;
      });
    }, 1000);
    return () => window.clearInterval(iv);
  }, [phase, runRouletteSpin]);

  const placeTeamBet = (teamId: CricketTeamId) => {
    if (phase !== 'betting') {
      flashDrawingNotice('The game is drawing a lottery, waiting for the next round!');
      return;
    }
    if (player.balance < selectedChip) {
      soundFX.playLoss();
      flashToast('Insufficient balance! Tap Add Cash.');
      onOpenLobbyModal('add_cash');
      return;
    }

    soundFX.playClick();
    const team = CRICKET_TEAM_MAP[teamId];
    onAdjustBalance(-selectedChip, `Cricket Battle (${team.shortName})`, selectedChip);

    setMyBets((prev) => ({ ...prev, [teamId]: prev[teamId] + selectedChip }));
    setTablePools((prev) => ({ ...prev, [teamId]: prev[teamId] + selectedChip }));
    chipFlight.throwChip({
      fromEl: avatarRef.current,
      fromFallback: { x: 0.5, y: 0.86 },
      toEl: zoneRefs.current[teamId],
      value: selectedChip,
      size: 21,
      scatter: 0.24,
      zoneKey: teamId,
      maxZoneChips: 14,
      owner: 'self',
      reactOnThrow: true,
      reactEl: playerCardRef.current,
    });
  };

  const handleRebet = () => {
    if (phase !== 'betting') {
      flashDrawingNotice('The game is drawing a lottery, waiting for the next round!');
      return;
    }
    const needed = Object.values(lastRoundBets).reduce((a, b) => a + b, 0);
    if (needed <= 0) {
      flashToast('Place a bet first to use REBET.');
      return;
    }
    if (player.balance < needed) {
      soundFX.playLoss();
      flashToast('Not enough balance for REBET!');
      onOpenLobbyModal('add_cash');
      return;
    }

    soundFX.playCoin();
    onAdjustBalance(-needed, 'Cricket Battle Rebet', needed);
    setMyBets((prev) => {
      const next = { ...prev };
      (Object.keys(lastRoundBets) as CricketTeamId[]).forEach((k) => {
        next[k] += lastRoundBets[k];
      });
      return next;
    });
    setTablePools((prev) => {
      const next = { ...prev };
      (Object.keys(lastRoundBets) as CricketTeamId[]).forEach((k) => {
        next[k] += lastRoundBets[k];
      });
      return next;
    });

    (Object.keys(lastRoundBets) as CricketTeamId[]).forEach((k, zIdx) => {
      if (lastRoundBets[k] > 0) {
        chipFlight.throwBurst(
          lastRoundBets[k],
          {
            fromEl: avatarRef.current,
            fromFallback: { x: 0.5, y: 0.86 },
            toEl: zoneRefs.current[k],
            size: 21,
            scatter: 0.24,
            zoneKey: k,
            maxZoneChips: 14,
            owner: 'self',
            reactOnThrow: true,
            reactEl: playerCardRef.current,
          },
          3,
          55 + zIdx * 10
        );
      }
    });
    flashToast(`Rebet ₹${needed} placed!`);
  };

  const totalStaked = Object.values(myBets).reduce((a, b) => a + b, 0);
  const recent6 = history.slice(-6);
  const timerProgress = phase === 'betting' ? (timer / 14) * 100 : 100;
  const ringCircumference = 2 * Math.PI * 38;
  const ringOffset = ringCircumference * (1 - timerProgress / 100);

  return (
    <div className="fixed inset-0 z-40 bg-[#030b1f] flex items-center justify-center sm:py-3">
      <div className="relative w-full sm:max-w-[420px] h-[100dvh] max-h-[100dvh] sm:h-[850px] sm:max-h-[94dvh] sm:rounded-[26px] sm:border-[3px] sm:border-emerald-400/30 sm:shadow-[0_24px_70px_rgba(0,0,0,0.88)] bg-gradient-to-b from-[#06183d] via-[#051434] to-[#030c21] overflow-hidden flex flex-col select-none">
        {/* ================= TOP HEADER BAR ================= */}
        <div className="relative z-20 shrink-0 flex items-start justify-between px-3 pt-2.5 pb-0.5">
          {/* Left Hamburger Menu */}
          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              setSubModal('menu');
            }}
            aria-label="Game menu"
            className="w-10 h-10 rounded-full bg-[#091c42]/90 border-[1.5px] border-slate-300/60 text-white flex items-center justify-center active:scale-90 transition cursor-pointer shadow"
          >
            <List className="w-5 h-5" />
          </button>

          {/* Center Period Strip aligned like reference */}
          <div className="pt-3 flex items-center gap-1.5 text-[12px] font-bold text-slate-200 tabular-nums">
            <span className="drop-shadow">Period</span>
            <span className="px-2.5 py-0.5 rounded-md bg-[#030a1a]/90 border border-slate-400/50 text-white font-extrabold tracking-wide shadow-inner">
              {period}
            </span>
          </div>

          {/* Right: Bonus Pot + Add Cash */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                onOpenLobbyModal('bonus_pot');
              }}
              className="relative flex flex-col items-center active:scale-90 transition cursor-pointer"
            >
              <div className="w-9 h-9 rounded-full overflow-hidden border border-amber-300/40 bg-[#2a0b10] shadow">
                <img
                  src="/assets/sprites/modal_bonus_pot.png"
                  alt="Bonus Pot"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-[50%_20%] scale-[1.35]"
                />
              </div>
              <span className="absolute -top-1 -right-2 px-1.5 py-[0.5px] rounded-full bg-[#ea2815] border border-amber-200/80 text-[8.5px] font-black text-white tabular-nums shadow">
                ₹{(player.gullakBalance || 0).toFixed(2)}
              </span>
              <span className="-mt-0.5 text-[10px] font-black text-amber-300 drop-shadow-[0_1px_2px_#000]">
                Bonus
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                onOpenLobbyModal('add_cash');
              }}
              className="relative flex flex-col items-center active:scale-90 transition cursor-pointer"
            >
              <div className="w-9 h-9 rounded-full overflow-hidden border border-amber-300/60 bg-[#3a2604] shadow">
                <img
                  src="/assets/sprites/dvt/add_cash_coin.png"
                  alt="Add Cash"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-[50%_14%] scale-[1.24]"
                />
              </div>
              <span className="notif-ring absolute -top-0.5 right-0 w-2 h-2 rounded-full bg-red-500 border border-white" />
              <span className="-mt-0.5 text-[10px] font-black text-amber-300 drop-shadow-[0_1px_2px_#000] whitespace-nowrap">
                Add Cash
              </span>
            </button>
          </div>
        </div>

        {/* ================= MAIN 24-SLOT GREEN CRICKET BOARD + 6 DT-STYLE VIP SEATS ================= */}
        <div className="relative shrink-0 px-[52px] sm:px-[60px] mt-1 flex items-center justify-center">
          {/* Deep Navy Outer Frame + Emerald Inner Board matching reference */}
          <div
            data-testid="cricket-battle-board"
            className="relative w-full aspect-[1062/878] p-[5px] rounded-[14px] bg-gradient-to-b from-[#0f254f] to-[#040e24] border-2 border-[#2a4a85]/80 shadow-[0_8px_24px_rgba(0,0,0,0.65)]"
          >
            <div className="w-full h-full rounded-[10px] bg-[#044734] border border-[#148763]/60 p-[4px] grid grid-cols-7 grid-rows-7 gap-[3.5px]">
              {/* 24 Perimeter IPL Team Tiles */}
              {BOARD_TRACK_24.map((slot) => {
                const team = CRICKET_TEAM_MAP[slot.teamId];
                const trailPos = trailSlots.indexOf(slot.index);
                const isHead = trailPos === 0;
                const isTrail1 = trailPos === 1;
                const isTrail2 = trailPos === 2;
                const isTrail3 = trailPos === 3;
                const isWinnerFlash = phase === 'result' && isHead;

                return (
                  <div
                    key={slot.index}
                    role="img"
                    aria-label={team.fullName}
                    style={{ gridRow: slot.row, gridColumn: slot.col }}
                    className={`relative rounded-[7px] flex items-center justify-center p-[2.5px] transition-all duration-75 ${
                      isWinnerFlash
                        ? 'bg-gradient-to-b from-[#fff59e] to-[#ffcf33] border-[2.5px] border-white shadow-[0_0_20px_#ffe64d] scale-[1.06] z-20 animate-pulse'
                        : isHead
                        ? 'bg-gradient-to-b from-[#fff085] to-[#f7ba1e] border-[2.5px] border-[#fffbe0] shadow-[0_0_16px_#ffe64d] scale-[1.05] z-20'
                        : isTrail1
                        ? 'bg-gradient-to-b from-[#8cff85] to-[#23b859] border-2 border-[#ffe970]/90 shadow-[0_0_10px_rgba(255,233,112,0.75)] z-10'
                        : isTrail2
                        ? 'bg-gradient-to-b from-[#2fd484] to-[#118c58] border border-[#b4ff70]/70'
                        : isTrail3
                        ? 'bg-gradient-to-b from-[#179e6a] to-[#0b6944] border border-[#8aff9a]/50'
                        : 'bg-gradient-to-b from-[#119c6b] via-[#0c7f56] to-[#075c3e] border border-[#32cf92]/75 shadow-[inset_0_1px_1px_rgba(255,255,255,0.3)]'
                    }`}
                  >
                    <img
                      src={team.logo}
                      alt={team.shortName}
                      referrerPolicy="no-referrer"
                      className={`w-[88%] h-[88%] object-contain ${
                        team.id === 'rcb'
                          ? 'drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]'
                          : 'drop-shadow-[0_1.5px_2px_rgba(0,0,0,0.45)]'
                      }`}
                    />
                  </div>
                );
              })}

              {/* Center 5x5 Cricket Stadium Arena */}
              <div
                ref={stadiumCenterRef}
                className="relative col-start-2 col-end-7 row-start-2 row-end-7 rounded-[10px] overflow-hidden border-2 border-[#169168]/70 shadow-inner"
              >
                <div
                  role="img"
                  aria-label="Cricket stadium"
                  className="absolute inset-0"
                  style={boardPhoto('cricket', [258, 343, 663, 513])}
                />

                {/* Live countdown */}
                <div className="pointer-events-none absolute top-[5%] left-1/2 -translate-x-1/2 w-[33%] aspect-square rounded-full flex items-center justify-center">
                  <div className="relative w-full h-full rounded-full bg-gradient-to-b from-[#ff8800] via-[#d94d00] to-[#992b00] p-[3px] shadow-[0_4px_12px_rgba(0,0,0,0.65)]">
                    <div className="w-full h-full rounded-full bg-[#1a0a00] p-[2.5px] flex items-center justify-center relative">
                      {/* Green Progress Arc */}
                      <svg
                        viewBox="0 0 88 88"
                        className={`absolute inset-0 w-full h-full -rotate-90 ${
                          phase === 'spinning' ? 'animate-spin' : ''
                        }`}
                      >
                        <circle
                          cx="44"
                          cy="44"
                          r="38"
                          fill="none"
                          stroke="#ff9e1b"
                          strokeWidth="4.5"
                          opacity="0.3"
                        />
                        <circle
                          cx="44"
                          cy="44"
                          r="38"
                          fill="none"
                          stroke="#26f53b"
                          strokeWidth="5"
                          strokeLinecap="round"
                          strokeDasharray={ringCircumference}
                          strokeDashoffset={phase === 'spinning' ? ringCircumference * 0.45 : ringOffset}
                          className="transition-all duration-500"
                        />
                      </svg>
                      {/* Inner Golden Coin Face */}
                      <div className="w-[74%] h-[74%] rounded-full bg-gradient-to-b from-[#fff28a] via-[#f5bd22] to-[#c97e06] border border-amber-200/80 flex items-center justify-center shadow-inner">
                        <span className="text-[20px] sm:text-[22px] font-black text-[#260b00] tabular-nums leading-none">
                          {phase === 'betting' ? timer : 0}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Golden Status Label Below Countdown Dial */}
                <div className="pointer-events-none absolute top-[40%] inset-x-0 text-center">
                  <span
                    className="text-[13px] sm:text-[14.5px] font-black text-[#ffe678] tracking-wide"
                    style={{
                      textShadow:
                        '0 1.5px 0 #572500, 0 -1px 0 #572500, 1.5px 0 0 #572500, -1.5px 0 0 #572500, 0 2px 6px rgba(0,0,0,0.85)',
                    }}
                  >
                    {phase === 'betting' ? 'Bet Time' : 'Showdown'}
                  </span>
                </div>

                {/* Bottom 6-Icon Winner Road + Purple Trend Button */}
                <div className="absolute bottom-1 inset-x-1 z-20 flex items-center justify-between gap-0.5 bg-black/55 rounded-[6px] px-1 py-0.5 border border-white/10">
                  <div className="flex items-center justify-between flex-1 min-w-0 gap-0.5">
                    {recent6.map((tid, idx) => {
                      const team = CRICKET_TEAM_MAP[tid];
                      const isNewest = idx === recent6.length - 1;
                      return (
                        <div key={idx} className="relative flex items-center justify-center w-[17px] h-[17px] sm:w-[19px] sm:h-[19px]">
                          {isNewest && (
                            <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 px-1 py-[0.5px] rounded-[3px] bg-[#ea2414] text-[5.5px] font-black text-amber-200 leading-none shadow">
                              NEW
                            </span>
                          )}
                          <img
                            src={team.logo}
                            alt={team.shortName}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-contain drop-shadow"
                          />
                        </div>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      soundFX.playClick();
                      setSubModal('trend');
                    }}
                    aria-label="Open Cricket Battle Trend"
                    className="w-[24px] h-[18px] rounded-[5px] bg-gradient-to-b from-[#8b8df0] via-[#6669d4] to-[#4b4eb0] border border-indigo-200/80 text-white flex items-center justify-center shadow active:scale-90 transition cursor-pointer shrink-0"
                  >
                    <TrendingUp className="w-3 h-3 stroke-[2.8]" />
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Exact "The game is drawing a lottery, waiting for the next round!" Banner */}
          {drawingNotice && (
            <div className="pointer-events-none absolute inset-x-0 top-[76%] z-40 bg-black/82 py-2 px-3 text-center text-[12px] font-bold text-white shadow-lg border-y border-white/10">
              {drawingNotice}
            </div>
          )}
          {/* ================= 6 CLICKABLE WINGED VIP PLAYER SEATS (SAME TO SAME DT STYLE) ================= */}
          {(['left', 'right'] as const).map((side) => (
            <div
              key={side}
              className={`absolute ${
                side === 'left' ? 'left-[0.5%]' : 'right-[0.5%]'
              } inset-y-0.5 z-20 flex flex-col justify-between items-center w-[50px] sm:w-[56px]`}
            >
              {seats
                .filter((s) => s.side === side)
                .map((seat) => {
                  const hasMagic = magicFx && magicFx.seatId === seat.id;
                  const seatWin = seatWinFloats[seat.id];
                  const isJustJoined = justJoinedSeats[seat.id];

                  return (
                    <button
                      key={seat.id}
                      ref={(el) => {
                        seatRefs.current[seat.id] = el;
                      }}
                      type="button"
                      onClick={() => {
                        soundFX.playClick();
                        setSelectedPlayerInfo({
                          id: seat.id,
                          name: seat.fullName,
                          region: seat.region,
                          vip: seat.vip,
                          balance: seat.balance,
                          sprite: seat.sprite,
                          ringClass: seat.ringClass,
                          badgeBg: seat.badgeBg,
                        });
                      }}
                      aria-label={`View ${seat.name} profile`}
                      data-testid={`cricket-seat-${seat.id}`}
                      className={`relative ${seatWin ? 'z-[36]' : 'z-20'} flex flex-col items-center w-[50px] sm:w-[56px] active:scale-92 transition cursor-pointer`}
                    >
                      {seatWin && (
                        <span className="pointer-events-none absolute -top-5 left-1/2 z-40 px-1.5 py-[1px] rounded-full bg-black/75 border border-[#a8ff47]/70 text-[11px] font-black text-[#a8ff47] drop-shadow-[0_2px_3px_rgba(0,0,0,0.95)] tabular-nums whitespace-nowrap animate-win-float">
                          +₹{seatWin}
                        </span>
                      )}
                      {isJustJoined && !seatWin && (
                        <span className="pointer-events-none absolute -top-3.5 left-1/2 -translate-x-1/2 z-40 px-1.5 py-[0.5px] rounded-full bg-emerald-600 border border-emerald-200 text-[7.5px] font-black text-white shadow animate-bounce">
                          NEW
                        </span>
                      )}
                      {hasMagic && (
                        <span className="pointer-events-none absolute -top-3 left-1/2 -translate-x-1/2 z-30 text-[30px] animate-bounce drop-shadow-[0_4px_8px_rgba(0,0,0,0.85)]">
                          {magicFx.icon}
                        </span>
                      )}
                      <img
                        src={seat.frameSprite}
                        alt={seat.name}
                        referrerPolicy="no-referrer"
                        className={`w-[42px] h-[42px] sm:w-[48px] sm:h-[48px] rounded-full object-cover transition ${
                          seatWin
                            ? 'ring-2 ring-[#ffe873] drop-shadow-[0_0_12px_rgba(168,255,71,0.95)]'
                            : isJustJoined
                            ? 'ring-2 ring-emerald-300 drop-shadow-[0_0_10px_rgba(52,211,153,0.9)]'
                            : 'drop-shadow-[0_4px_8px_rgba(0,0,0,0.8)]'
                        }`}
                      />
                      <span className="-mt-1 px-1 py-[0.5px] rounded-full bg-black/80 text-[8.5px] font-bold text-[#ffdc9c] truncate max-w-[50px] sm:max-w-[56px] shadow">
                        {seat.name}
                      </span>
                    </button>
                  );
                })}
            </div>
          ))}
        </div>

        {/* ================= 4x2 GOLDEN IPL TEAM BETTING CARDS ================= */}
        <div className="relative z-30 flex-1 min-h-0 px-2.5 pt-1 pb-1 flex flex-col justify-center">
          <div className="grid grid-cols-4 gap-1.5">
            {CRICKET_TEAMS.map((team) => {
              const poolAmt = tablePools[team.id];
              const myAmt = myBets[team.id];
              const isWinCard = phase === 'result' && winnerTeam === team.id;

              return (
                <button
                  key={team.id}
                  ref={(el) => {
                    zoneRefs.current[team.id] = el;
                  }}
                  type="button"
                  onClick={() => placeTeamBet(team.id)}
                  aria-label={`${team.fullName} ×${team.multiplier}`}
                  className={`relative h-[clamp(50px,8.6dvh,74px)] rounded-[10px] bg-gradient-to-b from-[#ffe14d] via-[#ffc40c] to-[#f29b00] border-t border-[#fff7ad] border-x border-[#ffd646]/70 border-b-2 border-b-[#b86d00] shadow-[0_3px_8px_rgba(0,0,0,0.45),inset_0_1px_2px_rgba(255,255,255,0.65)] px-1.5 flex items-center justify-between gap-0.5 cursor-pointer active:scale-[0.97] active:brightness-105 transition focus-visible:outline-white overflow-hidden ${
                    isWinCard ? 'ring-[2.5px] ring-white brightness-115 shadow-[0_0_18px_#ffe64d]' : ''
                  }`}
                >
                  {/* Glossy Top Highlight */}
                  <span className="pointer-events-none absolute inset-x-1 top-0.5 h-[40%] rounded-t-[7px] bg-gradient-to-b from-white/35 to-transparent" />

                  <div className="relative z-10 w-[46%] h-[78%] flex items-center justify-center shrink-0">
                    {team.id === 'rcb' ? (
                      <div className="w-9 h-9 rounded-full bg-[#1a1004]/80 border border-amber-200/50 p-1 flex items-center justify-center shadow">
                        <img
                          src={team.logo}
                          alt={team.shortName}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-contain"
                        />
                      </div>
                    ) : (
                      <img
                        src={team.logo}
                        alt={team.shortName}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-contain drop-shadow-[0_1.5px_2px_rgba(0,0,0,0.35)]"
                      />
                    )}
                  </div>

                  <span className="relative z-10 flex-1 text-center text-[17px] sm:text-[19px] font-black text-[#121212] tracking-tight leading-none tabular-nums">
                    ×{team.multiplier}
                  </span>

                  <span className="absolute top-0.5 right-1 z-20 rounded bg-black/75 px-1 text-[9px] font-bold text-white tabular-nums leading-tight">
                    {poolAmt}
                  </span>
                  {/* Player Own Bet Pill */}
                  {myAmt > 0 && (
                    <span className="absolute bottom-0.5 right-1 z-20 px-1 rounded bg-black/80 text-[9.5px] font-black text-[#7eff5c] tabular-nums leading-tight">
                      ₹{myAmt}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Sent Emote / Quick Chat Bubble */}
          {activeEmote && (
            <div className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 z-30 px-4 py-2 rounded-2xl bg-black/85 border border-amber-300 text-center shadow-xl">
              <span
                className={
                  activeEmote.length <= 3
                    ? 'text-4xl'
                    : 'text-xs font-extrabold text-amber-200'
                }
              >
                {activeEmote}
              </span>
            </div>
          )}
        </div>

        {/* ================= LOWER ACTION ICONS + CURVED BALANCE ARCH ================= */}
        <div className="relative z-20 shrink-0 px-3 pt-0.5 flex items-end justify-between">
          <div className="flex items-center gap-2.5 pb-1">
            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                setSubModal('jackpot');
              }}
              aria-label="Open Lucky 3Patti Jackpot"
              className="active:scale-92 transition cursor-pointer"
            >
              <img
                src="/assets/sprites/dvt/jackpot_badge.png"
                alt="Jackpot Lucky 3Patti"
                referrerPolicy="no-referrer"
                className="w-[48px] h-[48px] object-contain drop-shadow"
              />
            </button>

            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                setSubModal('emote');
              }}
              aria-label="Open Emotes and Chat"
              className="w-10 h-10 rounded-full bg-white/8 border border-white/25 text-slate-200 flex items-center justify-center active:scale-90 transition cursor-pointer"
            >
              <MessageCircle className="w-5 h-5 fill-slate-200/85 text-slate-900" />
            </button>
          </div>

          {/* Center Self Player Avatar & Balance Pill (DT Style) */}
          <div
            ref={playerCardRef}
            className={`relative -mb-[2px] flex items-center gap-1.5 px-2.5 pt-1.5 pb-1 rounded-t-2xl bg-gradient-to-b from-[#3f4d63] to-[#2e384a] border-t-2 border-x-2 border-[#6e7e99] shadow transition-transform duration-300 ${
              balancePulse ? 'scale-105 ring-2 ring-amber-300' : ''
            }`}
          >
            <div
              ref={avatarRef}
              className="relative w-6 h-6 rounded-full border-2 border-amber-300 shadow-[0_0_8px_rgba(251,191,36,0.5)] shrink-0 overflow-hidden bg-slate-900"
              title={player.playerName}
            >
              <img
                src={player.avatarUrl || '/assets/sprites/avatar.png'}
                alt={player.playerName}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            {winFloatAmt !== null && (
              <span className="pointer-events-none absolute -top-7 left-1/2 z-40 text-[16px] font-black text-[#a8ff47] drop-shadow-[0_2px_2px_#0b3600] tabular-nums whitespace-nowrap animate-win-float">
                +₹{winFloatAmt.toFixed(0)}
              </span>
            )}
            <div className="flex flex-col items-start leading-none px-1.5 py-[2px] rounded-full bg-[#151c29]/90">
              <span className="text-[12px] font-black text-[#ffdf66] tabular-nums drop-shadow">
                ₹{player.balance.toFixed(2)}
              </span>
              {totalStaked > 0 && (
                <span className="text-[8.5px] font-bold text-amber-200/90 tabular-nums">
                  Bet ₹{totalStaked}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5 pb-1">
            <button
              ref={onlinePlayersBtnRef}
              type="button"
              onClick={() => {
                soundFX.playClick();
                setSubModal('players');
              }}
              aria-label="Online players"
              className={`relative w-10 h-10 rounded-full bg-white/8 border text-slate-200 flex items-center justify-center active:scale-90 transition cursor-pointer ${
                otherWinFloat !== null
                  ? 'border-[#a8ff47] ring-2 ring-[#a8ff47] shadow-[0_0_16px_rgba(168,255,71,0.95)] scale-105'
                  : otherThrowPulse
                  ? 'border-amber-300 scale-105 shadow-[0_0_10px_rgba(251,191,36,0.75)]'
                  : 'border-white/25'
              }`}
            >
              {otherWinFloat !== null && (
                <span className="pointer-events-none absolute -top-7 left-1/2 z-50 px-2 py-[1.5px] rounded-full bg-black/85 border border-[#a8ff47] text-[11px] font-black text-[#a8ff47] tabular-nums whitespace-nowrap animate-win-float">
                  +₹{otherWinFloat}
                </span>
              )}
              <Users className="w-5 h-5" />
              <span className="pointer-events-none absolute -bottom-1 -right-1 min-w-[16px] h-[14px] px-1 rounded-full bg-amber-500 border border-amber-100 text-[8.5px] font-black text-amber-950 flex items-center justify-center shadow">
                {onlinePlayers.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                setSubModal('chips');
              }}
              aria-label="Customize bet chips"
              className="w-10 h-10 rounded-full active:scale-90 transition cursor-pointer"
            >
              <img
                src="/assets/sprites/dvt/btn_gear_chip.png"
                alt="Bet Chips Settings"
                referrerPolicy="no-referrer"
                className="w-full h-full rounded-full object-contain drop-shadow-[0_3px_6px_rgba(0,0,0,0.6)]"
              />
            </button>
          </div>
        </div>

        {/* ================= BOTTOM 4 REAL CHIPS + REBET TRAY ================= */}
        <div className="relative z-20 shrink-0 bg-gradient-to-b from-[#2f394c] via-[#1f2636] to-[#141924] border-t-2 border-[#6e7e99] px-2.5 py-1.5 flex items-center justify-between gap-1.5">
          {chipSlots.map((val) => (
            <button
              key={val}
              type="button"
              onClick={() => {
                soundFX.playClick();
                setSelectedChip(val);
              }}
              className="cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-300 rounded-full"
            >
              <CasinoChip
                value={val}
                size="tray"
                selected={selectedChip === val}
                dimmed={player.balance < val && selectedChip !== val}
              />
            </button>
          ))}

          <button
            type="button"
            onClick={handleRebet}
            aria-label="Rebet previous round"
            className="w-[52px] h-[52px] min-[375px]:w-[58px] min-[375px]:h-[58px] sm:w-[62px] sm:h-[62px] rounded-full active:scale-92 transition cursor-pointer shrink-0"
          >
            <img
              src="/assets/sprites/dvt/btn_rebet.png"
              alt="REBET"
              referrerPolicy="no-referrer"
              className="w-full h-full rounded-full object-contain drop-shadow-[0_4px_8px_rgba(0,0,0,0.65)]"
            />
          </button>
        </div>

        {/* GPU-Accelerated Smooth Chip Flight Layer */}
        <ChipFlightOverlay controller={chipFlight} className="z-[36]" />

        {/* ================= GIANT GOLDEN SUNBURST VICTORY POPUP (EXACT TO SCREENSHOTS) ================= */}
        {showVictoryPopup && winnerTeam && (
          <div className="pointer-events-none absolute inset-0 z-40 bg-black/68 flex flex-col items-center justify-center">
            <div className="relative flex flex-col items-center justify-center animate-victory-pop">
              {/* Rotating Golden Sunburst Rays */}
              <div
                className="animate-sunburst absolute w-[320px] h-[320px] rounded-full opacity-85"
                style={{
                  background:
                    'repeating-conic-gradient(from 0deg, rgba(255,230,90,0.75) 0deg 10deg, transparent 10deg 22deg)',
                  maskImage: 'radial-gradient(circle, black 22%, transparent 72%)',
                  WebkitMaskImage: 'radial-gradient(circle, black 22%, transparent 72%)',
                }}
              />
              {/* Central Bright Halo */}
              <div
                className="absolute w-[210px] h-[210px] rounded-full"
                style={{
                  background:
                    'radial-gradient(circle, rgba(255,244,150,0.95) 0%, rgba(255,195,35,0.45) 48%, transparent 72%)',
                }}
              />

              {/* Giant Team Crest + Glowing Orange Multiplier */}
              <div className="relative z-10 flex items-center justify-center gap-2">
                <img
                  src={CRICKET_TEAM_MAP[winnerTeam].logo}
                  alt={CRICKET_TEAM_MAP[winnerTeam].fullName}
                  referrerPolicy="no-referrer"
                  className="w-[156px] h-[156px] object-contain drop-shadow-[0_8px_20px_rgba(0,0,0,0.65)]"
                />
                <span
                  className="font-arcade text-[42px] text-[#ff8c26] leading-none"
                  style={{
                    textShadow:
                      '0 2px 0 #701d00, 0 -2px 0 #fff2a6, 2px 0 0 #701d00, -2px 0 0 #701d00, 0 5px 12px rgba(0,0,0,0.7)',
                  }}
                >
                  x{CRICKET_TEAM_MAP[winnerTeam].multiplier}
                </span>
              </div>

              {/* Glossy Purple Winged Ribbon Banner (e.g. SUPER KINGZ) */}
              <div className="relative z-20 -mt-3 px-8 py-1.5 rounded-full bg-gradient-to-b from-[#d96bff] via-[#9e27eb] to-[#690db5] border-2 border-[#f2c2ff] shadow-[0_6px_18px_rgba(0,0,0,0.75)]">
                <span
                  className="font-arcade text-[22px] tracking-wider text-[#fff27a]"
                  style={{
                    textShadow: '0 2px 0 #450570, 0 3px 6px rgba(0,0,0,0.6)',
                  }}
                >
                  {CRICKET_TEAM_MAP[winnerTeam].bannerTitle}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Floating Room Toast */}
        {roomToast && (
          <div className="pointer-events-none absolute top-[62px] left-1/2 -translate-x-1/2 z-50 px-4 py-1.5 rounded-full bg-black/88 border border-amber-300 text-xs font-black text-amber-200 shadow-xl whitespace-nowrap">
            {roomToast}
          </div>
        )}
      </div>

      {/* ================= SUB-MODALS ================= */}
      {subModal === 'trend' && (
        <CricketTrendModal history={history} onClose={() => setSubModal(null)} />
      )}
      {subModal === 'chips' && (
        <BetChipsModal
          selectedChips={chipSlots}
          onConfirm={(next) => {
            setChipSlots(next);
            if (!next.includes(selectedChip)) setSelectedChip(next[0]);
          }}
          onClose={() => setSubModal(null)}
        />
      )}
      {subModal === 'emote' && (
        <EmoteDrawer
          onSendEmote={(content) => {
            setActiveEmote(content);
            setTimeout(() => setActiveEmote(null), 2600);
          }}
          onClose={() => setSubModal(null)}
        />
      )}
      {subModal === 'jackpot' && (
        <Lucky3PattiModal
          balance={player.balance}
          onAdjustBalance={onAdjustBalance}
          onOpenAddCash={() => onOpenLobbyModal('add_cash')}
          onClose={() => setSubModal(null)}
        />
      )}
      {subModal === 'players' && (
        <PlayersListModal
          onlinePlayers={onlinePlayers}
          winnerPlayers={[
            ...onlinePlayers,
            ...seats.map((s) => ({
              id: s.id,
              name: s.name,
              region: s.region,
              vip: s.vip,
              balance: s.balance,
              totalWon: seatTotalWonRef.current[s.id] ?? 0,
              sprite: s.sprite,
              ringClass: s.ringClass,
              badgeBg: s.badgeBg,
              crown: s.vip >= 7,
            })),
          ].sort((a, b) => (b.totalWon ?? 0) - (a.totalWon ?? 0) || b.balance - a.balance)}
          onSelectPlayer={(p) => {
            setSubModal(null);
            setSelectedPlayerInfo(p);
          }}
          onClose={() => setSubModal(null)}
        />
      )}
      {selectedPlayerInfo && (
        <PlayerInfoModal
          target={
            seats.find((s) => s.id === selectedPlayerInfo.id) ??
            onlinePlayers.find((p) => p.id === selectedPlayerInfo.id) ??
            selectedPlayerInfo
          }
          onSendMagic={(icon, label, targetName, targetId) => {
            setMagicFx({ icon, seatId: targetId, text: label });
            flashToast(`Sent ${icon} ${label} to ${targetName}!`);
            setTimeout(() => setMagicFx(null), 2200);
          }}
          onClose={() => setSelectedPlayerInfo(null)}
        />
      )}
      {subModal === 'menu' && (
        <DvtMenuModal
          soundEnabled={player.soundEnabled}
          onToggleSound={onToggleSound}
          onExit={onExit}
          onClose={() => setSubModal(null)}
        />
      )}
    </div>
  );
};
