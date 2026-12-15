import { useCallback, useEffect, useRef } from 'react';

type AndarBaharPhase = 'betting' | 'dealing' | 'showdown';
type Cue = 'deal' | 'result';

const tracks = {
  background: '/assets/andar-bahar/audio/background.mp3',
  deal: '/assets/andar-bahar/audio/deal.mp3',
  result: '/assets/andar-bahar/audio/result.mp3',
} as const;

export function useAndarBaharAudio(
  soundEnabled: boolean,
  musicEnabled: boolean,
  phase: AndarBaharPhase
) {
  const musicRef = useRef<HTMLAudioElement | null>(null);
  const effectsRef = useRef(new Map<Cue, HTMLAudioElement>());

  useEffect(() => {
    if (!soundEnabled) return;
    const effects = effectsRef.current;
    for (const cue of ['deal', 'result'] as const) {
      const audio = new Audio(tracks[cue]);
      audio.preload = 'auto';
      audio.volume = cue === 'result' ? 0.62 : 0.5;
      effects.set(cue, audio);
    }

    const music = musicEnabled ? new Audio(tracks.background) : null;
    musicRef.current = music;
    if (music) {
      music.preload = 'auto';
      music.loop = true;
      music.volume = 0.18;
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

  const play = useCallback((cue: Cue) => {
    if (!soundEnabled || document.hidden) return;
    for (const audio of effectsRef.current.values()) {
      audio.pause();
      audio.currentTime = 0;
    }
    const audio = effectsRef.current.get(cue);
    if (audio) void audio.play().catch(() => {});
  }, [soundEnabled]);

  const previousPhase = useRef<AndarBaharPhase>('betting');
  useEffect(() => {
    if (previousPhase.current === phase) return;
    previousPhase.current = phase;
    if (phase === 'dealing') play('deal');
    if (phase === 'showdown') play('result');
  }, [phase, play]);
}

