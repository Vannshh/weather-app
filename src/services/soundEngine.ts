// Zero-asset procedural Web Audio API weather soundscape synthesizer

export interface SoundLevels {
  rain: number;     // 0..1
  wind: number;     // 0..1
  ambience: number; // 0..1
}

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private windGain: GainNode | null = null;
  private ambienceGain: GainNode | null = null;
  private initialized = false;
  private enabled = false;
  private levels: SoundLevels = { rain: 0.45, wind: 0.25, ambience: 0.2 };

  private init(): void {
    if (this.initialized) return;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    this.ctx = ctx;

    const master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);
    this.masterGain = master;

    // Generate 3s looping noise buffers
    const bufferSize = ctx.sampleRate * 3;
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      // Pink-ish smoothing
      data[i] = (lastOut + 0.04 * white) / 1.04;
      lastOut = data[i];
      data[i] *= 2.8;
    }

    // 1. Rain layer: bandpass-filtered crisp patter
    const rainSrc = ctx.createBufferSource();
    rainSrc.buffer = noiseBuffer;
    rainSrc.loop = true;
    const rainFilter = ctx.createBiquadFilter();
    rainFilter.type = 'bandpass';
    rainFilter.frequency.value = 1350;
    rainFilter.Q.value = 0.45;
    const rainHigh = ctx.createBiquadFilter();
    rainHigh.type = 'highpass';
    rainHigh.frequency.value = 320;
    const rainGain = ctx.createGain();
    rainGain.gain.value = this.levels.rain * 0.42;
    rainSrc.connect(rainFilter);
    rainFilter.connect(rainHigh);
    rainHigh.connect(rainGain);
    rainGain.connect(master);
    rainSrc.start();
    this.rainGain = rainGain;

    // 2. Wind layer: sweeping low-bandpass whoosh modulated by slow LFO
    const windSrc = ctx.createBufferSource();
    windSrc.buffer = noiseBuffer;
    windSrc.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 260;
    windFilter.Q.value = 2.2;
    const windLfo = ctx.createOscillator();
    windLfo.type = 'sine';
    windLfo.frequency.value = 0.14;
    const windLfoGain = ctx.createGain();
    windLfoGain.gain.value = 130;
    windLfo.connect(windLfoGain);
    windLfoGain.connect(windFilter.frequency);
    windLfo.start();
    const windGain = ctx.createGain();
    windGain.gain.value = this.levels.wind * 0.5;
    windSrc.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(master);
    windSrc.start();
    this.windGain = windGain;

    // 3. Soft warm ambient harmonic pad (Fmaj7 feel)
    const ambGain = ctx.createGain();
    ambGain.gain.value = this.levels.ambience * 0.08;
    const ambFilter = ctx.createBiquadFilter();
    ambFilter.type = 'lowpass';
    ambFilter.frequency.value = 460;
    ambFilter.connect(ambGain);
    ambGain.connect(master);
    [174.61, 220.0, 261.63, 329.63].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = i % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.value = freq;
      const g = ctx.createGain();
      g.gain.value = 0.25;
      osc.connect(g);
      g.connect(ambFilter);
      osc.start();
    });
    this.ambienceGain = ambGain;

    this.initialized = true;
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public async setEnabled(on: boolean): Promise<void> {
    this.enabled = on;
    if (on) {
      this.init();
      if (this.ctx?.state === 'suspended') {
        await this.ctx.resume();
      }
      if (this.ctx && this.masterGain) {
        this.masterGain.gain.cancelScheduledValues(this.ctx.currentTime);
        this.masterGain.gain.setTargetAtTime(0.85, this.ctx.currentTime, 0.25);
      }
    } else if (this.ctx && this.masterGain) {
      this.masterGain.gain.cancelScheduledValues(this.ctx.currentTime);
      this.masterGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.2);
    }
  }

  public setLevels(next: Partial<SoundLevels>): void {
    this.levels = { ...this.levels, ...next };
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.rainGain) this.rainGain.gain.setTargetAtTime(this.levels.rain * 0.42, now, 0.12);
    if (this.windGain) this.windGain.gain.setTargetAtTime(this.levels.wind * 0.5, now, 0.12);
    if (this.ambienceGain) this.ambienceGain.gain.setTargetAtTime(this.levels.ambience * 0.08, now, 0.12);
  }

  public getLevels(): SoundLevels {
    return { ...this.levels };
  }

  public triggerThunder(): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    const dur = 2.6;
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) {
      const w = Math.random() * 2 - 1;
      last = (last + 0.08 * w) / 1.08;
      data[i] = last * 3.8;
    }

    const src = ctx.createBufferSource();
    src.buffer = buf;

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(190, now);
    lp.frequency.exponentialRampToValueAtTime(52, now + dur);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.95, now + 0.08);
    g.gain.exponentialRampToValueAtTime(0.35, now + 0.5);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);

    src.connect(lp);
    lp.connect(g);
    g.connect(this.masterGain);
    src.start(now);
    src.stop(now + dur);
  }

  public playChime(): void {
    this.init();
    if (!this.ctx) return;
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const g = ctx.createGain();
      const t = now + i * 0.14;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.14, t + 0.04);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.2);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 1.25);
    });
  }
}

export const soundEngine = new SoundEngine();
