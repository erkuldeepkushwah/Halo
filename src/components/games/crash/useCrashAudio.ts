import { useCallback, useEffect, useRef } from 'react';

type CrashPhase = 'preparing' | 'flying' | 'crashed';

const tracks = {
  background: '/assets/crash/audio/background.mp3',
  launch: '/assets/crash/audio/launch.mp3',
  crash: '/assets/crash/audio/crash.mp3',
  cashout: '/assets/crash/audio/cashout.mp3',
} as const;

type CrashCue = Exclude<keyof typeof tracks, 'background'>;

export function useCrashAudio(soundEnabled: boolean, musicEnabled: boolean, phase: CrashPhase) {
  const musicRef = useRef<HTMLAudioElement | null>(null);
  const effectsRef = useRef(new Map<CrashCue, HTMLAudioElement>());

  useEffect(() => {
    if (!soundEnabled) return;
    const effects = effectsRef.current;
    for (const cue of ['launch', 'crash', 'cashout'] as const) {
      const audio = new Audio(tracks[cue]);
      audio.preload = 'auto';
      audio.volume = cue === 'crash' ? 0.72 : 0.58;
      effects.set(cue, audio);
    }

    const music = musicEnabled ? new Audio(tracks.background) : null;
    musicRef.current = music;
    if (music) {
      music.preload = 'auto';
      music.loop = true;
      music.volume = 0.22;
    }

    const sync = () => {
      if (document.hidden) {
        music?.pause();
        for (const audio of effects.values()) audio.pause();
      } else if (music?.paused) {
        void music.play().catch(() => {});
      }
    };
    sync();
    document.addEventListener('visibilitychange', sync);
    window.addEventListener('pointerdown', sync);
    window.addEventListener('keydown', sync);
    return () => {
      document.removeEventListener('visibilitychange', sync);
      window.removeEventListener('pointerdown', sync);
      window.removeEventListener('keydown', sync);
      music?.pause();
      musicRef.current = null;
      for (const audio of effects.values()) {
        audio.pause();
        audio.currentTime = 0;
      }
      effects.clear();
    };
  }, [soundEnabled, musicEnabled]);

  const play = useCallback((cue: CrashCue) => {
    if (!soundEnabled || document.hidden) return;
    const audio = effectsRef.current.get(cue);
    if (!audio) return;
    audio.pause();
    audio.currentTime = 0;
    void audio.play().catch(() => {});
  }, [soundEnabled]);

  const previousPhase = useRef<CrashPhase>('preparing');
  useEffect(() => {
    if (previousPhase.current === phase) return;
    previousPhase.current = phase;
    if (phase === 'flying') play('launch');
    if (phase === 'crashed') play('crash');
  }, [phase, play]);

  return { playCashout: useCallback(() => play('cashout'), [play]) };
}

