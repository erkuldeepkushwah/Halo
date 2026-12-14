import { profileImage } from '../../utils/profileImage';
import React, { useState } from 'react';
import {
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Headphones,
  Power,
  Smartphone,
  SquarePen,
  Volume2,
  X,
} from 'lucide-react';
import { PlayerState } from '../../types/app';
import { soundFX } from '../../utils/sound';
import { AuthModals } from '../auth/AuthModals';

interface MyProfilePageProps {
  player: PlayerState;
  boundPhone: string | null;
  language: string;
  avatarUrl: string;
  onClose: () => void;
  onOpenSupport: () => void;
  onOpenVip: () => void;
  onToggleSound: () => void;
  onUpdateName: (name: string) => void;
  onChangeLanguage: (lang: string) => void;
  onChangeAvatar: (avatar: string) => void;
  onBindMobileSuccess: (phone: string) => void;
  onLogout: () => void;
  onToast: (msg: string) => void;
}

const LANGUAGES = [
  { code: 'EN', label: 'English' },
  { code: 'HI', label: 'हिन्दी (Hindi)' },
  { code: 'BN', label: 'বাংলা (Bengali)' },
  { code: 'TE', label: 'తెలుగు (Telugu)' },
];

const AVATAR_PRESETS = [
  '/assets/sprites/avatar.png',
  '/assets/sprites/dvt/seat_1.png',
  '/assets/sprites/dvt/seat_2.png',
  '/assets/sprites/dvt/seat_3.png',
  '/assets/sprites/dvt/seat_4.png',
  '/assets/sprites/dvt/seat_5.png',
];

export const MyProfilePage: React.FC<MyProfilePageProps> = ({
  player,
  boundPhone,
  language,
  avatarUrl,
  onClose,
  onOpenSupport,
  onOpenVip,
  onToggleSound,
  onUpdateName,
  onChangeLanguage,
  onChangeAvatar,
  onBindMobileSuccess,
  onLogout,
  onToast,
}) => {
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(player.playerName);
  const [showBindModal, setShowBindModal] = useState(false);
  const [showLanguageModal, setShowLanguageModal] = useState(false);
  const [showRulesModal, setShowRulesModal] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [showAvatarPicker, setShowAvatarPicker] = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  const handleSaveName = () => {
    const cleaned = nameDraft.trim();
    if (!cleaned) return;
    soundFX.playClick();
    onUpdateName(cleaned);
    setEditingName(false);
  };

  return (
    <div className="fixed inset-0 z-[85] flex items-center justify-center bg-black/80">
      <div className="relative w-full sm:max-w-[430px] h-[100dvh] max-h-[100dvh] sm:h-[850px] sm:max-h-[94dvh] bg-white flex flex-col overflow-hidden select-none sm:rounded-[22px] sm:border-2 sm:border-slate-700 shadow-2xl">
        {/* Top Dark Header Bar matching Screenshot 5 */}
        <header className="relative h-[58px] bg-[#1e1d2b] px-4 flex items-center justify-between shrink-0">
          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              onClose();
            }}
            aria-label="Back to lobby"
            className="w-10 h-10 -ml-2 flex items-center justify-center text-white active:scale-90 transition cursor-pointer"
          >
            <ChevronLeft className="w-7 h-7 stroke-[2.2]" />
          </button>

          <h1 className="text-[20px] font-medium text-white tracking-tight">My</h1>

          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              onOpenSupport();
            }}
            aria-label="Customer Support"
            className="w-10 h-10 -mr-1 flex items-center justify-center text-white/95 active:scale-90 transition cursor-pointer"
          >
            <Headphones className="w-6 h-6 stroke-[2]" />
          </button>
        </header>

        {/* Scrollable White Body */}
        <div className="flex-1 overflow-y-auto bg-white px-5 pt-6 pb-8 flex flex-col items-center">
          {/* Avatar Circle with Camera Badge Overlay */}
          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              setShowAvatarPicker(true);
            }}
            aria-label="Change profile avatar"
            className="relative w-[92px] h-[92px] rounded-full border-[2.5px] border-[#1b1b24] overflow-hidden shadow-md active:scale-95 transition cursor-pointer bg-slate-100 shrink-0"
          >
            <img
              src={avatarUrl || '/assets/sprites/avatar.png'}
              alt={player.playerName}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-center block"
            />
            <span className="absolute inset-x-0 bottom-0 h-[28px] bg-black/45 flex items-center justify-center text-white">
              <Camera className="w-4 h-4 stroke-[2.2]" />
            </span>
          </button>

          {/* Player Name + Edit Icon */}
          <div className="mt-2.5 flex items-center justify-center gap-2">
            {editingName ? (
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSaveName();
                  }}
                  maxLength={18}
                  autoFocus
                  className="w-[165px] rounded border border-slate-400 px-2 py-1 text-[16px] font-medium text-slate-900 focus:outline-none focus:border-blue-500"
                />
                <button
                  type="button"
                  onClick={handleSaveName}
                  aria-label="Save player name"
                  className="w-8 h-8 rounded bg-emerald-600 text-white flex items-center justify-center cursor-pointer active:scale-90"
                >
                  <Check className="w-4 h-4 stroke-[3]" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setNameDraft(player.playerName);
                    setEditingName(false);
                  }}
                  aria-label="Cancel edit name"
                  className="w-8 h-8 rounded bg-slate-200 text-slate-700 flex items-center justify-center cursor-pointer active:scale-90"
                >
                  <X className="w-4 h-4 stroke-[2.5]" />
                </button>
              </div>
            ) : (
              <>
                <span className="text-[19px] font-normal text-[#2b2d38] tracking-tight">
                  {player.playerName}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    soundFX.playClick();
                    setNameDraft(player.playerName);
                    setEditingName(true);
                  }}
                  aria-label="Edit nickname"
                  className="p-1 text-slate-500 hover:text-slate-800 active:scale-90 transition cursor-pointer"
                >
                  <SquarePen className="w-[19px] h-[19px] stroke-[1.8]" />
                </button>
              </>
            )}
          </div>

          {/* Green Bind Mobile Pill Button */}
          <div className="mt-1.5">
            {boundPhone ? (
              <button
                type="button"
                onClick={() => {
                  soundFX.playClick();
                  setShowBindModal(true);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-gradient-to-b from-[#33cf47] to-[#119a21] border border-[#198c24] text-white text-[13px] font-bold shadow-sm active:scale-95 transition cursor-pointer"
              >
                <Smartphone className="w-3.5 h-3.5 stroke-[2.4]" />
                <span className="tabular-nums">{boundPhone}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  soundFX.playClick();
                  setShowBindModal(true);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-gradient-to-b from-[#35d34b] to-[#129b22] border border-[#1a8a24] text-white text-[13.5px] font-bold shadow-[0_2px_6px_rgba(18,155,34,0.35)] active:scale-95 transition cursor-pointer"
              >
                <Smartphone className="w-4 h-4 stroke-[2.3]" />
                <span>Bind Mobile</span>
              </button>
            )}
          </div>

          {/* Brushed Dark Metallic VIP Card matching Screenshot 5 */}
          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              onOpenVip();
            }}
            className="mt-3 w-full max-w-[304px] rounded-[6px] overflow-hidden shadow-[0_6px_16px_rgba(0,0,0,0.22)] active:scale-[0.98] transition cursor-pointer text-center"
          >
            <div
              className="relative pt-3 pb-2.5 flex flex-col items-center justify-center"
              style={{
                backgroundImage:
                  'repeating-linear-gradient(0deg, rgba(255,255,255,0.035) 0px, rgba(255,255,255,0.035) 1px, transparent 1px, transparent 3px), radial-gradient(circle at 50% 45%, #5c5775 0%, #37334d 58%, #262338 100%)',
              }}
            >
              {/* Gold Crown SVG */}
              <svg viewBox="0 0 60 32" className="w-[46px] h-[25px] -mb-1 drop-shadow-[0_2px_4px_rgba(0,0,0,0.45)]">
                <defs>
                  <linearGradient id="myVipGold" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#fff49a" />
                    <stop offset="50%" stopColor="#f5c638" />
                    <stop offset="100%" stopColor="#c78a14" />
                  </linearGradient>
                </defs>
                <path
                  d="M10 27 L5 10 L19 18 L30 5 L41 18 L55 10 L50 27 Z"
                  fill="url(#myVipGold)"
                />
                <circle cx="5" cy="9" r="2.6" fill="#ffe773" />
                <circle cx="30" cy="4" r="3" fill="#ffe773" />
                <circle cx="55" cy="9" r="2.6" fill="#ffe773" />
              </svg>
              <div
                className="text-[42px] font-black italic leading-none tracking-tight"
                style={{
                  background: 'linear-gradient(180deg, #fff3a1 0%, #f5c63d 52%, #c98e1a 100%)',
                  WebkitBackgroundClip: 'text',
                  backgroundClip: 'text',
                  color: 'transparent',
                  filter: 'drop-shadow(0 2px 3px rgba(0,0,0,0.45))',
                }}
              >
                VIP
              </div>
            </div>
            <div className="bg-[#232033] py-1.5 px-3 border-t border-white/10">
              <span
                className="text-[18px] font-bold text-[#e5e6ee] tracking-wide"
                style={{ fontFamily: 'Georgia, serif' }}
              >
                Get bonus everyday
              </span>
            </div>
          </button>

          {/* White Rounded 4-Row Settings List Card */}
          <div className="mt-5 w-full rounded-[8px] border border-slate-200 bg-white divide-y divide-slate-200/85 shadow-[0_1px_4px_rgba(0,0,0,0.03)]">
            {/* Row 1: Language */}
            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                setShowLanguageModal(true);
              }}
              className="w-full h-[64px] px-4 flex items-center justify-between hover:bg-slate-50 active:bg-slate-100 transition cursor-pointer"
            >
              <div className="flex items-center gap-4">
                <span className="w-[42px] h-[42px] rounded-full bg-[#e3effe] flex items-center justify-center shrink-0">
                  <span className="px-1.5 py-0.5 rounded-[4px] bg-[#2e86f7] text-white text-[11px] font-black leading-none tracking-tight">
                    {language}
                  </span>
                </span>
                <span className="text-[16px] font-normal text-[#333640]">Language</span>
              </div>
              <ChevronRight className="w-5 h-5 text-slate-400 stroke-[2]" />
            </button>

            {/* Row 2: Sound Settings */}
            <div className="w-full h-[64px] px-4 flex items-center justify-between">
              <div className="flex items-center gap-4">
                <span className="w-[42px] h-[42px] rounded-full bg-[#e3effe] flex items-center justify-center shrink-0">
                  <Volume2 className="w-5 h-5 text-[#2e86f7] fill-[#2e86f7]" strokeWidth={2} />
                </span>
                <span className="text-[16px] font-normal text-[#333640]">Sound Settings</span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={player.soundEnabled}
                aria-label="Toggle Sound Settings"
                onClick={onToggleSound}
                className={`relative w-[50px] h-[28px] rounded-full transition-colors cursor-pointer shrink-0 ${
                  player.soundEnabled ? 'bg-[#3688f7]' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`absolute top-[2px] left-[2px] w-[24px] h-[24px] rounded-full bg-white shadow transition-transform ${
                    player.soundEnabled ? 'translate-x-[22px]' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {/* Row 3: Rules */}
            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                setShowRulesModal(true);
              }}
              className="w-full h-[64px] px-4 flex items-center justify-between hover:bg-slate-50 active:bg-slate-100 transition cursor-pointer"
            >
              <div className="flex items-center gap-4">
                <span className="w-[42px] h-[42px] rounded-full bg-[#e3effe] flex items-center justify-center shrink-0">
                  <span
                    className="text-[22px] font-bold italic text-[#2e86f7] leading-none"
                    style={{ fontFamily: 'Georgia, serif' }}
                  >
                    i
                  </span>
                </span>
                <span className="text-[16px] font-normal text-[#333640]">Rules</span>
              </div>
              <ChevronRight className="w-5 h-5 text-slate-400 stroke-[2]" />
            </button>

            {/* Row 4: Logout */}
            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                setShowLogoutConfirm(true);
              }}
              className="w-full h-[64px] px-4 flex items-center justify-between hover:bg-slate-50 active:bg-slate-100 transition cursor-pointer"
            >
              <div className="flex items-center gap-4">
                <span className="w-[42px] h-[42px] rounded-full bg-[#e3effe] flex items-center justify-center shrink-0">
                  <span className="w-[26px] h-[26px] rounded-full border-[2.5px] border-[#2e86f7] flex items-center justify-center">
                    <Power className="w-4 h-4 text-[#2e86f7] stroke-[2.8]" />
                  </span>
                </span>
                <span className="text-[16px] font-normal text-[#333640]">Logout</span>
              </div>
              <ChevronRight className="w-5 h-5 text-slate-400 stroke-[2]" />
            </button>
          </div>

          {/* Account ID Footer */}
          <div className="mt-7 text-center text-[15px] font-normal text-[#2e313b] tracking-wide tabular-nums">
            ACCOUNT ID:{player.playerId}
          </div>
        </div>

        {/* Sub-Modal: Bind Mobile (Register without OTP) */}
        {showBindModal && (
          <AuthModals
            initialMode="register"
            bindOnly
            onClose={() => setShowBindModal(false)}
            onAuthSuccess={(acc) => {
              setShowBindModal(false);
              onBindMobileSuccess(acc.phone);
            }}
          />
        )}

        {/* Sub-Modal: Language Picker */}
        {showLanguageModal && (
          <div
            className="absolute inset-0 z-50 bg-black/60 flex items-center justify-center p-5"
            onClick={() => setShowLanguageModal(false)}
          >
            <div
              className="w-full max-w-[310px] rounded-xl bg-white shadow-2xl overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="bg-[#1e1d2b] px-4 py-3 flex items-center justify-between text-white">
                <span className="text-[16px] font-semibold">Select Language</span>
                <button
                  type="button"
                  onClick={() => setShowLanguageModal(false)}
                  className="p-1 text-white/80 hover:text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="divide-y divide-slate-100">
                {LANGUAGES.map((item) => {
                  const selected = language === item.code;
                  return (
                    <button
                      key={item.code}
                      type="button"
                      onClick={() => {
                        soundFX.playClick();
                        onChangeLanguage(item.code);
                        setShowLanguageModal(false);
                        onToast(`Language set to ${item.label}`);
                      }}
                      className="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-slate-50 cursor-pointer"
                    >
                      <span className="text-[14px] font-medium text-slate-800">{item.label}</span>
                      {selected && <Check className="w-5 h-5 text-[#2e86f7] stroke-[2.5]" />}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Sub-Modal: Rules */}
        {showRulesModal && (
          <div
            className="absolute inset-0 z-50 bg-black/60 flex items-center justify-center p-5"
            onClick={() => setShowRulesModal(false)}
          >
            <div
              className="w-full max-w-[330px] rounded-xl bg-white shadow-2xl overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="bg-[#1e1d2b] px-4 py-3 flex items-center justify-between text-white">
                <span className="text-[16px] font-semibold">Platform Rules</span>
                <button
                  type="button"
                  onClick={() => setShowRulesModal(false)}
                  className="p-1 text-white/80 hover:text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="p-4 space-y-2.5 text-[13px] leading-relaxed text-slate-700">
                <p>
                  <strong>1. Account Security:</strong> Bind your mobile number and password to
                  protect your profile, coins, and VIP progress.
                </p>
                <p>
                  <strong>2. Fair Play:</strong> All Ludo, Multiplayer, Slots, and Card rooms follow
                  standard fair-play round settlement rules.
                </p>
                <p>
                  <strong>3. Daily Rewards:</strong> Claim daily VIP rewards, Scratch Cards, Gullak
                  cashback, and Refer &amp; Earn bonuses directly in the lobby.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Sub-Modal: Avatar Picker */}
        {showAvatarPicker && (
          <div
            className="absolute inset-0 z-50 bg-black/60 flex items-center justify-center p-5"
            onClick={() => setShowAvatarPicker(false)}
          >
            <div
              className="w-full max-w-[320px] rounded-xl bg-white shadow-2xl overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="bg-[#1e1d2b] px-4 py-3 flex items-center justify-between text-white">
                <span className="text-[16px] font-semibold">Choose Avatar</span>
                <button
                  type="button"
                  onClick={() => setShowAvatarPicker(false)}
                  className="p-1 text-white/80 hover:text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <label className="relative block mx-4 mt-4 p-3 cursor-pointer rounded-lg text-center text-sm font-semibold bg-blue-600 text-white focus-within:ring-2">
                {processing ? 'Preparing photo…' : 'Upload photo or logo'}
                <input
                  type="file" accept="image/jpeg,image/png,image/webp"
                  disabled={processing}
                  className="absolute inset-0 opacity-0 cursor-pointer w-full"
                  onChange={async event => {
                    const file = event.currentTarget.files?.[0];
                    event.currentTarget.value = '';
                    if (!file) return;
                    setProcessing(true);
                    try {
                      const image = await profileImage(file);
                      onChangeAvatar(image);
                      setShowAvatarPicker(false);
                    } catch (error) {
                      onToast((error as Error).message);
                    } finally { setProcessing(false); }
                  }}
                />
              </label>
              <p className="text-xs mt-2 text-center text-slate-600">JPG, PNG or WebP · Up to 3 MB</p>
              <div className="p-4 grid grid-cols-3 gap-3">
                {AVATAR_PRESETS.map((src) => {
                  const selected = avatarUrl === src;
                  return (
                    <button
                      key={src} disabled={processing}
                      type="button"
                      onClick={() => {
                        soundFX.playClick();
                        onChangeAvatar(src);
                        setShowAvatarPicker(false);
                      }}
                      className={`relative aspect-square rounded-full overflow-hidden border-[3px] transition active:scale-95 cursor-pointer ${
                        selected ? 'border-[#2e86f7] shadow-md' : 'border-slate-200'
                      }`}
                    >
                      <img
                        src={src}
                        alt="Avatar option"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Sub-Modal: Logout Confirmation */}
        {showLogoutConfirm && (
          <div
            className="absolute inset-0 z-50 bg-black/65 flex items-center justify-center p-5"
            onClick={() => setShowLogoutConfirm(false)}
          >
            <div
              className="w-full max-w-[310px] rounded-[6px] bg-[#2c3342] text-white shadow-2xl overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="bg-[#181925] py-3 px-4 text-center font-bold text-[17px]">
                Logout
              </div>
              <div className="p-5 text-center space-y-5">
                <p className="text-[14px] text-slate-200">
                  {boundPhone ? 'Are you sure you want to log out?' : 'Bind your mobile first to keep access to this guest profile and balance. Log out anyway?'}
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      soundFX.playClick();
                      setShowLogoutConfirm(false);
                    }}
                    className="py-2.5 rounded-[5px] bg-slate-600 hover:bg-slate-500 text-sm font-bold text-white cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundFX.playClick();
                      setShowLogoutConfirm(false);
                      onLogout();
                    }}
                    className="py-2.5 rounded-[5px] bg-[#d9ac71] hover:bg-[#e5ba82] text-sm font-bold text-[#3b1b04] cursor-pointer"
                  >
                    Confirm
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
