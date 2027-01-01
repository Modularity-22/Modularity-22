// A small lo-fi jazz trio, synthesised live: electric piano, upright bass, brushes, and a worn record.
// Nothing is sampled, so there is nothing to license. 74 bpm, swung; the melody never repeats exactly.

export const BPM = 74;
const BEAT = 60 / BPM, SWING = 0.64; // the off-beat lands 64% of the way through the beat
const hz = (m) => 440 * 2 ** ((m - 69) / 12);

// eight bars in F; [beats, bass root, rootless voicing, scale for the melody]
const C = (beats, root, notes, scale) => ({ beats, root, notes, scale });
const F_ = [5, 7, 9, 0, 2, 4], Dm = [2, 4, 5, 7, 9, 0], A7 = [9, 10, 1, 4, 5, 7], Cm = [0, 2, 3, 5, 7, 10], Bb = [10, 0, 2, 5, 7, 9], Bbm = [10, 0, 1, 3, 5, 8], D7 = [2, 3, 6, 9, 0], Gm = [7, 9, 10, 0, 2, 5];
const TUNE = [
  [C(4, 41, [57, 60, 64, 67], F_)],
  [C(2, 40, [55, 58, 62, 64], Gm), C(2, 45, [55, 58, 61, 65], A7)],
  [C(4, 38, [53, 57, 60, 64], Dm)],
  [C(2, 36, [51, 55, 58, 62], Cm), C(2, 41, [51, 57, 62, 67], Cm)],
  [C(4, 34, [53, 57, 60, 62], Bb)],
  [C(2, 34, [53, 56, 60, 61], Bbm), C(2, 39, [55, 60, 61, 65], Bbm)],
  [C(2, 45, [55, 60, 64, 67], F_), C(2, 38, [54, 60, 63, 69], D7)],
  [C(2, 43, [53, 58, 62, 69], Gm), C(2, 36, [52, 58, 62, 69], Gm)],
];

export class Trio {
  constructor(ctx, out = ctx.destination, seed = (Date.now() % 2147483646) + 1) {
    this.ctx = ctx; this.seed = seed; this.last = 74;
    const g = (v, to) => { const n = ctx.createGain(); n.gain.value = v; n.connect(to); return n; };
    const filter = (type, f, to, q = 0.5) => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; n.connect(to); return n; };
    this.g = g; this.filter = filter;
    const glue = ctx.createDynamicsCompressor();
    glue.threshold.value = -16; glue.ratio.value = 2.6; glue.attack.value = 0.02; glue.release.value = 0.25; glue.connect(out);
    this.master = g(0.85, glue);
    const tape = filter("lowpass", 5200, this.master);
    // tape wobble on the keys
    const wob = ctx.createDelay(0.05); wob.delayTime.value = 0.012; wob.connect(tape);
    for (const [f, d] of [[0.55, 0.0011], [4.1, 0.00011]]) { const o = ctx.createOscillator(); o.frequency.value = f; const a = ctx.createGain(); a.gain.value = d; o.connect(a).connect(wob.delayTime); o.start(); }
    // a small room
    const room = ctx.createConvolver(), len = Math.round(ctx.sampleRate * 1.7), ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3.2; }
    room.buffer = ir; room.connect(g(0.22, this.master));
    this.keys = g(0.8, wob); this.keys.connect(g(0.3, room));
    this.lead = g(1.2, wob); this.lead.connect(g(0.55, room));
    this.low = g(0.42, this.master);
    this.kit = g(0.9, tape); this.kit.connect(g(0.16, room));
    const nl = ctx.sampleRate * 2, nb = ctx.createBuffer(1, nl, ctx.sampleRate), nd = nb.getChannelData(0);
    for (let i = 0; i < nl; i++) nd[i] = Math.random() * 2 - 1;
    this.noise = nb;
    this.dust();
    // rain on the window, only audible when it is raining in Gurugram
    this.rain = g(0, this.master);
    const rn = ctx.createBufferSource(); rn.buffer = nb; rn.loop = true; rn.connect(filter("bandpass", 1400, this.rain, 0.35)); rn.start();
  }
  rnd() { return ((this.seed = (this.seed * 48271) % 2147483647) - 1) / 2147483646; }
  pick(a) { return a[Math.floor(this.rnd() * a.length)]; }
  /** Vinyl: soft hiss plus a few random ticks, looped. */
  dust() {
    const { ctx } = this, n = ctx.sampleRate * 7, b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * 0.012;
    for (let k = 0; k < 70; k++) { const at = Math.floor(Math.random() * (n - 90)), a = 0.08 + Math.random() ** 4 * 0.5; for (let i = 0; i < 80; i++) d[at + i] += a * (Math.random() * 2 - 1) * Math.exp(-i / 9); }
    const s = ctx.createBufferSource(); s.buffer = b; s.loop = true; s.connect(this.filter("highpass", 900, this.g(0.34, this.master))); s.start();
  }
  tone(type, f, t, end, to) { const o = this.ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.connect(to); o.start(t); o.stop(end); return o; }
  env(t, peak, attack, decay, to) { const n = this.g(0, to); n.gain.setValueAtTime(0, t); n.gain.linearRampToValueAtTime(peak, t + attack); n.gain.setTargetAtTime(0, t + attack, decay); return n; }

  /** Electric piano: one FM pair for the body, a quick bell for the tine. */
  piano(m, t, dur, vel, bus = this.keys, bright = 1) {
    const f = hz(m), stop = t + dur + 1.1, out = this.env(t, vel * 0.2, 0.006, 0.55 + dur * 0.35, bus);
    out.gain.setTargetAtTime(0, t + dur, 0.16);
    const car = this.tone("sine", f, t, stop, out), idx = this.ctx.createGain();
    idx.gain.setValueAtTime(f * (0.9 + vel) * bright, t); idx.gain.setTargetAtTime(f * 0.12, t, 0.22); idx.connect(car.frequency);
    this.tone("sine", f * 1.0007, t, stop, idx);
    this.tone("sine", f * 7.01, t, t + 0.35, this.env(t, vel * 0.018 * bright, 0.002, 0.05, bus));
  }
  bass(m, t, dur, vel = 1) {
    const f = hz(m), lp = this.filter("lowpass", 900, this.low, 0.8), out = this.env(t, 0.5 * vel, 0.012, 0.42, lp);
    lp.frequency.setValueAtTime(900, t); lp.frequency.setTargetAtTime(260, t, 0.09);
    out.gain.setTargetAtTime(0, t + dur * 0.92, 0.05);
    for (const [ty, k, a] of [["triangle", 1, 0.8], ["sine", 1, 0.5], ["sine", 2, 0.16]]) { const o = this.tone(ty, f * k * 0.985, t, t + dur + 0.4, this.g(a, out)); o.frequency.setTargetAtTime(f * k, t, 0.02); }
  }
  hit(t, type, freq, q, peak, attack, decay, len) {
    const s = this.ctx.createBufferSource(); s.buffer = this.noise;
    s.connect(this.filter(type, freq, this.env(t, peak, attack, decay, this.kit), q)); s.start(t, this.rnd() * 1.5, len);
  }
  kick(t, v) { const o = this.tone("sine", 105, t, t + 0.4, this.env(t, 0.55 * v, 0.004, 0.08, this.kit)); o.frequency.exponentialRampToValueAtTime(46, t + 0.1); }

  /** Write one bar starting at time t. */
  bar(i, t) {
    const at = (b) => t + (Math.floor(b) + (b % 1 ? SWING : 0)) * BEAT + (this.rnd() - 0.4) * 0.012;
    const chords = TUNE[i % 8], intro = i < 2;
    // brushes: ride pattern, snare on 2 and 4, feathered kick
    for (const [b, v] of [[0, 0.5], [1, 0.85], [1.5, 0.4], [2, 0.5], [3, 0.85], [3.5, 0.45]]) this.hit(at(b), "highpass", 6800, 0.4, 0.075 * v, 0.003, 0.045, 0.3);
    if (!intro) {
      for (const b of [1, 3]) this.hit(at(b) + 0.008, "bandpass", 1900, 0.6, 0.3, 0.012, 0.06, 0.45);
      this.kick(at(0), 0.9); this.kick(at(2), 0.55); if (this.rnd() < 0.35) this.kick(at(2.5), 0.45);
      if (i % 4 === 3 && this.rnd() < 0.7) this.hit(at(3.5), "bandpass", 2300, 0.7, 0.14, 0.006, 0.04, 0.3);
    }
    for (const b of [0, 2]) this.hit(at(b), "bandpass", 3200, 0.4, 0.045, 0.35, 0.25, 1.5); // the sweep between hits
    // keys: roll the chord a little, answer on an off-beat
    let b0 = 0;
    chords.forEach((c, k) => {
      const next = chords[k + 1] ?? TUNE[(i + 1) % 8][0];
      const hits = c.beats === 4 ? this.pick([[[0, 1.4], [1.5, 1.8]], [[0, 2.4], [2.5, 1.2]], [[0.5, 1.4], [2.5, 1.3]], [[0, 3.2]]]) : this.pick([[[0, 1.5]], [[0, 0.8], [1.5, 0.6]], [[0, 1.2]]]);
      hits.forEach(([b, d], h) => c.notes.forEach((m, j) => this.piano(m, at(b0 + b) + j * 0.014, d * BEAT, (h ? 0.5 : 0.66) + this.rnd() * 0.12)));
      // bass walks to the next root, arriving from a semitone away
      const near = next.root + (this.rnd() < 0.5 ? 1 : -1), fifth = c.root + 7 > 50 ? c.root - 5 : c.root + 7;
      const third = c.root + (c.scale.includes((c.root + 4) % 12) ? 4 : 3);
      const line = intro ? [[0, c.root, c.beats]] : c.beats === 4 ? [[0, c.root, 1], [1, this.pick([third, fifth]), 1], [2, this.pick([fifth, c.root + 12 > 52 ? fifth : c.root + 12]), 1], [3, near, 1]] : [[0, c.root, 1], [1, near, 1]];
      line.forEach(([b, m, d]) => this.bass(m, at(b0 + b), d * BEAT, b ? 0.82 : 1));
      b0 += c.beats;
    });
    // melody: short phrases with room to breathe
    if (!intro && this.rnd() < [0.95, 0.75, 0.9, 0.35][i % 4]) {
      const slots = this.pick([[0.5, 1, 1.5, 2.5], [1.5, 2, 2.5, 3], [0, 1.5, 2.5, 3.5], [0.5, 1.5, 2], [2, 2.5, 3, 3.5], [0, 0.5, 1, 2.5]]);
      let dir = this.rnd() < 0.5 ? -1 : 1;
      slots.forEach((b, k) => {
        const c = chords.length > 1 && b >= 2 ? chords[1] : chords[0], strong = b % 2 === 0 || k === slots.length - 1;
        const pcs = strong ? c.notes.map((m) => m % 12) : c.scale;
        let m = this.last + dir * (1 + Math.floor(this.rnd() * 2));
        for (let s = 0; s < 12 && !pcs.includes(((m % 12) + 12) % 12); s++) m += dir;
        if (m > 84) { dir = -1; m -= 12; } else if (m < 67) { dir = 1; m += 12; } else if (this.rnd() < 0.3) dir = -dir;
        this.last = m;
        const end = k === slots.length - 1 ? 1.6 : Math.max(0.45, slots[k + 1] - b);
        this.piano(m, at(b) + 0.01, end * BEAT, 0.62 + this.rnd() * 0.2, this.lead, 0.55);
      });
    }
  }
}

/** Plays the trio on a page. start() resolves to false while the browser is still withholding sound. */
export class Player {
  playing = false;
  #vol; #wet = 0;
  constructor(volume = 0.5) { this.#vol = volume; }
  async start() {
    if (!this.ctx) {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.out = this.ctx.createGain(); this.out.gain.value = 0; this.out.connect(this.ctx.destination);
      this.trio = new Trio(this.ctx, this.out); this.i = 0; this.next = 0;
      this.weather(this.#wet);
    }
    // a blocked resume() never settles, so give it a moment and then look at the state
    await Promise.race([this.ctx.resume().catch(() => {}), new Promise((r) => setTimeout(r, 600))]);
    if (this.ctx.state !== "running") return false;
    if (this.playing) return true;
    this.playing = true;
    this.out.gain.setTargetAtTime(this.#vol, this.ctx.currentTime, 0.4);
    const fill = () => {
      this.next = Math.max(this.next, this.ctx.currentTime + 0.1);
      while (this.next < this.ctx.currentTime + 2.5) { this.trio.bar(this.i++, this.next); this.next += 4 * BEAT; }
    };
    clearInterval(this.timer); fill(); this.timer = setInterval(fill, 400);
    return true;
  }
  async stop() {
    this.playing = false; clearInterval(this.timer);
    this.out.gain.setTargetAtTime(0, this.ctx.currentTime, 0.12);
    await new Promise((r) => setTimeout(r, 500));
    if (!this.playing) await this.ctx.suspend();
  }
  weather(amount) { this.#wet = amount; if (this.trio) this.trio.rain.gain.setTargetAtTime(amount, this.ctx.currentTime, 1.5); }
}
