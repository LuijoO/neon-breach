// Procedural Web Audio API cyberpunk synthesizer with DynamicsCompressor master bus

export class SynthAudio {
  constructor(muted = false) {
    this.ctx = null;
    this.master = null;
    this.noiseBuffer = null;
    this.muted = muted;
  }

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();

      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -16;
      comp.knee.value = 18;
      comp.ratio.value = 8;
      comp.attack.value = 0.003;
      comp.release.value = 0.14;

      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.36;

      this.master.connect(comp);
      comp.connect(this.ctx.destination);

      this.noiseBuffer = this._createNoiseBuffer(0.6);
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setMuted(muted) {
    this.muted = !!muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.36, this.ctx.currentTime, 0.02);
    }
  }

  _createNoiseBuffer(seconds) {
    const sampleRate = this.ctx.sampleRate;
    const len = Math.floor(sampleRate * seconds);
    const buf = this.ctx.createBuffer(1, len, sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buf;
  }

  _jitter(val, pct = 0.08) {
    return val * (1 + (Math.random() * 2 - 1) * pct);
  }

  _playTone(type, startFreq, endFreq, duration, volume = 0.25, delay = 0) {
    if (this.muted || !this.ctx || !this.master) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(25, startFreq), now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(25, endFreq), now + duration);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(this.master);

    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  _playNoise(duration, filterFreq, volume = 0.22, filterType = 'bandpass', delay = 0) {
    if (this.muted || !this.ctx || !this.master || !this.noiseBuffer) return;
    const now = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(filterFreq, now);
    filter.Q.value = 1.2;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);

    src.start(now);
    src.stop(now + duration + 0.01);
  }

  playShoot(style = 'pulse') {
    if (style === 'blade') {
      this._playNoise(0.11, 2200, 0.22, 'bandpass');
      this._playTone('triangle', this._jitter(780), 260, 0.1, 0.18);
      this._playTone('sine', this._jitter(1120), 420, 0.08, 0.12);
    } else if (style === 'shotgun') {
      this._playTone('sawtooth', this._jitter(210), 58, 0.14, 0.26);
      this._playNoise(0.12, 950, 0.28, 'lowpass');
    } else if (style === 'lance') {
      this._playTone('sawtooth', this._jitter(880), 220, 0.15, 0.22);
      this._playTone('triangle', this._jitter(1320), 420, 0.11, 0.14);
    } else {
      this._playTone('square', this._jitter(660), 190, 0.075, 0.14);
      this._playTone('triangle', this._jitter(330), 120, 0.06, 0.1);
    }
  }

  playAscend() {
    const notes = [392, 523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      this._playTone('triangle', n, n * 1.04, 0.26, 0.18, i * 0.065);
    });
  }

  playDash() {
    this._playNoise(0.14, 1800, 0.2, 'bandpass');
    this._playTone('sine', 280, 740, 0.12, 0.16);
  }

  playEmp() {
    this._playTone('sawtooth', 520, 72, 0.32, 0.3);
    this._playTone('sine', 960, 140, 0.28, 0.24);
    this._playNoise(0.22, 1400, 0.24, 'bandpass');
  }

  playHit(crit = false) {
    if (crit) {
      this._playTone('triangle', this._jitter(1280), 620, 0.09, 0.22);
      this._playTone('square', this._jitter(760), 1520, 0.07, 0.14);
    } else {
      this._playTone('triangle', this._jitter(410), 150, 0.055, 0.15);
    }
  }

  playKill() {
    this._playTone('sawtooth', this._jitter(260), 62, 0.18, 0.22);
    this._playNoise(0.14, 720, 0.2, 'lowpass');
  }

  playExplosion() {
    this._playTone('sawtooth', 140, 32, 0.36, 0.34);
    this._playNoise(0.32, 480, 0.34, 'lowpass');
  }

  playPlayerHurt(shieldAbsorbed = false) {
    if (shieldAbsorbed) {
      this._playTone('sine', 780, 260, 0.18, 0.24);
      this._playTone('triangle', 520, 180, 0.16, 0.18);
    } else {
      this._playTone('sawtooth', 190, 58, 0.26, 0.32);
      this._playNoise(0.2, 600, 0.26, 'bandpass');
    }
  }

  playPickup(kind = 'credit') {
    if (kind === 'shard') {
      this._playTone('sine', 740, 1180, 0.12, 0.16);
      this._playTone('triangle', 1180, 1560, 0.14, 0.14, 0.05);
    } else if (kind === 'heal') {
      this._playTone('sine', 440, 880, 0.18, 0.18);
    } else {
      this._playTone('triangle', this._jitter(920, 0.05), 1340, 0.07, 0.12);
    }
  }

  playRoomClear() {
    const notes = [440, 554.37, 659.25, 880];
    notes.forEach((n, i) => {
      this._playTone('triangle', n, n * 1.02, 0.18, 0.15, i * 0.065);
    });
  }

  playUpgrade() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      this._playTone('sine', n, n * 1.03, 0.2, 0.18, i * 0.055);
    });
  }

  playBossTelegraph() {
    this._playTone('sawtooth', 220, 440, 0.26, 0.18);
  }

  playBossPhase() {
    this._playTone('sawtooth', 160, 52, 0.52, 0.34);
    this._playTone('square', 320, 90, 0.45, 0.22, 0.06);
    this._playNoise(0.4, 850, 0.28, 'bandpass');
  }
}
