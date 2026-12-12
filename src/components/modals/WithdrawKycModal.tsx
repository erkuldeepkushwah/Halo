import React, { useState } from 'react';
import {
  ChevronLeft,
  Eye,
  EyeOff,
  Info,
  Lock,
  ShieldCheck,
  Smartphone,
  Wallet,
  X,
} from 'lucide-react';
import { PlayerState } from '../../types/app';
import { soundFX } from '../../utils/sound';

interface WithdrawKycModalProps {
  player: PlayerState;
  onClose: () => void;
  onWithdraw: (amount: number, destination: string) => boolean;
}

const KYC_STORAGE_KEY = 'royal_ludo_kyc_v1';

interface KycSaved {
  mobileVerified: boolean;
  docsVerified: boolean;
  phone: string;
  ifsc: string;
  holderName: string;
  accountNumber: string;
  email: string;
}

export const WithdrawKycModal: React.FC<WithdrawKycModalProps> = ({
  player,
  onClose,
  onWithdraw,
}) => {
  const [savedKyc, setSavedKyc] = useState<KycSaved>(() => {
    try {
      const raw = localStorage.getItem(KYC_STORAGE_KEY);
      if (raw) return JSON.parse(raw) as KycSaved;
    } catch {
      // ignore
    }
    return {
      mobileVerified: false,
      docsVerified: false,
      phone: '',
      ifsc: '',
      holderName: '',
      accountNumber: '',
      email: '',
    };
  });

  // Always show exact Prompt dialog first when KYC documents aren't verified yet (screenshot 22-53-37)
  const [view, setView] = useState<'prompt' | 'kyc' | 'withdraw_form'>(
    savedKyc.docsVerified ? 'withdraw_form' : 'prompt'
  );
  const [kycTab, setKycTab] = useState<'mobile' | 'documents'>('mobile');

  // Mobile tab state (screenshot 22-53-43)
  const [phone, setPhone] = useState(savedKyc.phone);
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [otpInput, setOtpInput] = useState('');
  const [generatedOtp, setGeneratedOtp] = useState<string | null>(null);

  // Documents tab state (screenshot 22-53-46)
  const [ifsc, setIfsc] = useState(savedKyc.ifsc);
  const [holderName, setHolderName] = useState(savedKyc.holderName);
  const [accountNumber, setAccountNumber] = useState(savedKyc.accountNumber);
  const [payeeEmail, setPayeeEmail] = useState(savedKyc.email);
  const [showKycInfo, setShowKycInfo] = useState(false);

  // Withdraw form state (after KYC completed)
  const [withdrawAmt, setWithdrawAmt] = useState('100');
  const [msg, setMsg] = useState<string | null>(null);

  const persistKyc = (next: KycSaved) => {
    setSavedKyc(next);
    try {
      localStorage.setItem(KYC_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const flash = (text: string) => {
    setMsg(text);
    window.setTimeout(() => {
      setMsg((c) => (c === text ? null : c));
    }, 2600);
  };

  // --- VIEW 1: EXACT PROMPT DIALOG (Screenshot 22-53-37) ---
  if (view === 'prompt') {
    return (
      <div
        className="fixed inset-0 z-[85] flex items-center justify-center bg-black/70 p-4"
        onClick={onClose}
      >
        <div
          className="w-full max-w-[355px] rounded-md bg-[#343c4a] shadow-2xl overflow-hidden select-none"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Dark Header Bar */}
          <div className="relative bg-[#191d25] py-3 px-4 flex items-center justify-center">
            <h2 className="text-[19px] font-black text-white tracking-wide">Prompt</h2>
            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                onClose();
              }}
              aria-label="Close Prompt"
              className="absolute right-3 w-7 h-7 rounded-full border-2 border-white text-white flex items-center justify-center cursor-pointer active:scale-90"
            >
              <X className="w-4 h-4 stroke-[2.8]" />
            </button>
          </div>

          {/* Body Text + Sky-Blue Confirm Button */}
          <div className="px-6 py-7 text-center space-y-6">
            <p className="text-[16px] leading-snug font-medium text-white">
              Hello, you must upload the correct beneficiary name + correct IFCS + correct card
              number to withdraw successfully.
            </p>
            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                setView('kyc');
                setKycTab('mobile');
              }}
              className="w-36 py-2.5 rounded-[4px] bg-[#00a2e8] hover:bg-[#0594d4] text-[15px] font-semibold text-slate-950 shadow active:scale-95 transition cursor-pointer"
            >
              Confirm
            </button>
          </div>
        </div>
      </div>
    );
  }

  // --- VIEW 2: EXACT FULL-SCREEN KYC PAGE (Screenshots 22-53-43 & 22-53-46) ---
  if (view === 'kyc') {
    return (
      <div className="fixed inset-0 z-[85] flex items-center justify-center bg-black/80">
        <div className="relative w-full sm:max-w-[420px] h-[100dvh] max-h-[100dvh] sm:h-[850px] sm:max-h-[94dvh] bg-[#f2f2f2] flex flex-col overflow-hidden select-none sm:rounded-[22px] sm:border-2 sm:border-slate-700 shadow-2xl">
          {/* Top Dark Header Bar */}
          <div className="relative bg-[#1f232e] h-[54px] px-3 flex items-center justify-center shrink-0">
            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                onClose();
              }}
              aria-label="Back"
              className="absolute left-3 p-1 text-white active:scale-90 cursor-pointer"
            >
              <ChevronLeft className="w-6 h-6" />
            </button>
            <span className="text-[19px] font-medium text-white">KYC</span>
          </div>

          {/* Mobile | Documents Tabs */}
          <div className="bg-[#f2f2f2] px-10 pt-5 pb-3 grid grid-cols-2 gap-10">
            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                setKycTab('mobile');
              }}
              className={`pb-2 text-[15px] font-bold border-b-2 transition cursor-pointer ${
                kycTab === 'mobile'
                  ? 'text-[#3b82f6] border-[#3b82f6]'
                  : 'text-slate-800 border-slate-800'
              }`}
            >
              Mobile
            </button>
            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                setKycTab('documents');
              }}
              className={`pb-2 text-[15px] font-bold border-b-2 transition cursor-pointer ${
                kycTab === 'documents'
                  ? 'text-[#3b82f6] border-[#3b82f6]'
                  : 'text-slate-800 border-slate-800'
              }`}
            >
              Documents
            </button>
          </div>

          {/* Tab Body */}
          <div className="flex-1 overflow-y-auto px-6 pt-3 pb-6">
            {kycTab === 'mobile' ? (
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-full bg-[#f8dbd8] flex items-center justify-center">
                    <Smartphone className="w-6 h-6 text-[#e46044]" />
                  </div>
                  <span className="text-[16px] font-medium text-slate-900">Verify Your Mobile</span>
                </div>

                <p className="text-[13px] leading-snug text-[#94a8c4]">
                  Please use the phone number wihich is bounded with Pay TM account
                </p>

                {/* Phone Number Input */}
                <div className="flex items-center rounded-[5px] border border-[#96a9c4] bg-white px-3 h-[44px]">
                  <Smartphone className="w-5 h-5 text-[#6682a6] shrink-0" />
                  <span className="mx-2.5 h-5 w-[1px] bg-[#96a9c4]" />
                  <input
                    type="tel"
                    placeholder="Phone number"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="flex-1 bg-transparent text-[14px] text-slate-800 placeholder:text-slate-500 focus:outline-none"
                  />
                </div>

                {/* Password Input */}
                <div className="flex items-center rounded-[5px] border border-[#96a9c4] bg-white px-3 h-[44px]">
                  <Lock className="w-5 h-5 text-[#6682a6] shrink-0" />
                  <span className="mx-2.5 h-5 w-[1px] bg-[#96a9c4]" />
                  <input
                    type={showPwd ? 'text' : 'password'}
                    placeholder="Password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="flex-1 bg-transparent text-[14px] text-slate-800 placeholder:text-slate-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPwd((s) => !s)}
                    className="text-[#994356] cursor-pointer"
                  >
                    {showPwd ? <Eye className="w-5 h-5" /> : <EyeOff className="w-5 h-5" />}
                  </button>
                </div>

                {/* OTP Input + Orange OTP Button */}
                <div className="flex items-center gap-1.5">
                  <div className="flex-1 flex items-center rounded-[5px] border border-[#96a9c4] bg-white px-3 h-[44px]">
                    <ShieldCheck className="w-5 h-5 text-[#6682a6] shrink-0" />
                    <span className="mx-2.5 h-5 w-[1px] bg-[#96a9c4]" />
                    <input
                      type="text"
                      placeholder="Password enter OTP"
                      value={otpInput}
                      onChange={(e) => setOtpInput(e.target.value)}
                      className="flex-1 min-w-0 bg-transparent text-[14px] text-slate-800 placeholder:text-slate-500 focus:outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      soundFX.playClick();
                      const code = String(1000 + Math.floor(Math.random() * 9000));
                      setGeneratedOtp(code);
                      setOtpInput(code);
                      flash(`Demo OTP sent: ${code}`);
                    }}
                    className="w-[74px] h-[44px] rounded-[5px] bg-[#f26a1b] hover:bg-[#df5d12] text-white text-[15px] font-semibold active:scale-95 transition cursor-pointer shrink-0"
                  >
                    OTP
                  </button>
                </div>

                {/* Centered Blue Upgrade Button */}
                <div className="pt-4 flex justify-center">
                  <button
                    type="button"
                    onClick={() => {
                      if (phone.trim().length < 6) {
                        flash('Please enter your mobile number.');
                        return;
                      }
                      if (!otpInput.trim() && !generatedOtp) {
                        flash('Tap OTP to get your verification code.');
                        return;
                      }
                      soundFX.playWin();
                      persistKyc({ ...savedKyc, phone: phone.trim(), mobileVerified: true });
                      flash('Mobile verified! Now complete Documents tab.');
                      setKycTab('documents');
                    }}
                    className="w-[155px] h-[42px] rounded-[4px] bg-[#3686f7] hover:bg-[#2574e6] text-white text-[16px] font-medium shadow active:scale-95 transition cursor-pointer"
                  >
                    Upgrade
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3.5">
                {[
                  {
                    label: 'ifsc',
                    placeholder: 'IFSC0XXXXXXX',
                    value: ifsc,
                    setter: setIfsc,
                  },
                  {
                    label: 'Account Holder Name',
                    placeholder: '',
                    value: holderName,
                    setter: setHolderName,
                  },
                  {
                    label: 'Account Number',
                    placeholder: '',
                    value: accountNumber,
                    setter: setAccountNumber,
                  },
                  {
                    label: 'Payee Email',
                    placeholder: '',
                    value: payeeEmail,
                    setter: setPayeeEmail,
                  },
                ].map((field) => (
                  <div key={field.label}>
                    <label className="block text-[14px] text-slate-800 mb-1">{field.label}</label>
                    <div className="flex items-center rounded-[6px] border border-slate-400 bg-[#ededed] px-3 h-[44px]">
                      <input
                        type="text"
                        placeholder={field.placeholder}
                        value={field.value}
                        onChange={(e) => field.setter(e.target.value)}
                        className="flex-1 bg-transparent text-[14px] text-slate-800 placeholder:text-slate-500 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => field.setter('')}
                        aria-label={`Clear ${field.label}`}
                        className="w-5 h-5 rounded-full bg-[#a2b2cc] text-white flex items-center justify-center cursor-pointer active:scale-90 shrink-0"
                      >
                        <X className="w-3.5 h-3.5 stroke-[2.5]" />
                      </button>
                    </div>
                  </div>
                ))}

                {/* what is KYC info row */}
                <button
                  type="button"
                  onClick={() => setShowKycInfo((v) => !v)}
                  className="flex items-center gap-2 pt-2 text-[14px] text-slate-700 cursor-pointer"
                >
                  <Info className="w-6 h-6 text-slate-500 stroke-[1.6]" />
                  <span>what is KYC</span>
                </button>

                {showKycInfo && (
                  <div className="rounded-lg bg-blue-50 border border-blue-200 p-2.5 text-xs text-slate-700">
                    KYC (Know Your Customer) links your beneficiary name, IFSC code, and bank
                    account so withdrawals can be processed cleanly in this demo wallet.
                  </div>
                )}

                {/* Full-width Blue Submit Button */}
                <div className="pt-3">
                  <button
                    type="button"
                    onClick={() => {
                      if (!ifsc.trim() || !holderName.trim() || !accountNumber.trim()) {
                        flash('Please fill IFSC, Account Holder Name, and Account Number.');
                        return;
                      }
                      soundFX.playWin();
                      persistKyc({
                        ...savedKyc,
                        ifsc: ifsc.trim().toUpperCase(),
                        holderName: holderName.trim(),
                        accountNumber: accountNumber.trim(),
                        email: payeeEmail.trim(),
                        docsVerified: true,
                      });
                      setView('withdraw_form');
                    }}
                    className="w-full h-[46px] rounded-[6px] bg-[#3686f7] hover:bg-[#2574e6] text-white text-[16px] font-medium shadow active:scale-98 transition cursor-pointer"
                  >
                    Submit
                  </button>
                </div>
              </div>
            )}

            {msg && (
              <div className="mt-4 rounded-lg bg-slate-800 text-amber-200 text-xs font-semibold px-3 py-2 text-center">
                {msg}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // --- VIEW 3: WITHDRAW FORM (After KYC verified) ---
  return (
    <div
      className="fixed inset-0 z-[85] flex items-center justify-center bg-black/75 p-3"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[366px] rounded-xl border-2 border-[#e5b34b] bg-gradient-to-b from-[#0f5c41] via-[#0a4330] to-[#06291d] shadow-2xl overflow-hidden select-none"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 py-3 bg-gradient-to-b from-[#147451] to-[#0b4b34] border-b border-amber-300/35">
          <h2 className="font-arcade text-[21px] text-[#ffe87a]">WITHDRAW</h2>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-gradient-to-b from-[#ffe27a] to-[#c77508] text-[#5e2200] flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5 stroke-[3]" />
          </button>
        </div>

        <div className="p-4 space-y-3">
          <div className="rounded-lg bg-black/35 border border-emerald-300/20 p-3 flex items-center justify-between">
            <div>
              <div className="text-[11px] text-emerald-200/80">Withdrawable Balance</div>
              <div className="text-[22px] font-black text-[#ffd541] tabular-nums">
                ₹{player.balance.toFixed(2)}
              </div>
            </div>
            <Wallet className="w-8 h-8 text-amber-300" />
          </div>

          <div className="rounded-lg bg-emerald-950/60 border border-emerald-400/30 px-3 py-2 text-xs text-emerald-100 flex items-center justify-between">
            <div>
              <div className="font-bold text-amber-200">{savedKyc.holderName}</div>
              <div className="text-[10.5px] text-emerald-200/80">
                {savedKyc.ifsc} · ****{savedKyc.accountNumber.slice(-4)}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setView('kyc');
                setKycTab('documents');
              }}
              className="px-2 py-1 rounded bg-white/10 text-[10px] font-bold text-amber-200 cursor-pointer"
            >
              Edit KYC
            </button>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-emerald-100 mb-1">Amount (₹)</label>
            <input
              type="number"
              min="1"
              value={withdrawAmt}
              onChange={(e) => setWithdrawAmt(e.target.value)}
              className="w-full rounded-lg bg-black/40 border border-emerald-400/35 px-3 py-2 text-sm text-white font-bold tabular-nums focus:outline-none focus:border-amber-300"
            />
          </div>

          {msg && (
            <div className="rounded-lg bg-black/45 border border-amber-300/40 px-3 py-2 text-xs text-amber-200 font-semibold">
              {msg}
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              const val = Number(withdrawAmt);
              if (!val || val <= 0) {
                flash('Enter a valid amount.');
                return;
              }
              const ok = onWithdraw(val, `${savedKyc.holderName} (${savedKyc.ifsc})`);
              if (ok) {
                soundFX.playCoin();
                flash(`Withdrawal of ₹${val.toFixed(2)} submitted!`);
              } else {
                soundFX.playLoss();
                flash('Insufficient balance. Try Add Cash or win a game first!');
              }
            }}
            className="btn-withdraw-3d w-full py-2.5 rounded-xl text-[15px] font-black text-[#0b4403] active:scale-97 transition cursor-pointer"
          >
            CONFIRM WITHDRAW
          </button>
        </div>
      </div>
    </div>
  );
};
