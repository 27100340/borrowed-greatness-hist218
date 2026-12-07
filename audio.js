// The score is generated in the browser. Like the light, it is borrowed grandeur:
// a low drone that is always there, and a brass-and-choir chord that only swells
// when a figure is being made to look great.

const CHORDS = [
  [73.42, 110, 146.83, 185, 220, 293.66, 369.99, 440],      // D
  [73.42, 98, 146.83, 196, 246.94, 293.66, 392, 493.88],    // G over D
  [73.42, 110, 146.83, 185, 220, 293.66, 369.99, 440],      // D
  [73.42, 110, 138.59, 164.81, 220, 277.18, 329.63, 440],   // A over D
];
const BASE = [0.2, 0.13, 0.11, 0.1, 0.1, 0.08, 0.07, 0.055];
const THRESH = [-1, -1, 0.05, 0.18, 0.3, 0.45, 0.6, 0.72];
const BELL = [0, 2, 4, 7, 9, 12, 14];

let ctx, master, filter, wetIn, voices = [], chord = 0, lastSet = 0;
const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

function init() {
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  const comp = ctx.createDynamicsCompressor();
  comp.connect(ctx.destination);
  master = ctx.createGain();
  master.gain.value = 0;
  master.connect(comp);

  // a hall, made from decaying noise
  const len = ctx.sampleRate * 3.6, buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6);
  }
  const hall = ctx.createConvolver();
  hall.buffer = buf;
  wetIn = ctx.createGain();
  wetIn.gain.value = 0.55;
  wetIn.connect(hall);
  hall.connect(master);

  filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 300;
  filter.Q.value = 0.6;
  const dry = ctx.createGain();
  dry.gain.value = 0.55;
  filter.connect(dry);
  dry.connect(master);
  filter.connect(wetIn);

  CHORDS[0].forEach((f, k) => {
    const g = ctx.createGain();
    g.gain.value = 0;
    g.connect(filter);
    const oscs = [-7, 7].map((cents) => {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = f;
      o.detune.value = cents + (Math.random() - 0.5) * 4;
      o.connect(g);
      o.start();
      return o;
    });
    voices.push({ g, oscs });
  });

  setInterval(() => {
    if (!audio.on) return;
    chord = (chord + 1) % CHORDS.length;
    voices.forEach((v, k) => v.oscs.forEach((o) => o.frequency.setTargetAtTime(CHORDS[chord][k], ctx.currentTime, 0.9)));
  }, 8000);
}

export const audio = {
  on: false,
  toggle() {
    if (!ctx) init();
    ctx.resume();
    this.on = !this.on;
    master.gain.setTargetAtTime(this.on ? 0.85 : 0, ctx.currentTime, 0.4);
    return this.on;
  },
  // grandeur 0..1 opens the chord; muffle 0..1 closes the sound in, as if behind a wall
  set(grandeur, muffle) {
    if (!ctx || !this.on) return;
    const now = ctx.currentTime;
    if (now - lastSet < 0.08) return;
    lastSet = now;
    voices.forEach((v, k) => {
      const open = smooth(THRESH[k], THRESH[k] + 0.25, grandeur);
      const level = BASE[k] * open * (k < 2 ? 0.3 + 0.7 * grandeur : 1);
      v.g.gain.setTargetAtTime(level, now, 0.35);
    });
    filter.frequency.setTargetAtTime(110 + (160 + grandeur * grandeur * 4600) * (1 - muffle * 0.93), now, 0.3);
  },
  // a drum when a new chapter arrives
  hit() {
    if (!ctx || !this.on) return;
    const now = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(96, now);
    o.frequency.exponentialRampToValueAtTime(48, now + 0.5);
    g.gain.setValueAtTime(0.75, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.8);
    o.connect(g); g.connect(master); g.connect(wetIn);
    o.start(now); o.stop(now + 2);
  },
  // a bell when importance moves to a new figure
  ping(i) {
    if (!ctx || !this.on) return;
    const now = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine';
    o.frequency.value = 587.33 * Math.pow(2, BELL[Math.abs(i) % BELL.length] / 12);
    g.gain.setValueAtTime(0.11, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.4);
    o.connect(g); g.connect(wetIn); g.connect(master);
    o.start(now); o.stop(now + 1.5);
  },
};
