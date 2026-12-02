/**
 * Zero-dependency Web Audio API Procedural Synthesizer for SHERU BHAI GAME.
 * Synthesizes RPM-modulated supercar/jet engines, tire drift screech,
 * fluttering paper Cash-Rain + bass drop, Vault Door hydraulic rumble,
 * gold UI chimes, and a toggleable chill royal trap/bass loop.
 */
const SHERU_ANTHEM_URL = 'assets/aistudio/Sheru_Bhai_s_Legendary_Dialogue_Lyrics_05aa3f55.mp3';

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineSubOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private driftNoise: AudioBufferSourceNode | null = null;
  private driftFilter: BiquadFilterNode | null = null;
  private driftGain: GainNode | null = null;

  private anthemAudio: HTMLAudioElement | null = null;
  private anthemWanted = false;
  private anthemBlocked = false;

  private muted = false;
  private paused = false;
  private beatTimer = 0;
  private beatStep = 0;
  private unlocked = false;

  public unlock(): void {
    if (this.anthemWanted && this.anthemBlocked && !this.muted && !this.paused) {
      this.playAnthem(false);
    }
    if (this.unlocked) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.45;
      this.masterGain.connect(this.ctx.destination);

      // Continuous supercar engine synth (starts at gain 0)
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;
      const engineFilter = this.ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 340;
      this.engineGain.connect(engineFilter);
      engineFilter.connect(this.masterGain);

      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      this.engineOsc.frequency.value = 55;
      this.engineOsc.connect(this.engineGain);
      this.engineOsc.start();

      this.engineSubOsc = this.ctx.createOscillator();
      this.engineSubOsc.type = 'triangle';
      this.engineSubOsc.frequency.value = 28;
      this.engineSubOsc.connect(this.engineGain);
      this.engineSubOsc.start();

      // Continuous white-noise source for tire drift screech
      const bufferSize = this.ctx.sampleRate * 2;
      const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.driftNoise = this.ctx.createBufferSource();
      this.driftNoise.buffer = noiseBuffer;
      this.driftNoise.loop = true;

      this.driftFilter = this.ctx.createBiquadFilter();
      this.driftFilter.type = 'bandpass';
      this.driftFilter.frequency.value = 1350;
      this.driftFilter.Q.value = 5.5;

      this.driftGain = this.ctx.createGain();
      this.driftGain.gain.value = 0;

      this.driftNoise.connect(this.driftFilter);
      this.driftFilter.connect(this.driftGain);
      this.driftGain.connect(this.masterGain);
      this.driftNoise.start();

      this.unlocked = true;
    } catch {
      // Headless or blocked audio environment; fail silently.
    }
  }

  private ensureAnthemAudio(): HTMLAudioElement {
    if (!this.anthemAudio) {
      const audio = new Audio(SHERU_ANTHEM_URL);
      audio.loop = true;
      audio.preload = 'auto';
      audio.volume = 0.82;
      this.anthemAudio = audio;
    }
    return this.anthemAudio;
  }

  public playAnthem(restart = false): void {
    this.anthemWanted = true;
    if (this.muted) {
      this.muted = false;
      this.syncMasterGain();
    }
    try {
      const audio = this.ensureAnthemAudio();
      if (restart) {
        audio.currentTime = 0;
      }
      if (!this.paused) {
        const playPromise = audio.play();
        if (playPromise && typeof playPromise.then === 'function') {
          playPromise
            .then(() => {
              this.anthemBlocked = false;
            })
            .catch(() => {
              this.anthemBlocked = true;
            });
        }
      }
    } catch {
      this.anthemBlocked = true;
    }
  }

  public toggleAnthem(): boolean {
    if (this.anthemWanted && !this.muted) {
      this.anthemWanted = false;
      this.anthemBlocked = false;
      if (this.anthemAudio) {
        this.anthemAudio.pause();
      }
      return false;
    }
    this.playAnthem(false);
    return true;
  }

  public stopAnthem(): void {
    this.anthemWanted = false;
    this.anthemBlocked = false;
    if (this.anthemAudio) {
      this.anthemAudio.pause();
      try {
        this.anthemAudio.currentTime = 0;
      } catch {
        // ignore seek error before metadata load
      }
    }
  }

  public isAnthemPlaying(): boolean {
    return this.anthemWanted && !this.muted && !this.paused;
  }

  private syncAnthemPlayback(): void {
    if (!this.anthemAudio) return;
    if (this.muted || this.paused || !this.anthemWanted) {
      this.anthemAudio.pause();
    } else if (this.anthemAudio.paused) {
      const playPromise = this.anthemAudio.play();
      if (playPromise && typeof playPromise.then === 'function') {
        playPromise
          .then(() => {
            this.anthemBlocked = false;
          })
          .catch(() => {
            this.anthemBlocked = true;
          });
      }
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    this.syncMasterGain();
    this.syncAnthemPlayback();
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    this.syncMasterGain();
    this.syncAnthemPlayback();
  }

  private syncMasterGain(): void {
    if (!this.ctx || !this.masterGain) return;
    const target = this.muted || this.paused ? 0 : 0.45;
    this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.04);
  }

  public updateContinuous(
    dt: number,
    inVehicle: boolean,
    isJet: boolean,
    speedNorm: number,
    isDrifting: boolean,
    nitroActive: boolean,
    playingMusic: boolean
  ): void {
    if (!this.ctx || !this.engineGain || !this.engineOsc || !this.engineSubOsc || !this.driftGain) {
      return;
    }
    const now = this.ctx.currentTime;

    if (inVehicle && !this.paused && !this.muted) {
      const baseFreq = isJet ? 110 + speedNorm * 240 : 48 + speedNorm * 135 + (nitroActive ? 42 : 0);
      this.engineOsc.type = isJet ? 'sine' : 'sawtooth';
      this.engineOsc.frequency.setTargetAtTime(baseFreq, now, 0.06);
      this.engineSubOsc.frequency.setTargetAtTime(baseFreq * 0.5, now, 0.06);
      const targetVol = (isJet ? 0.14 : 0.11) + speedNorm * 0.09 + (nitroActive ? 0.05 : 0);
      this.engineGain.gain.setTargetAtTime(targetVol, now, 0.07);
    } else {
      this.engineGain.gain.setTargetAtTime(0, now, 0.08);
    }

    const targetDriftVol = inVehicle && !isJet && isDrifting && !this.paused && !this.muted ? 0.14 : 0;
    this.driftGain.gain.setTargetAtTime(targetDriftVol, now, 0.05);

    // Subtle chill royal trap/bass pulse beat during gameplay (paused while Sheru Anthem plays)
    if (playingMusic && !this.anthemWanted && !this.paused && !this.muted) {
      this.beatTimer += dt;
      const stepDuration = 0.285; // ~105 BPM eighth-notes
      if (this.beatTimer >= stepDuration) {
        this.beatTimer -= stepDuration;
        this.triggerBeatStep(this.beatStep);
        this.beatStep = (this.beatStep + 1) % 16;
      }
    }
  }

  private triggerBeatStep(step: number): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    // Deep 808 royal bass kick on 0, 6, 10
    if (step === 0 || step === 6 || step === 10) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      const startPitch = step === 10 ? 92 : 112;
      osc.frequency.setValueAtTime(startPitch, now);
      osc.frequency.exponentialRampToValueAtTime(34, now + 0.22);
      gain.gain.setValueAtTime(0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.3);
    }

    // Crisp hi-hat tick
    if (step % 2 === 1 || step === 14) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(6400 + (step % 3) * 700, now);
      gain.gain.setValueAtTime(0.015, now);
      gain.gain.exponentialRampToValueAtTime(0.0005, now + 0.035);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.04);
    }

    // Subtle golden harp/bell chord pluck on bar start & step 8
    if (step === 0 || step === 8) {
      const notes = step === 0 ? [293.66, 440, 587.33] : [261.63, 392, 523.25];
      notes.forEach((freq, idx) => {
        if (!this.ctx || !this.masterGain) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + idx * 0.03);
        gain.gain.setValueAtTime(0.035, now + idx * 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.55);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(now + idx * 0.03);
        osc.stop(now + 0.6);
      });
    }
  }

  public playCashRain(): void {
    this.unlock();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;

    // Iconic "Ghop Ghop" sub-bass drop + golden chord + crisp fluttering paper bursts
    const sub = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(145, now);
    sub.frequency.exponentialRampToValueAtTime(36, now + 0.45);
    subGain.gain.setValueAtTime(0.42, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
    sub.connect(subGain);
    subGain.connect(this.masterGain);
    sub.start(now);
    sub.stop(now + 0.52);

    // Golden shimmer arpeggio
    const chord = [523.25, 659.25, 783.99, 1046.5];
    chord.forEach((f, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.045;
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.12, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.45);
    });

    // Paper rustle bursts
    for (let i = 0; i < 6; i++) {
      const t = now + i * 0.055;
      const buf = this.ctx.createBuffer(1, Math.floor(this.ctx.sampleRate * 0.05), this.ctx.sampleRate);
      const ch = buf.getChannelData(0);
      for (let j = 0; j < ch.length; j++) ch[j] = (Math.random() * 2 - 1) * (1 - j / ch.length);
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const filt = this.ctx.createBiquadFilter();
      filt.type = 'bandpass';
      filt.frequency.value = 2400 + i * 280;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.14, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
      src.connect(filt);
      filt.connect(g);
      g.connect(this.masterGain);
      src.start(t);
    }
  }

  public playVaultDoor(): void {
    this.unlock();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(62, now);
    osc.frequency.linearRampToValueAtTime(40, now + 0.9);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 180;
    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.95);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 1.0);
  }

  public playGoldChime(pitchMultiplier = 1): void {
    this.unlock();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880 * pitchMultiplier, now);
    osc.frequency.exponentialRampToValueAtTime(1320 * pitchMultiplier, now + 0.14);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  public playMissionFanfare(): void {
    this.unlock();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((f, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.08;
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.16, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.48);
    });
  }

  public playJump(): void {
    this.unlock();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(170, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.12);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  public dispose(): void {
    try {
      if (this.anthemAudio) {
        this.anthemAudio.pause();
        this.anthemAudio.src = '';
        this.anthemAudio = null;
      }
      this.engineOsc?.stop();
      this.engineSubOsc?.stop();
      this.driftNoise?.stop();
      void this.ctx?.close();
    } catch {
      // ignore
    }
    this.ctx = null;
  }
}
