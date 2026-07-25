import re

with open('src/services/soundEngine.ts', 'r') as f:
    content = f.read()

old_str = """  public startSynthMusic() {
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
  }"""

new_str = """  public startSynthMusic() {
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
        const lFreq = leadNotes[(step / 2) % leadNotes.length] * (step % 8 === 0 ? 2 : 1);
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
  }"""

if old_str in content:
    content = content.replace(old_str, new_str)
else:
    print("Could not find startSynthMusic to replace.")

with open('src/services/soundEngine.ts', 'w') as f:
    f.write(content)

