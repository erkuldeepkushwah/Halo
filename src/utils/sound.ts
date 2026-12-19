class SoundManager {
  private ctx: AudioContext | null = null;
  private ludoBuffers: Partial<Record<'turn' | 'step' | 'landing' | 'countdown' | 'capture' | 'roll', AudioBuffer>> = {};
  private loading = new Set<string>();
  private countdownSource?: AudioBufferSourceNode;
  private landingSource?: AudioBufferSourceNode;
  private turnSource?: AudioBufferSourceNode;
  private soundEnabled = true;
  private background: HTMLAudioElement | null = null;
  private backgroundTrack: 'lobby' | 'car-race' | 'cricket' | null = null;
  private effects = new Set<HTMLAudioElement>();

  constructor() {
    if (typeof window !== 'undefined') {
      window.addEventListener('pointerdown', () => {
        if (this.soundEnabled && this.background?.paused) void this.background.play().catch(() => {});
      });
    }
  }

  public get enabled() {
    return this.soundEnabled;
  }

  public set enabled(value: boolean) {
    this.soundEnabled = value;
    if (!value) {
      this.stopLudoTurn();
      this.background?.pause();
      for (const effect of this.effects) { effect.pause(); effect.currentTime = 0; }
      this.effects.clear();
    } else if (this.background) {
      void this.background.play().catch(() => {});
    }
  }

  public setBackground(track: 'lobby' | 'car-race' | 'cricket' | null) {
    if (this.backgroundTrack === track) return;
    this.background?.pause();
    this.background = null;
    this.backgroundTrack = track;
    if (!track || typeof Audio === 'undefined') return;
    const audio = new Audio(`/assets/halo-audio/${track}.mp3`);
    audio.loop = true;
    audio.volume = 0.24;
    this.background = audio;
    if (this.enabled) void audio.play().catch(() => {});
  }

  public playHaloEffect(effect: 'countdown' | 'chip' | 'winner') {
    if (!this.enabled || typeof Audio === 'undefined') return;
    const audio = new Audio(`/assets/halo-audio/${effect}.mp3`);
    audio.volume = effect === 'winner' ? 0.65 : 0.45;
    this.effects.add(audio);
    audio.addEventListener('ended', () => this.effects.delete(audio), { once: true });
    void audio.play().catch(() => this.effects.delete(audio));
  }

  public preloadLudoSounds() {
    const ctx = this.getContext();
    if (!ctx) return;
    for (const key of ['turn', 'step', 'landing', 'countdown', 'capture', 'roll'] as const) {
      if (this.ludoBuffers[key] || this.loading.has(key)) continue;
      this.loading.add(key);
      const file = key === 'step' ? 'step.wav' : key + '.mp3';
      fetch('/assets/ludo/' + file)
        .then(response => response.arrayBuffer())
        .then(bytes => ctx.decodeAudioData(bytes))
        .then(buffer => { this.ludoBuffers[key] = buffer; })
        .catch(() => { /* Keep synthesized sounds available offline. */ })
        .finally(() => { this.loading.delete(key); });
    }
  }

  public stopLudoCountdown() {
    this.countdownSource?.stop();
    this.countdownSource = undefined;
  }

  public playLudoCountdown(seconds: number) {
    // Each group of three ticks starts on a displayed second. Only zero plays the buzzer.
    const offset = [4.72, 3.68, 2.68, 1.68, 0.87][seconds];
    if (offset === undefined) return;
    this.stopLudoCountdown();
    const ctx = this.getContext();
    if (!ctx) return;
    if (!this.ludoBuffers.countdown) {
      this.preloadLudoSounds();
      if (seconds === 0) this.playLoss();
      else this.playWheelTick();
      return;
    }
    const source = ctx.createBufferSource();
    const gain = ctx.createGain();
    gain.gain.value = 0.32;
    source.buffer = this.ludoBuffers.countdown;
    source.connect(gain);
    gain.connect(ctx.destination);
    this.countdownSource = source;
    source.start(0, offset, seconds === 0 ? 0.46 : 0.64);
  }

  public stopLudoTurn() {
    this.stopLudoCountdown();
    this.landingSource?.stop();
    this.landingSource = undefined;
    this.turnSource?.stop();
    this.turnSource = undefined;
  }

  public playLudoLanding() {
    const ctx = this.getContext();
    if (!ctx) return;
    if (!this.ludoBuffers.landing) {
      this.preloadLudoSounds();
      this.playLudo('home');
      return;
    }
    this.landingSource?.stop();
    const source = ctx.createBufferSource();
    const gain = ctx.createGain();
    gain.gain.value = 0.35;
    source.buffer = this.ludoBuffers.landing;
    source.connect(gain);
    gain.connect(ctx.destination);
    this.landingSource = source;
    source.start();
  }

  public playLudoTurn() {
    const ctx = this.getContext();
    if (!ctx) return;
    if (!this.ludoBuffers.turn) {
      this.preloadLudoSounds();
      this.playLudo('start');
      return;
    }
    this.stopLudoTurn();
    const source = ctx.createBufferSource();
    const gain = ctx.createGain();
    gain.gain.value = 0.4;
    source.buffer = this.ludoBuffers.turn;
    source.connect(gain);
    gain.connect(ctx.destination);
    this.turnSource = source;
    source.start();
  }

  private getContext(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public playLudo(event: 'roll' | 'step' | 'capture' | 'home' | 'skip' | 'start') {
    const ctx = this.getContext();
    if (!ctx) return;
    if ((event === 'roll' || event === 'step' || event === 'capture') && this.ludoBuffers[event]) {
      const source = ctx.createBufferSource();
      const gain = ctx.createGain();
      gain.gain.value = 0.45;
      source.buffer = this.ludoBuffers[event];
      source.connect(gain);
      gain.connect(ctx.destination);
      source.start();
      return;
    }
    const now = ctx.currentTime;
    const tone = (delay: number, from: number, to: number, duration: number, volume = 0.1) => {
      const start = now + delay;
      const end = start + duration;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(from, start);
      osc.frequency.exponentialRampToValueAtTime(to, end);
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(volume, start + 0.002);
      gain.gain.exponentialRampToValueAtTime(0.0001, end);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(end);
    };

    switch (event) {
      case 'roll':
        // Slowing impacts follow the 360 ms dice animation.
        [0, 0.032, 0.071, 0.12, 0.18, 0.25, 0.33].forEach((time, i) => {
          tone(time, i % 2 ? 1250 : 860, 320, 0.03);
          tone(time + 0.008, 460, 190, 0.042, 0.07);
        });
        break;
      case 'step':
        tone(0, 740, 280, 0.089, 0.14);
        tone(0, 1620, 880, 0.024, 0.055);
        break;
      case 'capture':
        tone(0, 390, 100, 0.15, 0.16);
        tone(0.045, 1180, 140, 0.36);
        break;
      case 'skip':
        tone(0, 330, 260, 0.12);
        tone(0.11, 247, 196, 0.16);
        break;
      case 'home':
      case 'start': {
        const notes = event === 'home' ? [659, 988, 1319, 1568] : [392, 523, 784];
        notes.forEach((hz, i) => tone(i * 0.085, hz, hz, 0.29));
        break;
      }
    }
  }

  public playLadderClimb() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [440, 523.25, 659.25, 783.99, 1046.5];
    notes.forEach((hz, i) => {
      const start = now + i * 0.065;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(hz, start);
      osc.frequency.exponentialRampToValueAtTime(hz * 1.06, start + 0.14);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.12, start + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.16);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.17);
    });
  }

  public playSnakeSlide() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.exponentialRampToValueAtTime(145, now + 0.42);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.09, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.44);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.45);
  }

  public playClick() {
    const ctx = this.getContext();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(280, ctx.currentTime + 0.06);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.06);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.065);
  }

  public playCoin() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [987.77, 1318.51].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.07);
      gain.gain.setValueAtTime(0.1, now + i * 0.07);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.07 + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.07);
      osc.stop(now + i * 0.07 + 0.24);
    });
  }

  public playWin() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.08);
      gain.gain.setValueAtTime(0.11, now + i * 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.08 + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.08);
      osc.stop(now + i * 0.08 + 0.3);
    });
  }

  public playLoss() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.25);
    gain.gain.setValueAtTime(0.07, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.27);
  }

  public playChip() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1480, now);
    osc.frequency.exponentialRampToValueAtTime(820, now + 0.045);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  public playWheelTick() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1120, now);
    osc.frequency.exponentialRampToValueAtTime(480, now + 0.025);
    gain.gain.setValueAtTime(0.05, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.028);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.03);
  }
}

export const soundFX = new SoundManager();
