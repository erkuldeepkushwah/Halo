import React, { useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Headphones,
  RefreshCw,
} from 'lucide-react';
import { ModalType, PlayerState } from '../../types/app';
import { soundFX } from '../../utils/sound';

export type AddCashMode = 'add_cash' | 'chip_dealer';

interface AddCashOption {
  amount: number;
  badge?: string;
  cashBonus: number;
  extraBonus: number;
}

const ADD_CASH_OPTIONS: AddCashOption[] = [
  { amount: 100, cashBonus: 0, extraBonus: 0 },
  { amount: 300, badge: '+ 2%', cashBonus: 3, extraBonus: 3 },
  { amount: 500, badge: '+ 3%', cashBonus: 5, extraBonus: 10 },
  { amount: 1000, badge: '+ 5%', cashBonus: 20, extraBonus: 30 },
  { amount: 3000, badge: '+ 5%', cashBonus: 60, extraBonus: 90 },
  { amount: 5000, badge: '+ 8%', cashBonus: 150, extraBonus: 250 },
  { amount: 10000, badge: '+ 8%', cashBonus: 300, extraBonus: 500 },
  { amount: 20000, badge: '+ 10%', cashBonus: 800, extraBonus: 1200 },
];

const CHIP_DEALER_OPTIONS: AddCashOption[] = [
  { amount: 100, badge: '+ 5%', cashBonus: 5, extraBonus: 0 },
  { amount: 500, badge: '+ 6%', cashBonus: 30, extraBonus: 0 },
  { amount: 1000, badge: '+ 7%', cashBonus: 70, extraBonus: 0 },
  { amount: 3000, badge: '+ 8%', cashBonus: 240, extraBonus: 0 },
  { amount: 5000, badge: '+ 9%', cashBonus: 450, extraBonus: 0 },
  { amount: 10000, badge: '+ 10%', cashBonus: 1000, extraBonus: 0 },
  { amount: 20000, badge: '+ 12%', cashBonus: 2400, extraBonus: 0 },
];

const QR_COUNTDOWN_SECONDS = 5 * 60;

interface AddCashModalProps {
  player: PlayerState;
  onClose: () => void;
  onOpenModal: (modal: ModalType) => void;
}

function formatCountdown(seconds: number): string {
  const safe = Math.max(0, seconds);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const AddCashModal: React.FC<AddCashModalProps> = ({
  player,
  onClose,
  onOpenModal,
}) => {
  const [tab, setTab] = useState<AddCashMode>('add_cash');
  const [selectedAddCashAmount, setSelectedAddCashAmount] = useState<number>(1000);
  const [selectedChipDealerAmount, setSelectedChipDealerAmount] = useState<number>(100);
  const [showQrStep, setShowQrStep] = useState(false);
  const [countdown, setCountdown] = useState<number>(QR_COUNTDOWN_SECONDS);
  const [expiresAt, setExpiresAt] = useState<number>(0);
  const [submitted, setSubmitted] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [showHowTo, setShowHowTo] = useState(false);

  const options = tab === 'add_cash' ? ADD_CASH_OPTIONS : CHIP_DEALER_OPTIONS;
  const currentAmount =
    tab === 'add_cash' ? selectedAddCashAmount : selectedChipDealerAmount;
  const selectedOption =
    options.find((opt) => opt.amount === currentAmount) || options[0];
  const totalGet =
    selectedOption.amount + selectedOption.cashBonus + selectedOption.extraBonus;

  // Absolute deadline keeps the timer accurate when the mobile browser is backgrounded.
  useEffect(() => {
    if (!showQrStep || !expiresAt || submitted) return;
    const tick = () => setCountdown(Math.max(0, Math.ceil((expiresAt - Date.now()) / 1000)));
    tick();
    const interval = window.setInterval(tick, 250);
    return () => window.clearInterval(interval);
  }, [showQrStep, expiresAt, submitted]);

  const handleSelectOption = (amount: number) => {
    soundFX.playClick();
    if (tab === 'add_cash') {
      setSelectedAddCashAmount(amount);
    } else {
      setSelectedChipDealerAmount(amount);
    }
  };

  const resetSession = () => {
    setStatusMsg(null);
    setSubmitted(false);
    setCountdown(QR_COUNTDOWN_SECONDS);
    setExpiresAt(Date.now() + QR_COUNTDOWN_SECONDS * 1000);
  };

  const handleOpenQr = () => {
    soundFX.playClick();
    resetSession();
    setShowQrStep(true);
  };

  const handleSubmit = () => {
    if (submitted || countdown <= 0 || Date.now() >= expiresAt) return;
    soundFX.playClick();
    setSubmitted(true);
    setStatusMsg('Test submitted. No payment was taken and your balance is unchanged.');
  };

  return (
    <div className="fixed inset-0 z-[85] flex items-center justify-center bg-black/80">
      <div
        className={`relative w-full sm:max-w-[420px] h-[100dvh] max-h-[100dvh] sm:h-[850px] sm:max-h-[94dvh] flex flex-col overflow-hidden select-none sm:rounded-[22px] sm:border-2 sm:border-[#8e1711] shadow-2xl ${
          showQrStep ? 'bg-[#ebebeb]' : 'bg-[#f7f2f1]'
        }`}
      >
        {/* Top Crimson Header Bar matching screenshots */}
        <header
          className={`relative h-[58px] px-3 flex items-center justify-between shrink-0 shadow-[0_2px_6px_rgba(0,0,0,0.18)] ${
            showQrStep ? 'bg-[#c60000]' : 'bg-[#b62018]'
          }`}
        >
          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              if (showQrStep) {
                setShowQrStep(false);
              } else {
                onClose();
              }
            }}
            aria-label={showQrStep ? 'Back to Account' : 'Back to Lobby'}
            className={`w-10 h-10 flex items-center justify-center active:scale-90 transition cursor-pointer ${
              showQrStep ? 'text-[#ffe600]' : 'text-[#f4c644]'
            }`}
          >
            <ChevronLeft className="w-7 h-7 stroke-[2.6]" />
          </button>

          <h1
            className={`absolute left-1/2 -translate-x-1/2 font-bold tracking-wide ${
              showQrStep
                ? 'text-[23px] text-[#ffe600]'
                : 'text-[22px] text-[#ffdc26]'
            }`}
          >
            Account
          </h1>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                onOpenModal('records');
              }}
              aria-label="Records"
              className={`w-[38px] h-[38px] rounded-full border-[2px] flex items-center justify-center active:scale-90 transition cursor-pointer ${
                showQrStep
                  ? 'border-[#ffe600] bg-transparent text-[#ffe600]'
                  : 'border-[#e6bb54] bg-[#8f1711] text-[#ffdf7a] shadow-inner'
              }`}
            >
              <svg
                viewBox="0 0 24 24"
                className="w-[21px] h-[21px]"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.9"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <rect
                  x="4"
                  y="4"
                  width="13"
                  height="16"
                  rx="2"
                  fill={showQrStep ? 'none' : '#e58d3c'}
                  fillOpacity={showQrStep ? '0' : '0.25'}
                />
                <path d="M8 4.5h5a1 1 0 0 1 1 1V6H7v-.5a1 1 0 0 1 1-1Z" />
                <path d="M7.5 10h6" />
                <path d="M7.5 13.5h3.5" />
                <circle cx="16.5" cy="16.5" r="4.2" fill={showQrStep ? '#c60000' : '#8f1711'} />
                <text
                  x="16.5"
                  y="18.6"
                  textAnchor="middle"
                  fontSize="6.5"
                  fontWeight="800"
                  fill={showQrStep ? '#ffe600' : '#ffdf7a'}
                  stroke="none"
                >
                  ₹
                </text>
              </svg>
            </button>
            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                onOpenModal('support');
              }}
              aria-label="Customer Support"
              className={`w-[38px] h-[38px] rounded-full border-[2px] flex items-center justify-center active:scale-90 transition cursor-pointer ${
                showQrStep
                  ? 'border-[#ffe600] bg-transparent text-[#ffe600]'
                  : 'border-[#e6bb54] bg-[#8f1711] text-[#ffdf7a] shadow-inner'
              }`}
            >
              <Headphones className="w-[21px] h-[21px] stroke-[2.2]" />
            </button>
          </div>
        </header>

        {!showQrStep ? (
          /* ================= ACCOUNT / AMOUNT SELECTION VIEW ================= */
          <div className="flex-1 flex flex-col overflow-y-auto">
            {/* Red Pill Banner: Total Withdraw */}
            <div role="status" className="mx-2.5 mt-2 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-center text-xs font-bold text-amber-900">Demo only · Payments disabled. No balance will be added.</div>
            <div className="px-2.5 pt-2 pb-2 shrink-0">
              <div className="w-full rounded-full bg-[#b62018] px-2 py-1.5 flex items-center gap-2.5 shadow-xs">
                <div className="w-8 h-8 rounded-full bg-[#6d0d08] flex items-center justify-center shrink-0">
                  <svg viewBox="0 0 28 28" className="w-6 h-6" fill="none">
                    <circle cx="16" cy="9" r="5.5" fill="#ffd93b" />
                    <text
                      x="16"
                      y="11.5"
                      textAnchor="middle"
                      fontSize="7.5"
                      fontWeight="900"
                      fill="#751708"
                    >
                      ₹
                    </text>
                    <path
                      d="M5 17.5c2.2-1.8 4.8-1.4 7-.3l4.2 1.2c1.6.4 3.5-.3 5.2-1.4.8-.5 1.7.4 1.1 1.2-1.6 2.1-4.3 3.7-7.2 3.7-2.4 0-4.7-.7-6.8-1.5-1.4-.5-2.5-.5-3.5.1v-3Z"
                      fill="#f5a623"
                    />
                  </svg>
                </div>
                <div className="flex items-baseline gap-1.5 min-w-0">
                  <span className="text-[14.5px] font-medium text-white whitespace-nowrap">
                    Total Withdraw:
                  </span>
                  <span className="text-[18px] font-extrabold text-[#ffdc26] tabular-nums tracking-tight truncate">
                    ₹{player.withdrawableBalance.toFixed(2)}
                  </span>
                </div>
              </div>
            </div>

            {/* White Card: Add Cash / Chip Dealer Tabs + Golden Breakdown Bar */}
            <div className="mx-1.5 rounded-[8px] bg-white px-2.5 pt-2.5 pb-3 shadow-[0_1px_2px_rgba(0,0,0,0.04)] shrink-0">
              <div className="flex items-center justify-center gap-2.5 mb-2.5">
                <button
                  type="button"
                  onClick={() => {
                    soundFX.playClick();
                    setTab('add_cash');
                  }}
                  className={`h-[40px] min-w-[106px] px-4 rounded-[4px] text-[15px] font-bold transition cursor-pointer ${
                    tab === 'add_cash'
                      ? 'bg-[#39be3c] text-white border border-[#39be3c]'
                      : 'bg-white text-[#111111] border border-[#dadada]'
                  }`}
                >
                  Add Cash
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundFX.playClick();
                    setTab('chip_dealer');
                  }}
                  className={`h-[40px] min-w-[106px] px-4 rounded-[4px] text-[15px] font-bold transition cursor-pointer ${
                    tab === 'chip_dealer'
                      ? 'bg-[#39be3c] text-white border border-[#39be3c]'
                      : 'bg-white text-[#111111] border border-[#dadada]'
                  }`}
                >
                  Chip Dealer
                </button>
              </div>

              {/* Warm Peach / Gold Breakdown Strip */}
              <div className="rounded-[5px] bg-[#fbe0a6] px-2 py-2.5 flex items-center">
                {/* Left Preview Total */}
                <div className="w-[31%] text-center border-r border-[#deb058] pr-1.5 shrink-0">
                  <div className="text-[13px] font-normal text-[#5e503c] leading-tight">
                    Preview Total
                  </div>
                  <div className="mt-1 text-[18px] font-semibold text-[#42382b] tabular-nums leading-tight">
                    ₹ {totalGet.toLocaleString('en-IN')}
                  </div>
                </div>

                {/* Right Formula Breakdown */}
                {tab === 'add_cash' ? (
                  <div className="flex-1 flex items-center justify-around pl-1.5 text-center">
                    <div>
                      <div className="text-[12.5px] font-normal text-[#5e503c] leading-tight whitespace-nowrap">
                        Test Amount
                      </div>
                      <div className="mt-1 text-[17px] font-semibold text-[#42382b] tabular-nums leading-tight">
                        ₹ {selectedOption.amount.toLocaleString('en-IN')}
                      </div>
                    </div>
                    <span className="text-[#d68928] text-[20px] font-bold leading-none pt-2">
                      +
                    </span>
                    <div>
                      <div className="text-[12.5px] font-normal text-[#5e503c] leading-tight">
                        Cash
                      </div>
                      <div className="mt-1 text-[17px] font-semibold text-[#42382b] tabular-nums leading-tight">
                        ₹ {selectedOption.cashBonus.toLocaleString('en-IN')}
                      </div>
                    </div>
                    <span className="text-[#d68928] text-[20px] font-bold leading-none pt-2">
                      +
                    </span>
                    <div>
                      <div className="text-[12.5px] font-normal text-[#5e503c] leading-tight">
                        Bonus
                      </div>
                      <div className="mt-1 text-[17px] font-semibold text-[#42382b] tabular-nums leading-tight">
                        ₹ {selectedOption.extraBonus.toLocaleString('en-IN')}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="flex-1 flex items-center justify-around px-3 text-center">
                    <div>
                      <div className="text-[13px] font-normal text-[#5e503c] leading-tight whitespace-nowrap">
                        Cash Amount
                      </div>
                      <div className="mt-1 text-[18px] font-semibold text-[#42382b] tabular-nums leading-tight">
                        ₹ {selectedOption.amount.toLocaleString('en-IN')}
                      </div>
                    </div>
                    <span className="text-[#d68928] text-[22px] font-bold leading-none pt-2">
                      +
                    </span>
                    <div>
                      <div className="text-[13px] font-normal text-[#5e503c] leading-tight">
                        Cash
                      </div>
                      <div className="mt-1 text-[18px] font-semibold text-[#42382b] tabular-nums leading-tight">
                        ₹ {selectedOption.cashBonus.toLocaleString('en-IN')}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* White Card: 3-Column Amount Grid */}
            <div className="mx-1.5 mt-3 rounded-[8px] bg-white px-2.5 pt-4 pb-10 shadow-[0_1px_2px_rgba(0,0,0,0.04)] shrink-0">
              <div className="grid grid-cols-3 gap-x-2 gap-y-4">
                {options.map((opt) => {
                  const isSelected = opt.amount === selectedOption.amount;
                  const label =
                    tab === 'add_cash'
                      ? `₹ ${opt.amount.toLocaleString('en-IN')}`
                      : `₹${opt.amount.toLocaleString('en-IN')}`;
                  return (
                    <button
                      key={`${tab}-${opt.amount}`}
                      type="button"
                      onClick={() => handleSelectOption(opt.amount)}
                      className={`relative h-[48px] rounded-[4px] flex items-center justify-center text-[17px] tabular-nums transition active:scale-[0.97] cursor-pointer ${
                        isSelected
                          ? 'bg-[#36be3a] text-white border border-[#36be3a] font-semibold shadow-xs'
                          : 'bg-[#fdf9ec] text-[#7c7466] border border-[#efe2be] font-medium'
                      }`}
                    >
                      {opt.badge && (
                        <span className="pointer-events-none absolute -top-2.5 right-[-2px] rounded-full bg-[#f4671b] px-2.5 py-[1.5px] text-[11px] font-bold leading-tight text-white shadow-xs">
                          {opt.badge}
                          <span
                            aria-hidden="true"
                            className="absolute -bottom-[4px] right-3 w-0 h-0 border-l-[4px] border-l-transparent border-r-[4px] border-r-transparent border-t-[5px] border-t-[#f4671b]"
                          />
                        </span>
                      )}
                      <span>{label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Bottom Section: Chip Dealer Tip + How to Add Cash + Green Add Cash CTA */}
            <div className="mt-auto px-3 pt-4 pb-3 shrink-0">
              {tab === 'chip_dealer' && (
                <>
                  <p className="text-center text-[15px] font-extrabold text-[#1a1a1a] leading-snug mb-6 px-2">
                    Tip:&quot;Chip Dealer&quot; preview will not upgrade the VIP
                    <br />
                    and Scratch Card level!
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      soundFX.playClick();
                      setShowHowTo((prev) => !prev);
                    }}
                    className="mb-2.5 w-full rounded-[6px] border border-[#b3acaa] bg-[#f7f2f1] px-3 py-2 flex items-center justify-between text-[#5b5654] active:bg-black/5 transition cursor-pointer"
                  >
                    <span className="flex items-center gap-3">
                      <span className="w-8 h-8 rounded-full border border-[#6cb8e6] flex items-center justify-center text-[#59afe3] shrink-0">
                        <svg
                          viewBox="0 0 24 24"
                          className="w-4 h-4"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <rect x="3" y="5" width="18" height="14" rx="2" />
                          <path d="M7 5v14M17 5v14M3 9.5h4M17 9.5h4M3 14.5h4M17 14.5h4" />
                          <polygon points="10.5,9.5 14.5,12 10.5,14.5" fill="currentColor" />
                        </svg>
                      </span>
                      <span className="text-[15px] font-medium">How to Add Cash ?</span>
                    </span>
                    <ChevronRight className="w-5 h-5 text-[#7a7472]" />
                  </button>
                  {showHowTo && (
                    <div className="mb-2.5 rounded-[6px] bg-white border border-[#e3d9d6] p-3 text-[12.5px] text-[#4c4543] leading-relaxed shadow-xs">
                      1. Choose a test amount and tap <strong>Add Cash</strong>.<br />
                      2. Preview the non-payment QR and timer.<br />
                      3. Tap <strong>Submit</strong>. No funds are accepted or credited.
                    </div>
                  )}
                </>
              )}

              <button
                type="button"
                onClick={handleOpenQr}
                className="w-full h-[52px] rounded-[6px] bg-[#3ec43f] hover:bg-[#35b436] text-white text-[20px] font-medium tracking-wide active:scale-[0.99] transition cursor-pointer shadow-xs"
              >
                Add Cash
              </button>
            </div>
          </div>
        ) : (
          /* ================= QR VIEW (EXACT REFERENCE CSS + SELECTED AMOUNT) ================= */
          <div className="flex-1 flex flex-col overflow-y-auto p-2.5 bg-[#ebebeb]">
            {/* Outer White Rounded Sheet */}
            <div className="flex-1 flex flex-col justify-between gap-3 rounded-[18px] bg-white border border-[#e0e0e0] shadow-[0_2px_8px_rgba(0,0,0,0.05)] p-3.5">
              {/* Top Selected Amount Card */}
              <div className="w-full rounded-[14px] border-[1.5px] border-[#d9be5b] bg-[#fffbf0] px-4 py-2.5 flex items-center justify-between shrink-0">
                <div>
                  <div className="text-[12px] font-bold text-[#7a6100] leading-tight">
                    Selected Amount
                  </div>
                  <div className="mt-0.5 text-[26px] font-black text-[#111111] tabular-nums leading-none tracking-tight">
                    ₹{selectedOption.amount.toLocaleString('en-IN')}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[12px] font-bold text-[#7a6100] leading-tight">
                    Total Get
                  </div>
                  <div className="mt-0.5 text-[22px] font-extrabold text-[#009900] tabular-nums leading-none">
                    ₹{totalGet.toLocaleString('en-IN')}
                  </div>
                  {selectedOption.cashBonus + selectedOption.extraBonus > 0 && (
                    <div className="mt-1 text-[11px] font-bold text-[#c60000] tabular-nums leading-none">
                      +₹{(selectedOption.cashBonus + selectedOption.extraBonus).toLocaleString('en-IN')} Bonus
                    </div>
                  )}
                </div>
              </div>

              {/* Centered Golden-Bordered QR Card */}
              <div className="flex-1 flex items-center justify-center py-1">
                <div className="w-full max-w-[348px] rounded-[20px] border-[1.8px] border-[#a98b00] bg-white px-4 pt-5 pb-3.5 flex flex-col items-center">
                  {/* Cropped QR Code + UPI ID from qr.png */}
                  <div className="relative w-full max-w-[252px] aspect-[481/550] overflow-hidden bg-white">
                    <img
                      src="/assets/sprites/teenpatti/qr.png"
                      alt="UPI QR code"
                      referrerPolicy="no-referrer"
                      className={`absolute w-[159.88%] max-w-none h-auto -left-[29.94%] -top-[104%] block transition-opacity ${
                        countdown <= 0 ? 'opacity-25 grayscale' : 'opacity-100'
                      }`}
                    />
                    {countdown <= 0 && (
                      <div className="absolute inset-0 flex flex-col items-center justify-center bg-white/85 p-4 text-center">
                        <div className="text-[14px] font-extrabold text-[#c60000] mb-2">
                          Session Expired
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            soundFX.playClick();
                            resetSession();
                          }}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#009900] px-4 py-2 text-xs font-bold text-white shadow active:scale-95 transition cursor-pointer"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          Restart (05:00)
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Soft Green Time Remaining Bar */}
                  <div
                    role="timer"
                    aria-live="polite"
                    className="mt-3 w-full rounded-[10px] bg-[#e6f5e3] px-3.5 py-2 flex items-center justify-between"
                  >
                    <span className="flex items-center gap-2 text-[13.5px] font-bold text-[#111111] whitespace-nowrap">
                      <Clock className="w-[19px] h-[19px] text-[#111111] stroke-[2.2] shrink-0" />
                      <span>
                        {submitted
                          ? 'Submitted'
                          : countdown > 0
                          ? 'Time Remaining'
                          : 'Session Expired'}
                      </span>
                    </span>
                    <span className="text-[25px] font-extrabold text-[#c80000] tabular-nums leading-none tracking-tight">
                      {formatCountdown(countdown)}
                    </span>
                  </div>

                  {/* Bright Green Countdown Progress Bar */}
                  <div className="mt-2.5 w-full h-[8px] rounded-full bg-[#e4e4e4] overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-1000 ${
                        countdown <= 60 ? 'bg-[#c80000]' : 'bg-[#00a800]'
                      }`}
                      style={{ width: `${(countdown / QR_COUNTDOWN_SECONDS) * 100}%` }}
                    />
                  </div>

                  {/* Pay via UPI Apps Box */}
                  <div className="mt-3 w-full rounded-[12px] border border-[#d6d6d6] bg-white px-2.5 pt-2 pb-2.5">
                    <div className="text-center text-[11.5px] font-bold text-[#111111] leading-none mb-2">
                      Pay via UPI Apps
                    </div>
                    <div className="flex items-center justify-between gap-1 px-0.5">
                      {/* PhonePe */}
                      <div className="flex items-center gap-1 shrink-0">
                        <span className="w-[18px] h-[18px] rounded-full bg-[#5f259f] text-white text-[10.5px] font-bold flex items-center justify-center leading-none">
                          पे
                        </span>
                        <span className="text-[10.5px] font-bold text-[#2b1055] whitespace-nowrap">
                          PhonePe
                        </span>
                      </div>

                      <span className="h-3.5 w-px bg-[#d6d6d6] shrink-0" aria-hidden="true" />

                      {/* G Pay */}
                      <div className="flex items-center gap-0.5 shrink-0">
                        <svg viewBox="0 0 24 24" className="w-[13px] h-[13px] shrink-0" aria-hidden="true">
                          <path
                            fill="#4285F4"
                            d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47a5.53 5.53 0 0 1-2.4 3.63v3h3.88c2.27-2.09 3.54-5.17 3.54-8.87Z"
                          />
                          <path
                            fill="#34A853"
                            d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.09A12 12 0 0 0 12 24Z"
                          />
                          <path
                            fill="#FBBC05"
                            d="M5.28 14.29A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.57.38-2.29V6.62H1.29A12 12 0 0 0 0 12c0 1.94.46 3.77 1.29 5.38l3.99-3.09Z"
                          />
                          <path
                            fill="#EA4335"
                            d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.29 6.62l3.99 3.09c.95-2.85 3.6-4.96 6.72-4.96Z"
                          />
                        </svg>
                        <span className="text-[11px] font-semibold text-[#3c4043] whitespace-nowrap">
                          Pay
                        </span>
                      </div>

                      <span className="h-3.5 w-px bg-[#d6d6d6] shrink-0" aria-hidden="true" />

                      {/* Paytm */}
                      <div className="flex items-center shrink-0 text-[12px] font-black tracking-tight leading-none whitespace-nowrap">
                        <span className="text-[#002970]">Pay</span>
                        <span className="text-[#00baf2]">tm</span>
                      </div>

                      <span className="h-3.5 w-px bg-[#d6d6d6] shrink-0" aria-hidden="true" />

                      {/* BHIM */}
                      <div className="flex items-center shrink-0">
                        <span className="text-[11.5px] font-extrabold italic tracking-tight text-[#3d3d3d] leading-none whitespace-nowrap">
                          BHIM
                        </span>
                        <svg viewBox="0 0 14 14" className="w-[11px] h-[11px] -ml-0.5 shrink-0" aria-hidden="true">
                          <polygon points="1,1 7,7 1,13 3.5,13 9.5,7 3.5,1" fill="#f37920" />
                          <polygon points="5,1 11,7 5,13 7.5,13 13.5,7 7.5,1" fill="#0f8b44" />
                        </svg>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Bottom Full-Width Green Submit Button */}
              <div className="shrink-0 space-y-2">
                {statusMsg && (
                  <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs font-semibold text-emerald-800 text-center">
                    {statusMsg}
                  </div>
                )}

                <button
                  type="button"
                  disabled={submitted || countdown <= 0}
                  onClick={handleSubmit}
                  className="w-full h-[52px] rounded-[10px] bg-[#009900] hover:bg-[#008500] disabled:opacity-50 disabled:cursor-not-allowed text-white text-[22px] font-bold tracking-wide active:scale-[0.99] transition cursor-pointer"
                >
                  {submitted ? 'Submitted' : 'Submit'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

