import React, { useState } from 'react';
import { X } from 'lucide-react';
import { APK_URL, copyShareText, referralShareText, shareOnPlatform } from '../../referrals';
import { soundFX } from '../../utils/sound';

interface ShareModalProps {
  referralCode?: string | null;
  onClose: () => void;
}

export const ShareModal: React.FC<ShareModalProps> = ({
  referralCode,
  onClose,
}) => {
  const [feedback, setFeedback] = useState<string | null>(null);

  const triggerShare = async (channel: 'copy' | 'telegram' | 'whatsapp') => {
    soundFX.playClick();
    if (channel !== 'copy') { shareOnPlatform(channel, referralCode); return; }
    try { await copyShareText(referralShareText(referralCode)); setFeedback('Download link and referral code copied!'); }
    catch { setFeedback('Unable to copy. Select the link manually.'); }
  };

  return (
    <div
      className="fixed inset-0 z-[95] flex items-center justify-center bg-black/65 px-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Share"
        className="w-full max-w-[356px] rounded-[4px] bg-[#2a3242] shadow-[0_20px_50px_rgba(0,0,0,0.85)] overflow-hidden select-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Dark Header Bar with Centered SHARE and Circular X */}
        <div className="relative h-[52px] bg-[#161720] flex items-center justify-center px-4">
          <h2 className="text-[20px] font-black text-white tracking-wider">SHARE</h2>
          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              onClose();
            }}
            aria-label="Close Share"
            className="absolute right-3.5 w-8 h-8 rounded-full border-2 border-white text-white flex items-center justify-center active:scale-90 transition cursor-pointer"
          >
            <X className="w-5 h-5 stroke-[2.8]" />
          </button>
        </div>

        {/* 3 Square Action Tiles: Copy Link, Telegram, Whatsapp */}
        <div className="px-7 pt-9 pb-5">
          <div className="flex items-center justify-between gap-4">
            {/* Orange Copy Link Tile */}
            <button
              type="button"
              onClick={() => triggerShare('copy')}
              className="w-[74px] h-[74px] rounded-[10px] bg-gradient-to-b from-[#ffb43b] to-[#ff981a] shadow-[0_4px_10px_rgba(0,0,0,0.35)] flex flex-col items-center justify-center text-white font-extrabold text-[15px] leading-[1.15] active:scale-92 transition cursor-pointer"
            >
              <span>Copy</span>
              <span>Link</span>
            </button>

            {/* Sky-Blue Telegram Tile */}
            <button
              type="button"
              onClick={() => triggerShare('telegram')}
              className="w-[74px] h-[74px] rounded-[10px] bg-gradient-to-b from-[#2fd0ff] to-[#1ab5ee] shadow-[0_4px_10px_rgba(0,0,0,0.35)] flex flex-col items-center justify-center gap-1 text-white active:scale-92 transition cursor-pointer pt-1"
            >
              <span className="w-10 h-10 rounded-full border-2 border-white flex items-center justify-center">
                <svg viewBox="0 0 24 24" className="w-6 h-6 -ml-0.5 fill-white">
                  <path d="M21.2 4.3 2.9 11.4c-1.2.5-1.2 1.2-.2 1.5l4.7 1.5 10.9-6.9c.5-.3 1-.1.6.2l-8.8 8-.3 4.8c.5 0 .7-.2 1-.5l2.3-2.2 4.8 3.5c.9.5 1.5.2 1.7-.8l3.1-14.6c.3-1.3-.5-1.9-1.5-1.6Z" />
                </svg>
              </span>
              <span className="text-[11.5px] font-bold leading-none">Telegram</span>
            </button>

            {/* Bright-Green Whatsapp Tile */}
            <button
              type="button"
              onClick={() => triggerShare('whatsapp')}
              className="w-[74px] h-[74px] rounded-[10px] bg-gradient-to-b from-[#39e254] to-[#23c43b] shadow-[0_4px_10px_rgba(0,0,0,0.35)] flex flex-col items-center justify-center gap-1 text-white active:scale-92 transition cursor-pointer pt-1"
            >
              <svg viewBox="0 0 32 32" className="w-10 h-10" fill="none">
                <path
                  d="M16 4.5C9.7 4.5 4.5 9.5 4.5 15.8c0 2.1.6 4.1 1.6 5.8L4.5 27.5l6.1-1.6c1.6.9 3.5 1.4 5.4 1.4 6.3 0 11.5-5.1 11.5-11.4S22.3 4.5 16 4.5Z"
                  stroke="#ffffff"
                  strokeWidth="2.3"
                  strokeLinejoin="round"
                />
                <path
                  d="M12.5 11.3c-.3-.6-.6-.6-.9-.6h-.8c-.3 0-.7.1-1.1.5-.4.4-1.4 1.4-1.4 3.4s1.5 3.9 1.7 4.2c.2.3 2.9 4.5 7 6.1 3.5 1.4 4.2 1.1 5 .9.8-.1 2.4-1 2.8-1.9.3-.9.3-1.7.2-1.9-.1-.2-.4-.3-.8-.5s-2.4-1.2-2.8-1.3c-.4-.1-.6-.2-.9.2-.3.4-1 1.3-1.3 1.6-.2.3-.5.3-.9.1-.4-.2-1.7-.6-3.2-2-1.2-1.1-2-2.4-2.2-2.8-.2-.4 0-.6.2-.8.2-.2.4-.5.6-.7.2-.2.3-.4.4-.7.1-.3.1-.5 0-.7-.1-.2-.9-2.2-1.3-3Z"
                  fill="#ffffff"
                />
              </svg>
              <span className="text-[11.5px] font-bold leading-none">Whatsapp</span>
            </button>
          </div>

          {feedback && (
            <div className="mt-4 rounded bg-emerald-950/90 border border-emerald-400/50 py-1.5 px-3 text-center text-[12px] font-bold text-emerald-200">
              {feedback}
            </div>
          )}

          {/* Bottom Earn Link */}
          <div className="mt-10 text-left text-[13.5px] font-normal text-white/95 break-all">
            {referralCode && <div className="mb-2 font-bold text-amber-300">Referral Code: {referralCode}</div>}
            <a href={APK_URL} download="Halo Ludo.apk" className="text-amber-200 underline">Download Halo APK</a>
            <p className="mt-1 select-all">{APK_URL}</p>
          </div>
        </div>
      </div>
    </div>
  );
};
