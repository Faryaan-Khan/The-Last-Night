import { clamp, mix, ss } from './shared';
import { Space, type Dir, type Placed } from './space';
/**
 * The mix, cut to the picture like a film.
 * Loops always run and the camera decides how loud and how dull each one is; space.ts puts every sound where its source is. Single sounds are
 * tied to what is seen: a shell is booked the moment it is launched, so its boom lands on the burst and not a frame late.
 */
const LOOPS = ['rain', 'drone', 'pulse'] as const, FILES = ['silver', ...LOOPS, 'hit', 'key', 'tick', 'boom-1', 'boom-2', 'boom-3', 'boom-4', 'boom-5', 'crackle-1', 'crackle-2'];
type Shot = { src: AudioBufferSourceNode; vol: GainNode };
/** Things that do not move: the countdown towers, the painting. The two windows meet at the left corner. */
const TOWERS: Dir = [.05, .22, -1], PAINTING: Dir = [1, .04, .02];
const ready: Record<string, Promise<AudioBuffer | undefined>> = {};
/** Fetch and unpack everything while the opening is on screen, so nothing arrives late. This needs no click. */
export function preload(base: string) {
  const dec = new OfflineAudioContext(2, 1, 44100);
  for (const f of FILES) ready[f] ??= fetch(base + f + '.mp3').then(r => r.arrayBuffer()).then(b => dec.decodeAudioData(b)).catch(() => undefined);
}
/** Picture time against sound time of every cue, collected only when a test asks for it. */
const note = (cue: string, picture: number, sound: number) => (window as unknown as { __cues?: [string, number, number][] }).__cues?.push([cue, picture, sound]);

export class Score {
  on = false; /** settles once the writing of the name can be heard */ silver: Promise<void> = Promise.resolve();
  protected x?: AudioContext; protected master!: GainNode; protected space!: Space; protected cap!: AudioNode; protected sky!: GainNode; protected glass!: BiquadFilterNode; protected wet!: BiquadFilterNode; protected orbit: Placed[] = []; protected drops: Placed[] = []; protected ear?: AnalyserNode;
  protected g: Record<string, GainNode> = {}; protected b: Record<string, AudioBuffer | undefined> = {}; protected loop: Record<string, AudioBufferSourceNode> = {}; protected held: Record<string, Shot | undefined> = {};
  protected s = 0; protected was = 0; protected t0 = 0; protected go = false; protected digit = 99; protected booked: number[] = []; protected take = 0; protected bins = new Uint8Array(256); protected bars = new Float32Array(7);
  constructor(protected base: string, on: boolean) { if (on) this.toggle(); }
  protected async start() {
    preload(this.base); const x = this.x = new AudioContext({ latencyHint: 'balanced' }), filter = (type: BiquadFilterType, f: number, gain = 0) => { const n = x.createBiquadFilter(); n.type = type; n.frequency.value = f; n.gain.value = gain; return n; };
    const ear = this.ear = x.createAnalyser(); ear.fftSize = 512; ear.smoothingTimeConstant = .55; const limit = () => { const c = x.createDynamicsCompressor(); c.threshold.value = -9; c.knee.value = 8; c.ratio.value = 5; c.attack.value = .004; c.release.value = .22; return c; }; // only catches peaks, so a burst keeps its punch
    this.space = new Space(x, n => {
      if (n === 2) { const c = limit(); c.connect(x.destination); c.connect(ear); return c; }
      const s = x.createChannelSplitter(n), m = x.createChannelMerger(n); for (let i = 0; i < n; i++) { const c = limit(); c.channelCount = 1; c.channelCountMode = 'explicit'; s.connect(c, i); c.connect(m, 0, i); if (i < 2) c.connect(ear); } m.connect(x.destination); return s;
    });
    this.cap = this.space.out; this.master = x.createGain(); this.master.gain.value = 0; this.master.connect(this.cap);
    // everything outside comes through the window: glass turns the top down, and turning away from it takes more
    this.sky = x.createGain(); this.glass = filter('lowpass', 9000); this.glass.Q.value = -3; this.sky.connect(filter('highshelf', 2200, -5)).connect(this.glass).connect(this.master);
    this.space.room(this.glass, .10, true);
    // the rain is one untouched stereo recording lying along the window, and stays there when the camera turns away
    this.wet = filter('lowpass', 5200); this.wet.connect(this.master);
    document.addEventListener('visibilitychange', () => { if (document.hidden) x.suspend(); else if (this.on) x.resume(); });
    this.silver = Promise.all([ready.silver, x.resume()]).then(([b]) => { if (!b) return; this.b.silver = b; const n = x.createBufferSource(); n.buffer = b; const p = this.space.place([-1, .1, -.7]); n.connect(p.in); p.out.connect(this.cap); this.space.room(n, .22); n.start();
      p.sweep([[0, [-1, .12, -.7]], [1.6, [1, .12, -.7]], [1.75, [-.1, -.1, -1]], [2.6, [.9, -.1, -.7]], [4.2, [0, .3, 1]], [6, [-1, .2, 0]]]); }); // it follows the pen, then the ring passes behind the head
    await Promise.all(FILES.map(async f => { this.b[f] = await ready[f]; }));
    for (const f of LOOPS) { const g = this.g[f] = x.createGain(); g.gain.value = 0; if (f === 'pulse') { g.connect(this.master); this.space.room(g, .10, true); }
      if (f === 'drone') { const s = x.createChannelSplitter(2); g.connect(s); for (let c = 0; c < 2; c++) { const p = this.space.place([c ? 1 : -1, 0, 0]); s.connect(p.in, c); p.out.connect(this.master); this.orbit.push(p); } } // the two halves of the low music circle the listener
      if (f === 'rain') { const s = x.createChannelSplitter(2); g.connect(s); ([[-1, 0, -.3], [1, 0, -.3]] as Dir[]).forEach((d, c) => { const p = this.space.place(d); s.connect(p.in, c); p.out.connect(this.wet); this.drops.push(p); }); }
      this.roll(f, x.currentTime); }
    this.go = true;
  }
  /** (Re)start a loop from its first beat. */
  protected roll(f: string, at: number) { const b = this.b[f]; if (!b || !this.x) return; const n = this.x.createBufferSource(); n.buffer = b; n.loop = true; n.loopStart = f === 'pulse' ? 0 : .06; n.loopEnd = b.duration - (f === 'pulse' ? 0 : .06); n.connect(this.g[f]); try { this.loop[f]?.stop(at); } catch { /* not started yet */ } n.start(at); this.loop[f] = n; }
  toggle() { this.on = !this.on; if (this.on && !this.x) this.start().catch(() => { this.on = false; }); if (this.on) this.x?.resume(); if (this.x) { this.master.gain.cancelScheduledValues(0); this.master.gain.setTargetAtTime(this.on ? .9 : 0, this.x.currentTime, this.on ? .25 : .08); } }
  /** How loud seven bands are right now, 0 to 1, for the sound switch. */
  levels(dt: number) {
    if (this.on) this.ear?.getByteFrequencyData(this.bins); const B = [1, 2, 4, 7, 12, 22, 42, 80], order = [5, 3, 1, 0, 2, 4, 6];
    for (let i = 0; i < 7; i++) { let m = 0; const k = order[i]; if (this.on && this.ear) for (let j = B[k]; j < B[k + 1]; j++) m = Math.max(m, this.bins[j]); const v = clamp((m / 255 - .18) * 1.25); this.bars[i] += (v - this.bars[i]) * (1 - Math.exp(-dt * (v > this.bars[i] ? 26 : 7))); }
    return this.bars;
  }
  /** Time between asking for a sound and hearing it, longest on wireless headphones. */
  protected get lag() { return this.x ? Math.min(.3, (this.x.baseLatency || 0) + (this.x.outputLatency || 0)) : 0; }
  protected play(f: string, v: number, o: { rate?: number; in?: number; from?: number; dir?: Dir; room?: number; to?: AudioNode } = {}): Shot | undefined {
    const b = this.b[f]; if (!this.go || !this.on || !this.x || !b) return; const x = this.x, src = x.createBufferSource(), vol = x.createGain(), shot: Shot = { src, vol }, p = o.dir && this.space.place(o.dir);
    src.buffer = b; src.playbackRate.value = o.rate ?? 1; vol.gain.value = v; src.connect(vol); if (p) { vol.connect(p.in); p.out.connect(o.to ?? this.master); } else vol.connect(o.to ?? this.master); if (o.room) this.space.room(vol, o.room, !p); src.start(x.currentTime + Math.max(0, o.in ?? 0), o.from ?? 0); src.onended = () => { vol.disconnect(); if (p) this.space.drop(p); }; return shot;
  }
  protected stop(k: string, t = .15) { const h = this.held[k]; if (h && this.x) { h.vol.gain.setTargetAtTime(0, this.x.currentTime, t); h.src.stop(this.x.currentTime + t * 6); } this.held[k] = undefined; }
  /**
   * A shell that will burst in `due` seconds. Real sound would need two to seven seconds from these towers; films cheat, and so does this:
   * the near ones land on the flash and the far ones roll in just after it.
   */
  shell(due: number, site: number, size: number, dir: Dir) {
    if (!this.x || !this.go || !this.on) return; const now = this.x.currentTime, wait = due + [.03, .20, .38][site], at = now + wait; this.booked = this.booked.filter(b => b > now - .2);
    if (this.booked.some(b => Math.abs(b - at) < .07)) return; this.booked.push(at); const v = [.44, .20, .12][site] * Math.min(1.3, size);
    const pool = site === 0 ? [1, 2, 3, 4, 5] : [1, 3, 5], pick = pool.filter(n => n !== this.take); this.take = pick[Math.floor(Math.random() * pick.length)]; // never the same take twice in a row
    this.play(`boom-${this.take}`, v * [1, 1.15, 1, .9, 1][this.take - 1], { rate: (size > 1.1 ? .84 : .92) + Math.random() * .16, in: wait - this.lag, dir, to: this.sky }); note('burst ' + site, due, wait);
    if (site === 0 && Math.random() < .4) this.play(`crackle-${Math.random() < .5 ? 1 : 2}`, v * .42, { rate: .92 + Math.random() * .2, in: wait + .30 - this.lag, dir, to: this.sky });
  }
  /**
   * Once per frame.
   * @param s where the film is, 0 to 1
   * @param dir where the camera looks
   * @param count seconds left on the towers; eleven when they show nothing
   * @param eye where the camera stands, in metres; the front glass is z = 0, the side glass x = -8
   */
  at(s: number, dir: Dir, count: number, eye: Dir) {
    const from = this.was; this.s = s = clamp(s); this.was = s; const az = Math.atan2(dir[0], -dir[2]); if (!this.go || !this.x) return; const x = this.x, t = x.currentTime, set = (p: AudioParam, v: number, k = .12) => p.setTargetAtTime(v, t, k), on = (at: number) => from < at && s >= at, back = (at: number) => from >= at && s < at;
    // turning to the room: the city goes dull, quieter and to the left, and in front of the painting almost nothing is left of it
    const away = ss(.35, 1.25, Math.abs(az)) * ss(.55, .72, s), still = ss(.62, .84, s), gap = ss(.425, .444, s) * (1 - ss(.4545, .4555, s)); // and the held breath before midnight
    set(this.sky.gain, mix(1, .30, away) * mix(1, .22, still)); set(this.glass.frequency, mix(9000, 900, away) * mix(1, .55, still));
    this.space.look(dir); const turn = (t - this.t0) * .42; this.orbit.forEach((p, i) => p.at([Math.cos(turn + i * Math.PI), .15 * Math.sin(turn * .7), Math.sin(turn + i * Math.PI)]));
    // rain is drops on the panes. It loses four and a half decibels each time the distance to the nearest glass doubles, the way a wall of small sounds does,
    // and draws together towards the window as you leave it. With your back to it, at the painting, only a trace is left. The recording itself never changes
    const far = Math.log2(Math.max(1, Math.min(eye[2], eye[0] + 8))), wide = 1 - .45 * ss(0, 2.8, far); set(this.g.rain.gain, .26 * Math.pow(10, -(4.5 * far + 15 * still) / 20) * (1 - .9 * gap), .16); set(this.wet.frequency, mix(4800, 3200, ss(0, 2.8, far)), .16);
    this.drops.forEach((p, i) => p.at([(i ? 1 : -1) * wide, 0, -.3 - (1 - wide) * 1.2], .16));
    set(this.g.drone.gain, (.30 + .34 * ss(.05, .34, s)) * mix(1, .10, still) * (1 - .97 * gap), gap > 0 ? .05 : .12);
    // the pulse builds until the countdown takes over, and starts again on the first beat of the new year
    set(this.g.pulse.gain, .60 * ss(.16, .32, s) * (1 - ss(.335, .352, s)) + .5 * ss(.4555, .47, s) * (1 - ss(.60, .72, s)));
    const digit = count > 10.5 ? 99 : Math.max(0, Math.floor(count)); if (digit < this.digit && s < .455 && s > from) { const near = 1 - digit / 10; this.play('tick', .34 + .46 * near, { rate: (digit % 2 ? .94 : 1) * (1 + .10 * near), dir: TOWERS, room: .5 }); note('digit ' + digit, 0, 0); } this.digit = digit;
    if (on(.455)) { this.held.hit = this.play('hit', .9, { room: .35 }); this.roll('pulse', t); note('midnight', 0, 0); } if (back(.455)) { this.stop('hit', .08); this.stop('name', .08); }
    if (on(.466)) this.held.name = this.play('silver', .5, { from: 2.36, dir: TOWERS, room: .6 }); // the blade and the bell, as the name lands on the towers
    if (on(.80)) this.held.key = this.play('key', .6, { dir: PAINTING, room: .5 }); if (back(.78)) this.stop('key', .25);
  }
}
