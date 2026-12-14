import React, { useState } from 'react';
import { Check, Eye, EyeOff, Lock, Smartphone, X } from 'lucide-react';
import { soundFX } from '../../utils/sound';

export type AuthModalMode = 'login' | 'register' | 'retrieve';

export interface StoredAccount {
  phone: string;
  password: string;
  playerId: string;
  playerName: string;
  createdAt: number;
}

const ACCOUNTS_KEY = 'royal_ludo_accounts_v1';
const REMEMBER_KEY = 'royal_ludo_remember_v1';

export function loadStoredAccounts(): StoredAccount[] {
  try {
    const raw = localStorage.getItem(ACCOUNTS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed as StoredAccount[];
    }
  } catch {
    // ignore storage errors
  }
  return [];
}

export function saveStoredAccounts(accounts: StoredAccount[]): void {
  try {
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
  } catch {
    // ignore storage errors
  }
}

function loadRememberedCredentials(): { phone: string; password: string; remember: boolean } {
  try {
    const raw = localStorage.getItem(REMEMBER_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { phone?: string; password?: string; remember?: boolean };
      return {
        phone: parsed.phone || '',
        password: parsed.password || '',
        remember: Boolean(parsed.remember),
      };
    }
  } catch {
    // ignore
  }
  return { phone: '', password: '', remember: false };
}

interface AuthModalsProps {
  initialMode: AuthModalMode;
  bindOnly?: boolean;
  onClose: () => void;
  onAuthSuccess: (account: {
    phone: string;
    playerId?: string;
    playerName?: string;
    isNew?: boolean;
    isBind?: boolean;
  }) => void;
  onToast?: (msg: string) => void;
}

export const AuthModals: React.FC<AuthModalsProps> = ({
  initialMode,
  bindOnly = false,
  onClose,
  onAuthSuccess,
  onToast,
}) => {
  const remembered = loadRememberedCredentials();
  const [mode, setMode] = useState<AuthModalMode>(initialMode);
  const [phone, setPhone] = useState(initialMode === 'login' ? remembered.phone : '');
  const [password, setPassword] = useState(initialMode === 'login' ? remembered.password : '');
  const [remember, setRemember] = useState(remembered.remember);
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const switchMode = (next: AuthModalMode) => {
    soundFX.playClick();
    setErrorMsg(null);
    setSuccessMsg(null);
    setShowPassword(false);
    if (next === 'login') {
      const rem = loadRememberedCredentials();
      setPhone(rem.phone || phone);
      setPassword(rem.password || '');
      setRemember(rem.remember);
    } else {
      setPassword('');
    }
    setMode(next);
  };

  const cleanPhone = (raw: string) => raw.replace(/\D/g, '').slice(0, 15);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    const trimmedPhone = cleanPhone(phone);
    if (trimmedPhone.length < 6) {
      soundFX.playLoss();
      setErrorMsg('Please enter a valid phone number.');
      return;
    }
    if (password.trim().length < 4) {
      soundFX.playLoss();
      setErrorMsg('Please enter your password (at least 4 characters).');
      return;
    }

    const accounts = loadStoredAccounts();
    const matched = accounts.find((a) => a.phone === trimmedPhone);
    if (!matched) {
      soundFX.playLoss();
      setErrorMsg('Account not found. Tap "Join Now" to register first.');
      return;
    }
    if (matched.password !== password) {
      soundFX.playLoss();
      setErrorMsg('Incorrect password. Try again or tap "Forget password".');
      return;
    }

    try {
      if (remember) {
        localStorage.setItem(
          REMEMBER_KEY,
          JSON.stringify({ phone: trimmedPhone, password, remember: true })
        );
      } else {
        localStorage.removeItem(REMEMBER_KEY);
      }
    } catch {
      // ignore
    }

    soundFX.playWin();
    onAuthSuccess({
      phone: matched.phone,
      playerId: matched.playerId,
      playerName: matched.playerName,
      isNew: false,
    });
  };

  const handleRegister = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    const trimmedPhone = cleanPhone(phone);
    if (trimmedPhone.length < 6) {
      soundFX.playLoss();
      setErrorMsg('Please enter a valid phone number (6-15 digits).');
      return;
    }
    if (password.trim().length < 4) {
      soundFX.playLoss();
      setErrorMsg('Password must be at least 4 characters.');
      return;
    }

    const accounts = loadStoredAccounts();
    const existing = accounts.find((a) => a.phone === trimmedPhone);
    if (existing && !bindOnly) {
      soundFX.playLoss();
      setErrorMsg('This phone number is already registered. Tap "Login Now".');
      return;
    }

    const generatedId = String(4000000 + Math.floor(Math.random() * 5999999));
    const generatedName = `Player_${generatedId}`;

    if (existing && bindOnly) {
      const updated = accounts.map((a) =>
        a.phone === trimmedPhone ? { ...a, password } : a
      );
      saveStoredAccounts(updated);
    } else {
      const nextAccount: StoredAccount = {
        phone: trimmedPhone,
        password,
        playerId: generatedId,
        playerName: generatedName,
        createdAt: Date.now(),
      };
      saveStoredAccounts([...accounts, nextAccount]);
    }

    try {
      localStorage.setItem(
        REMEMBER_KEY,
        JSON.stringify({ phone: trimmedPhone, password, remember: true })
      );
    } catch {
      // ignore
    }

    soundFX.playWin();
    onAuthSuccess({
      phone: trimmedPhone,
      playerId: existing ? existing.playerId : generatedId,
      playerName: existing ? existing.playerName : generatedName,
      isNew: !bindOnly,
      isBind: bindOnly,
    });
  };

  const handleRetrieve = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    const trimmedPhone = cleanPhone(phone);
    if (trimmedPhone.length < 6) {
      soundFX.playLoss();
      setErrorMsg('Please enter your registered phone number.');
      return;
    }
    if (password.trim().length < 4) {
      soundFX.playLoss();
      setErrorMsg('New password must be at least 4 characters.');
      return;
    }

    const accounts = loadStoredAccounts();
    const idx = accounts.findIndex((a) => a.phone === trimmedPhone);
    if (idx === -1) {
      soundFX.playLoss();
      setErrorMsg('No account found with this phone number.');
      return;
    }

    const updated = [...accounts];
    updated[idx] = { ...updated[idx], password };
    saveStoredAccounts(updated);

    try {
      localStorage.setItem(
        REMEMBER_KEY,
        JSON.stringify({ phone: trimmedPhone, password, remember: true })
      );
    } catch {
      // ignore
    }

    soundFX.playWin();
    onToast?.('Password updated! You can now log in.');
    setSuccessMsg('Password updated successfully! Switching to Login...');
    window.setTimeout(() => {
      setMode('login');
      setSuccessMsg(null);
    }, 850);
  };

  const title =
    mode === 'login'
      ? 'Account Login'
      : mode === 'register'
      ? 'Register'
      : 'Retrieve Password';

  return (
    <div
      className="fixed inset-0 z-[95] flex items-center justify-center bg-black/70 px-4 py-6"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="w-full max-w-[356px] rounded-[4px] bg-[#2a3040] shadow-[0_20px_50px_rgba(0,0,0,0.85)] overflow-hidden select-none border border-white/10"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Dark Header Bar with Diagonal Corner Close Tab */}
        <div className="relative h-[54px] bg-[#161522] flex items-center justify-between pl-4 pr-0 overflow-hidden">
          <h2 className="text-[21px] font-medium text-white tracking-tight leading-none">
            {title}
          </h2>
          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              onClose();
            }}
            aria-label={`Close ${title}`}
            className="relative h-full w-[64px] flex items-center justify-center text-white hover:brightness-125 active:scale-95 transition cursor-pointer shrink-0"
            style={{
              backgroundColor: '#22212d',
              clipPath: 'polygon(18px 0, 100% 0, 100% 100%, 0 100%)',
            }}
          >
            <X className="w-7 h-7 stroke-[2.8] ml-2" />
          </button>
        </div>

        {/* Form Body */}
        <form
          onSubmit={
            mode === 'login'
              ? handleLogin
              : mode === 'register'
              ? handleRegister
              : handleRetrieve
          }
          className="px-7 pt-7 pb-6 space-y-5"
        >
          {/* Phone Number Input */}
          <div className="flex items-center h-[46px] rounded-[5px] bg-[#242327] border border-[#8e7a5e]/85 px-3 focus-within:border-[#e6bc7c] transition">
            <Smartphone className="w-[21px] h-[21px] text-[#f4b860] shrink-0" strokeWidth={2.2} />
            <span className="mx-3 h-[22px] w-[1px] bg-[#8e7a5e]/70 shrink-0" />
            <input
              type="tel"
              inputMode="numeric"
              autoComplete="tel"
              placeholder="Phone number"
              value={phone}
              onChange={(e) => {
                setPhone(cleanPhone(e.target.value));
                setErrorMsg(null);
              }}
              className="flex-1 min-w-0 bg-transparent text-[15px] text-white placeholder:text-[#7e776c] focus:outline-none"
            />
          </div>

          {/* Password Input (OTP completely removed across all modes) */}
          <div className="flex items-center h-[46px] rounded-[5px] bg-[#242327] border border-[#8e7a5e]/85 px-3 focus-within:border-[#e6bc7c] transition">
            <Lock className="w-[21px] h-[21px] text-[#f4b860] shrink-0" strokeWidth={2.2} />
            <span className="mx-3 h-[22px] w-[1px] bg-[#8e7a5e]/70 shrink-0" />
            <input
              type={showPassword ? 'text' : 'password'}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              placeholder="Password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                setErrorMsg(null);
              }}
              className="flex-1 min-w-0 bg-transparent text-[15px] text-white placeholder:text-[#7e776c] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="ml-2 p-1 text-[#8f7c60] hover:text-[#e6bc7c] cursor-pointer transition"
            >
              {showPassword ? <Eye className="w-5 h-5" /> : <EyeOff className="w-5 h-5" />}
            </button>
          </div>

          {/* Remember + Forget Password row (Login only) */}
          {mode === 'login' && (
            <div className="flex items-center justify-between pt-0.5 -mt-1">
              <button
                type="button"
                onClick={() => {
                  soundFX.playClick();
                  setRemember((v) => !v);
                }}
                className="flex items-center gap-2 cursor-pointer group"
              >
                <span
                  className={`w-[20px] h-[20px] rounded-[3px] border flex items-center justify-center transition ${
                    remember
                      ? 'bg-[#d9ac71] border-[#d9ac71] text-[#2a1704]'
                      : 'bg-transparent border-[#9b8566] text-transparent'
                  }`}
                >
                  <Check className="w-3.5 h-3.5 stroke-[3.2]" />
                </span>
                <span className="text-[14px] font-medium text-[#e4c38e]">Remember</span>
              </button>

              <button
                type="button"
                onClick={() => switchMode('retrieve')}
                className="text-[14px] font-medium text-[#d84339] hover:text-[#f0584d] underline underline-offset-4 decoration-[#d84339] cursor-pointer"
              >
                Forget password
              </button>
            </div>
          )}

          {/* Inline Error / Success Feedback */}
          {errorMsg && (
            <div
              role="alert"
              className="rounded-[5px] bg-rose-950/85 border border-rose-400/60 px-3 py-2 text-[12px] font-semibold text-rose-200 text-center"
            >
              {errorMsg}
            </div>
          )}
          {successMsg && (
            <div
              role="status"
              className="rounded-[5px] bg-emerald-950/85 border border-emerald-400/60 px-3 py-2 text-[12px] font-semibold text-emerald-200 text-center"
            >
              {successMsg}
            </div>
          )}

          {/* Primary Warm-Gold Submit Button */}
          <button
            type="submit"
            className="w-full h-[46px] rounded-[5px] bg-[#d9ac71] hover:bg-[#e4ba82] active:scale-[0.98] text-[#3a1904] text-[18px] font-bold tracking-wide shadow-[0_3px_10px_rgba(0,0,0,0.35)] transition cursor-pointer"
          >
            {mode === 'login' ? 'Login' : mode === 'register' ? 'Register' : 'Confirm'}
          </button>

          {/* Bottom Switch Links */}
          {mode === 'login' && (
            <div className="flex items-center justify-end gap-1.5 pt-1 text-[14px]">
              <span className="text-[#e4c38e]">Not a member yet?</span>
              <button
                type="button"
                onClick={() => switchMode('register')}
                className="text-[#d84339] hover:text-[#f0584d] underline underline-offset-4 decoration-[#d84339] font-medium cursor-pointer"
              >
                Join Now
              </button>
            </div>
          )}

          {mode === 'register' && !bindOnly && (
            <div className="flex items-center justify-center gap-1.5 pt-1 text-[14px]">
              <span className="text-[#e4c38e]">Already a member?</span>
              <button
                type="button"
                onClick={() => switchMode('login')}
                className="text-[#d84339] hover:text-[#f0584d] underline underline-offset-4 decoration-[#d84339] font-medium cursor-pointer"
              >
                Login Now
              </button>
            </div>
          )}

          {mode === 'retrieve' && (
            <div className="flex items-center justify-center gap-1.5 pt-0.5 text-[14px]">
              <span className="text-[#e4c38e]">Remember your password?</span>
              <button
                type="button"
                onClick={() => switchMode('login')}
                className="text-[#d84339] hover:text-[#f0584d] underline underline-offset-4 decoration-[#d84339] font-medium cursor-pointer"
              >
                Login Now
              </button>
            </div>
          )}
        </form>
      </div>
    </div>
  );
};
