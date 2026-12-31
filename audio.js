/**
 * ระบบเสียงสังเคราะห์ (Web Audio API) ไม่ต้องพึ่งไฟล์เสียงภายนอก
 * ทำงานได้ลื่นไหลทั้งบนสมาร์ทโฟนและคอมพิวเตอร์
 */
class SoundEngine {
  constructor() {
    this.ctx = null;
    this.enabled = true;
  }

  init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
  }

  toggle() {
    this.enabled = !this.enabled;
    return this.enabled;
  }

  playTone(freq, duration, type = "sine", volume = 0.14, delay = 0) {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;

    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playDiceRoll() {
    if (!this.enabled) return;
    const freqs = [240, 310, 270, 360, 290, 420];
    freqs.forEach((f, idx) => {
      this.playTone(f, 0.06, "triangle", 0.1, idx * 0.055);
    });
  }

  playStep(stepIndex = 0) {
    const base = 360 + (stepIndex % 6) * 35;
    this.playTone(base, 0.08, "sine", 0.12);
  }

  playLadder() {
    const notes = [392, 493.88, 587.33, 783.99, 987.77];
    notes.forEach((n, i) => this.playTone(n, 0.14, "triangle", 0.15, i * 0.07));
  }

  playJump() {
    const notes = [440, 660, 880];
    notes.forEach((n, i) => this.playTone(n, 0.12, "sine", 0.15, i * 0.06));
  }

  playSnake() {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.45);

    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.5);
  }

  playCorrect() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => this.playTone(n, 0.16, "triangle", 0.16, i * 0.075));
  }

  playWrong() {
    this.playTone(220, 0.18, "sawtooth", 0.1, 0);
    this.playTone(175, 0.28, "sawtooth", 0.1, 0.16);
  }

  playShieldBlock() {
    this.playTone(620, 0.1, "sine", 0.15, 0);
    this.playTone(930, 0.22, "triangle", 0.16, 0.08);
  }

  playPenalty() {
    this.playTone(280, 0.15, "square", 0.08, 0);
    this.playTone(210, 0.22, "square", 0.08, 0.14);
  }

  playWin() {
    const melody = [
      { f: 523.25, t: 0 },
      { f: 659.25, t: 0.11 },
      { f: 783.99, t: 0.22 },
      { f: 1046.5, t: 0.34 },
      { f: 783.99, t: 0.48 },
      { f: 1046.5, t: 0.60 }
    ];
    melody.forEach((m) => this.playTone(m.f, 0.24, "triangle", 0.18, m.t));
  }

  vibrate(pattern) {
    if (navigator.vibrate) {
      try {
        navigator.vibrate(pattern);
      } catch (_) {}
    }
  }
}

const soundFX = new SoundEngine();
