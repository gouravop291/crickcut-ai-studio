import type { AudioMasterConfig } from '../types';

export class AudioPreviewChain {
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private musicShelf: BiquadFilterNode | null = null;
  private musicLowpass: BiquadFilterNode | null = null;
  private musicGain: GainNode | null = null;
  private clipPeak: BiquadFilterNode | null = null;
  private clipGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private masterGain: GainNode | null = null;
  private videoSource: MediaElementAudioSourceNode | null = null;
  private musicSource: MediaElementAudioSourceNode | null = null;
  private freqData: Uint8Array<ArrayBuffer> | null = null;

  public ensureContext(): AudioContext | null {
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();

        this.musicShelf = this.ctx.createBiquadFilter();
        this.musicShelf.type = 'lowshelf';
        this.musicShelf.frequency.value = 75;
        this.musicShelf.gain.value = 8;

        this.musicLowpass = this.ctx.createBiquadFilter();
        this.musicLowpass.type = 'lowpass';
        this.musicLowpass.frequency.value = 20000;
        this.musicLowpass.Q.value = 0.707;

        this.musicGain = this.ctx.createGain();
        this.musicGain.gain.value = 0.9;

        this.clipPeak = this.ctx.createBiquadFilter();
        this.clipPeak.type = 'peaking';
        this.clipPeak.frequency.value = 3200;
        this.clipPeak.Q.value = 1.2;
        this.clipPeak.gain.value = 4;

        this.clipGain = this.ctx.createGain();
        this.clipGain.gain.value = 1.35;

        this.compressor = this.ctx.createDynamicsCompressor();
        this.compressor.threshold.value = -14;
        this.compressor.ratio.value = 4;
        this.compressor.attack.value = 0.005;
        this.compressor.release.value = 0.06;

        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = 0.92;

        this.analyser = this.ctx.createAnalyser();
        this.analyser.fftSize = 128;
        this.freqData = new Uint8Array(this.analyser.frequencyBinCount) as Uint8Array<ArrayBuffer>;

        this.musicShelf.connect(this.musicLowpass);
        this.musicLowpass.connect(this.musicGain);
        this.musicGain.connect(this.compressor);

        this.clipPeak.connect(this.clipGain);
        this.clipGain.connect(this.compressor);

        this.compressor.connect(this.masterGain);
        this.masterGain.connect(this.analyser);
        this.analyser.connect(this.ctx.destination);
      }

      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  public attachVideoElement(el: HTMLVideoElement): void {
    try {
      const ctx = this.ensureContext();
      if (!ctx || !this.clipPeak || this.videoSource) return;
      this.videoSource = ctx.createMediaElementSource(el);
      this.videoSource.connect(this.clipPeak);
    } catch {
      // Element already connected or browser blocked
    }
  }

  public attachMusicElement(el: HTMLAudioElement): void {
    try {
      const ctx = this.ensureContext();
      if (!ctx || !this.musicShelf || this.musicSource) return;
      this.musicSource = ctx.createMediaElementSource(el);
      this.musicSource.connect(this.musicShelf);
    } catch {
      // Element already connected or browser blocked
    }
  }

  public applyParameters(
    master: AudioMasterConfig,
    clipVolume: number,
    musicVolume: number,
    currentTime: number,
    mainHitSec: number,
    inDarkTension: boolean,
    inPreHitMute: boolean
  ): void {
    if (!this.ctx || !this.musicShelf || !this.musicLowpass || !this.musicGain || !this.clipPeak || !this.clipGain) {
      return;
    }
    const now = this.ctx.currentTime;
    try {
      this.musicShelf.frequency.setTargetAtTime(master.bassFreqHz, now, 0.04);
      this.musicShelf.gain.setTargetAtTime(master.bassGainDb, now, 0.04);
      this.clipPeak.gain.setTargetAtTime(master.crackBoostDb, now, 0.04);
      this.clipGain.gain.setTargetAtTime(clipVolume, now, 0.03);

      let targetLp = 20000;
      if (master.tensionLowpassSweep && inDarkTension && currentTime < mainHitSec) {
        const dist = Math.max(0, mainHitSec - currentTime);
        targetLp = Math.min(20000, Math.max(450, 450 + dist * 650));
      }
      this.musicLowpass.frequency.setTargetAtTime(targetLp, now, 0.05);

      const targetMusicGain = inPreHitMute ? 0.04 : musicVolume;
      this.musicGain.gain.setTargetAtTime(targetMusicGain, now, 0.02);
    } catch {
      // Ignore automation race
    }
  }

  public triggerDemoBatCrack(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.clipPeak) return;
    try {
      const now = ctx.currentTime;
      const len = Math.floor(ctx.sampleRate * 0.085);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.015));
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buf;

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 2400;
      bp.Q.value = 1.2;

      const g = ctx.createGain();
      g.gain.setValueAtTime(1.1, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.085);

      noise.connect(bp);
      bp.connect(g);
      g.connect(this.clipPeak);
      noise.start(now);

      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(75, now + 0.09);
      const og = ctx.createGain();
      og.gain.setValueAtTime(0.75, now);
      og.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      osc.connect(og);
      og.connect(this.clipPeak);
      osc.start(now);
      osc.stop(now + 0.1);
    } catch {
      // Ignore synth failure
    }
  }

  public triggerDemoKick(isDrop = false): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.musicShelf) return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(isDrop ? 165 : 135, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + (isDrop ? 0.28 : 0.16));
      const g = ctx.createGain();
      g.gain.setValueAtTime(isDrop ? 0.95 : 0.65, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + (isDrop ? 0.34 : 0.2));
      osc.connect(g);
      g.connect(this.musicShelf);
      osc.start(now);
      osc.stop(now + 0.35);
    } catch {
      // Ignore
    }
  }


  public triggerWhooshRiser(durationSec = 0.45): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    try {
      const now = ctx.currentTime;
      const len = Math.floor(ctx.sampleRate * durationSec);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * (i / len);
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(280, now);
      bp.frequency.exponentialRampToValueAtTime(3200, now + durationSec);
      bp.Q.value = 1.6;

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.02, now);
      g.gain.exponentialRampToValueAtTime(0.32, now + durationSec * 0.92);
      g.gain.exponentialRampToValueAtTime(0.001, now + durationSec);

      src.connect(bp);
      bp.connect(g);
      g.connect(this.masterGain);
      src.start(now);
    } catch {
      // ignore
    }
  }

  public triggerSubBoom(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(115, now);
      osc.frequency.exponentialRampToValueAtTime(32, now + 0.55);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.85, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.58);

      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.6);
    } catch {
      // ignore
    }
  }

  public sampleLevels(): { overall: number; bass: number } {
    if (!this.analyser || !this.freqData) return { overall: 0, bass: 0 };
    try {
      this.analyser.getByteFrequencyData(this.freqData);
      let total = 0;
      let bassSum = 0;
      const bassBins = 8;
      for (let i = 0; i < this.freqData.length; i++) {
        total += this.freqData[i];
        if (i < bassBins) bassSum += this.freqData[i];
      }
      return {
        overall: Math.min(1, total / (this.freqData.length * 190)),
        bass: Math.min(1, bassSum / (bassBins * 220)),
      };
    } catch {
      return { overall: 0, bass: 0 };
    }
  }

  public dispose(): void {
    try {
      void this.ctx?.close();
    } catch {
      // ignore
    }
    this.ctx = null;
  }
}
