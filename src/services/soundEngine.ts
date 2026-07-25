/**
 * Web Audio API procedural audio synthesizer for engine sound, SFX, and synth soundtrack.
 */

class SoundEngine {
  private ctx: AudioContext | null = null;
  private engineOsc1: OscillatorNode | null = null;
  private engineOsc2: OscillatorNode | null = null;
  private engineSubOsc: OscillatorNode | null = null;
  private engineTurbineOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  
  private reverbNode: ConvolverNode | null = null;
  private reverbGain: GainNode | null = null;
  private dryGain: GainNode | null = null;
  
  private currentMusicIntensity = 0;
  private currentPackProximity = 0;
  
  private musicLoopInterval: number | null = null;
  private musicPlaying = false;
  private initialized = false;

  public init() {
    if (this.initialized) return;
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
      
      // Master Gains
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.3;
      
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.5;
      
      // Reverb Setup for Environmental Echo
      this.reverbNode = this.ctx.createConvolver();
      this.reverbNode.buffer = this.createImpulseResponse(this.ctx, 2.5, 2.0);
      
      this.dryGain = this.ctx.createGain();
      this.dryGain.gain.value = 1.0;
      
      this.reverbGain = this.ctx.createGain();
      this.reverbGain.gain.value = 0.0;
      
      // Routing
      this.musicGain.connect(this.dryGain);
      this.musicGain.connect(this.reverbNode);
      this.sfxGain.connect(this.dryGain);
      this.sfxGain.connect(this.reverbNode);
      
      this.reverbNode.connect(this.reverbGain);
      
      this.dryGain.connect(this.ctx.destination);
      this.reverbGain.connect(this.ctx.destination);

      // Create engine noise setup
      this.engineOsc1 = this.ctx.createOscillator();
      this.engineOsc2 = this.ctx.createOscillator();
      this.engineSubOsc = this.ctx.createOscillator();
      this.engineTurbineOsc = this.ctx.createOscillator();

      this.engineGain = this.ctx.createGain();
      this.engineFilter = this.ctx.createBiquadFilter();

      this.engineOsc1.type = "sawtooth";
      this.engineOsc2.type = "square";
      this.engineSubOsc.type = "triangle";
      this.engineTurbineOsc.type = "sine";

      this.engineOsc1.frequency.value = 55; // Idle frequency
      this.engineOsc2.frequency.value = 82;
      this.engineSubOsc.frequency.value = 35;
      this.engineTurbineOsc.frequency.value = 600;

      this.engineFilter.type = "lowpass";
      this.engineFilter.frequency.value = 400;
      this.engineFilter.Q.value = 2.0;

      this.engineGain.gain.value = 0.0; // Start muted

      this.engineOsc1.connect(this.engineFilter);
      this.engineOsc2.connect(this.engineFilter);
      this.engineSubOsc.connect(this.engineFilter);
      this.engineTurbineOsc.connect(this.engineFilter);

      this.engineFilter.connect(this.engineGain);
      this.engineGain.connect(this.sfxGain);

      this.engineOsc1.start();
      this.engineOsc2.start();
      this.engineSubOsc.start();
      this.engineTurbineOsc.start();

      this.initialized = true;
    } catch (e) {
      console.warn("Web Audio API not supported or context blocked", e);
    }
  }

  public resume() {
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume();
    }
  }

  public updateEngineSound(speedRatio: number, throttleRatio: number = 1.0, isBoosting: boolean = false) {
    if (!this.ctx || !this.engineOsc1 || !this.engineOsc2 || !this.engineGain || !this.engineFilter) return;

    // Pitch modulation logic:
    // Effective RPM factor combines vehicle speed telemetry + throttle load input
    // Acceleration (throttle > 0) creates rapid pitch rise representing engine torque
    // Coasting (throttle = 0) causes pitch to settle closer to raw momentum speed
    const effectiveRPM = Math.max(0, Math.min(1.6, speedRatio * 0.65 + throttleRatio * 0.35 + (isBoosting ? 0.45 : 0)));

    // Pitch modulation frequencies
    const baseFreq = 55 + effectiveRPM * 400; // 55Hz to 535Hz
    const harmonicFreq = baseFreq * 1.508; // Detuned musical fifth interval
    const subFreq = 35 + effectiveRPM * 90; // Deep anti-gravity rumble
    const turbineFreq = 500 + effectiveRPM * 3500; // High frequency jet turbine whine

    const filterFreq = 350 + effectiveRPM * 4200 + (isBoosting ? 2500 : 0);
    const filterQ = 1.5 + Math.abs(throttleRatio) * 2.5 + (isBoosting ? 3.5 : 0);

    const now = this.ctx.currentTime;
    const timeConst = 0.035; // Responsive smooth pitch transition

    this.engineOsc1.frequency.setTargetAtTime(baseFreq, now, timeConst);
    this.engineOsc2.frequency.setTargetAtTime(harmonicFreq, now, timeConst);
    if (this.engineSubOsc) this.engineSubOsc.frequency.setTargetAtTime(subFreq, now, timeConst);
    if (this.engineTurbineOsc) this.engineTurbineOsc.frequency.setTargetAtTime(turbineFreq, now, timeConst);

    this.engineFilter.frequency.setTargetAtTime(filterFreq, now, timeConst);
    this.engineFilter.Q.setTargetAtTime(filterQ, now, timeConst);

    // Target volume dynamics based on speed & throttle telemetry
    const targetVol = 0.08 + speedRatio * 0.16 + Math.abs(throttleRatio) * 0.08 + (isBoosting ? 0.14 : 0);
    this.engineGain.gain.setTargetAtTime(targetVol, now, timeConst);
  }

  public stopEngine() {
    if (this.engineGain && this.ctx) {
      this.engineGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.1);
    }
  }

  public playBoostSound() {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(150, now);
    osc.frequency.exponentialRampToValueAtTime(800, now + 0.4);

    gain.gain.setValueAtTime(0.4, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.45);

    osc.connect(gain);
    gain.connect(this.sfxGain);

    osc.start(now);
    osc.stop(now + 0.45);
  }

  public playPlasmaLaser() {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = "sine";
    osc.frequency.setValueAtTime(1200, now);
    osc.frequency.exponentialRampToValueAtTime(150, now + 0.2);

    gain.gain.setValueAtTime(0.35, now);
    gain.gain.linearRampToValueAtTime(0.01, now + 0.2);

    osc.connect(gain);
    gain.connect(this.sfxGain);

    osc.start(now);
    osc.stop(now + 0.2);
  }

  public playShieldRecharge() {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = "triangle";
    osc.frequency.setValueAtTime(300, now);
    osc.frequency.exponentialRampToValueAtTime(900, now + 0.3);

    gain.gain.setValueAtTime(0.25, now);
    gain.gain.linearRampToValueAtTime(0.01, now + 0.35);

    osc.connect(gain);
    gain.connect(this.sfxGain);

    osc.start(now);
    osc.stop(now + 0.35);
  }

  public playScrapeSound() {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;

    // Metal scrape noise
    const bufferSize = this.ctx.sampleRate * 0.1;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const output = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      output[i] = Math.random() * 2 - 1;
    }

    const whiteNoise = this.ctx.createBufferSource();
    whiteNoise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(3000, now);
    filter.Q.setValueAtTime(3, now);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.1);

    whiteNoise.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);

    whiteNoise.start(now);
  }

  public playThunderSound() {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;

    // Deep thunder rumble with noise & sub frequency
    const bufferSize = Math.floor(this.ctx.sampleRate * 1.2);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const output = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      output[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufferSize, 1.5);
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(180, now);
    filter.frequency.exponentialRampToValueAtTime(40, now + 1.2);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.5, now);
    gain.gain.exponentialRampToValueAtTime(0.005, now + 1.2);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);

    noise.start(now);
  }

  public playSolarFlareSound() {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(1400, now + 0.65);

    gain.gain.setValueAtTime(0.35, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.7);

    osc.connect(gain);
    gain.connect(this.sfxGain);

    osc.start(now);
    osc.stop(now + 0.7);
  }

  public playEmpSound() {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(1200, now);
    osc.frequency.exponentialRampToValueAtTime(80, now + 0.45);

    gain.gain.setValueAtTime(0.4, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.45);

    osc.connect(gain);
    gain.connect(this.sfxGain);

    osc.start(now);
    osc.stop(now + 0.45);
  }

  public playOilSlickSound() {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;

    // High pitched squelch/skid sound
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = "sine";
    osc.frequency.setValueAtTime(450, now);
    osc.frequency.linearRampToValueAtTime(220, now + 0.35);

    gain.gain.setValueAtTime(0.35, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.35);

    osc.connect(gain);
    gain.connect(this.sfxGain);

    osc.start(now);
    osc.stop(now + 0.35);
  }

  public playCountdownBeep(highPitch = false) {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = "sine";
    osc.frequency.setValueAtTime(highPitch ? 880 : 440, now);

    gain.gain.setValueAtTime(0.3, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.25);

    osc.connect(gain);
    gain.connect(this.sfxGain);

    osc.start(now);
    osc.stop(now + 0.25);
  }

  private createImpulseResponse(ctx: AudioContext, duration: number, decay: number) {
    const sampleRate = ctx.sampleRate;
    const length = sampleRate * duration;
    const impulse = ctx.createBuffer(2, length, sampleRate);
    const left = impulse.getChannelData(0);
    const right = impulse.getChannelData(1);
    for (let i = 0; i < length; i++) {
      const factor = Math.pow(1 - i / length, decay);
      left[i] = (Math.random() * 2 - 1) * factor;
      right[i] = (Math.random() * 2 - 1) * factor;
    }
    return impulse;
  }

  public updateMusicAndReverb(speedRatio: number, packProximity: number) {
    this.currentMusicIntensity = Math.max(0, Math.min(1, speedRatio));
    this.currentPackProximity = Math.max(0, Math.min(1, packProximity));

    if (this.reverbGain && this.dryGain && this.ctx) {
      // Reverb increases as pack proximity increases (simulating chaotic bouncing sound in a pack)
      const targetReverb = this.currentPackProximity * 0.7;
      const targetDry = 1.0 - targetReverb * 0.4;
      
      const now = this.ctx.currentTime;
      this.reverbGain.gain.setTargetAtTime(targetReverb, now, 0.5);
      this.dryGain.gain.setTargetAtTime(targetDry, now, 0.5);
    }
  }

  public startSynthMusic() {
    if (this.musicPlaying || !this.ctx || !this.musicGain) return;
    this.musicPlaying = true;

    const bassNotes = [110, 110, 130.81, 146.83, 110, 110, 164.81, 146.83]; // A2, C3, D3...
    let step = 0;

    this.musicLoopInterval = window.setInterval(() => {
      if (!this.ctx || !this.musicGain || !this.musicPlaying) return;
      const now = this.ctx.currentTime;

      // Bass synth pulse
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      const freq = bassNotes[step % bassNotes.length];
      
      // Intensity modulates synth timbre and pitch drop
      osc.type = this.currentMusicIntensity > 0.8 ? "square" : "sawtooth";
      osc.frequency.setValueAtTime(freq * (0.8 + 0.2 * this.currentMusicIntensity), now);

      filter.type = "lowpass";
      const filterBase = 200 + this.currentMusicIntensity * 1200;
      filter.frequency.setValueAtTime(filterBase + Math.sin(step) * 200, now);
      filter.Q.setValueAtTime(4 + this.currentMusicIntensity * 4, now);

      gain.gain.setValueAtTime(0.2 + this.currentMusicIntensity * 0.1, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.18);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.musicGain);

      osc.start(now);
      osc.stop(now + 0.2);

      // Percussion based on intensity
      const playSnare = step % 2 === 1;
      const playHihat = this.currentMusicIntensity > 0.5 && step % 2 === 0;

      if (playSnare || playHihat) {
        const noiseBuffer = this.ctx.createBuffer(1, this.ctx.sampleRate * 0.05, this.ctx.sampleRate);
        const data = noiseBuffer.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

        const noiseSrc = this.ctx.createBufferSource();
        noiseSrc.buffer = noiseBuffer;
        
        const noiseFilter = this.ctx.createBiquadFilter();
        noiseFilter.type = playSnare ? "bandpass" : "highpass";
        noiseFilter.frequency.setValueAtTime(playSnare ? 2500 : 8000, now);

        const noiseGain = this.ctx.createGain();
        const vol = playSnare ? 0.08 : 0.04 * this.currentMusicIntensity;
        noiseGain.gain.setValueAtTime(vol, now);
        noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);

        noiseSrc.connect(noiseFilter);
        noiseFilter.connect(noiseGain);
        noiseGain.connect(this.musicGain);

        noiseSrc.start(now);
      }

      step++;
    }, 150); // Fast 100 BPM electro synth pace
  }

  public stopSynthMusic() {
    this.musicPlaying = false;
    if (this.musicLoopInterval !== null) {
      clearInterval(this.musicLoopInterval);
      this.musicLoopInterval = null;
    }
  }

  public setMusicVolume(vol: number) {
    if (this.musicGain) {
      this.musicGain.gain.value = Math.max(0, Math.min(1, vol));
    }
  }

  public setSfxVolume(vol: number) {
    if (this.sfxGain) {
      this.sfxGain.gain.value = Math.max(0, Math.min(1, vol));
    }
  }
}

export const soundEngine = new SoundEngine();
