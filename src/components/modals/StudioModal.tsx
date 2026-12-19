import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  Check,
  ChevronLeft,
  ChevronRight,
  Mail,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Search,
  ThumbsUp,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { soundFX } from '../../utils/sound';
import { STUDIO_ROWS, STUDIO_TITLES, StudioTitle } from './studioData';

interface StudioModalProps {
  unreadMailCount: number;
  onClose: () => void;
  onOpenMail: () => void;
  onToast?: (msg: string) => void;
}

const MY_LIST_KEY = 'halo_studio_mylist_v1';

const NetflixMark: React.FC<{ className?: string }> = ({ className = 'w-4 h-6' }) => (
  <svg viewBox="0 0 24 40" className={className} aria-hidden="true">
    <path d="M2 0h6.2v40H2z" fill="#b1060f" />
    <path d="M15.8 0H22v40h-6.2z" fill="#b1060f" />
    <path d="M2 0h6.2L22 40h-6.2z" fill="#e50914" />
  </svg>
);

const Top10Corner: React.FC = () => (
  <div className="absolute top-0 right-0 z-20 flex flex-col items-center justify-center bg-[#e50914] px-1.5 py-1 rounded-bl-md shadow-md">
    <span className="text-[7px] font-black leading-none tracking-wider text-white">TOP</span>
    <span className="text-[11px] font-black leading-none text-white tabular-nums">10</span>
  </div>
);

const StylizedTitleLockup: React.FC<{ item: StudioTitle; compact?: boolean }> = ({
  item,
  compact = false,
}) => {
  if (item.id === 'o-saathi-re') {
    return (
      <div className="leading-[0.88] select-none">
        <span
          className={`block font-serif tracking-[0.06em] text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)] ${
            compact ? 'text-[17px]' : 'text-[30px] sm:text-[38px]'
          }`}
        >
          <span className="italic font-normal mr-0.5">O</span>SAATHI
        </span>
        <span
          className={`block italic font-script-gold text-white/95 drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)] ${
            compact ? 'text-[16px] -mt-1.5 ml-8' : 'text-[26px] sm:text-[34px] -mt-2 ml-16'
          }`}
        >
          Re
        </span>
      </div>
    );
  }

  if (item.id === 'chor-nikal-2') {
    return (
      <div className="leading-[0.9] -rotate-6 select-none drop-shadow-[0_2px_8px_rgba(0,0,0,0.95)]">
        <div className="flex items-start gap-1">
          <div>
            <span className={`block font-black italic tracking-tight text-white ${compact ? 'text-[11px]' : 'text-[22px]'}`}>
              CHOR NIKAL
            </span>
            <span className={`block font-black italic tracking-tight text-white ${compact ? 'text-[11px]' : 'text-[22px]'}`}>
              KE BHAGA
            </span>
          </div>
          <span
            className={`font-black italic text-[#e50914] leading-none ${
              compact ? 'text-[22px] -mt-0.5' : 'text-[42px] -mt-1'
            }`}
          >
            2
          </span>
        </div>
      </div>
    );
  }

  if (item.id === 'jonbenet-ramsey') {
    return (
      <div className="text-center leading-tight select-none drop-shadow-[0_2px_8px_rgba(0,0,0,0.95)]">
        <span className={`block font-serif tracking-[0.04em] text-white/95 ${compact ? 'text-[8px]' : 'text-[12px]'}`}>
          THE MURDER OF
        </span>
        <span className={`block font-serif font-bold tracking-tight text-white ${compact ? 'text-[12.5px]' : 'text-[20px]'}`}>
          JONBENÉT RAMSEY
        </span>
      </div>
    );
  }

  if (item.id === 'unaccustomed-earth') {
    return (
      <div className="text-center leading-[1.02] select-none drop-shadow-[0_2px_8px_rgba(0,0,0,0.95)]">
        <span className={`block font-serif font-semibold text-white ${compact ? 'text-[14px]' : 'text-[24px]'}`}>
          Unaccustomed
        </span>
        <span className={`block font-serif font-semibold text-white ${compact ? 'text-[14px]' : 'text-[24px]'}`}>
          Earth
        </span>
      </div>
    );
  }

  if (item.id === 'akka') {
    return (
      <div className="text-center select-none drop-shadow-[0_2px_10px_rgba(0,0,0,0.95)]">
        <span
          className={`font-serif font-bold tracking-[0.14em] bg-gradient-to-b from-[#fff2b2] via-[#e5a84b] to-[#9b5b16] bg-clip-text text-transparent ${
            compact ? 'text-[22px]' : 'text-[42px]'
          }`}
        >
          AKKA
        </span>
      </div>
    );
  }

  if (item.id === 'drishyam') {
    return (
      <div className="text-center leading-none select-none drop-shadow-[0_2px_8px_rgba(0,0,0,0.95)]">
        <span
          className={`block font-black tracking-[0.05em] text-[#ffd451] ${
            compact ? 'text-[17px]' : 'text-[30px]'
          }`}
        >
          DRISHYAM
        </span>
        <span
          className={`block tracking-[0.16em] text-white/90 font-semibold mt-0.5 ${
            compact ? 'text-[7px]' : 'text-[10px]'
          }`}
        >
          THE CONCLUSION
        </span>
      </div>
    );
  }

  if (item.id === 'udte-teer') {
    return (
      <div className="text-center leading-[0.88] select-none drop-shadow-[0_2px_8px_rgba(0,0,0,0.95)]">
        <span
          className={`block font-black italic text-[#f5c518] tracking-tight ${
            compact ? 'text-[18px]' : 'text-[30px]'
          }`}
        >
          UDTE
        </span>
        <span
          className={`block font-black italic text-[#f5c518] tracking-tight ${
            compact ? 'text-[18px]' : 'text-[30px]'
          }`}
        >
          TEER
        </span>
      </div>
    );
  }

  if (item.id === 'kapil-show') {
    return (
      <div className="text-center leading-[0.95] select-none drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)]">
        <span className={`block italic font-script-gold text-[#111827] ${compact ? 'text-[10px]' : 'text-[16px]'}`}>
          The
        </span>
        <span className={`block font-black tracking-tight text-[#d91b5c] ${compact ? 'text-[13px]' : 'text-[22px]'}`}>
          GREAT INDIAN
        </span>
        <span className={`block font-black tracking-tight text-[#ffde00] ${compact ? 'text-[11px]' : 'text-[18px]'}`}>
          KAPIL SHOW
        </span>
      </div>
    );
  }

  if (item.id === 'proxies') {
    return (
      <div className="text-center select-none drop-shadow-[0_2px_8px_rgba(0,0,0,0.95)]">
        <span
          className={`font-black tracking-[0.12em] text-white ${
            compact ? 'text-[17px]' : 'text-[32px]'
          }`}
        >
          PROXIES
        </span>
      </div>
    );
  }

  return (
    <div className="text-center select-none drop-shadow-[0_2px_8px_rgba(0,0,0,0.95)]">
      <span
        className={`font-black tracking-[0.06em] text-white ${
          compact ? 'text-[18px]' : 'text-[32px]'
        }`}
      >
        {item.title}
      </span>
      {item.id === 'prahaar' && (
        <span className={`block tracking-[0.08em] text-[#e53935] font-bold mt-0.5 ${compact ? 'text-[6.5px]' : 'text-[9.5px]'}`}>
          THE UNTOLD STORY OF JUSTICE
        </span>
      )}
    </div>
  );
};

const PosterArtBackdrop: React.FC<{ item: StudioTitle }> = ({ item }) => {
  const [imgFailed, setImgFailed] = useState(false);

  if (item.image && !imgFailed) {
    return (
      <img
        src={item.image}
        alt={item.title}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className="w-full h-full object-cover object-top transition-transform duration-300 group-hover:scale-105"
      />
    );
  }

  if (item.id === 'chor-nikal-2') {
    return (
      <div className="relative w-full h-full overflow-hidden bg-[#1a0507]">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_70%_25%,rgba(229,9,20,0.55)_0%,rgba(65,10,15,0.9)_55%,#0e0203_100%)]" />
        <div
          className="absolute inset-0 opacity-25"
          style={{
            backgroundImage:
              'repeating-linear-gradient(125deg, rgba(255,190,120,0.35) 0px, rgba(255,190,120,0.35) 1px, transparent 1px, transparent 18px)',
          }}
        />
        <div className="absolute inset-x-0 top-6 flex justify-center">
          <div className="w-24 h-24 rounded-full border border-amber-300/25 bg-[radial-gradient(circle,rgba(255,205,130,0.22),transparent_70%)]" />
        </div>
        <div className="absolute top-3 left-3 text-[9px] font-black tracking-[0.2em] text-amber-200/60 uppercase">
          Flight 407 · Vault
        </div>
      </div>
    );
  }

  if (item.id === 'unaccustomed-earth') {
    return (
      <div className="relative w-full h-full overflow-hidden bg-[#1d2415]">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_65%_20%,rgba(235,214,132,0.55)_0%,rgba(64,84,42,0.85)_50%,#0c1108_100%)]" />
        <div className="absolute -right-8 top-8 w-36 h-36 rounded-full border border-[#d6e3a8]/20" />
        <div className="absolute -left-6 bottom-12 w-28 h-28 rounded-full bg-[#e6c97a]/15 blur-xl" />
      </div>
    );
  }

  if (item.id === 'proxies') {
    return (
      <div className="relative w-full h-full overflow-hidden bg-[#120e09]">
        <div className="absolute inset-0 bg-[linear-gradient(180deg,#090705_0%,#5c4628_38%,#2b2013_54%,#0a0806_100%)]" />
        <div className="absolute inset-x-0 top-[26%] h-[18%] bg-[radial-gradient(ellipse_at_center,rgba(232,212,173,0.45)_0%,transparent_72%)]" />
        <div className="absolute inset-x-3 top-[33%] flex items-center justify-around opacity-75">
          <div className="w-8 h-5 rounded-full border border-[#e8d4ad]/45 bg-black/55 flex items-center justify-center">
            <div className="w-2.5 h-2.5 rounded-full bg-[#cbb285]/70" />
          </div>
          <div className="w-8 h-5 rounded-full border border-[#e8d4ad]/45 bg-black/55 flex items-center justify-center">
            <div className="w-2.5 h-2.5 rounded-full bg-[#cbb285]/70" />
          </div>
        </div>
      </div>
    );
  }

  if (item.id === 'kapil-show') {
    return (
      <div className="relative w-full h-full overflow-hidden bg-[#0f3458]">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_22%,#3eb6ff_0%,#194c8a_45%,#3c1147_100%)]" />
        <div className="absolute top-0 inset-x-0 h-20 bg-[conic-gradient(from_180deg_at_50%_0%,rgba(255,222,0,0.32),rgba(255,79,154,0.22),transparent,rgba(62,182,255,0.32))]" />
        <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/85 via-black/40 to-transparent" />
      </div>
    );
  }

  if (item.id === 'udte-teer') {
    return (
      <div className="relative w-full h-full overflow-hidden bg-[#1a1506]">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_30%,rgba(245,197,24,0.52)_0%,rgba(60,45,8,0.92)_58%,#090702_100%)]" />
        <div
          className="absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              'repeating-linear-gradient(-35deg, rgba(245,197,24,0.4) 0px, rgba(245,197,24,0.4) 2px, transparent 2px, transparent 16px)',
          }}
        />
      </div>
    );
  }

  return (
    <div className={`w-full h-full bg-gradient-to-br ${item.posterGradient}`} />
  );
};

const PosterCard: React.FC<{
  item: StudioTitle;
  active: boolean;
  onSelect: (item: StudioTitle) => void;
  rank?: number;
}> = ({ item, active, onSelect, rank }) => (
  <button
    type="button"
    onClick={() => {
      soundFX.playClick();
      onSelect(item);
    }}
    className={`group relative shrink-0 text-left cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#e50914] rounded-md ${
      rank ? 'flex items-end pl-[34px] sm:pl-[44px]' : ''
    }`}
  >
    {rank && (
      <span
        aria-hidden="true"
        className="pointer-events-none select-none absolute left-0 bottom-[-6px] z-10 font-black leading-[0.82] tabular-nums text-[92px] sm:text-[116px] tracking-tighter"
        style={{
          color: '#000000',
          WebkitTextStroke: '2.5px #6b7280',
          textShadow: '0 2px 10px rgba(0,0,0,0.85)',
        }}
      >
        {rank}
      </span>
    )}

    <div
      className={`relative w-[112px] h-[160px] sm:w-[144px] sm:h-[208px] rounded-md overflow-hidden bg-[#141414] shadow-[0_8px_22px_rgba(0,0,0,0.65)] transition-transform duration-200 ${
        active ? 'ring-2 ring-[#e50914] scale-[1.02]' : 'ring-1 ring-white/10 group-hover:scale-[1.03]'
      }`}
    >
      <PosterArtBackdrop item={item} />

      {/* Readability scrim */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/90 via-black/15 to-black/25" />

      {item.top10 && !rank && <Top10Corner />}

      {/* Poster title lockup */}
      <div
        className={`pointer-events-none absolute inset-x-1.5 z-10 flex flex-col items-center justify-end ${
          item.recentlyAdded || item.newEpisode ? 'bottom-[26px]' : 'bottom-3'
        }`}
      >
        <StylizedTitleLockup item={item} compact />
      </div>

      {/* Bottom Netflix-style red / split badges */}
      {item.newEpisode ? (
        <div className="pointer-events-none absolute bottom-0 inset-x-0 z-20 flex flex-col items-center">
          <span className="px-2 py-[2px] rounded-t-sm bg-[#e50914] text-[8.5px] font-extrabold text-white leading-tight whitespace-nowrap">
            New Episode
          </span>
          <span className="w-full py-[2.5px] bg-white text-[8.5px] font-extrabold text-black text-center leading-tight whitespace-nowrap">
            Watch Now
          </span>
        </div>
      ) : item.recentlyAdded ? (
        <div className="pointer-events-none absolute bottom-0 left-1/2 -translate-x-1/2 z-20">
          <span className="block px-2 py-[2.5px] rounded-t-sm bg-[#e50914] text-[8.5px] sm:text-[9px] font-extrabold text-white leading-tight whitespace-nowrap shadow">
            Recently added
          </span>
        </div>
      ) : null}
    </div>
  </button>
);

export const StudioModal: React.FC<StudioModalProps> = ({
  unreadMailCount,
  onClose,
  onOpenMail,
  onToast,
}) => {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [selectedId, setSelectedId] = useState<string>('o-saathi-re');
  const [selectedLang, setSelectedLang] = useState<string>('English');
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [myList, setMyList] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(MY_LIST_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });
  const [likedIds, setLikedIds] = useState<string[]>([]);
  const [playerOpen, setPlayerOpen] = useState(false);
  const [playerMode, setPlayerMode] = useState<'trailer' | 'episode'>('episode');
  const [activeEpisodeIdx, setActiveEpisodeIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [isMuted, setIsMuted] = useState(false);
  const [progress, setProgress] = useState(14);
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const featured = STUDIO_TITLES[selectedId] ?? STUDIO_TITLES['o-saathi-re'];

  useEffect(() => {
    setHeroImgFailed(false);
    setSelectedLang(featured.defaultLanguage || featured.languages[0] || 'English');
    setActiveEpisodeIdx(0);
  }, [featured.id, featured.defaultLanguage, featured.languages]);

  useEffect(() => {
    if (!playerOpen || !isPlaying) return;
    const timer = window.setInterval(() => {
      setProgress((prev) => (prev >= 100 ? 0 : prev + 0.6));
    }, 350);
    return () => window.clearInterval(timer);
  }, [playerOpen, isPlaying]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (playerOpen) setPlayerOpen(false);
        else onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, playerOpen]);

  const toggleMyList = (id: string) => {
    soundFX.playClick();
    setMyList((prev) => {
      const exists = prev.includes(id);
      const next = exists ? prev.filter((x) => x !== id) : [...prev, id];
      try {
        localStorage.setItem(MY_LIST_KEY, JSON.stringify(next));
      } catch {
        // Storage may be disabled.
      }
      onToast?.(exists ? 'Removed from My List' : 'Added to My List');
      return next;
    });
  };

  const toggleLike = (id: string) => {
    soundFX.playClick();
    setLikedIds((prev) => {
      const exists = prev.includes(id);
      onToast?.(exists ? 'Rating cleared' : 'Liked in Studio');
      return exists ? prev.filter((x) => x !== id) : [...prev, id];
    });
  };

  const selectTitle = (item: StudioTitle) => {
    setSelectedId(item.id);
    if (scrollRef.current) {
      scrollRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const openPlayer = (mode: 'trailer' | 'episode', epIdx = 0) => {
    soundFX.playClick();
    setPlayerMode(mode);
    setActiveEpisodeIdx(epIdx);
    setProgress(mode === 'trailer' ? 0 : 12);
    setIsPlaying(true);
    setPlayerOpen(true);
  };

  const filteredResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return Object.values(STUDIO_TITLES).filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.genres.some((g) => g.toLowerCase().includes(q)) ||
        t.languages.some((l) => l.toLowerCase().includes(q))
    );
  }, [searchQuery]);

  const inList = myList.includes(featured.id);
  const isLiked = likedIds.includes(featured.id);
  const activeEpisode = featured.episodes[activeEpisodeIdx] ?? featured.episodes[0];
  const heroBg = featured.heroImage ?? featured.image;

  const formatTime = (pct: number) => {
    const totalSec = playerMode === 'trailer' ? 148 : 2760;
    const cur = Math.round((pct / 100) * totalSec);
    const m = Math.floor(cur / 60);
    const s = cur % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  return (
    <div className="fixed inset-0 z-[85] bg-black text-white flex flex-col select-none">
      {/* Top Bar */}
      <header className="shrink-0 h-14 px-3 sm:px-6 bg-black/95 border-b border-white/10 flex items-center justify-between gap-3 z-30">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              onClose();
            }}
            aria-label="Back to lobby"
            className="w-10 h-10 -ml-1 rounded-full flex items-center justify-center text-white hover:bg-white/10 active:scale-95 transition cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-1.5 whitespace-nowrap shrink-0">
            <NetflixMark className="w-3.5 h-5" />
            <span className="text-[15px] font-black tracking-[0.16em] text-white">STUDIO</span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              setSearchOpen((prev) => !prev);
            }}
            aria-label="Search titles"
            className={`w-10 h-10 rounded-full flex items-center justify-center transition cursor-pointer ${
              searchOpen ? 'bg-white/15 text-white' : 'text-white/85 hover:bg-white/10'
            }`}
          >
            <Search className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              onOpenMail();
            }}
            aria-label="Open inbox rewards"
            className="relative w-10 h-10 rounded-full flex items-center justify-center text-white/85 hover:bg-white/10 transition cursor-pointer"
          >
            <Mail className="w-5 h-5" />
            {unreadMailCount > 0 && (
              <span className="absolute top-1.5 right-1.5 min-w-[15px] h-[15px] px-1 rounded-full bg-[#e50914] text-[9px] font-black text-white flex items-center justify-center tabular-nums">
                {unreadMailCount}
              </span>
            )}
          </button>
        </div>
      </header>

      {/* Optional Search Bar */}
      {searchOpen && (
        <div className="shrink-0 bg-[#0d0d0d] border-b border-white/10 px-3 sm:px-6 py-2.5">
          <div className="max-w-7xl mx-auto flex items-center gap-2">
            <Search className="w-4 h-4 text-neutral-400 shrink-0" />
            <input
              type="text"
              autoFocus
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search shows, movies, Hindi, thriller..."
              className="flex-1 bg-transparent text-sm text-white placeholder:text-neutral-500 focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="text-neutral-400 hover:text-white p-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          {searchQuery.trim().length > 0 && (
            <div className="max-w-7xl mx-auto mt-3 flex gap-3 overflow-x-auto pb-1 no-scrollbar">
              {filteredResults.length === 0 ? (
                <p className="text-xs text-neutral-400 py-2">No titles found for “{searchQuery}”.</p>
              ) : (
                filteredResults.map((item) => (
                  <PosterCard
                    key={item.id}
                    item={item}
                    active={item.id === featured.id}
                    onSelect={(picked) => {
                      selectTitle(picked);
                      setSearchOpen(false);
                      setSearchQuery('');
                    }}
                  />
                ))
              )}
            </div>
          )}
        </div>
      )}

      {/* Main Scrollable Content */}
      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto overflow-x-hidden modal-scroll pb-10"
      >
        <div className="max-w-7xl mx-auto">
          {/* Featured Hero Preview Section (Screenshot 1 layout) */}
          <section className="relative bg-black">
            <div className="relative w-full aspect-[16/10] sm:aspect-[16/7.2] bg-[#0e0e0e] overflow-hidden">
              {heroBg && !heroImgFailed ? (
                <img
                  src={heroBg}
                  alt={featured.title}
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgFailed(true)}
                  className="w-full h-full object-cover object-center sm:object-top"
                />
              ) : (
                <PosterArtBackdrop item={featured} />
              )}

              {/* Cinematic gradient scrims */}
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black via-black/25 to-black/30" />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-black/70 via-transparent to-black/25" />

              {/* Left title lockup matching Screenshot 1 */}
              <div className="pointer-events-none absolute left-4 sm:left-8 bottom-14 sm:bottom-16 z-10 max-w-[60%]">
                <StylizedTitleLockup item={featured} />
              </div>

              {/* Center circular play trigger (with amber/white ring like Screenshot 1) */}
              <button
                type="button"
                onClick={() => openPlayer('trailer', 0)}
                aria-label={`Play trailer for ${featured.title}`}
                className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-20 w-[68px] h-[68px] sm:w-[82px] sm:h-[82px] rounded-full bg-black/45 border-[2.5px] border-white/90 ring-2 ring-[#f59e0b]/85 flex items-center justify-center hover:scale-105 active:scale-95 transition cursor-pointer shadow-[0_6px_28px_rgba(0,0,0,0.7)]"
              >
                <Play className="w-7 h-7 sm:w-9 sm:h-9 text-white fill-white ml-1" />
              </button>

              {/* Bottom-left Trailer chip */}
              <button
                type="button"
                onClick={() => openPlayer('trailer', 0)}
                className="absolute left-3 sm:left-6 bottom-3 z-20 px-3 py-1.5 rounded bg-black/80 border border-white/20 text-xs font-bold text-white hover:bg-neutral-900 active:scale-95 transition cursor-pointer whitespace-nowrap"
              >
                Trailer
              </button>

              {/* Bottom-center red Recently added badge */}
              {featured.recentlyAdded && (
                <span className="pointer-events-none absolute left-1/2 -translate-x-1/2 bottom-0 z-20 px-3.5 py-1 rounded-t-sm bg-[#e50914] text-xs sm:text-sm font-extrabold text-white whitespace-nowrap shadow">
                  Recently added
                </span>
              )}
            </div>

            {/* Hero Details Block */}
            <div className="px-3.5 sm:px-6 pt-4 pb-5">
              <div className="flex items-center gap-1.5 mb-1">
                <NetflixMark className="w-3 h-5" />
                <span className="text-[11px] font-bold tracking-[0.26em] text-neutral-300">
                  {featured.format}
                </span>
              </div>

              <h1 className="text-[22px] sm:text-[32px] font-bold tracking-tight text-white leading-tight">
                {featured.title}
              </h1>

              {/* Metadata line matching Screenshot 1 */}
              <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[13px] text-neutral-200 tabular-nums">
                <span className="font-bold text-[#46d369]">{featured.matchPercent}% match</span>
                <span>{featured.year}</span>
                <span className="px-1.5 py-[1px] rounded-[3px] bg-white/15 text-[10.5px] font-semibold text-neutral-100 leading-tight">
                  {featured.rating}
                </span>
                <span>{featured.durationLabel}</span>
                <span className="px-1.5 py-[1px] rounded-[3px] border border-white/40 text-[10px] font-bold text-neutral-200 leading-tight">
                  {featured.quality}
                </span>
              </div>

              {/* Language selector tabs with active red underline */}
              <div className="mt-3.5 flex items-center gap-5 overflow-x-auto border-b border-white/10 pb-0.5 no-scrollbar">
                {featured.languages.map((lang) => {
                  const active = lang === selectedLang;
                  return (
                    <button
                      key={lang}
                      type="button"
                      onClick={() => {
                        soundFX.playClick();
                        setSelectedLang(lang);
                      }}
                      className={`relative pb-2.5 text-[13px] font-semibold whitespace-nowrap shrink-0 flex items-center gap-1 transition cursor-pointer ${
                        active ? 'text-white' : 'text-neutral-400 hover:text-neutral-200'
                      }`}
                    >
                      {active && <Play className="w-2.5 h-2.5 fill-white text-white" />}
                      <span>{lang}</span>
                      {active && (
                        <span className="absolute inset-x-0 bottom-0 h-[2.5px] bg-[#e50914] rounded-full" />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Full-width Crisp White Play Button */}
              <button
                type="button"
                onClick={() => openPlayer('episode', activeEpisodeIdx)}
                className="mt-3.5 w-full h-11 sm:h-12 rounded-[4px] bg-white hover:bg-neutral-200 active:scale-[0.99] text-black font-bold text-[15px] flex items-center justify-center gap-2 transition cursor-pointer shadow"
              >
                <Play className="w-5 h-5 fill-black text-black" />
                <span>Play</span>
              </button>

              {/* Compact synopsis & interactive actions */}
              <p className="mt-3 text-[13px] leading-relaxed text-neutral-300 max-w-3xl">
                {featured.synopsis}
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-x-2 text-[11.5px] text-neutral-400">
                <span>{featured.genres.join(' · ')}</span>
                <span aria-hidden="true">·</span>
                <span>Starring: {featured.cast.join(', ')}</span>
              </div>

              <div className="mt-3.5 flex items-center gap-6">
                <button
                  type="button"
                  onClick={() => toggleMyList(featured.id)}
                  className="flex flex-col items-center gap-1 text-[11px] font-semibold text-neutral-300 hover:text-white cursor-pointer min-w-[52px]"
                >
                  {inList ? (
                    <Check className="w-5 h-5 text-[#e50914]" />
                  ) : (
                    <Bookmark className="w-5 h-5" />
                  )}
                  <span>{inList ? 'In List' : 'My List'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => toggleLike(featured.id)}
                  className="flex flex-col items-center gap-1 text-[11px] font-semibold text-neutral-300 hover:text-white cursor-pointer min-w-[52px]"
                >
                  <ThumbsUp className={`w-5 h-5 ${isLiked ? 'text-[#46d369] fill-[#46d369]/25' : ''}`} />
                  <span>{isLiked ? 'Liked' : 'Rate'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => openPlayer('trailer', 0)}
                  className="flex flex-col items-center gap-1 text-[11px] font-semibold text-neutral-300 hover:text-white cursor-pointer min-w-[52px]"
                >
                  <Play className="w-5 h-5" />
                  <span>Trailer</span>
                </button>
              </div>
            </div>
          </section>

          {/* My List Row (if any saved) */}
          {myList.length > 0 && (
            <section className="mt-4 px-3.5 sm:px-6">
              <h2 className="text-[16px] sm:text-[18px] font-bold text-white mb-2.5">My List</h2>
              <div className="flex gap-2.5 sm:gap-3 overflow-x-auto pb-2 no-scrollbar">
                {myList.map((id) => {
                  const item = STUDIO_TITLES[id];
                  if (!item) return null;
                  return (
                    <PosterCard
                      key={item.id}
                      item={item}
                      active={item.id === featured.id}
                      onSelect={selectTitle}
                    />
                  );
                })}
              </div>
            </section>
          )}

          {/* Netflix Catalog Rows (Screenshots 2 & 4) */}
          <div className="space-y-6 mt-2">
            {STUDIO_ROWS.map((row) => (
              <StudioCarouselRow
                key={row.id}
                heading={row.heading}
                ranked={row.ranked}
                items={row.items.map((id) => STUDIO_TITLES[id]).filter(Boolean)}
                selectedId={featured.id}
                onSelect={selectTitle}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Fullscreen In-App Preview Player Overlay */}
      {playerOpen && (
        <div className="fixed inset-0 z-[110] bg-black text-white flex flex-col">
          {/* Player Top Bar */}
          <div className="shrink-0 h-14 px-3 sm:px-6 bg-gradient-to-b from-black/95 to-transparent flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                setPlayerOpen(false);
              }}
              aria-label="Close player"
              className="flex items-center gap-2 text-sm font-semibold text-white hover:text-neutral-300 cursor-pointer"
            >
              <ArrowLeft className="w-5 h-5" />
              <span className="truncate max-w-[200px] sm:max-w-md">
                {featured.title} {playerMode === 'trailer' ? '— Official Trailer' : `— ${activeEpisode.title}`}
              </span>
            </button>
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-[11px] font-semibold text-neutral-300 hidden sm:inline">
                Audio: {selectedLang}
              </span>
              <button
                type="button"
                onClick={() => {
                  soundFX.playClick();
                  setIsMuted((m) => !m);
                }}
                aria-label={isMuted ? 'Unmute preview' : 'Mute preview'}
                className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Video Stage */}
          <div className="relative flex-1 flex items-center justify-center overflow-hidden bg-black px-2 sm:px-6">
            <div className="relative w-full max-w-5xl aspect-video rounded-md overflow-hidden bg-[#111] shadow-2xl">
              {heroBg && !heroImgFailed ? (
                <img
                  src={heroBg}
                  alt={featured.title}
                  referrerPolicy="no-referrer"
                  className={`w-full h-full object-cover transition-transform duration-[4000ms] ease-out ${
                    isPlaying ? 'scale-105' : 'scale-100'
                  }`}
                />
              ) : (
                <PosterArtBackdrop item={featured} />
              )}

              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-black/35" />

              {/* Center Playback Controls */}
              <div className="absolute inset-0 flex items-center justify-center gap-6 sm:gap-10">
                <button
                  type="button"
                  onClick={() => {
                    soundFX.playClick();
                    setProgress((p) => Math.max(0, p - 8));
                  }}
                  aria-label="Rewind 10 seconds"
                  className="w-11 h-11 rounded-full bg-black/55 border border-white/25 flex items-center justify-center hover:bg-black/80 cursor-pointer"
                >
                  <RotateCcw className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundFX.playClick();
                    setIsPlaying((p) => !p);
                  }}
                  aria-label={isPlaying ? 'Pause' : 'Play'}
                  className="w-16 h-16 rounded-full bg-white text-black flex items-center justify-center hover:scale-105 active:scale-95 transition cursor-pointer shadow-xl"
                >
                  {isPlaying ? (
                    <Pause className="w-7 h-7 fill-black" />
                  ) : (
                    <Play className="w-7 h-7 fill-black ml-1" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundFX.playClick();
                    setProgress((p) => Math.min(100, p + 8));
                  }}
                  aria-label="Forward 10 seconds"
                  className="w-11 h-11 rounded-full bg-black/55 border border-white/25 flex items-center justify-center hover:bg-black/80 cursor-pointer"
                >
                  <RotateCw className="w-5 h-5" />
                </button>
              </div>

              {/* Caption / Tagline */}
              <div className="absolute bottom-14 inset-x-4 text-center pointer-events-none">
                <p className="inline-block bg-black/70 px-3 py-1 rounded text-xs sm:text-sm font-semibold text-white">
                  {featured.tagline}
                </p>
              </div>

              {/* Scrubber Bar */}
              <div className="absolute bottom-0 inset-x-0 p-3 sm:p-4 bg-gradient-to-t from-black via-black/75 to-transparent">
                <div className="flex items-center gap-3">
                  <span className="text-[11px] font-semibold tabular-nums text-neutral-300 w-10">
                    {formatTime(progress)}
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={0.5}
                    value={progress}
                    onChange={(e) => setProgress(Number(e.target.value))}
                    aria-label="Playback timeline"
                    className="flex-1 accent-[#e50914] h-1.5 cursor-pointer"
                  />
                  <span className="text-[11px] font-semibold tabular-nums text-neutral-300 w-10 text-right">
                    {playerMode === 'trailer' ? '2:28' : activeEpisode.duration}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Episode & Language Strip below player */}
          <div className="shrink-0 max-h-[34vh] overflow-y-auto modal-scroll bg-[#0a0a0a] border-t border-white/10 px-3.5 sm:px-6 py-3.5">
            <div className="max-w-5xl mx-auto">
              <div className="flex items-center justify-between gap-2 mb-2.5">
                <h3 className="text-sm font-bold text-white">
                  {featured.format === 'FILM' ? 'Stream Options' : 'Episodes'}
                </h3>
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                  {featured.languages.slice(0, 4).map((lang) => (
                    <button
                      key={lang}
                      type="button"
                      onClick={() => {
                        soundFX.playClick();
                        setSelectedLang(lang);
                      }}
                      className={`px-2.5 py-1 rounded text-[11px] font-bold whitespace-nowrap cursor-pointer ${
                        selectedLang === lang
                          ? 'bg-[#e50914] text-white'
                          : 'bg-white/10 text-neutral-300 hover:bg-white/20'
                      }`}
                    >
                      {lang}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                {featured.episodes.map((ep, idx) => {
                  const active = playerMode === 'episode' && idx === activeEpisodeIdx;
                  return (
                    <button
                      key={ep.number}
                      type="button"
                      onClick={() => openPlayer('episode', idx)}
                      className={`w-full text-left rounded-md p-2.5 transition flex items-start justify-between gap-3 cursor-pointer ${
                        active
                          ? 'bg-white/15 ring-1 ring-[#e50914]'
                          : 'bg-white/5 hover:bg-white/10'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs sm:text-[13px] font-bold text-white flex items-center gap-1.5">
                          <Play className={`w-3 h-3 shrink-0 ${active ? 'text-[#e50914] fill-[#e50914]' : 'text-neutral-400'}`} />
                          <span className="truncate">{ep.title}</span>
                        </div>
                        <p className="mt-1 text-[11px] text-neutral-400 line-clamp-2">{ep.summary}</p>
                      </div>
                      <span className="text-[11px] text-neutral-400 font-semibold shrink-0 tabular-nums">
                        {ep.duration}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const StudioCarouselRow: React.FC<{
  heading: string;
  ranked?: boolean;
  items: StudioTitle[];
  selectedId: string;
  onSelect: (item: StudioTitle) => void;
}> = ({ heading, ranked, items, selectedId, onSelect }) => {
  const rowRef = useRef<HTMLDivElement | null>(null);

  const nudge = (dir: -1 | 1) => {
    soundFX.playClick();
    rowRef.current?.scrollBy({ left: dir * 280, behavior: 'smooth' });
  };

  return (
    <section className="px-3.5 sm:px-6">
      <div className="flex items-center justify-between mb-2.5">
        <h2 className="text-[16px] sm:text-[19px] font-bold text-white tracking-tight">
          {heading}
        </h2>
        <div className="hidden sm:flex items-center gap-1">
          <button
            type="button"
            onClick={() => nudge(-1)}
            aria-label={`Scroll ${heading} left`}
            className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => nudge(1)}
            aria-label={`Scroll ${heading} right`}
            className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div
        ref={rowRef}
        className={`flex overflow-x-auto pb-2 no-scrollbar ${
          ranked ? 'gap-2 sm:gap-4 pt-1' : 'gap-2.5 sm:gap-3'
        }`}
      >
        {items.map((item, idx) => (
          <PosterCard
            key={`${heading}-${item.id}`}
            item={item}
            active={item.id === selectedId}
            onSelect={onSelect}
            rank={ranked ? idx + 1 : undefined}
          />
        ))}
      </div>
    </section>
  );
};
