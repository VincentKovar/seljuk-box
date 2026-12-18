/**
 * Procedural Web Audio synthesizer for all Seljuk Lockbox interactions.
 * Zero external audio files required; every click, detent, slide, chime, and UI tap is synthesized live.
 */

class SoundEngine {
  private ctx: AudioContext | null = null;
  private enabled = true;
  private activeNodes: AudioNode[] = [];
  private melodyTimer: number | null = null;

  public setEnabled(next: boolean) {
    this.enabled = next;
    if (!next) {
      this.stopAmbientMelody();
    }
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  private ensureContext(): AudioContext | null {
    if (!this.enabled) return null;
    if (!this.ctx && typeof window !== 'undefined') {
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

  private tickPolarity = 0;

  /** Subtle mechanical brass detent tick for buttons, tabs, and UI controls */
  public playUiTap(intensity = 1) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const safeVol = intensity > 10 ? 0.085 : 0.085 * Math.max(0.2, Math.min(1.5, intensity));

    const len = Math.floor(ctx.sampleRate * 0.012);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.22));
    }

    const src = ctx.createBufferSource();
    src.buffer = buf;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2600, now);
    filter.Q.value = 3.5;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(safeVol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.016);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
  }

  /** Crisp camera glide whoosh */
  public playCameraShift() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const bufferSize = Math.floor(ctx.sampleRate * 0.14);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.sin((i / bufferSize) * Math.PI);
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(420, now);
    filter.frequency.exponentialRampToValueAtTime(1080, now + 0.13);
    filter.Q.value = 1.8;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.032, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
  }

  /** Helper: fires a single crisp watchmaker escapement impulse */
  private fireTickImpulse(
    ctx: AudioContext,
    startTime: number,
    centerFreq: number,
    q: number,
    volume: number,
    durationMs: number,
  ) {
    const len = Math.max(24, Math.floor(ctx.sampleRate * (durationMs / 1000)));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const decay = Math.exp(-i / (len * 0.18));
      data[i] = (Math.random() * 2 - 1) * decay;
    }

    const src = ctx.createBufferSource();
    src.buffer = buf;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(centerFreq, startTime);
    filter.Q.value = q;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, startTime);
    gain.gain.exponentialRampToValueAtTime(0.0008, startTime + durationMs / 1000 + 0.004);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(startTime);
  }

  /**
   * Pure mechanical clockwork escapement tick when manipulating the Abjad rings.
   * Zero tonal beeps — layered impulse transients simulate brass gear teeth,
   * pawl catch, and tumbler pin seating into a notched cylinder.
   */
  public playRingClick(ringType: 'outer' | 'inner', isAligned: boolean, isPairComplete: boolean) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Alternating tick/tock timbre like a real horological escapement
    this.tickPolarity = (this.tickPolarity + 1) % 2;
    const isOuter = ringType === 'outer';
    const baseBodyFreq = isOuter
      ? this.tickPolarity === 0 ? 1180 : 1340
      : this.tickPolarity === 0 ? 1720 : 1960;

    // 1. Primary brass tooth release ("tick")
    this.fireTickImpulse(ctx, now, baseBodyFreq, 4.2, isOuter ? 0.24 : 0.2, 18);

    // 2. Sharp crisp escapement click transient
    this.fireTickImpulse(ctx, now, isOuter ? 3400 : 4200, 3.0, 0.14, 7);

    // 3. Secondary catch pawl micro-click 18ms later
    this.fireTickImpulse(
      ctx,
      now + 0.018,
      baseBodyFreq * 1.45,
      5.5,
      isOuter ? 0.11 : 0.09,
      11,
    );

    // 4. Extra mechanical tumbler seat when aligned (no tonal beep!)
    if (isAligned) {
      this.fireTickImpulse(ctx, now + 0.032, 760, 2.8, 0.22, 26);
      this.fireTickImpulse(ctx, now + 0.034, 2850, 5.2, 0.15, 14);
    }

    // 5. Distinct double brass latch click when both rings on a dial seat
    if (isPairComplete) {
      this.fireTickImpulse(ctx, now + 0.068, 620, 2.4, 0.28, 34);
      this.fireTickImpulse(ctx, now + 0.072, 2240, 4.8, 0.18, 18);
    }
  }

  /** Subtle mechanical detent cascade when all 8 cylinders seat and the gem illuminates */
  public playSolvedReadyCue() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Four rapid crisp pin-drops settling in sequence + gentle warm resonance
    [0, 0.065, 0.13, 0.205].forEach((offset, idx) => {
      this.fireTickImpulse(ctx, now + offset, 900 + idx * 240, 4.5, 0.22, 24);
      this.fireTickImpulse(ctx, now + offset + 0.008, 3100 + idx * 220, 5.0, 0.12, 12);
    });
    // Soft deep resonant crystal hum signaling the sapphire gem is live
    const tone = ctx.createOscillator();
    const gain = ctx.createGain();
    tone.type = 'sine';
    tone.frequency.setValueAtTime(523.25, now + 0.18);
    gain.gain.setValueAtTime(0.001, now + 0.16);
    gain.gain.linearRampToValueAtTime(0.06, now + 0.24);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.95);
    tone.connect(gain);
    gain.connect(ctx.destination);
    tone.start(now + 0.16);
    tone.stop(now + 1.0);
  }

  /** Tactile depressed latch click when the user pushes the blue center gem */
  public playGemPress() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.fireTickImpulse(ctx, now, 520, 2.2, 0.34, 38);
    this.fireTickImpulse(ctx, now + 0.006, 2150, 4.0, 0.2, 18);
    this.fireTickImpulse(ctx, now + 0.045, 780, 3.2, 0.26, 28);
  }

  /** Multi-stage bolt release, heavy sliding lid resonance, and Hijaz unlock chord */
  public playUnlockSequence() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 1. Heavy spring-bolt release thud
    const thud = ctx.createOscillator();
    const thudGain = ctx.createGain();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(155, now);
    thud.frequency.exponentialRampToValueAtTime(42, now + 0.34);
    thudGain.gain.setValueAtTime(0.28, now);
    thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    thud.connect(thudGain);
    thudGain.connect(ctx.destination);
    thud.start(now);
    thud.stop(now + 0.38);

    // 2. Brass sliding lid friction wash
    const slideLen = Math.floor(ctx.sampleRate * 1.15);
    const slideBuf = ctx.createBuffer(1, slideLen, ctx.sampleRate);
    const slideData = slideBuf.getChannelData(0);
    for (let i = 0; i < slideLen; i++) {
      const env = Math.sin((i / slideLen) * Math.PI);
      slideData[i] = (Math.random() * 2 - 1) * env;
    }
    const slideSrc = ctx.createBufferSource();
    slideSrc.buffer = slideBuf;
    const slideFilter = ctx.createBiquadFilter();
    slideFilter.type = 'bandpass';
    slideFilter.frequency.setValueAtTime(340, now + 0.25);
    slideFilter.frequency.linearRampToValueAtTime(920, now + 1.35);
    slideFilter.Q.value = 3.2;
    const slideGain = ctx.createGain();
    slideGain.gain.setValueAtTime(0.001, now + 0.2);
    slideGain.gain.linearRampToValueAtTime(0.06, now + 0.55);
    slideGain.gain.exponentialRampToValueAtTime(0.001, now + 1.45);
    slideSrc.connect(slideFilter);
    slideFilter.connect(slideGain);
    slideGain.connect(ctx.destination);
    slideSrc.start(now + 0.2);

    // 3. Ascending golden brass chime arpeggio (D Hijaz inspired)
    const freqs = [293.66, 369.99, 440.0, 587.33, 622.25, 739.99, 880.0];
    freqs.forEach((f, idx) => {
      const t = now + 0.14 + idx * 0.085;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f, t);

      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.11, t + 0.045);
      gain.gain.exponentialRampToValueAtTime(0.0006, t + 1.75);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 1.8);
    });
  }

  /** Scramble cascade sound */
  public playScramble() {
    for (let i = 0; i < 4; i++) {
      window.setTimeout(() => {
        this.playRingClick(i % 2 === 0 ? 'outer' : 'inner', false, false);
      }, i * 55);
    }
  }

  /** Synthesized D-Hijaz ambient oud/chime performance for the default Chapter 2 audio reward */
  public startHijazMelody(onStop?: () => void) {
    this.stopAmbientMelody();
    const ctx = this.ensureContext();
    if (!ctx) return;

    const scale = [293.66, 311.13, 369.99, 392.0, 440.0, 466.16, 554.37, 587.33, 622.25, 739.99];
    const sequence = [0, 2, 3, 4, 3, 2, 1, 0, 4, 5, 7, 6, 4, 3, 2, 4, 7, 8, 9, 7, 4, 2, 0];

    let step = 0;
    const playStep = () => {
      if (!this.enabled || !this.ctx || step >= sequence.length) {
        this.stopAmbientMelody();
        if (onStop) onStop();
        return;
      }
      const now = this.ctx.currentTime;
      const freq = scale[sequence[step]];

      const osc = this.ctx.createOscillator();
      const overtone = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      overtone.type = 'sine';
      overtone.frequency.setValueAtTime(freq * 2, now);

      const overGain = this.ctx.createGain();
      overGain.gain.setValueAtTime(0.03, now);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.11, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 1.15);

      osc.connect(gain);
      overtone.connect(overGain);
      overGain.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start(now);
      overtone.start(now);
      osc.stop(now + 1.2);
      overtone.stop(now + 1.2);

      this.activeNodes.push(osc, overtone);
      step += 1;
      this.melodyTimer = window.setTimeout(playStep, step % 4 === 0 ? 640 : 420);
    };

    playStep();
  }

  public stopAmbientMelody() {
    if (this.melodyTimer !== null) {
      window.clearTimeout(this.melodyTimer);
      this.melodyTimer = null;
    }
    this.activeNodes.forEach((node) => {
      try {
        (node as OscillatorNode).stop();
      } catch {
        // already stopped
      }
    });
    this.activeNodes = [];
  }
}

export const soundEngine = new SoundEngine();
