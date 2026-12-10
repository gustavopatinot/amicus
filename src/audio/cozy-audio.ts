import type { AudioCue } from '../engine/types.ts';

/**
 * Audio terapéutico 100 % procedural mediante Web Audio API.
 * Respeta `.agent/rules/sensory-design.md`: ganancia máxima <= 0.065 (< -23 dBFS),
 * murmullo de lluvia filtrado pasa-bajos cálido (<= 0.020) y suspensión en pestaña oculta.
 */
export class CozyAudio {
  private ctx: AudioContext | null = null;
  enabled = true;
  private motorOsc: OscillatorNode | null = null;
  private motorGain: GainNode | null = null;
  private rainSource: AudioBufferSourceNode | null = null;
  private rainGain: GainNode | null = null;
  private desiredRainIntensity = 0;

  unlock(): void {
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
        this.initMotorHum();
        this.initRainMurmur();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended' && this.enabled) {
      this.ctx.resume().catch(() => {});
    }
  }

  setBackgroundSuspended(hidden: boolean): void {
    if (!this.ctx) return;
    if (hidden && this.ctx.state === 'running') {
      this.ctx.suspend().catch(() => {});
    } else if (!hidden && this.enabled && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  private initMotorHum(): void {
    if (!this.ctx || this.motorOsc) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.value = 88;
    filter.type = 'lowpass';
    filter.frequency.value = 230;
    gain.gain.value = 0;
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    this.motorOsc = osc;
    this.motorGain = gain;
  }

  private initRainMurmur(): void {
    if (!this.ctx || this.rainSource) return;
    const sampleRate = this.ctx.sampleRate;
    const length = sampleRate * 3; // Bucle de 3 s de ruido marrón/rosa cálido
    const buffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.045 * white) / 1.045;
      data[i] = lastOut * 2.4;
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    const lowpass = this.ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.value = 780;

    const gain = this.ctx.createGain();
    gain.gain.value = 0;

    src.connect(lowpass);
    lowpass.connect(gain);
    gain.connect(this.ctx.destination);
    src.start();

    this.rainSource = src;
    this.rainGain = gain;
    this.setRainIntensity(this.desiredRainIntensity);
  }

  setRainIntensity(intensity: number): void {
    this.desiredRainIntensity = Math.max(0, Math.min(1, intensity));
    if (!this.ctx || !this.rainGain) return;
    const now = this.ctx.currentTime;
    const target = this.enabled ? this.desiredRainIntensity * 0.019 : 0;
    this.rainGain.gain.setTargetAtTime(target, now, 0.25);
  }

  updateMotorHum(linearSpeed: number, angularSpeed: number): void {
    if (!this.ctx || !this.motorGain || !this.motorOsc) return;
    const now = this.ctx.currentTime;
    if (!this.enabled) {
      this.motorGain.gain.setTargetAtTime(0, now, 0.05);
      this.setRainIntensity(this.desiredRainIntensity);
      return;
    }
    const activity = Math.min(1, Math.abs(linearSpeed) * 0.48 + Math.abs(angularSpeed) * 0.18);
    const targetGain = activity > 0.04 ? 0.014 * activity : 0;
    const targetFreq = 82 + Math.abs(linearSpeed) * 28 + Math.abs(angularSpeed) * 16;
    this.motorGain.gain.setTargetAtTime(targetGain, now, 0.06);
    this.motorOsc.frequency.setTargetAtTime(targetFreq, now, 0.06);
  }

  playCue(cue: AudioCue): void {
    switch (cue) {
      case 'discover':
        this.playDiscover();
        break;
      case 'water_drops':
        this.playWaterDrops();
        break;
      case 'fertilize':
        this.playFertilize();
        break;
      case 'sad_sigh':
        this.playSadSigh();
        break;
      case 'purr':
        this.playPurr();
        break;
      case 'soft_chirp':
        this.playSoftChirp();
        break;
    }
  }

  playDiscover(): void {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'sine';
      const t = now + i * 0.075;
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.055, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      osc.connect(g);
      g.connect(this.ctx!.destination);
      osc.start(t);
      osc.stop(t + 0.25);
    });
  }

  playWaterDrops(): void {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    [680, 820, 740].forEach((f, i) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'sine';
      const t = now + i * 0.1;
      osc.frequency.setValueAtTime(f * 0.85, t);
      osc.frequency.exponentialRampToValueAtTime(f * 1.25, t + 0.06);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.06, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
      osc.connect(g);
      g.connect(this.ctx!.destination);
      osc.start(t);
      osc.stop(t + 0.12);
    });
  }

  playFertilize(): void {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const bufSize = Math.floor(this.ctx.sampleRate * 0.18);
    const buf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufSize * 0.45));
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 650;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.065, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.ctx.destination);
    src.start(now);
  }

  playSadSigh(): void {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    [440, 392, 329.63].forEach((f, i) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'sine';
      const t = now + i * 0.18;
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * 0.94, t + 0.22);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.055, t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
      osc.connect(g);
      g.connect(this.ctx!.destination);
      osc.start(t);
      osc.stop(t + 0.32);
    });
  }

  playPurr(): void {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    [440, 554.37, 659.25, 880].forEach((f, i) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.065;
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * 1.04, t + 0.05);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.065, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      osc.connect(g);
      g.connect(this.ctx!.destination);
      osc.start(t);
      osc.stop(t + 0.15);
    });
  }

  playSoftChirp(): void {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(490, now);
    osc.frequency.exponentialRampToValueAtTime(720, now + 0.08);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.05, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.11);
  }
}
