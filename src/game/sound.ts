// Procedural Web Audio API sound effects synthesizer — zero external files, works offline & mobile

type SfxKind =
  | 'blast'
  | 'beam'
  | 'slash'
  | 'slam'
  | 'shield'
  | 'zap'
  | 'teleport'
  | 'web'
  | 'fire'
  | 'cosmic'
  | 'hit'
  | 'block'
  | 'jump'
  | 'ult'
  | 'ko'
  | 'ui'
  | 'bell'
  | 'pickup';

class SoundEngine {
  private ctx: AudioContext | null = null;
  public muted = false;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock() {
    this.ensureContext();
  }

  public play(kind: SfxKind) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    switch (kind) {
      case 'ui':
        this.tone(ctx, 'triangle', 520, 740, 0.06, 0.09, now);
        break;
      case 'jump':
        this.tone(ctx, 'sine', 210, 480, 0.11, 0.08, now);
        break;
      case 'hit':
        this.tone(ctx, 'sawtooth', 170, 52, 0.09, 0.15, now);
        this.noise(ctx, 0.07, 0.13, now, 900);
        break;
      case 'block':
        this.tone(ctx, 'square', 680, 420, 0.08, 0.1, now);
        break;
      case 'slash':
        this.noise(ctx, 0.12, 0.14, now, 2600);
        this.tone(ctx, 'sawtooth', 720, 220, 0.1, 0.09, now);
        break;
      case 'slam':
        this.tone(ctx, 'sine', 135, 36, 0.24, 0.24, now);
        this.noise(ctx, 0.18, 0.18, now, 480);
        break;
      case 'blast':
        this.tone(ctx, 'sawtooth', 620, 140, 0.14, 0.12, now);
        break;
      case 'beam':
        this.tone(ctx, 'sawtooth', 260, 560, 0.32, 0.14, now);
        this.tone(ctx, 'square', 130, 290, 0.32, 0.08, now);
        break;
      case 'shield':
        this.tone(ctx, 'triangle', 480, 960, 0.16, 0.13, now);
        this.tone(ctx, 'sine', 960, 1280, 0.14, 0.08, now + 0.03);
        break;
      case 'zap':
        this.tone(ctx, 'sawtooth', 940, 260, 0.14, 0.12, now);
        this.noise(ctx, 0.1, 0.1, now, 3400);
        break;
      case 'teleport':
        this.tone(ctx, 'sine', 280, 1180, 0.14, 0.11, now);
        this.tone(ctx, 'triangle', 900, 220, 0.12, 0.08, now + 0.06);
        break;
      case 'web':
        this.noise(ctx, 0.08, 0.11, now, 3800);
        this.tone(ctx, 'sine', 780, 340, 0.08, 0.09, now);
        break;
      case 'fire':
        this.noise(ctx, 0.22, 0.18, now, 700);
        this.tone(ctx, 'sawtooth', 220, 75, 0.2, 0.11, now);
        break;
      case 'cosmic':
        this.tone(ctx, 'sine', 330, 880, 0.26, 0.12, now);
        this.tone(ctx, 'triangle', 495, 1320, 0.24, 0.09, now + 0.03);
        break;
      case 'pickup':
        this.tone(ctx, 'triangle', 523, 659, 0.08, 0.12, now);
        this.tone(ctx, 'triangle', 659, 1046, 0.14, 0.12, now + 0.08);
        break;
      case 'ult':
        this.tone(ctx, 'sawtooth', 160, 640, 0.35, 0.18, now);
        this.tone(ctx, 'square', 240, 960, 0.32, 0.12, now + 0.06);
        this.noise(ctx, 0.26, 0.15, now + 0.08, 1200);
        break;
      case 'bell':
        this.tone(ctx, 'triangle', 660, 655, 0.3, 0.16, now);
        this.tone(ctx, 'sine', 1320, 1310, 0.25, 0.08, now);
        break;
      case 'ko':
        this.tone(ctx, 'sawtooth', 220, 45, 0.55, 0.24, now);
        this.noise(ctx, 0.4, 0.22, now, 620);
        break;
    }
  }

  private tone(
    ctx: AudioContext,
    type: OscillatorType,
    startFreq: number,
    endFreq: number,
    duration: number,
    volume: number,
    startTime: number
  ) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, startTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), startTime + duration);

    gain.gain.setValueAtTime(volume, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  private noise(
    ctx: AudioContext,
    duration: number,
    volume: number,
    startTime: number,
    filterFreq: number
  ) {
    const bufferSize = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, startTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(startTime);
    src.stop(startTime + duration + 0.02);
  }
}

export const sound = new SoundEngine();
