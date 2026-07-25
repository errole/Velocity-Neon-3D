/**
 * Web Audio API procedural audio synthesizer for engine sound, SFX, and synth soundtrack.
 */

class SoundEngine {
  private ctx: AudioContext | null = null;
  private engineOsc1: OscillatorNode | null = null;
  private engineOsc2: OscillatorNode | null = null;
  private engineSubOsc: OscillatorNode | null = null;
  private engineTurbineOsc: OscillatorNode | null = null;
  private engineNoiseNode: AudioBufferSourceNode | null = null;
  private engineNoiseFilter: BiquadFilterNode | null = null;
  private engineNoiseGain: GainNode | null = null;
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

      // Create airplane jet engine audio setup
      this.engineOsc1 = this.ctx.createOscillator();
      this.engineOsc2 = this.ctx.createOscillator();
      this.engineSubOsc = this.ctx.createOscillator();
      this.engineTurbineOsc = this.ctx.createOscillator();

      this.engineGain = this.ctx.createGain();
      this.engineFilter = this.ctx.createBiquadFilter();

      this.engineOsc1.type = "sawtooth";
      this.engineOsc2.type = "triangle";
      this.engineSubOsc.type = "sine";
      this.engineTurbineOsc.type = "sine";

      this.engineOsc1.frequency.value = 42; // Low airplane prop/rotor idle
      this.engineOsc2.frequency.value = 69;
      this.engineSubOsc.frequency.value = 28;
      this.engineTurbineOsc.frequency.value = 160;

      this.engineFilter.type = "lowpass";
      this.engineFilter.frequency.value = 220;
      this.engineFilter.Q.value = 0.9;

      this.engineGain.gain.value = 0.0; // Start muted

      // Jet Airflow Noise Buffer (2 seconds continuous loop of filtered pink noise)
      const noiseBufferSize = this.ctx.sampleRate * 2.0;
      const noiseBuffer = this.ctx.createBuffer(1, noiseBufferSize, this.ctx.sampleRate);
      const output = noiseBuffer.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < noiseBufferSize; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        output[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
        b6 = white * 0.115926;
      }

      this.engineNoiseNode = this.ctx.createBufferSource();
      this.engineNoiseNode.buffer = noiseBuffer;
      this.engineNoiseNode.loop = true;

      this.engineNoiseFilter = this.ctx.createBiquadFilter();
      this.engineNoiseFilter.type = "lowpass";
      this.engineNoiseFilter.frequency.value = 250;
      this.engineNoiseFilter.Q.value = 1.0;

      this.engineNoiseGain = this.ctx.createGain();
      this.engineNoiseGain.gain.value = 0.12;

      this.engineNoiseNode.connect(this.engineNoiseFilter);
      this.engineNoiseFilter.connect(this.engineNoiseGain);
      this.engineNoiseGain.connect(this.engineFilter);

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
      this.engineNoiseNode.start();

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

    // Effective RPM factor combines vehicle speed telemetry + throttle load input
    const effectiveRPM = Math.max(0, Math.min(1.6, speedRatio * 0.65 + throttleRatio * 0.35 + (isBoosting ? 0.45 : 0)));

    // Low-pitched Airplane / Jet Engine Frequencies
    // Idle 42Hz base pitch up to 135Hz (deep aircraft pitch range)
    const baseFreq = 42 + effectiveRPM * 93;
    const harmonicFreq = baseFreq * 1.65; // Low dual-rotor / prop harmonic (69Hz to 222Hz)
    const subFreq = 28 + effectiveRPM * 45; // Deep airframe sub-bass rumble (28Hz to 73Hz)
    const turbineFreq = 160 + effectiveRPM * 420; // Smooth jet turbine spool hum (160Hz to 580Hz)

    // Warm, lowpass airplane engine acoustic filter (capped at ~800Hz - 1100Hz)
    const filterFreq = 220 + effectiveRPM * 600 + (isBoosting ? 250 : 0);
    const filterQ = 0.8 + Math.abs(throttleRatio) * 0.6 + (isBoosting ? 0.8 : 0);

    // Jet airflow thrust filter & volume
    const noiseFilterFreq = 150 + effectiveRPM * 550 + (isBoosting ? 300 : 0);
    const noiseGainVol = 0.08 + effectiveRPM * 0.22 + (isBoosting ? 0.15 : 0);

    const now = this.ctx.currentTime;
    const timeConst = 0.04;

    this.engineOsc1.frequency.setTargetAtTime(baseFreq, now, timeConst);
    this.engineOsc2.frequency.setTargetAtTime(harmonicFreq, now, timeConst);
    if (this.engineSubOsc) this.engineSubOsc.frequency.setTargetAtTime(subFreq, now, timeConst);
    if (this.engineTurbineOsc) this.engineTurbineOsc.frequency.setTargetAtTime(turbineFreq, now, timeConst);

    this.engineFilter.frequency.setTargetAtTime(filterFreq, now, timeConst);
    this.engineFilter.Q.setTargetAtTime(filterQ, now, timeConst);

    if (this.engineNoiseFilter) {
      this.engineNoiseFilter.frequency.setTargetAtTime(noiseFilterFreq, now, timeConst);
    }
    if (this.engineNoiseGain) {
      this.engineNoiseGain.gain.setTargetAtTime(noiseGainVol, now, timeConst);
    }

    // Target volume dynamics based on speed & throttle telemetry
    const targetVol = 0.15 + speedRatio * 0.22 + Math.abs(throttleRatio) * 0.10 + (isBoosting ? 0.18 : 0);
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
    
    // Cyberpunk Synthwave scale
    const bassNotes = [55, 55, 55, 65.41, 73.42, 73.42, 65.41, 82.41]; // A1, C2, D2, E2
    const leadNotes = [220, 261.63, 293.66, 329.63, 440, 523.25];
    
    let step = 0;
    
    // Create an ambient pad drone
    const padOsc = this.ctx.createOscillator();
    const padOsc2 = this.ctx.createOscillator();
    const padGain = this.ctx.createGain();
    const padFilter = this.ctx.createBiquadFilter();
    padOsc.type = "sawtooth";
    padOsc2.type = "square";
    padOsc.frequency.value = 55; // A1
    padOsc2.frequency.value = 110.01; // A2 slight detune
    
    padFilter.type = "lowpass";
    padFilter.frequency.value = 400;
    
    padGain.gain.value = 0.05;
    
    padOsc.connect(padFilter);
    padOsc2.connect(padFilter);
    padFilter.connect(padGain);
    padGain.connect(this.musicGain);
    padOsc.start();
    padOsc2.start();
    
    // Store them so we can stop them
    (this as any).padOsc = padOsc;
    (this as any).padOsc2 = padOsc2;
    (this as any).padGain = padGain;

    this.musicLoopInterval = window.setInterval(() => {
      if (!this.ctx || !this.musicGain || !this.musicPlaying) return;
      const now = this.ctx.currentTime;
      
      // Update pad filter based on intensity
      padFilter.frequency.setTargetAtTime(400 + this.currentMusicIntensity * 1200, now, 0.5);
      
      // Bass synth pulse
      const osc = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      const freq = bassNotes[step % bassNotes.length];
      
      osc.type = "sawtooth";
      osc2.type = "square";
      osc.frequency.setValueAtTime(freq, now);
      osc2.frequency.setValueAtTime(freq * 1.01, now); // Detune for fatness
      
      filter.type = "lowpass";
      const filterBase = 300 + this.currentMusicIntensity * 1500;
      filter.frequency.setValueAtTime(filterBase + Math.sin(step) * 200, now);
      filter.frequency.exponentialRampToValueAtTime(100, now + 0.15);
      filter.Q.setValueAtTime(3 + this.currentMusicIntensity * 5, now);
      
      gain.gain.setValueAtTime(0.15 + this.currentMusicIntensity * 0.1, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.15);
      
      osc.connect(filter);
      osc2.connect(filter);
      filter.connect(gain);
      gain.connect(this.musicGain);
      osc.start(now);
      osc2.start(now);
      osc.stop(now + 0.18);
      osc2.stop(now + 0.18);
      
      // Lead Arp (only plays when moving fast)
      if (this.currentMusicIntensity > 0.4 && step % 2 === 0) {
        const lOsc = this.ctx.createOscillator();
        const lGain = this.ctx.createGain();
        const lFilter = this.ctx.createBiquadFilter();
        
        lOsc.type = "square";
        const lFreq = leadNotes[Math.floor(step / 2) % leadNotes.length] * (step % 8 === 0 ? 2 : 1);
        lOsc.frequency.setValueAtTime(lFreq, now);
        
        lFilter.type = "bandpass";
        lFilter.frequency.setValueAtTime(1500 + this.currentMusicIntensity * 2000, now);
        lFilter.Q.setValueAtTime(2, now);
        
        lGain.gain.setValueAtTime(0.05 + this.currentMusicIntensity * 0.05, now);
        lGain.gain.exponentialRampToValueAtTime(0.01, now + 0.15);
        
        lOsc.connect(lFilter);
        lFilter.connect(lGain);
        lGain.connect(this.musicGain);
        
        lOsc.start(now);
        lOsc.stop(now + 0.15);
      }

      // Percussion
      const isKick = step % 4 === 0 || step % 4 === 3;
      const playSnare = step % 4 === 2;
      const playHihat = step % 1 === 0; // 16th notes
      
      if (isKick) {
        const kOsc = this.ctx.createOscillator();
        const kGain = this.ctx.createGain();
        kOsc.type = "sine";
        kOsc.frequency.setValueAtTime(150, now);
        kOsc.frequency.exponentialRampToValueAtTime(40, now + 0.1);
        kGain.gain.setValueAtTime(0.3, now);
        kGain.gain.exponentialRampToValueAtTime(0.01, now + 0.2);
        kOsc.connect(kGain);
        kGain.connect(this.musicGain);
        kOsc.start(now);
        kOsc.stop(now + 0.2);
      }

      if (playSnare || playHihat) {
        const noiseBuffer = this.ctx.createBuffer(1, this.ctx.sampleRate * (playSnare ? 0.2 : 0.05), this.ctx.sampleRate);
        const data = noiseBuffer.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
        const noiseSrc = this.ctx.createBufferSource();
        noiseSrc.buffer = noiseBuffer;
        
        const noiseFilter = this.ctx.createBiquadFilter();
        noiseFilter.type = playSnare ? "bandpass" : "highpass";
        noiseFilter.frequency.setValueAtTime(playSnare ? 2500 : 7000, now);
        if (playSnare) noiseFilter.Q.setValueAtTime(1.5, now);
        
        const noiseGain = this.ctx.createGain();
        const vol = playSnare ? 0.15 : (step % 2 === 0 ? 0.06 : 0.03); // Accent on 8ths
        noiseGain.gain.setValueAtTime(vol, now);
        noiseGain.gain.exponentialRampToValueAtTime(0.001, now + (playSnare ? 0.2 : 0.05));
        
        noiseSrc.connect(noiseFilter);
        noiseFilter.connect(noiseGain);
        noiseGain.connect(this.musicGain);
        noiseSrc.start(now);
      }
      step++;
    }, 130); // ~115 BPM
  }

  public stopSynthMusic() {
    this.musicPlaying = false;
    if (this.musicLoopInterval !== null) {
      clearInterval(this.musicLoopInterval);
      this.musicLoopInterval = null;
    }
    const anyThis = this as any;
    if (anyThis.padOsc) {
      anyThis.padOsc.stop();
      anyThis.padOsc.disconnect();
    }
    if (anyThis.padOsc2) {
      anyThis.padOsc2.stop();
      anyThis.padOsc2.disconnect();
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
