import { useCallback, useEffect, useRef } from 'react';

const clips = {
  countdown: '/assets/zoo/audio/countdown.mp3',
  close: '/assets/zoo/audio/close.mp3',
  spin: '/assets/zoo/audio/spin.mp3',
  result: '/assets/zoo/audio/result.mp3',
  chip: '/assets/dragon-tiger/audio/coin-bag.mp3',
  credit: '/assets/dragon-tiger/audio/single-coin.mp3',
};
type Cue = keyof typeof clips;

export function useZooAudio(enabled: boolean, music: boolean, period: number) {
  const track = useRef<HTMLAudioElement | null>(null);
  useEffect(() => {
    if (!enabled || !music) return;
    const audio = new Audio('/assets/zoo/audio/round.mp3');
    track.current = audio;
    audio.loop = true;
    audio.volume = 0.21;
    const sync = () => {
      if (document.hidden) audio.pause();
      else if (audio.paused) void audio.play().catch(() => {});
    };
    sync();
    document.addEventListener('visibilitychange', sync);
    window.addEventListener('pointerdown', sync);
    window.addEventListener('keydown', sync);
    return () => {
      document.removeEventListener('visibilitychange', sync);
      window.removeEventListener('pointerdown', sync);
      window.removeEventListener('keydown', sync);
      audio.pause();
      track.current = null;
    };
  }, [enabled, music]);

  useEffect(() => {
    if (track.current) track.current.currentTime = 0;
  }, [period]);

  const play = useRef<((cue: Cue, volume: number) => void) | null>(null);
  useEffect(() => {
    if (!enabled || !window.AudioContext) return;
    const ctx = new AudioContext();
    const abort = new AbortController();
    const buffers = new Map<Cue, AudioBuffer>();
    let nextChip = 0;
    let nextSpin = 0;
    const trigger = (cue: Cue, volume: number) => {
      if (document.hidden || abort.signal.aborted) return;
      const buffer = buffers.get(cue);
      if (!buffer || ctx.state !== 'running') return;
      const now = ctx.currentTime;
      if (cue === 'chip') {
        if (volume < 0.5 && now < nextChip) return;
        nextChip = now + buffer.duration + 0.3;
      }
      if (cue === 'spin') {
        if (now < nextSpin) return;
        nextSpin = now + buffer.duration - 0.01;
      }
      const source = ctx.createBufferSource();
      const gain = ctx.createGain();
      source.buffer = buffer;
      gain.gain.value = volume;
      source.connect(gain);
      gain.connect(ctx.destination);
      source.start();
    };
    play.current = trigger;
    const unlock = () => {
      if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
    };
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    for (const cue of Object.keys(clips) as Cue[]) {
      void fetch(clips[cue], { signal: abort.signal })
        .then(response => response.arrayBuffer())
        .then(data => ctx.decodeAudioData(data))
        .then(buffer => {
          if (abort.signal.aborted) return;
          buffers.set(cue, buffer);
        })
        .catch(() => {});
    }
    return () => {
      play.current = null;
      abort.abort();
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      void ctx.close().catch(() => {});
    };
  }, [enabled]);
  return useCallback((cue: Cue, volume = 0.45) => play.current?.(cue, volume), []);
}
