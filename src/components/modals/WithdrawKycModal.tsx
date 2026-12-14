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

export const WithdrawKycModal: React.FC<WithdrawKycModalProps> = ({
  player,
  onClose,
  onBankReview,
  onWithdraw,
  initialStep = 'prompt',
}) => {
  const bank = player.demoBankVerification;
  const verified = bank?.status === 'verified';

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

  const [selectedAccount, setSelectedAccount] = useState('');
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  const details = bank ? SAMPLE_ACCOUNTS[bank.sampleAccount] : null;
  const numericAmount = Number(amount);
  const enough = player.withdrawableBalance >= MIN_WITHDRAWAL;
  const amountValid =
    validAmount(numericAmount) &&
    numericAmount >= MIN_WITHDRAWAL &&
    numericAmount <= player.withdrawableBalance;
  const requests = player.demoWithdrawalRequests ?? [];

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
    setBusy(true);
    try {
      const ok =
        verified &&
        selectedAccount === bank?.sampleAccount &&
        amountValid &&
        (await onWithdraw(numericAmount));
      if (ok) {
        soundFX.playCoin();
        setAmount('');
        setMsg('Withdrawal request submitted. Processing: 7–14 days.');
      } else {
        soundFX.playLoss();
        setMsg('Unable to submit. Check the bank status and winning balance.');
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
        setForm({ ifsc: '', name: '', account: '', email: '' });
        setMsg('Bank details submitted. Verification pending: 5–7 days.');
      } else {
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
                    details before unlocking withdrawal requests.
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

  return (
    <div
      className="fixed inset-0 z-[85] flex items-center justify-center bg-black/75 p-3"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Withdrawal"
        className="w-full max-w-[366px] max-h-[92dvh] rounded-xl border-2 border-[#e5b34b] bg-gradient-to-b from-[#0f5c41] via-[#0a4330] to-[#06291d] shadow-2xl overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 py-3 bg-gradient-to-b from-[#147451] to-[#0b4b34] border-b border-amber-300/35">
          <h2 className="font-arcade text-[21px] text-[#ffe87a]">WITHDRAW</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close withdrawal"
            className="w-8 h-8 rounded-full bg-gradient-to-b from-[#ffe27a] to-[#c77508] text-[#5e2200] flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5 stroke-[3]" />
          </button>
        </div>
        <div className="p-4 space-y-3 text-emerald-100">
          <WalletSummary player={player} />
          <div className="rounded-lg bg-black/35 border border-emerald-300/25 p-2.5 flex items-start gap-2 text-[11px] leading-relaxed">
            <Info className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
            <p>
              <strong className="text-amber-200">
                Minimum withdrawal {money(MIN_WITHDRAWAL)}
              </strong>
              <br />
              Demo wallet: verification and processing are simulated; no real bank transfers. Only
              game winnings qualify.
            </p>
          </div>
          <form onSubmit={submit} className="space-y-3">
            <div className="rounded-lg bg-emerald-950/60 border border-emerald-400/30 p-3 space-y-2">
              <label
                className="font-bold text-amber-200 text-sm flex items-center gap-2"
                htmlFor="withdraw-account"
              >
                <Banknote className="w-4 h-4" /> Select Bank Account
              </label>
              <select
                id="withdraw-account"
                value={selectedAccount}
                onChange={(e) => setSelectedAccount(e.target.value)}
                disabled={busy || !verified}
                required={verified}
                className="w-full rounded-lg bg-[#092e25] border border-emerald-400/40 px-3 py-2 text-sm text-white disabled:opacity-60"
              >
                <option value="">Select account</option>
                <option value={bank.sampleAccount}>
                  {details?.bank} · ****{details?.last4}
                </option>
              </select>
              <dl className="text-xs space-y-1.5">
                <div className="flex justify-between gap-2">
                  <dt className="text-emerald-200/80">Account Holder</dt>
                  <dd>{details?.name}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-emerald-200/80">IFSC</dt>
                  <dd>{details?.ifsc}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-emerald-200/80">Account Number</dt>
                  <dd>****{details?.last4}</dd>
                </div>
              </dl>
            </div>
            {!verified ? (
              <div
                role="status"
                className="rounded-lg border border-amber-400/50 bg-amber-950/60 p-3 space-y-1"
              >
                <div className="flex items-center gap-2 text-amber-200 text-sm font-bold">
                  <Clock3 className="w-5 h-5" /> Bank Verification Pending
                </div>
                <p className="text-xs">Estimated verification: 5–7 days</p>
                <p className="text-xs">Review due: {date(bank.reviewAt)} IST</p>
                <p className="text-xs text-amber-100/80">
                  Withdrawal is locked until the simulated verification completes.
                </p>
              </div>
            ) : (
              <>
                <div
                  role="status"
                  className="rounded-lg border border-emerald-400/50 bg-emerald-900/50 p-2.5 flex items-center gap-2 text-emerald-200 text-sm font-bold"
                >
                  <CheckCircle2 className="w-5 h-5 shrink-0" /> Bank Verification Complete
                </div>
                <label className="block text-xs font-bold">
                  Enter withdrawal amount (₹)
                  <input
                    type="number"
                    inputMode="decimal"
                    min={MIN_WITHDRAWAL}
                    max={player.withdrawableBalance}
                    step="0.01"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    disabled={!enough || busy}
                    placeholder="Minimum ₹5,000"
                    className="mt-1 w-full rounded-lg bg-black/40 border border-emerald-400/35 px-3 py-2.5 text-sm text-white font-bold tabular-nums focus:outline-none focus:border-amber-300 disabled:opacity-50"
                    required
                  />
                </label>
                {!enough && (
                  <p className="text-xs text-amber-200">
                    Minimum winning balance required: ₹5,000. Bonuses cannot be withdrawn.
                  </p>
                )}
                <p className="text-xs">Estimated processing: 7–14 days.</p>
                <button
                  type="submit"
                  disabled={busy || !amountValid || selectedAccount !== bank.sampleAccount}
                  className="btn-withdraw-3d w-full py-2.5 rounded-xl text-[15px] font-black text-[#0b4403] disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {busy ? 'SUBMITTING…' : 'SUBMIT WITHDRAWAL'}
                </button>
              </>
            )}
          </form>
          {msg && (
            <div
              role="status"
              className="rounded-lg bg-black/45 border border-amber-300/40 px-3 py-2 text-xs text-amber-200 font-semibold"
            >
              {msg}
            </div>
          )}
          {requests.length > 0 && (
            <section className="space-y-2">
              <h3 className="font-bold text-sm text-amber-200">Withdrawal History</h3>
              {requests.map((request) => (
                <article
                  key={request.id}
                  className="rounded-lg border border-emerald-300/25 bg-black/30 p-3 space-y-1"
                >
                  <div className="flex justify-between gap-2 text-sm font-bold">
                    <span>{money(request.amount)}</span>
                    <span
                      className={
                        request.status === 'pending' ? 'text-amber-200' : 'text-emerald-300'
                      }
                    >
                      {request.status === 'pending' ? 'Pending' : 'Review complete'}
                    </span>
                  </div>
                  <p className="text-[11px]">Submitted: {date(request.submittedAt)} IST</p>
                  <p className="text-[11px]">
                    {request.status === 'pending'
                      ? 'Estimated processing: 7–14 days'
                      : 'Simulation complete — no payment sent.'}
                  </p>
                  {request.status === 'pending' && (
                    <p className="text-[11px]">Review due: {date(request.reviewAt)} IST</p>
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
    <div className="rounded-lg bg-black/35 border border-emerald-300/20 p-3 text-left">
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/10">
        <div>
          <div className="text-[11px] text-emerald-200/80">Withdrawable Winning Balance</div>
          <div className="text-[24px] font-black text-[#ffd541] tabular-nums">
            {money(player.withdrawableBalance)}
          </div>
        </div>
        <Wallet className="w-8 h-8 text-amber-300 shrink-0" />
      </div>
      <div className="flex items-center justify-between gap-2 pt-2 text-xs text-emerald-100">
        <span>Normal / Bonus Balance</span>
        <strong className="tabular-nums">{money(normalBalance(player))}</strong>
      </div>
      <div className="flex items-center justify-between gap-2 pt-1 text-xs text-emerald-100">
        <span>Total Playable Balance</span>
        <strong className="tabular-nums">{money(player.balance)}</strong>
      </div>
    </div>
  );
}
