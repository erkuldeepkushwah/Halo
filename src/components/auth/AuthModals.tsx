import { authError, mobileAuth, mobileToFirebaseEmail, requirePrivateDatabase } from '../../firebase';
import React, { useState } from 'react';
import { Check, Eye, EyeOff, LoaderCircle, Lock, Smartphone, Ticket, User, X } from 'lucide-react';
import { clearSignupIntent, prepareSignup } from '../../referrals';
import { soundFX } from '../../utils/sound';

export type AuthModalMode = 'login' | 'register';

export function AuthProgress({ mode }: { mode: AuthModalMode }) {
  return (
    <span className="inline-flex items-center justify-center gap-2 align-middle">
      <LoaderCircle aria-hidden="true" className="size-5 motion-safe:animate-spin" />
      {mode === 'register' ? 'Join…' : 'Login…'}
    </span>
  );
}

const REMEMBER_KEY = 'halo_remembered_mobile';
function rememberedNumber() {
  try { return localStorage.getItem(REMEMBER_KEY) || ''; }
  catch { return ''; }
}

interface AuthModalsProps {
  initialMode: AuthModalMode;
  onClose: () => void;
  onAuthPending: (mode: AuthModalMode | null) => void;
}

export const AuthModals: React.FC<AuthModalsProps> = ({
  initialMode,
  onClose,
  onAuthPending,
}) => {
  const [mode, setMode] = useState<AuthModalMode>(initialMode);
  const [phone, setPhone] = useState(initialMode === 'login' ? rememberedNumber() : '');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [referralCode, setReferralCode] = useState('');
  const [remember, setRemember] = useState(Boolean(rememberedNumber()));
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const switchMode = (next: AuthModalMode) => {
    if (busy) return;
    setErrorMsg('');
    setShowPassword(false);
    setPassword('');
    setMode(next);
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    if (password.length < 6) {
      setErrorMsg('Use at least 6 characters for your password.');
      return;
    }
    setBusy(true);
    onAuthPending(mode);
    setErrorMsg('');
    let signupEmail: string | null = null;
    try {
      if (mode === 'register') {
        signupEmail = mobileToFirebaseEmail(phone);
        if (referralCode) await requirePrivateDatabase();
        await prepareSignup(signupEmail, name, referralCode);
      }
      const mobile = await mobileAuth(phone, password, mode);
      try {
        if (remember) localStorage.setItem(REMEMBER_KEY, mobile.slice(-10));
        else localStorage.removeItem(REMEMBER_KEY);
      } catch { /* Remembering the number is optional. */ }
      // Firebase's auth observer replaces this form with the profile loading screen.
    } catch (error) {
      clearSignupIntent(signupEmail);
      onAuthPending(null);
      setErrorMsg(error instanceof Error && error.message.startsWith('Referral:') ? error.message.slice(10).trim() : authError(error));
      setBusy(false);
    }
  };

  const title = mode === 'login' ? 'Account Login' : 'Register';

  return (
    <div
      className="fixed inset-0 z-[95] flex items-center justify-center bg-black/70 px-4 py-6"
      onClick={busy ? undefined : onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="w-full max-w-[356px] rounded-[4px] bg-[#2a3040] shadow-[0_20px_50px_rgba(0,0,0,0.85)] overflow-y-auto max-h-[calc(100dvh-3rem)] select-none border border-white/10"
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
              if (!busy) onClose();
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
          onSubmit={submit}
          className="px-7 pt-7 pb-6 space-y-5"
        >
          {mode === 'register' && (
            <p className="text-center text-sm text-amber-200">₹50 welcome bonus on your first sign-up</p>
          )}
          <div className="flex items-center h-[46px] rounded-[5px] bg-[#242327] border border-[#8e7a5e]/85 px-3 focus-within:border-[#e6bc7c] transition">
            <Smartphone className="w-[21px] h-[21px] text-[#f4b860] shrink-0" strokeWidth={2.2} />
            <span className="mx-3 h-[22px] w-[1px] bg-[#8e7a5e]/70 shrink-0" />
            <input
              type="tel"
              inputMode="numeric"
              autoComplete="tel"
              placeholder="10-digit mobile number"
              value={phone}
              onChange={(e) => {
                setPhone(e.target.value.replace(/\D/g, '').slice(0, 12));
                setErrorMsg('');
              }}
              className="flex-1 min-w-0 bg-transparent text-[15px] text-white placeholder:text-[#7e776c] focus:outline-none"
            />
          </div>

          {mode === 'register' && (
            <div className="flex items-center h-[46px] rounded-[5px] bg-[#242327] border border-[#8e7a5e]/85 px-3">
              <User className="w-[21px] h-[21px] text-[#f4b860] shrink-0" />
              <span className="mx-3 h-[22px] w-px bg-[#8e7a5e]/70 shrink-0" />
              <input aria-label="Name" autoComplete="name" maxLength={18} placeholder="Name (optional)" value={name} onChange={e => setName(e.target.value)} className="flex-1 min-w-0 bg-transparent text-[15px] text-white placeholder:text-[#7e776c] focus:outline-none" />
            </div>
          )}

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
                setErrorMsg('');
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

          {mode === 'register' && (
            <div className="flex items-center h-[46px] rounded-[5px] bg-[#242327] border border-[#8e7a5e]/85 px-3">
              <Ticket className="w-[21px] h-[21px] text-[#f4b860] shrink-0" />
              <span className="mx-3 h-[22px] w-px bg-[#8e7a5e]/70 shrink-0" />
              <input aria-label="Referral code (optional)" autoComplete="off" autoCapitalize="characters" maxLength={6} placeholder="Referral Code (Optional)" value={referralCode} onChange={e => { setReferralCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6)); setErrorMsg(''); }} className="flex-1 min-w-0 bg-transparent text-[15px] text-white placeholder:text-[#7e776c] focus:outline-none" />
            </div>
          )}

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
                <span className="text-[14px] font-medium text-[#e4c38e]">Remember mobile</span>
              </button>

              <button
                type="button"
                onClick={() => setErrorMsg('For account recovery, contact support through CS 7x24.')}
                className="text-[14px] font-medium text-[#d84339] hover:text-[#f0584d] underline underline-offset-4 decoration-[#d84339] cursor-pointer"
              >
                Forgot password?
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
          {/* Primary Warm-Gold Submit Button */}
          <button
            type="submit" disabled={busy} aria-live="polite"
            className="w-full h-[46px] rounded-[5px] bg-[#d9ac71] hover:bg-[#e4ba82] active:scale-[0.98] text-[#3a1904] text-[18px] font-bold tracking-wide shadow-[0_3px_10px_rgba(0,0,0,0.35)] transition cursor-pointer"
          >
            {busy ? <AuthProgress mode={mode} /> : mode === 'login' ? 'Login' : 'Register'}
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

          {mode === 'register' && (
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

        </form>
      </div>
    </div>
  );
};
