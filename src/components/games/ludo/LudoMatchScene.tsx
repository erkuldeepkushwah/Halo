import React from 'react';
import { ChevronLeft, Settings, Volume2, VolumeX, Trophy, Sparkles } from 'lucide-react';
import { soundFX } from '../../../utils/sound';
import { LudoBoard } from './LudoBoard';
import { CountdownAvatar, DiceFace, SkipDots } from './LudoPieces';
import type { Coord, LudoColor, LudoSeat } from './ludoTypes';

type Phase = 'waiting_roll' | 'rolling' | 'choose_token' | 'animating' | 'finished';
interface SceneProps {
  seats: LudoSeat[];
  activeSeat: LudoSeat;
  humanSeat: LudoSeat;
  phase: Phase;
  isBonusSpin: boolean;
  humanMovesLeft: number;
  humanLiveRank: number;
  humanLivePrize: number;
  timeLeft: number;
  soundEnabled: boolean;
  lastDiceByColor: Partial<Record<LudoColor, number>>;
  currentDice: number;
  canHumanRoll: boolean;
  canHumanPick: boolean;
  movableTokenKeys: Set<string>;
  captureFlash: { coord: Coord; id: number } | null;
  bannerText: string | null;
  upcomingMoves: number[];
  badgeValue?: number | string;
  badgeLabel?: string;
  sequenceEmpty?: string;
  showYardTokens?: boolean;
  onLeave: () => void;
  onToggleSound: () => void;
  onRules: () => void;
  onRank: () => void;
  onInspect: (color: LudoColor) => void;
  onRoll: () => void;
  onMove: (color: LudoColor, id: number, dice: number) => void;
  onViewAll: () => void;
}

/** Shared game presentation for local and live rooms. */
export function LudoMatchScene({
  seats, activeSeat, humanSeat, phase, isBonusSpin, humanMovesLeft, humanLiveRank, humanLivePrize,
  timeLeft, soundEnabled, lastDiceByColor, currentDice, canHumanRoll, canHumanPick, movableTokenKeys,
  captureFlash, bannerText, upcomingMoves, badgeValue, badgeLabel, sequenceEmpty, showYardTokens,
  onLeave, onToggleSound, onRules, onRank, onInspect, onRoll, onMove, onViewAll
}: SceneProps) {
  const is4P = seats.length === 4;
  const rightDockSeat = is4P ? seats.find(s => s.color === 'green') : undefined;
  const topLeftSeat = is4P ? seats.find(s => s.color === 'blue') : undefined;
  const topRightSeat = seats.find(s => s.color === 'red');
  const movesLeftBadge = (
    <div className="flex flex-col items-center shrink-0">
      <div
        className={`relative z-10 -mb-2.5 px-4 py-0.5 rounded-full text-[15px] font-extrabold tabular-nums leading-tight shadow ${
          isBonusSpin
            ? 'bg-gradient-to-r from-amber-400 to-orange-500 text-[#451a03] animate-pulse'
            : 'bg-[#070c3d] text-white'
        }`}
      >
        {badgeValue ?? (isBonusSpin ? 'BONUS!' : humanMovesLeft)}
      </div>
      <div className="px-6 pt-3 pb-1 rounded-full bg-[#322d87]/75 text-[9.5px] font-semibold tracking-wider text-white/95 uppercase leading-[1.08] text-center shadow">
        {badgeLabel ? <div>{badgeLabel}</div> : isBonusSpin ? (
          <>
            <div>FREE</div>
            <div>SPIN</div>
          </>
        ) : (
          <>
            <div>MOVES</div>
            <div>LEFT</div>
          </>
        )}
      </div>
      <button
        type="button"
        onClick={() => {
          soundFX.playClick();
          onRank();
        }}
        className={`mt-1 px-3 py-[2.5px] rounded-full border shadow-[0_2px_10px_rgba(234,184,56,0.35)] flex items-center gap-1 text-[10px] font-black leading-tight cursor-pointer active:scale-95 transition whitespace-nowrap ${
          humanLiveRank === 1
            ? 'bg-gradient-to-r from-[#1d318a] via-[#2641b0] to-[#1d318a] border-[#eab838] text-[#fde068]'
            : 'bg-[#101c61]/95 border-[#60a5fa]/55 text-indigo-100'
        }`}
      >
        <Trophy className="w-2.5 h-2.5 text-[#facc15] shrink-0" />
        <span className="uppercase tracking-wide tabular-nums">
          Rank #{humanLiveRank}
        </span>
        {humanLivePrize > 0 && (
          <span className="text-[#34f5a8] tabular-nums">₹{humanLivePrize}</span>
        )}
      </button>
    </div>
  );

  return (
    <>
        {/* Top Row: Back Button (left), Centered MOVES LEFT + Rank, Settings & Sound (right) */}
        <div className="relative h-[72px] shrink-0 flex items-start justify-between px-3.5 pt-2">
          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              onLeave();
            }}
            aria-label="Leave match"
            className="w-[38px] h-[38px] rounded-full bg-[#4c4594]/45 hover:bg-[#5c53a8]/70 flex items-center justify-center text-white/90 active:scale-90 transition cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          {movesLeftBadge}

          <div className="flex flex-row gap-2 items-center">
            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                onRules();
              }}
              aria-label="Game rules"
              className="w-[38px] h-[38px] rounded-full bg-[#4c4594]/45 hover:bg-[#5c53a8]/70 flex items-center justify-center text-white/90 active:scale-90 transition cursor-pointer"
            >
              <Settings className="w-[18px] h-[18px]" />
            </button>
            <button
              type="button"
              onClick={() => {
                onToggleSound();
              }}
              aria-label="Toggle sound"
              className="w-[38px] h-[38px] rounded-full bg-[#4c4594]/45 hover:bg-[#5c53a8]/70 flex items-center justify-center text-white/90 active:scale-90 transition cursor-pointer"
            >
              {soundEnabled ? (
                <Volume2 className="w-[18px] h-[18px]" />
              ) : (
                <VolumeX className="w-[18px] h-[18px] text-white/80" />
              )}
            </button>
          </div>
        </div>

        {/* Upper HUD Row: Red (opponent) at top-right in 2P; Blue (top-left) & Red (top-right) in 4P */}
        {(topLeftSeat || topRightSeat) && (
          <div className="h-[86px] shrink-0 px-3.5 flex items-center justify-between gap-2">
            {topLeftSeat ? (
              <div className="flex items-start gap-2.5 shrink-0">
                <div className="flex flex-col items-center shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      soundFX.playClick();
                      onInspect(topLeftSeat.color);
                    }}
                    aria-label={`View ${topLeftSeat.name} profile`}
                    className="p-0 border-0 bg-transparent rounded-full cursor-pointer active:scale-95 transition-transform shrink-0"
                  >
                    <CountdownAvatar
                      avatarIndex={topLeftSeat.avatarIndex}
                      isActive={activeSeat.color === topLeftSeat.color}
                      timeLeft={timeLeft}
                      hasLeft={topLeftSeat.hasLeft}
                      color={topLeftSeat.color}
                      size={58}
                    />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundFX.playClick();
                      onInspect(topLeftSeat.color);
                    }}
                    className="mt-1 h-[22px] px-4 rounded-full bg-[#1a3aa6] hover:bg-[#2248c7] text-[12px] font-bold text-white max-w-[126px] truncate shadow-sm flex items-center justify-center cursor-pointer active:scale-95 transition"
                  >
                    {topLeftSeat.name}
                  </button>
                </div>
                {activeSeat.color === topLeftSeat.color &&
                  !topLeftSeat.hasLeft &&
                  phase !== 'finished' && (
                    <div className="relative mt-[2px] h-[54px] box-border px-3.5 py-0.5 rounded-[14px] border-[2px] border-[#4282ff] bg-[#091454] shadow-[0_0_18px_rgba(66,130,255,0.65)] flex flex-col items-center justify-center gap-1 whitespace-nowrap">
                      <span className="absolute -left-[9px] top-1/2 -translate-y-1/2 w-0 h-0 border-y-[6px] border-y-transparent border-r-[8px] border-r-[#4282ff]" />
                      <span className="absolute -left-[6px] top-1/2 -translate-y-1/2 w-0 h-0 border-y-[4.5px] border-y-transparent border-r-[6px] border-r-[#091454]" />
                      <div className="flex items-center gap-1.5">
                        <DiceFace
                          value={lastDiceByColor[topLeftSeat.color] || 1}
                          rolling={phase === 'rolling' && activeSeat.color === topLeftSeat.color}
                          size={26}
                        />
                        <span className="font-black text-[22px] text-white tabular-nums leading-none">
                          {lastDiceByColor[topLeftSeat.color] || 1}
                        </span>
                      </div>
                      <div className="h-[14px] flex items-center justify-center">
                        <SkipDots skips={topLeftSeat.skips} />
                      </div>
                    </div>
                  )}
              </div>
            ) : (
              <div />
            )}

            {topRightSeat && (
              <div className="flex items-start gap-2.5 shrink-0">
                {activeSeat.color === topRightSeat.color &&
                  !topRightSeat.hasLeft &&
                  phase !== 'finished' && (
                    <div className="relative mt-[2px] h-[54px] box-border px-3.5 py-0.5 rounded-[14px] border-[2px] border-[#4282ff] bg-[#091454] shadow-[0_0_18px_rgba(66,130,255,0.65)] flex flex-col items-center justify-center gap-1 whitespace-nowrap">
                      <span className="absolute -right-[9px] top-1/2 -translate-y-1/2 w-0 h-0 border-y-[6px] border-y-transparent border-l-[8px] border-l-[#4282ff]" />
                      <span className="absolute -right-[6px] top-1/2 -translate-y-1/2 w-0 h-0 border-y-[4.5px] border-y-transparent border-l-[6px] border-l-[#091454]" />
                      <div className="flex items-center gap-1.5">
                        <DiceFace
                          value={lastDiceByColor[topRightSeat.color] || 1}
                          rolling={
                            phase === 'rolling' && activeSeat.color === topRightSeat.color
                          }
                          size={26}
                        />
                        <span className="font-black text-[22px] text-white tabular-nums leading-none">
                          {lastDiceByColor[topRightSeat.color] || 1}
                        </span>
                      </div>
                      <div className="h-[14px] flex items-center justify-center">
                        <SkipDots skips={topRightSeat.skips} />
                      </div>
                    </div>
                  )}
                <div className="flex flex-col items-center shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      soundFX.playClick();
                      onInspect(topRightSeat.color);
                    }}
                    aria-label={`View ${topRightSeat.name} profile`}
                    className="p-0 border-0 bg-transparent rounded-full cursor-pointer active:scale-95 transition-transform shrink-0"
                  >
                    <CountdownAvatar
                      avatarIndex={topRightSeat.avatarIndex}
                      isActive={activeSeat.color === topRightSeat.color}
                      timeLeft={timeLeft}
                      hasLeft={topRightSeat.hasLeft}
                      color={topRightSeat.color}
                      size={58}
                    />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundFX.playClick();
                      onInspect(topRightSeat.color);
                    }}
                    className="mt-1 h-[22px] px-4 rounded-full bg-[#1a3aa6] hover:bg-[#2248c7] text-[12px] font-bold text-white max-w-[126px] truncate shadow-sm flex items-center justify-center cursor-pointer active:scale-95 transition"
                  >
                    {topRightSeat.name}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Live Action / Bonus Spin Banner & 15x15 Board (container-sized flex-1 middle slot) */}
        <div className="relative px-2 py-1 flex-1 flex items-center justify-center min-h-0 w-full [container-type:size]">
          {bannerText && (
            <div className="pointer-events-none absolute top-1 left-1/2 -translate-x-1/2 z-40 px-4 py-1.5 rounded-full bg-gradient-to-r from-[#f59e0b] via-[#fbbf24] to-[#f59e0b] border-2 border-white text-[#451a03] text-[11px] font-black uppercase tracking-wide shadow-[0_6px_20px_rgba(0,0,0,0.6)] whitespace-nowrap flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              <span>{bannerText}</span>
            </div>
          )}

          {/* 15 x 15 Ludo Board */}
          <LudoBoard
            seats={seats}
            activeColor={activeSeat.color}
            movableTokenKeys={movableTokenKeys}
            canHumanPick={canHumanPick}
            onSelectToken={(color, tokenId) => {
              if (canHumanPick && color === humanSeat.color) {
                onMove(color, tokenId, currentDice);
              }
            }}
            showYardTokens={showYardTokens}
            captureFlash={captureFlash}
            highlightDestCoord={null}
          />
        </div>

        {/* Lower Player Controls Dock: Fixed height so turn transitions never shift board */}
        <div className="h-[90px] shrink-0 px-3.5 pt-1 pb-0.5 flex flex-col justify-between">
          <div className="h-[58px] flex items-center justify-between gap-2">
            {/* LEFT: Human Player Avatar + Speech-Bubble Dice Callout (ONLY when it is Human's turn) */}
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  soundFX.playClick();
                  onInspect(humanSeat.color);
                }}
                aria-label="View your profile stats"
                className="p-0 border-0 bg-transparent rounded-full cursor-pointer active:scale-95 transition-transform shrink-0"
              >
                <CountdownAvatar
                  avatarIndex={humanSeat.avatarIndex}
                  isActive={activeSeat.color === humanSeat.color}
                  timeLeft={timeLeft}
                  hasLeft={humanSeat.hasLeft}
                  color={humanSeat.color}
                  size={58}
                />
              </button>

              {activeSeat.color === humanSeat.color &&
                !humanSeat.hasLeft &&
                phase !== 'finished' && (
                  <button
                    type="button"
                    disabled={!canHumanRoll}
                    onClick={onRoll}
                    aria-label="Tap to roll dice"
                    className={`relative h-[54px] min-w-[92px] box-border px-3.5 py-0.5 rounded-[14px] border-[2px] flex flex-col items-center justify-center gap-1 transition-colors ${
                      canHumanRoll
                        ? isBonusSpin
                          ? 'bg-[#1a165e] border-amber-300 ring-2 ring-amber-300/75 shadow-[0_0_18px_rgba(251,191,36,0.85)] cursor-pointer active:scale-95 animate-pulse'
                          : 'bg-[#091454] border-[#4282ff] shadow-[0_0_18px_rgba(66,130,255,0.65)] cursor-pointer active:scale-95'
                        : canHumanPick
                        ? 'bg-[#0e1c6b] border-lime-400 shadow-[0_0_14px_rgba(163,230,53,0.65)]'
                        : 'bg-[#0a144d]/95 border-[#3664d4]/85'
                    }`}
                  >
                    <span
                      className={`absolute -left-[9px] top-1/2 -translate-y-1/2 w-0 h-0 border-y-[6px] border-y-transparent border-r-[8px] ${
                        canHumanRoll && isBonusSpin
                          ? 'border-r-amber-300'
                          : canHumanPick
                          ? 'border-r-lime-400'
                          : 'border-r-[#4282ff]'
                      }`}
                    />
                    <span className="absolute -left-[6px] top-1/2 -translate-y-1/2 w-0 h-0 border-y-[4.5px] border-y-transparent border-r-[6px] border-r-[#091454]" />

                    <div className="flex items-center gap-2">
                      <DiceFace
                        value={lastDiceByColor.yellow || currentDice}
                        rolling={phase === 'rolling' && activeSeat.isHuman}
                        size={26}
                      />
                      <span className="font-black text-[22px] text-white tabular-nums leading-none">
                        {lastDiceByColor.yellow || currentDice}
                      </span>
                    </div>

                    <div className="h-[14px] flex items-center justify-center">
                      {canHumanPick ? (
                        <span className="px-2 py-[1.5px] rounded-full bg-lime-400/20 text-[9.5px] font-black leading-none tracking-wider text-lime-300 uppercase whitespace-nowrap">
                          TAP GOTI
                        </span>
                      ) : (
                        <SkipDots skips={humanSeat.skips} />
                      )}
                    </div>
                  </button>
                )}
            </div>

            {/* RIGHT (4P only): Green Opponent Speech-Bubble + Avatar */}
            {rightDockSeat && (
              <div className="flex items-center gap-2.5">
                {activeSeat.color === rightDockSeat.color &&
                  !rightDockSeat.hasLeft &&
                  phase !== 'finished' && (
                    <div className="relative h-[54px] min-w-[92px] box-border px-3.5 py-0.5 rounded-[14px] border-[2px] border-[#4282ff] bg-[#091454] shadow-[0_0_18px_rgba(66,130,255,0.65)] flex flex-col items-center justify-center gap-1">
                      <span className="absolute -right-[9px] top-1/2 -translate-y-1/2 w-0 h-0 border-y-[6px] border-y-transparent border-l-[8px] border-l-[#4282ff]" />
                      <span className="absolute -right-[6px] top-1/2 -translate-y-1/2 w-0 h-0 border-y-[4.5px] border-y-transparent border-l-[6px] border-l-[#091454]" />
                      <div className="flex items-center gap-2">
                        <DiceFace
                          value={lastDiceByColor[rightDockSeat.color] || 1}
                          rolling={phase === 'rolling' && activeSeat.color === rightDockSeat.color}
                          size={26}
                        />
                        <span className="font-black text-[22px] text-white tabular-nums leading-none">
                          {lastDiceByColor[rightDockSeat.color] || 1}
                        </span>
                      </div>
                      <div className="h-[14px] flex items-center justify-center">
                        <SkipDots skips={rightDockSeat.skips} />
                      </div>
                    </div>
                  )}

                <button
                  type="button"
                  onClick={() => {
                    soundFX.playClick();
                    onInspect(rightDockSeat.color);
                  }}
                  aria-label={`View ${rightDockSeat.name} profile`}
                  className="p-0 border-0 bg-transparent rounded-full cursor-pointer active:scale-95 transition-transform shrink-0"
                >
                  <CountdownAvatar
                    avatarIndex={rightDockSeat.avatarIndex}
                    isActive={activeSeat.color === rightDockSeat.color}
                    timeLeft={timeLeft}
                    hasLeft={rightDockSeat.hasLeft}
                    color={rightDockSeat.color}
                    size={58}
                  />
                </button>
              </div>
            )}
          </div>

          {/* Player Name & (?) Row */}
          <div className="h-[24px] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  soundFX.playClick();
                  onInspect(humanSeat.color);
                }}
                className="h-[22px] px-4 rounded-full bg-[#1a3aa6] hover:bg-[#2248c7] text-[12px] font-bold text-white max-w-[128px] truncate shadow-sm flex items-center justify-center cursor-pointer active:scale-95 transition"
              >
                {humanSeat.name}
              </button>
              <button
                type="button"
                onClick={() => {
                  soundFX.playClick();
                  onRules();
                }}
                aria-label="Rules"
                className="w-[22px] h-[22px] rounded-full border-[1.5px] border-[#4e80ff] bg-[#0e1f6b] flex items-center justify-center text-[#93c5fd] text-[11.5px] font-extrabold cursor-pointer active:scale-90 transition"
              >
                ?
              </button>
            </div>

            {rightDockSeat && (
              <button
                type="button"
                onClick={() => {
                  soundFX.playClick();
                  onInspect(rightDockSeat.color);
                }}
                className="h-[22px] px-4 rounded-full bg-[#1a3aa6] hover:bg-[#2248c7] text-[12px] font-bold text-white max-w-[128px] truncate shadow-sm flex items-center justify-center cursor-pointer active:scale-95 transition"
              >
                {rightDockSeat.name}
              </button>
            )}
          </div>
        </div>

        {/* Bottom 24-Step Shared Sequence Strip + VIEW ALL Button */}
        <div className="shrink-0 px-3 pb-3 pt-1">
          <div className="h-[52px] w-full relative flex items-center justify-between bg-gradient-to-b from-[#132982] to-[#09154a] rounded-full pl-2.5 pr-2 py-1.5 shadow-[0_6px_22px_rgba(12,35,120,0.65)]">
            <div className="flex items-center justify-between gap-1 overflow-hidden rounded-full bg-[#050b33]/95 px-2 py-1.5 flex-1 mr-2">
              {upcomingMoves.length > 0 ? (
                upcomingMoves.map((num, idx) => (
                  <span
                    key={`${humanSeat.movesUsed + idx}-${num}`}
                    className={`w-[25px] h-[25px] min-[390px]:w-[27px] min-[390px]:h-[27px] rounded-full flex items-center justify-center text-[13px] font-extrabold tabular-nums shrink-0 transition-transform ${
                      idx === 0
                        ? 'bg-[#ffd426] text-[#141740] shadow-[0_0_10px_rgba(255,212,38,0.85)]'
                        : 'bg-[#3c59b8] text-white/95'
                    }`}
                  >
                    {num}
                  </span>
                ))
              ) : (
                <span className="text-xs font-bold text-indigo-200 px-2">
                  {sequenceEmpty ?? "All 24 moves used!"}
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                onViewAll();
              }}
              className="w-[56px] h-[56px] -my-2 rounded-full bg-gradient-to-b from-[#387bff] via-[#1d54db] to-[#11359c] border-[2px] border-[#78b0ff] shadow-[0_4px_18px_rgba(56,123,255,0.75)] flex flex-col items-center justify-center text-[10.5px] font-black leading-[1.08] text-white uppercase tracking-tight shrink-0 active:scale-95 transition cursor-pointer"
            >
              <span>VIEW</span>
              <span>ALL</span>
            </button>
          </div>
        </div>

    </>
  );
}
