import { useCallback, useEffect, useRef } from 'react';

const root = '/assets/halo-audio/';

export function useHaloMusic(track: string | null, enabled: boolean) {
  useEffect(() => {
    if (!track || !enabled) return;
    const audio = new Audio(root + track);
    audio.loop = true;
    audio.volume = 0.30;
    let disposed = false, failed = false, pending = false;
    const play = () => {
      if (disposed || failed || pending || document.hidden || !audio.paused) return;
      pending = true;
      void audio.play().then(() => {
        if (disposed || document.hidden) audio.pause();
      }).catch(() => {}).finally(() => { pending = false; });
    };
    const error = () => { failed = true; audio.pause(); };
    const visibility = () => { if (document.hidden) audio.pause(); else play(); };
    audio.addEventListener('error', error);
    document.addEventListener('pointerdown', play);
    document.addEventListener('keydown', play);
    document.addEventListener('visibilitychange', visibility);
    play();
    return () => {
      disposed = true;
      document.removeEventListener('pointerdown', play);
      document.removeEventListener('keydown', play);
      document.removeEventListener('visibilitychange', visibility);
      audio.removeEventListener('error', error);
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
    };
  }, [track, enabled]);
}

type Effect = 'countdown' | 'chip' | 'winner';

export function useHaloEffects(enabled: boolean) {
  const enabledRef = useRef(enabled);
  enabledRef.current = enabled;
  const mounted = useRef(false);
  const playing = useRef(new Set<HTMLAudioElement>());
  const unavailable = useRef(new Set<Effect>());
  const stop = useCallback(() => {
    for (const audio of playing.current) {
      audio.onended = null;
      audio.onerror = null;
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
    }
    playing.current.clear();
  }, []);
  useEffect(() => {
    mounted.current = true;
    const visibility = () => { if (document.hidden) stop(); };
    document.addEventListener('visibilitychange', visibility);
    return () => {
      mounted.current = false;
      document.removeEventListener('visibilitychange', visibility);
      stop();
    };
  }, [stop]);
  useEffect(() => { if (!enabled) stop(); }, [enabled, stop]);
  return useCallback((effect: Effect, fallback: () => void) => {
    if (!mounted.current || !enabledRef.current || document.hidden) return;
    if (unavailable.current.has(effect)) { fallback(); return; }
    const audio = new Audio(root + effect + '.mp3');
    audio.volume = effect === 'winner' ? 0.45 : 0.36;
    playing.current.add(audio);
    const fail = () => {
      if (!playing.current.delete(audio)) return;
      audio.pause();
      audio.onended = null;
      audio.onerror = null;
      if (audio.error) unavailable.current.add(effect);
      if (mounted.current && enabledRef.current && !document.hidden) fallback();
    };
    audio.onended = () => { playing.current.delete(audio); };
    audio.onerror = fail;
    void audio.play().catch(fail);
  }, []);
}
