import React, { useEffect, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Headphones,
  RefreshCw,
  X,
} from 'lucide-react';
import { ModalType, PlayerState } from '../../types/app';
import { soundFX } from '../../utils/sound';

export type AddCashMode = 'add_cash' | 'chip_dealer';

export interface AddCashPayload {
  mode: AddCashMode;
  amount: number;
  cashBonus: number;
  extraBonus: number;
  totalGet: number;
  utr?: string;
}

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
const UPI_ID = 'z-walk@ptyes';

interface AddCashModalProps {
  player: PlayerState;
  onClose: () => void;
  onOpenModal: (modal: ModalType) => void;
  onAddCash: (payload: AddCashPayload) => Promise<boolean>;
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
  onAddCash,
}) => {
  const [tab, setTab] = useState<AddCashMode>('add_cash');
  const [selectedAddCashAmount, setSelectedAddCashAmount] = useState<number>(1000);
  const [selectedChipDealerAmount, setSelectedChipDealerAmount] = useState<number>(100);
  const [showQrStep, setShowQrStep] = useState(false);
  const [countdown, setCountdown] = useState<number>(QR_COUNTDOWN_SECONDS);
  const [utrInput, setUtrInput] = useState('');
  const [copiedUpi, setCopiedUpi] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [showHowTo, setShowHowTo] = useState(false);

  const options = tab === 'add_cash' ? ADD_CASH_OPTIONS : CHIP_DEALER_OPTIONS;
  const currentAmount =
    tab === 'add_cash' ? selectedAddCashAmount : selectedChipDealerAmount;
  const selectedOption =
    options.find((opt) => opt.amount === currentAmount) || options[0];
  const totalGet =
    selectedOption.amount + selectedOption.cashBonus + selectedOption.extraBonus;

  useEffect(() => {
    if (!showQrStep) return;
    setCountdown(QR_COUNTDOWN_SECONDS);
    setStatusMsg(null);
    const interval = window.setInterval(() => {
      setCountdown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(interval);
  }, [showQrStep]);

  const handleSelectOption = (amount: number) => {
    soundFX.playClick();
    if (tab === 'add_cash') {
      setSelectedAddCashAmount(amount);
    } else {
      setSelectedChipDealerAmount(amount);
    }
  };

  const handleOpenQr = () => {
    soundFX.playClick();
    setUtrInput('');
    setStatusMsg(null);
    setCountdown(QR_COUNTDOWN_SECONDS);
    setShowQrStep(true);
  };

  const handleCopyUpi = () => {
    soundFX.playClick();
    try {
      void navigator.clipboard?.writeText(UPI_ID);
    } catch {
      // ignore clipboard errors in restricted iframes
    }
    setCopiedUpi(true);
    window.setTimeout(() => setCopiedUpi(false), 1800);
  };

  const handleConfirmPayment = async () => {
    if (submitting || countdown <= 0) return;
    setSubmitting(true);
    setStatusMsg(null);
    try {
      const ok = await onAddCash({
        mode: tab,
        amount: selectedOption.amount,
        cashBonus: selectedOption.cashBonus,
        extraBonus: selectedOption.extraBonus,
        totalGet,
        utr: utrInput.trim() || undefined,
      });
      if (ok) {
        onClose();
      } else {
        setStatusMsg('Could not add balance right now. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[85] flex items-center justify-center bg-black/80">
      <div className="relative w-full sm:max-w-[420px] h-[100dvh] max-h-[100dvh] sm:h-[850px] sm:max-h-[94dvh] bg-[#f7f2f1] flex flex-col overflow-hidden select-none sm:rounded-[22px] sm:border-2 sm:border-[#8e1711] shadow-2xl">
        {/* Top Crimson Header Bar matching screenshots */}
        <header className="relative h-[58px] bg-[#b62018] px-3 flex items-center justify-between shrink-0 shadow-[0_2px_6px_rgba(0,0,0,0.18)]">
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
            className="w-10 h-10 flex items-center justify-center text-[#f4c644] active:scale-90 transition cursor-pointer"
          >
            <ChevronLeft className="w-7 h-7 stroke-[2.5]" />
          </button>

          <h1 className="absolute left-1/2 -translate-x-1/2 text-[22px] font-bold text-[#ffdc26] tracking-wide">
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
              className="w-[38px] h-[38px] rounded-full border-[2px] border-[#e6bb54] bg-[#8f1711] flex items-center justify-center text-[#ffdf7a] active:scale-90 transition cursor-pointer shadow-inner"
            >
              <svg
                viewBox="0 0 24 24"
                className="w-[22px] h-[22px]"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.9"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <rect x="4" y="4" width="13" height="16" rx="2" fill="#e58d3c" fillOpacity="0.25" />
                <path d="M8 4.5h5a1 1 0 0 1 1 1V6H7v-.5a1 1 0 0 1 1-1Z" />
                <path d="M7.5 10h6" />
                <path d="M7.5 13.5h3.5" />
                <circle cx="16.5" cy="16.5" r="4.2" fill="#8f1711" />
                <text
                  x="16.5"
                  y="18.6"
                  textAnchor="middle"
                  fontSize="6.5"
                  fontWeight="800"
                  fill="#ffdf7a"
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
              className="w-[38px] h-[38px] rounded-full border-[2px] border-[#e6bb54] bg-[#8f1711] flex items-center justify-center text-[#ffdf7a] active:scale-90 transition cursor-pointer shadow-inner"
            >
              <Headphones className="w-[21px] h-[21px] stroke-[2.2]" />
            </button>
          </div>
        </header>

        {!showQrStep ? (
          /* ================= ACCOUNT / AMOUNT SELECTION VIEW ================= */
          <div className="flex-1 flex flex-col overflow-y-auto">
            {/* Red Pill Banner: Total Withdraw */}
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
                {/* Left Total Get */}
                <div className="w-[31%] text-center border-r border-[#deb058] pr-1.5 shrink-0">
                  <div className="text-[13px] font-normal text-[#5e503c] leading-tight">
                    Total Get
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
                        Cash Amount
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
                    Tip:&quot;Chip Dealer&quot; will not upgrade the VIP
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
                      1. Choose your amount and tap <strong>Add Cash</strong>.<br />
                      2. Scan the <strong>Halo Ludo Fund</strong> UPI QR code within 5 minutes.<br />
                      3. Tap <strong>Confirm Payment</strong> to credit your wallet balance.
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
          /* ================= HALO LUDO FUND QR PAYMENT VIEW ================= */
          <div className="flex-1 flex flex-col overflow-y-auto px-3 py-3">
            {/* Order Summary Strip */}
            <div className="rounded-[8px] bg-[#fbe0a6] border border-[#ebd08f] px-3 py-2 flex items-center justify-between mb-3 shrink-0">
              <div>
                <div className="text-[11.5px] font-semibold text-[#6b5532]">
                  {tab === 'add_cash' ? 'Add Cash Payment' : 'Chip Dealer Payment'}
                </div>
                <div className="text-[17px] font-extrabold text-[#2e2418] tabular-nums">
                  Pay ₹{selectedOption.amount.toLocaleString('en-IN')}
                </div>
              </div>
              <div className="text-right">
                <div className="text-[11.5px] font-semibold text-[#6b5532]">Total Get</div>
                <div className="text-[17px] font-extrabold text-[#1c8f22] tabular-nums">
                  +₹{totalGet.toLocaleString('en-IN')}
                </div>
              </div>
            </div>

            {/* White QR Card with "Halo Ludo Fund" above QR & 5-Min Countdown below QR */}
            <div className="rounded-[12px] bg-white border border-[#e6dcd9] shadow-sm px-4 py-4 flex flex-col items-center">
              {/* Heading ABOVE QR */}
              <div className="text-center mb-2.5">
                <div className="inline-flex items-center gap-1.5 rounded-full bg-[#b62018] px-4 py-1 text-[15px] font-extrabold tracking-wide text-[#ffdc26] shadow-xs">
                  Halo Ludo Fund
                </div>
                <p className="mt-1 text-[12px] font-medium text-[#6e6460]">
                  Scan QR with any UPI App (PhonePe, GPay, Paytm, BHIM)
                </p>
              </div>

              {/* QR Image from /public/assets/sprites/teenpatti/qr.png */}
              <div className="relative w-[260px] h-[236px] rounded-[10px] border-2 border-[#f0e4c8] bg-white overflow-hidden shadow-inner flex items-center justify-center">
                <img
                  src="/assets/sprites/teenpatti/qr.png"
                  alt="Halo Ludo Fund UPI QR Code"
                  className={`w-[260px] h-[236px] object-cover object-[50%_52%] block transition-opacity ${
                    countdown <= 0 ? 'opacity-25 grayscale' : 'opacity-100'
                  }`}
                />
                {countdown <= 0 && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-white/80 p-4 text-center">
                    <div className="text-[15px] font-extrabold text-[#b62018] mb-2">
                      QR Code Expired
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        soundFX.playClick();
                        setCountdown(QR_COUNTDOWN_SECONDS);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-md bg-[#3ec43f] px-4 py-2 text-xs font-bold text-white shadow active:scale-95 transition cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      Refresh QR (05:00)
                    </button>
                  </div>
                )}
              </div>

              {/* 5-Minute Countdown Timer BELOW QR */}
              <div
                role="timer"
                aria-live="polite"
                className={`mt-3 w-full max-w-[260px] rounded-[8px] border px-3 py-2 flex items-center justify-between ${
                  countdown <= 60
                    ? 'bg-red-50 border-red-200 text-[#b62018]'
                    : 'bg-[#fff9eb] border-[#f0d89d] text-[#7a4b00]'
                }`}
              >
                <span className="flex items-center gap-1.5 text-[12.5px] font-bold">
                  <Clock className="w-4 h-4 shrink-0" />
                  <span>{countdown > 0 ? 'Time Remaining' : 'Session Expired'}</span>
                </span>
                <span className="text-[19px] font-black tabular-nums tracking-wider">
                  {formatCountdown(countdown)}
                </span>
              </div>

              {/* Countdown progress bar */}
              <div className="mt-1.5 w-full max-w-[260px] h-1.5 rounded-full bg-[#efe7e4] overflow-hidden">
                <div
                  className={`h-full transition-all duration-1000 ${
                    countdown <= 60 ? 'bg-[#d92b21]' : 'bg-[#39be3c]'
                  }`}
                  style={{ width: `${(countdown / QR_COUNTDOWN_SECONDS) * 100}%` }}
                />
              </div>

              {/* Copy UPI ID Helper */}
              <button
                type="button"
                onClick={handleCopyUpi}
                className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-[#e3d9d6] bg-[#faf7f6] px-3 py-1 text-[12px] font-bold text-[#4a4240] active:scale-95 transition cursor-pointer"
              >
                {copiedUpi ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#36be3a]" />
                    <span className="text-[#238f27]">Copied {UPI_ID}</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-[#8a7d78]" />
                    <span>UPI ID: {UPI_ID}</span>
                  </>
                )}
              </button>
            </div>

            {/* Optional UTR & Confirm Payment CTA */}
            <div className="mt-3 space-y-2.5">
              <div className="rounded-[8px] bg-white border border-[#e3d9d6] px-3 py-2 flex items-center gap-2">
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={16}
                  placeholder="Enter 12-digit UTR / Ref No. (optional)"
                  value={utrInput}
                  onChange={(e) => setUtrInput(e.target.value)}
                  className="flex-1 bg-transparent text-[13.5px] font-medium text-[#2d2624] placeholder:text-[#9c928e] focus:outline-none"
                />
                {utrInput && (
                  <button
                    type="button"
                    onClick={() => setUtrInput('')}
                    aria-label="Clear UTR"
                    className="text-[#9c928e] hover:text-[#554c49] cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              {statusMsg && (
                <div className="rounded-md bg-red-50 border border-red-200 px-3 py-2 text-xs font-semibold text-[#b62018] text-center">
                  {statusMsg}
                </div>
              )}

              <button
                type="button"
                disabled={submitting || countdown <= 0}
                onClick={handleConfirmPayment}
                className="w-full h-[50px] rounded-[6px] bg-[#3ec43f] hover:bg-[#35b436] disabled:opacity-50 disabled:cursor-not-allowed text-white text-[17px] font-bold tracking-wide active:scale-[0.99] transition cursor-pointer shadow-xs"
              >
                {submitting
                  ? 'Adding Balance…'
                  : `I Have Paid · Add ₹${totalGet.toLocaleString('en-IN')}`}
              </button>

              <button
                type="button"
                onClick={() => {
                  soundFX.playClick();
                  setShowQrStep(false);
                }}
                className="w-full py-2 text-[13px] font-semibold text-[#756b67] hover:text-[#3d3634] cursor-pointer"
              >
                Change Amount
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
