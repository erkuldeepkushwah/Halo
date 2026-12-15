import { useCallback, useEffect, useRef, useState } from 'react';

type CrashPhase = 'preparing' | 'flying' | 'crashed';

const tracks = {
  background: '/assets/crash/audio/background.mp3?v=clean2',
  launch: '/assets/crash/audio/launch.mp3?v=clean2',
  crash: '/assets/crash/audio/crash.mp3?v=clean2',
  cashout: '/assets/crash/audio/cashout.mp3?v=clean2',
} as const;

type CrashCue = Exclude<keyof typeof tracks, 'background'>;

export function useCrashAudio(soundEnabled: boolean, musicEnabled: boolean, phase: CrashPhase) {
  const musicRef = useRef<HTMLAudioElement | null>(null);
  const effectsRef = useRef(new Map<CrashCue, HTMLAudioElement>());
  const unlockRef = useRef<() => void>(() => {});
  const [audioReady, setAudioReady] = useState(false);

  useEffect(() => {
    setAudioReady(false);
    if (!soundEnabled) return;
    let disposed = false;
    const effects = effectsRef.current;
    for (const cue of ['launch', 'crash', 'cashout'] as const) {
      const audio = new Audio(tracks[cue]);
      audio.preload = 'auto';
      audio.volume = cue === 'crash' ? 1 : 0.9;
      effects.set(cue, audio);
    }

    const music = musicEnabled ? new Audio(tracks.background) : null;
    musicRef.current = music;
    if (music) {
      music.preload = 'auto';
      music.loop = true;
      music.volume = 0.78;
    }

    const sync = () => {
      if (disposed) return;
      if (document.hidden) {
        music?.pause();
        for (const audio of effects.values()) audio.pause();
        return;
      }
      if (!music) {
        setAudioReady(true);
        return;
      }
      if (music.paused) {
        void music.play()
          .then(() => { if (!disposed) setAudioReady(true); })
          .catch(() => { if (!disposed) setAudioReady(false); });
      } else {
        setAudioReady(true);
      }
    };
    unlockRef.current = sync;
    sync();

    const eventOptions: AddEventListenerOptions = { capture: true, passive: true };
    document.addEventListener('visibilitychange', sync);
    window.addEventListener('pointerdown', sync, eventOptions);
    window.addEventListener('pointerup', sync, eventOptions);
    window.addEventListener('touchstart', sync, eventOptions);
    window.addEventListener('click', sync, eventOptions);
    window.addEventListener('keydown', sync, true);
    return () => {
      disposed = true;
      unlockRef.current = () => {};
      document.removeEventListener('visibilitychange', sync);
      window.removeEventListener('pointerdown', sync, true);
      window.removeEventListener('pointerup', sync, true);
      window.removeEventListener('touchstart', sync, true);
      window.removeEventListener('click', sync, true);
      window.removeEventListener('keydown', sync, true);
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
    // Keep cues isolated: a crash interrupts launch or cashout, never the music loop.
    for (const effect of effectsRef.current.values()) {
      effect.pause();
      effect.currentTime = 0;
    }
    void audio.play()
      .then(() => setAudioReady(true))
      .catch(() => setAudioReady(false));
  }, [soundEnabled]);

  const previousPhase = useRef<CrashPhase>('preparing');
  useEffect(() => {
    if (previousPhase.current === phase) return;
    previousPhase.current = phase;
    if (phase === 'preparing') {
      for (const effect of effectsRef.current.values()) {
        effect.pause();
        effect.currentTime = 0;
      }
    }
    if (phase === 'flying') play('launch');
    if (phase === 'crashed') play('crash');
  }, [phase, play]);

  return {
    audioReady,
    unlockAudio: useCallback(() => unlockRef.current(), []),
    playCashout: useCallback(() => play('cashout'), [play]),
  };
}


