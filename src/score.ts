import { clamp, ss } from './shared';
// The mix. Loops are always running; the scene decides how loud each one is.
const FILES = ['rain', 'drone', 'pulse', 'hit', 'key', 'boom-1', 'boom-2', 'boom-3', 'boom-4', 'boom-5', 'crackle-1', 'crackle-2'], LOOPS = ['rain', 'drone', 'pulse'];
export class Score {
  on = false; private x?: AudioContext; private out!: GainNode; private lp!: BiquadFilterNode; private far!: BiquadFilterNode; private g: Record<string, GainNode> = {}; private b: Record<string, AudioBuffer> = {}; private fired: Record<string, boolean> = {}; private s = 0; private ok = false; private p?: Promise<void>; private lastBoom = 0; private take = 0; private ear?: AnalyserNode; private bins = new Uint8Array(256); private bars = new Float32Array(7);
  constructor(private base: string, on: boolean) { if (on) this.toggle(); }
  private async start() {
    const x = this.x = new AudioContext(); this.out = x.createGain(); this.out.gain.value = 0; const cap = x.createDynamicsCompressor(); cap.threshold.value = -9; cap.knee.value = 8; cap.ratio.value = 5; cap.attack.value = .004; cap.release.value = .22; this.out.connect(cap).connect(x.destination); this.ear = x.createAnalyser(); this.ear.fftSize = 512; this.ear.smoothingTimeConstant = .55; cap.connect(this.ear); // only catches peaks, so a burst keeps its punch
    // glass turns the top down, it does not remove it
    this.far = x.createBiquadFilter(); this.far.type = 'highshelf'; this.far.frequency.value = 2200; this.far.gain.value = -5; const air = x.createBiquadFilter(); air.type = 'lowpass'; air.frequency.value = 9000; air.Q.value = -3; this.far.connect(air).connect(this.out);
    document.addEventListener('visibilitychange', () => { if (document.hidden) x.suspend(); else if (this.on) x.resume(); });
    await Promise.all(FILES.map(async f => { this.b[f] = await x.decodeAudioData(await (await fetch(this.base + f + '.mp3')).arrayBuffer()); }));
    this.lp = x.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 5200;
    for (const f of LOOPS) { const n = x.createBufferSource(); n.buffer = this.b[f]; n.loop = true; n.loopStart = .06; n.loopEnd = n.buffer.duration - .06; const g = this.g[f] = x.createGain(); g.gain.value = 0; if (f === 'rain') n.connect(this.lp).connect(g); else n.connect(g); g.connect(this.out); n.start(); }
    this.ok = true; this.at(this.s);
  }
  toggle() { this.on = !this.on; if (this.on && !this.p) this.p = this.start().catch(() => { this.on = false; }); this.x?.resume(); this.p?.then(() => { if (this.x) this.out.gain.setTargetAtTime(this.on ? .9 : 0, this.x.currentTime, this.on ? 1.2 : .15); }); }
  /** How loud seven bands are right now, 0 to 1, for the sound switch. */
  levels(dt: number) {
    if (this.on) this.ear?.getByteFrequencyData(this.bins); const B = [1, 2, 4, 7, 12, 22, 42, 80], order = [5, 3, 1, 0, 2, 4, 6];
    for (let i = 0; i < 7; i++) { let m = 0; const k = order[i]; if (this.on && this.ear) for (let j = B[k]; j < B[k + 1]; j++) m = Math.max(m, this.bins[j]); const v = clamp((m / 255 - .18) * 1.25); this.bars[i] += (v - this.bars[i]) * (1 - Math.exp(-dt * (v > this.bars[i] ? 26 : 7))); }
    return this.bars;
  }
  private play(f: string, v: number, rate = 1, wait = 0, pan = 0, to: AudioNode = this.out) { if (!this.ok || !this.on || !this.x) return; const n = this.x.createBufferSource(), g = this.x.createGain(), q = this.x.createStereoPanner(); n.buffer = this.b[f]; n.playbackRate.value = rate; g.gain.value = v; q.pan.value = pan; n.connect(g).connect(q).connect(to); n.start(this.x.currentTime + wait); }
  /** Sound is slower than light: the towers are two seconds away, Merdeka 118 almost seven. */
  boom(site: number, size: number) {
    if (!this.x) return; const now = this.x.currentTime; if (now - this.lastBoom < .12) return; this.lastBoom = now; const wait = [2.1, 4.6, 6.9][site], v = [.40, .17, .10][site] * Math.min(1.3, size);
    // real shells: never the same take twice in a row, and the far ones are the deepest, roundest recordings
    const pool = site === 0 ? [1, 2, 3, 4, 5] : [1, 3, 5], pick = pool.filter(n => n !== this.take); this.take = pick[Math.floor(Math.random() * pick.length)];
    this.play(`boom-${this.take}`, v * [1, 1.15, 1, .9, 1][this.take - 1], (size > 1.1 ? .84 : .92) + Math.random() * .16, wait, [0, -.45, -.75][site] + (Math.random() - .5) * .4, this.far);
    if (site === 0 && Math.random() < .4) this.play(`crackle-${Math.random() < .5 ? 1 : 2}`, v * .42, .92 + Math.random() * .2, wait + .35, (Math.random() - .5) * .6, this.far);
  }
  private once(k: string, cond: boolean, back: boolean, fn: () => void) { if (cond && !this.fired[k]) { this.fired[k] = true; fn(); } else if (back) this.fired[k] = false; }
  at(s: number) {
    this.s = clamp(s); if (!this.ok || !this.x) return; const t = this.x.currentTime, set = (f: string, v: number) => this.g[f].gain.setTargetAtTime(v, t, .35);
    const gap = ss(.415, .44, s) * (1 - ss(.453, .468, s)); // the held breath before midnight
    set('rain', (.26 - .16 * ss(.1, .45, s)) * (1 - .85 * gap)); this.lp.frequency.setTargetAtTime(4600 - 2400 * ss(.08, .45, s), t, .4);
    set('drone', (.30 + .34 * ss(.05, .40, s) - .24 * ss(.62, .80, s)) * (1 - .95 * gap)); set('pulse', .60 * ss(.22, .39, s) * (1 - gap) * (1 - ss(.58, .70, s)));
    this.once('hit', s > .455, s < .40, () => this.play('hit', .85)); this.once('key', s > .80, s < .74, () => this.play('key', .55));
  }
}
