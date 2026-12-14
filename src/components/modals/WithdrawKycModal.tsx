import React, { useState } from 'react';
import { Banknote, CheckCircle2, ChevronLeft, Clock3, Info, Wallet, X } from 'lucide-react';
import type { DemoBankVerification, PlayerState } from '../../types/app';
import { soundFX } from '../../utils/sound';
import { normalBalance, validAmount } from '../../wallet';
import { MIN_WITHDRAWAL, SAMPLE_ACCOUNTS, matchSampleAccount, type BankForm } from '../../withdrawals';

interface WithdrawKycModalProps {
  player: PlayerState;
  onClose: () => void;
  onBankReview: (account: DemoBankVerification['sampleAccount']) => Promise<boolean>;
  onWithdraw: (amount: number) => Promise<boolean>;
  initialStep?: 'prompt' | 'kyc';
}

const money = (amount: number) =>
  '₹' + amount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const date = (time: number) =>
  new Date(time).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'Asia/Kolkata',
  });

const QUICK_AMOUNTS = [5000, 10000, 25000];

export const WithdrawKycModal: React.FC<WithdrawKycModalProps> = ({
  player,
  onClose,
  onBankReview,
  onWithdraw,
  initialStep = 'prompt',
}) => {
  const bank = player.demoBankVerification;

  const [step, setStep] = useState<'prompt' | 'kyc'>(initialStep);
  const [kycTab, setKycTab] = useState<'mobile' | 'documents'>('documents');
  const [showKycInfo, setShowKycInfo] = useState(false);

  const [form, setForm] = useState<BankForm>({ ifsc: '', name: '', account: '', email: '' });
  const [mobileNumber, setMobileNumber] = useState(
    player.boundPhone ? player.boundPhone.replace(/^91/, '') : ''
  );
  const [otpInput, setOtpInput] = useState('');
  const [sentOtp, setSentOtp] = useState<string | null>(null);
  const [mobileVerified, setMobileVerified] = useState(Boolean(player.boundPhone));
  const [mobileMsg, setMobileMsg] = useState('');

  const [selectedAccount, setSelectedAccount] = useState(bank?.sampleAccount ?? '');
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [msgTone, setMsgTone] = useState<'error' | 'pending' | 'info'>('info');

  const activeAccount = selectedAccount || bank?.sampleAccount || '';
  const details = bank ? SAMPLE_ACCOUNTS[bank.sampleAccount] : null;
  const numericAmount = Number(amount);
  const enough = player.withdrawableBalance >= MIN_WITHDRAWAL;
  const amountValid =
    validAmount(numericAmount) &&
    numericAmount >= MIN_WITHDRAWAL &&
    numericAmount <= player.withdrawableBalance;
  const requests = player.demoWithdrawalRequests ?? [];
  const pendingRequests = requests.filter((request) => request.status === 'pending');

  const fillExample = () => {
    soundFX.playClick();
    const { ifsc, name, account, email } = SAMPLE_ACCOUNTS['example-1'];
    setForm({ ifsc, name, account, email });
    setMsg('');
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setMsg('');

    if (!bank || activeAccount !== bank.sampleAccount) {
      soundFX.playLoss();
      setMsgTone('error');
      setMsg('Please select your linked bank account.');
      return;
    }

    if (!validAmount(numericAmount) || numericAmount < MIN_WITHDRAWAL) {
      soundFX.playLoss();
      setMsgTone('error');
      setMsg('Minimum withdrawal amount is ₹5,000.');
      return;
    }

    if (numericAmount > player.withdrawableBalance) {
      soundFX.playLoss();
      setMsgTone('error');
      setMsg('Insufficient withdrawable winning balance.');
      return;
    }

    setBusy(true);
    try {
      const ok = await onWithdraw(numericAmount);
      if (ok) {
        soundFX.playCoin();
        setAmount('');
        setMsgTone('pending');
        setMsg('Withdrawal submitted! Status: Pending (7–14 days).');
      } else {
        soundFX.playLoss();
        setMsgTone('error');
        setMsg('Unable to submit withdrawal. Minimum ₹5,000 winning balance required.');
      }
    } finally {
      setBusy(false);
    }
  };

  const submitBank = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    const sample = matchSampleAccount(form);
    if (!sample) {
      soundFX.playLoss();
      setMsgTone('error');
      setMsg(
        'Demo mode accepts fictional sample details only. Tap "Fill sample details" below to test.'
      );
      return;
    }
    setBusy(true);
    setMsg('');
    try {
      const ok = await onBankReview(sample);
      if (ok) {
        soundFX.playCoin();
        setSelectedAccount(sample);
        setForm({ ifsc: '', name: '', account: '', email: '' });
        setMsgTone('info');
        setMsg('KYC saved! Enter withdrawal amount (Min ₹5,000) to submit.');
      } else {
        setMsgTone('error');
        setMsg('Unable to save. Please refresh and retry.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSendOtp = () => {
    soundFX.playClick();
    const digits = mobileNumber.replace(/\D/g, '');
    if (digits.length < 10) {
      setMobileMsg('Please enter a valid 10-digit mobile number.');
      return;
    }
    const demoCode = '123456';
    setSentOtp(demoCode);
    setOtpInput(demoCode);
    setMobileMsg(`Demo OTP sent: ${demoCode}`);
  };

  const handleSubmitMobile = (event: React.FormEvent) => {
    event.preventDefault();
    soundFX.playClick();
    const digits = mobileNumber.replace(/\D/g, '');
    if (digits.length < 10) {
      setMobileMsg('Please enter a valid 10-digit mobile number.');
      return;
    }
    if (!mobileVerified && (!sentOtp || otpInput.trim() !== sentOtp)) {
      setMobileMsg('Tap Send OTP and enter the verification code first.');
      return;
    }
    soundFX.playCoin();
    setMobileVerified(true);
    setMobileMsg('Mobile verified! Proceed to Documents to complete KYC.');
    setKycTab('documents');
  };

  // Step 1: Prompt popup over the lobby before opening KYC (matches reference screenshot 1)
  if (!bank && step === 'prompt') {
    return (
      <div
        className="fixed inset-0 z-[85] flex items-center justify-center bg-black/50 px-5"
        onClick={onClose}
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="withdraw-prompt-title"
          className="w-full max-w-[338px] rounded-[4px] overflow-hidden shadow-[0_18px_46px_rgba(0,0,0,0.72)] select-none"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Solid Dark Header */}
          <header className="relative h-[50px] bg-[#11131a] px-4 flex items-center justify-center">
            <h2
              id="withdraw-prompt-title"
              className="text-[21px] font-black tracking-tight text-white"
            >
              Prompt
            </h2>
            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                onClose();
              }}
              aria-label="Close prompt"
              className="absolute right-3 top-1/2 -translate-y-1/2 w-[30px] h-[30px] rounded-full border-[1.75px] border-white text-white flex items-center justify-center hover:bg-white/10 active:scale-90 transition cursor-pointer"
            >
              <X className="w-4 h-4 stroke-[2.4]" />
            </button>
          </header>

          {/* Translucent Charcoal-Slate Body */}
          <div className="bg-[#2c3442]/90 backdrop-blur-[2px] px-6 pt-7 pb-7 text-center">
            <p className="text-[16px] leading-[1.42] font-normal text-white">
              Hello, you must upload the correct beneficiary name + correct IFSC + correct card
              number to withdraw successfully.
            </p>
            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                setStep('kyc');
              }}
              className="mt-6 inline-flex items-center justify-center min-w-[132px] h-[42px] px-6 rounded-[4px] bg-[#00a8f3] hover:bg-[#0096db] active:scale-95 text-[#09131c] text-[16px] font-medium shadow-sm transition cursor-pointer"
            >
              Confirm
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Step 2: Full-screen KYC page (matches reference screenshot 2)
  if (!bank) {
    return (
      <div className="fixed inset-0 z-[85] flex items-center justify-center bg-black/80">
        <div
          role="dialog"
          aria-modal="true"
          aria-label="KYC"
          className="relative w-full sm:max-w-[430px] h-[100dvh] max-h-[100dvh] sm:h-[850px] sm:max-h-[94dvh] bg-[#efefef] flex flex-col overflow-hidden sm:rounded-[22px] sm:border-2 sm:border-slate-700 shadow-2xl"
        >
          {/* Dark Top App Bar */}
          <header className="relative h-[56px] bg-[#1a1d26] px-2 flex items-center justify-between shrink-0 select-none">
            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                onClose();
              }}
              aria-label="Back to lobby"
              className="w-11 h-11 flex items-center justify-center text-white hover:bg-white/10 rounded-full active:scale-90 transition cursor-pointer"
            >
              <ChevronLeft className="w-7 h-7 stroke-[2]" />
            </button>
            <h1 className="text-[20px] font-normal tracking-wide text-white">KYC</h1>
            <div className="w-11 h-11" aria-hidden="true" />
          </header>

          {/* Two-Tab Bar: Mobile | Documents */}
          <nav
            aria-label="KYC sections"
            className="bg-[#efefef] px-4 pt-3.5 pb-1 grid grid-cols-2 shrink-0 select-none"
          >
            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                setKycTab('mobile');
              }}
              aria-current={kycTab === 'mobile' ? 'page' : undefined}
              className="flex flex-col items-center justify-center min-h-[44px] cursor-pointer focus-visible:outline-none"
            >
              <span
                className={`text-[17px] leading-tight transition-colors ${
                  kycTab === 'mobile' ? 'font-bold text-[#3485f7]' : 'font-normal text-[#333333]'
                }`}
              >
                Mobile
              </span>
              <span
                className={`mt-2 h-[2.5px] w-[126px] max-w-[82%] transition-colors ${
                  kycTab === 'mobile' ? 'bg-[#3485f7]' : 'bg-[#333333]'
                }`}
              />
            </button>

            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                setKycTab('documents');
              }}
              aria-current={kycTab === 'documents' ? 'page' : undefined}
              className="flex flex-col items-center justify-center min-h-[44px] cursor-pointer focus-visible:outline-none"
            >
              <span
                className={`text-[17px] leading-tight transition-colors ${
                  kycTab === 'documents'
                    ? 'font-bold text-[#3485f7]'
                    : 'font-normal text-[#333333]'
                }`}
              >
                Documents
              </span>
              <span
                className={`mt-2 h-[2.5px] w-[126px] max-w-[82%] transition-colors ${
                  kycTab === 'documents' ? 'bg-[#3485f7]' : 'bg-[#333333]'
                }`}
              />
            </button>
          </nav>

          {/* Main Form Body */}
          <div className="flex-1 overflow-y-auto px-6 pt-5 pb-8 bg-[#efefef]">
            {kycTab === 'documents' ? (
              <form onSubmit={submitBank} autoComplete="off" className="space-y-3">
                {(
                  [
                    { key: 'ifsc', label: 'ifsc', placeholder: 'IFSC0XXXXXXX' },
                    { key: 'name', label: 'Account Holder Name', placeholder: '' },
                    { key: 'account', label: 'Account Number', placeholder: '' },
                    { key: 'email', label: 'Payee Email', placeholder: '' },
                  ] as const
                ).map((field) => (
                  <label key={field.key} className="block text-[15px] font-normal text-[#2b2b2b]">
                    <span className="block mb-1">{field.label}</span>
                    <div className="flex items-center h-[46px] rounded-[7px] border border-[#9d9d9d] bg-[#ebebeb] px-3 focus-within:border-[#3485f7] focus-within:bg-[#f5f8ff] transition-colors">
                      <input
                        type="text"
                        autoComplete="off"
                        inputMode={field.key === 'account' ? 'numeric' : 'text'}
                        placeholder={field.placeholder}
                        value={form[field.key]}
                        maxLength={field.key === 'account' ? 20 : 80}
                        required={field.key !== 'email'}
                        disabled={busy}
                        onChange={(e) =>
                          setForm((previous) => ({ ...previous, [field.key]: e.target.value }))
                        }
                        className="min-w-0 flex-1 bg-transparent text-[15px] text-[#222222] placeholder:text-[#5c5c5c] focus:outline-none"
                      />
                      <button
                        type="button"
                        aria-label={'Clear ' + field.label}
                        onClick={() => {
                          soundFX.playClick();
                          setForm((previous) => ({ ...previous, [field.key]: '' }));
                        }}
                        disabled={busy}
                        className="-mr-1.5 p-2 flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-50"
                      >
                        <span className="w-[21px] h-[21px] rounded-full bg-[#9eb0cc] hover:bg-[#8297b8] text-white flex items-center justify-center transition-colors">
                          <X className="w-3.5 h-3.5 stroke-[2.5]" />
                        </span>
                      </button>
                    </div>
                  </label>
                ))}

                {/* "what is KYC" trigger row */}
                <div className="pt-4 pb-2 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      soundFX.playClick();
                      setShowKycInfo(true);
                    }}
                    className="inline-flex items-center gap-2.5 text-[#333333] hover:text-[#111111] py-1 cursor-pointer"
                  >
                    <Info className="w-[26px] h-[26px] text-[#666666] stroke-[1.6] shrink-0" />
                    <span className="text-[16px] font-normal">what is KYC</span>
                  </button>
                </div>

                {msg && (
                  <div
                    role="status"
                    className="rounded-[6px] border border-red-200 bg-red-50 px-3 py-2 text-[12px] text-red-700 leading-relaxed flex flex-wrap items-center justify-between gap-2"
                  >
                    <span>{msg}</span>
                    <button
                      type="button"
                      onClick={fillExample}
                      className="text-[#2574e6] font-semibold underline underline-offset-2 shrink-0 cursor-pointer"
                    >
                      Fill sample details
                    </button>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full h-[46px] rounded-[6px] bg-[#3584f7] hover:bg-[#2574e6] active:scale-[0.99] text-white text-[17px] font-normal tracking-wide shadow-sm transition cursor-pointer disabled:opacity-50"
                >
                  {busy ? 'Submitting…' : 'Submit'}
                </button>

                <div className="pt-3 text-center space-y-1">
                  <p className="text-[11px] text-[#7a7f8a] leading-relaxed">
                    Demo wallet — simulated verification only. No bank transfer will occur.
                  </p>
                  <button
                    type="button"
                    onClick={fillExample}
                    disabled={busy}
                    className="text-[12px] font-medium text-[#3584f7] hover:underline underline-offset-2 cursor-pointer disabled:opacity-50"
                  >
                    Fill sample details
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleSubmitMobile} autoComplete="off" className="space-y-3">
                <label className="block text-[15px] font-normal text-[#2b2b2b]">
                  <span className="block mb-1">Mobile Number</span>
                  <div className="flex items-center h-[46px] rounded-[7px] border border-[#9d9d9d] bg-[#ebebeb] px-3 focus-within:border-[#3485f7] focus-within:bg-[#f5f8ff] transition-colors">
                    <span className="text-[15px] text-[#444444] pr-2 mr-2 border-r border-[#bcbcbc] select-none">
                      +91
                    </span>
                    <input
                      type="tel"
                      inputMode="numeric"
                      autoComplete="off"
                      placeholder="10-digit mobile number"
                      value={mobileNumber}
                      maxLength={10}
                      onChange={(e) => setMobileNumber(e.target.value.replace(/\D/g, ''))}
                      className="min-w-0 flex-1 bg-transparent text-[15px] text-[#222222] placeholder:text-[#5c5c5c] focus:outline-none"
                    />
                    <button
                      type="button"
                      aria-label="Clear Mobile Number"
                      onClick={() => {
                        soundFX.playClick();
                        setMobileNumber('');
                      }}
                      className="-mr-1.5 p-2 flex items-center justify-center shrink-0 cursor-pointer"
                    >
                      <span className="w-[21px] h-[21px] rounded-full bg-[#9eb0cc] hover:bg-[#8297b8] text-white flex items-center justify-center transition-colors">
                        <X className="w-3.5 h-3.5 stroke-[2.5]" />
                      </span>
                    </button>
                  </div>
                </label>

                <label className="block text-[15px] font-normal text-[#2b2b2b]">
                  <span className="block mb-1">Verification Code</span>
                  <div className="flex items-center h-[46px] rounded-[7px] border border-[#9d9d9d] bg-[#ebebeb] pl-3 pr-1.5 focus-within:border-[#3485f7] focus-within:bg-[#f5f8ff] transition-colors">
                    <input
                      type="text"
                      inputMode="numeric"
                      autoComplete="off"
                      placeholder="Enter OTP"
                      value={otpInput}
                      maxLength={6}
                      onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, ''))}
                      className="min-w-0 flex-1 bg-transparent text-[15px] text-[#222222] placeholder:text-[#5c5c5c] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleSendOtp}
                      className="px-3 h-[34px] rounded-[5px] bg-[#3584f7] hover:bg-[#2574e6] text-white text-[13px] font-medium shrink-0 cursor-pointer transition-colors"
                    >
                      {sentOtp ? 'Resend' : 'Send OTP'}
                    </button>
                  </div>
                </label>

                {mobileVerified && (
                  <div className="rounded-[6px] border border-emerald-200 bg-emerald-50 px-3 py-2 text-[12px] text-emerald-800 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>Mobile number verified for this account.</span>
                  </div>
                )}

                {mobileMsg && (
                  <p
                    role="status"
                    className="rounded-[6px] border border-blue-200 bg-blue-50 px-3 py-2 text-[12px] text-slate-700"
                  >
                    {mobileMsg}
                  </p>
                )}

                <div className="pt-4 pb-2">
                  <button
                    type="button"
                    onClick={() => {
                      soundFX.playClick();
                      setShowKycInfo(true);
                    }}
                    className="inline-flex items-center gap-2.5 text-[#333333] hover:text-[#111111] py-1 cursor-pointer"
                  >
                    <Info className="w-[26px] h-[26px] text-[#666666] stroke-[1.6] shrink-0" />
                    <span className="text-[16px] font-normal">what is KYC</span>
                  </button>
                </div>

                <button
                  type="submit"
                  className="w-full h-[46px] rounded-[6px] bg-[#3584f7] hover:bg-[#2574e6] active:scale-[0.99] text-white text-[17px] font-normal tracking-wide shadow-sm transition cursor-pointer"
                >
                  Submit
                </button>
              </form>
            )}
          </div>

          {/* "What is KYC" Info Dialog */}
          {showKycInfo && (
            <div
              className="absolute inset-0 z-20 flex items-center justify-center bg-black/55 px-5"
              onClick={() => setShowKycInfo(false)}
            >
              <div
                role="dialog"
                aria-modal="true"
                aria-label="What is KYC"
                className="w-full max-w-[330px] rounded-[6px] overflow-hidden bg-white shadow-2xl"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="h-[46px] bg-[#1a1d26] px-4 flex items-center justify-between text-white">
                  <h2 className="text-[16px] font-semibold">What is KYC?</h2>
                  <button
                    type="button"
                    aria-label="Close KYC info"
                    onClick={() => setShowKycInfo(false)}
                    className="w-7 h-7 rounded-full border border-white/80 flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="p-4 text-[13px] text-[#333333] space-y-2.5 leading-relaxed">
                  <p>
                    KYC (Know Your Customer) verifies your beneficiary name, IFSC code, and account
                    details before unlocking withdrawal requests (minimum ₹5,000, 7–14 days pending
                    review).
                  </p>
                  <p className="text-[#5c6470]">
                    This is a demo game wallet with simulated verification only. Do not enter real
                    bank credentials — use the fictional sample details to test the full flow.
                  </p>
                  <div className="pt-2 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        fillExample();
                        setKycTab('documents');
                        setShowKycInfo(false);
                      }}
                      className="flex-1 h-[40px] rounded-[6px] bg-[#3584f7] hover:bg-[#2574e6] text-white text-[14px] font-medium cursor-pointer"
                    >
                      Fill Sample Details
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowKycInfo(false)}
                      className="px-4 h-[40px] rounded-[6px] border border-slate-300 text-slate-700 text-[14px] font-medium cursor-pointer"
                    >
                      Close
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // Step 3: Full-screen Withdrawal page after KYC (Min ₹5,000 -> Submit -> Pending 7-14 days)
  return (
    <div className="fixed inset-0 z-[85] flex items-center justify-center bg-black/80">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Withdrawal"
        className="relative w-full sm:max-w-[430px] h-[100dvh] max-h-[100dvh] sm:h-[850px] sm:max-h-[94dvh] bg-[#efefef] flex flex-col overflow-hidden sm:rounded-[22px] sm:border-2 sm:border-slate-700 shadow-2xl"
      >
        {/* Dark Top App Bar matching KYC screen */}
        <header className="relative h-[56px] bg-[#1a1d26] px-2 flex items-center justify-between shrink-0 select-none">
          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              onClose();
            }}
            aria-label="Close withdrawal"
            className="w-11 h-11 flex items-center justify-center text-white hover:bg-white/10 rounded-full active:scale-90 transition cursor-pointer"
          >
            <ChevronLeft className="w-7 h-7 stroke-[2]" />
          </button>
          <h1 className="text-[20px] font-normal tracking-wide text-white">Withdraw</h1>
          <div className="w-11 h-11" aria-hidden="true" />
        </header>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4 bg-[#efefef] text-[#222222]">
          {/* Active Pending Status Banner (7-14 Days) */}
          {pendingRequests.length > 0 && (
            <div
              role="status"
              className="rounded-[8px] border border-amber-300 bg-amber-50 p-3.5 space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-[14px] font-bold text-amber-900">
                  <Clock3 className="w-4 h-4 text-amber-600 shrink-0" />
                  Withdrawal Pending (7–14 Days)
                </span>
                <span className="text-[13px] font-bold text-amber-900 tabular-nums">
                  {money(pendingRequests[0].amount)}
                </span>
              </div>
              <p className="text-[12px] text-amber-800 leading-relaxed">
                Your withdrawal request is pending review. Estimated processing time: 7–14 days.
              </p>
              <p className="text-[11px] text-amber-700">
                Review due: {date(pendingRequests[0].reviewAt)} IST
              </p>
            </div>
          )}

          {/* Wallet Balance Summary */}
          <WalletSummary player={player} />

          {/* Linked Bank Account Details */}
          <form onSubmit={submit} className="space-y-4">
            <div className="rounded-[8px] bg-white border border-[#d6d8de] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  className="text-[14px] font-semibold text-[#1f2430] flex items-center gap-2"
                  htmlFor="withdraw-account"
                >
                  <Banknote className="w-4 h-4 text-[#3584f7]" />
                  Linked Bank Account
                </label>
                <span className="text-[12px] font-semibold text-emerald-700 flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" /> KYC Saved
                </span>
              </div>

              <select
                id="withdraw-account"
                value={activeAccount}
                onChange={(e) => setSelectedAccount(e.target.value)}
                disabled={busy}
                required
                className="w-full h-[42px] rounded-[6px] bg-[#f4f5f7] border border-[#b9bec9] px-3 text-[14px] text-[#222222] focus:outline-none focus:border-[#3584f7]"
              >
                <option value={bank.sampleAccount}>
                  {details?.bank} · ****{details?.last4}
                </option>
              </select>

              <dl className="text-[12px] space-y-1 pt-1 border-t border-[#eceef2] text-[#4c5360]">
                <div className="flex justify-between gap-2">
                  <dt>Account Holder</dt>
                  <dd className="font-medium text-[#222222]">{details?.name}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt>IFSC</dt>
                  <dd className="font-medium text-[#222222] tabular-nums">{details?.ifsc}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt>Account Number</dt>
                  <dd className="font-medium text-[#222222] tabular-nums">****{details?.last4}</dd>
                </div>
              </dl>
            </div>

            {/* Withdrawal Amount Input (Min ₹5,000) */}
            <div className="space-y-2">
              <label className="block text-[15px] font-medium text-[#2b2b2b]">
                <span className="flex items-center justify-between gap-2 mb-1">
                  <span>Enter withdrawal amount (₹)</span>
                  <span className="text-[12px] font-normal text-[#555c68]">Min ₹5,000</span>
                </span>
                <div className="flex items-center h-[46px] rounded-[7px] border border-[#9d9d9d] bg-[#ebebeb] px-3 focus-within:border-[#3485f7] focus-within:bg-[#f5f8ff] transition-colors">
                  <span className="text-[16px] font-semibold text-[#333333] mr-2 select-none">
                    ₹
                  </span>
                  <input
                    type="number"
                    inputMode="decimal"
                    min={MIN_WITHDRAWAL}
                    max={player.withdrawableBalance}
                    step="0.01"
                    value={amount}
                    onChange={(e) => {
                      setAmount(e.target.value);
                      if (msg) setMsg('');
                    }}
                    disabled={busy}
                    placeholder="Minimum ₹5,000"
                    className="min-w-0 flex-1 bg-transparent text-[16px] font-semibold text-[#222222] placeholder:font-normal placeholder:text-[#666666] tabular-nums focus:outline-none"
                    required
                  />
                  {amount && (
                    <button
                      type="button"
                      aria-label="Clear amount"
                      onClick={() => {
                        soundFX.playClick();
                        setAmount('');
                      }}
                      className="-mr-1.5 p-2 flex items-center justify-center shrink-0 cursor-pointer"
                    >
                      <span className="w-[21px] h-[21px] rounded-full bg-[#9eb0cc] text-white flex items-center justify-center">
                        <X className="w-3.5 h-3.5 stroke-[2.5]" />
                      </span>
                    </button>
                  )}
                </div>
              </label>

              {/* Quick Select Amounts */}
              <div className="grid grid-cols-4 gap-2">
                {QUICK_AMOUNTS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      soundFX.playClick();
                      setAmount(String(preset));
                      setMsg('');
                    }}
                    className={`h-[34px] rounded-[6px] border text-[12px] font-semibold tabular-nums transition cursor-pointer ${
                      Number(amount) === preset
                        ? 'bg-[#3584f7] border-[#3584f7] text-white'
                        : 'bg-white border-[#c8cdd6] text-[#333333] hover:border-[#3584f7]'
                    }`}
                  >
                    ₹{preset.toLocaleString('en-IN')}
                  </button>
                ))}
                <button
                  type="button"
                  disabled={busy || !enough}
                  onClick={() => {
                    soundFX.playClick();
                    setAmount(String(Math.floor(player.withdrawableBalance * 100) / 100));
                    setMsg('');
                  }}
                  className="h-[34px] rounded-[6px] border border-[#c8cdd6] bg-white text-[12px] font-semibold text-[#3584f7] hover:border-[#3584f7] disabled:opacity-45 cursor-pointer"
                >
                  All
                </button>
              </div>

              {!enough && (
                <p className="text-[12px] text-amber-800 bg-amber-50 border border-amber-200 rounded-[6px] px-3 py-2">
                  Minimum winning balance required: ₹5,000. Bonuses cannot be withdrawn.
                </p>
              )}

              <p className="text-[12px] text-[#555c68]">
                Processing time after submit: <strong className="text-[#222222]">7–14 days (Pending)</strong>.
              </p>
            </div>

            {msg && (
              <div
                role="status"
                className={`rounded-[6px] border px-3 py-2.5 text-[12px] font-medium leading-relaxed ${
                  msgTone === 'error'
                    ? 'border-red-200 bg-red-50 text-red-700'
                    : msgTone === 'pending'
                      ? 'border-amber-300 bg-amber-50 text-amber-900'
                      : 'border-blue-200 bg-blue-50 text-blue-800'
                }`}
              >
                {msg}
              </div>
            )}

            <button
              type="submit"
              disabled={busy || !amountValid || activeAccount !== bank.sampleAccount}
              className="w-full h-[46px] rounded-[6px] bg-[#3584f7] hover:bg-[#2574e6] active:scale-[0.99] text-white text-[16px] font-medium tracking-wide shadow-sm transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {busy ? 'Submitting…' : 'Submit Withdrawal'}
            </button>

            <p className="text-[11px] text-[#7a7f8a] text-center leading-relaxed">
              Minimum withdrawal {money(MIN_WITHDRAWAL)}. Demo wallet: verification and 7–14 day
              pending status are simulated; no real bank transfers.
            </p>
          </form>

          {/* Withdrawal History */}
          {requests.length > 0 && (
            <section className="space-y-2 pt-1">
              <h2 className="text-[14px] font-semibold text-[#1f2430]">Withdrawal History</h2>
              {requests.map((request) => (
                <article
                  key={request.id}
                  className="rounded-[8px] border border-[#d6d8de] bg-white p-3 space-y-1"
                >
                  <div className="flex items-center justify-between gap-2 text-[14px] font-bold">
                    <span className="tabular-nums text-[#1a1d26]">{money(request.amount)}</span>
                    <span
                      className={
                        request.status === 'pending' ? 'text-amber-700' : 'text-emerald-700'
                      }
                    >
                      {request.status === 'pending' ? 'Pending (7–14 days)' : 'Review complete'}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#555c68]">
                    Submitted: {date(request.submittedAt)} IST
                  </p>
                  <p className="text-[11px] text-[#555c68]">
                    {request.status === 'pending'
                      ? 'Estimated processing: 7–14 days'
                      : 'Simulation complete — no payment sent.'}
                  </p>
                  {request.status === 'pending' && (
                    <p className="text-[11px] text-amber-800">
                      Review due: {date(request.reviewAt)} IST
                    </p>
                  )}
                </article>
              ))}
            </section>
          )}
        </div>
      </div>
    </div>
  );
};

function WalletSummary({ player }: { player: PlayerState }) {
  return (
    <div className="rounded-[8px] bg-[#1a1d26] text-white p-3.5 text-left shadow-sm">
      <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-white/10">
        <div>
          <div className="text-[12px] text-slate-300">Withdrawable Winning Balance</div>
          <div className="text-[24px] font-bold text-[#ffd541] tabular-nums">
            {money(player.withdrawableBalance)}
          </div>
        </div>
        <Wallet className="w-8 h-8 text-[#3584f7] shrink-0" />
      </div>
      <div className="flex items-center justify-between gap-2 pt-2 text-[12px] text-slate-300">
        <span>Normal / Bonus Balance</span>
        <strong className="tabular-nums text-white">{money(normalBalance(player))}</strong>
      </div>
      <div className="flex items-center justify-between gap-2 pt-1 text-[12px] text-slate-300">
        <span>Total Playable Balance</span>
        <strong className="tabular-nums text-white">{money(player.balance)}</strong>
      </div>
    </div>
  );
}
