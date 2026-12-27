import { clamp, mix, ss } from './shared';
/**
 * The mix, cut to the picture like a film.
 * Loops always run and the camera decides how loud, how dull and from which side each one is heard. Single sounds are
 * tied to what is seen: a shell is booked the moment it is launched, so its boom lands on the burst and not a frame late.
 */
const LOOPS = ['rain', 'drone', 'pulse'] as const, FILES = ['silver', ...LOOPS, 'hit', 'key', 'tick', 'boom-1', 'boom-2', 'boom-3', 'boom-4', 'boom-5', 'crackle-1', 'crackle-2'];
type Shot = { src: AudioBufferSourceNode; vol: GainNode; pan: StereoPannerNode; az?: number };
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
  private x?: AudioContext; private master!: GainNode; private cap!: DynamicsCompressorNode; private sky!: GainNode; private glass!: BiquadFilterNode; private wet!: BiquadFilterNode; private side!: StereoPannerNode; private ear?: AnalyserNode;
  private g: Record<string, GainNode> = {}; private b: Record<string, AudioBuffer | undefined> = {}; private loop: Record<string, AudioBufferSourceNode> = {}; private live = new Set<Shot>(); private held: Record<string, Shot | undefined> = {};
  private s = 0; private was = 0; private az = 0; private go = false; private digit = 99; private booked: number[] = []; private take = 0; private bins = new Uint8Array(256); private bars = new Float32Array(7);
  constructor(private base: string, on: boolean) { if (on) this.toggle(); }
  private async start() {
    preload(this.base); const x = this.x = new AudioContext({ latencyHint: 'interactive' }), filter = (type: BiquadFilterType, f: number, gain = 0) => { const n = x.createBiquadFilter(); n.type = type; n.frequency.value = f; n.gain.value = gain; return n; };
    this.master = x.createGain(); this.master.gain.value = 0; const cap = this.cap = x.createDynamicsCompressor(); cap.threshold.value = -9; cap.knee.value = 8; cap.ratio.value = 5; cap.attack.value = .004; cap.release.value = .22; this.master.connect(cap).connect(x.destination); // only catches peaks, so a burst keeps its punch
    this.ear = x.createAnalyser(); this.ear.fftSize = 512; this.ear.smoothingTimeConstant = .55; cap.connect(this.ear);
    // everything outside comes through the window: glass turns the top down, and turning away from it takes more
    this.sky = x.createGain(); this.glass = filter('lowpass', 9000); this.glass.Q.value = -3; this.sky.connect(filter('highshelf', 2200, -5)).connect(this.glass).connect(this.master);
    this.wet = filter('lowpass', 5200); this.side = x.createStereoPanner(); this.wet.connect(this.side).connect(this.master);
    document.addEventListener('visibilitychange', () => { if (document.hidden) x.suspend(); else if (this.on) x.resume(); });
    this.silver = Promise.all([ready.silver, x.resume()]).then(([b]) => { if (!b) return; this.b.silver = b; const n = x.createBufferSource(); n.buffer = b; n.connect(cap); n.start(); });
    await Promise.all(FILES.map(async f => { this.b[f] = await ready[f]; }));
    for (const f of LOOPS) { const g = this.g[f] = x.createGain(); g.gain.value = 0; g.connect(f === 'rain' ? this.wet : this.master); this.roll(f, x.currentTime); }
    this.go = true;
  }
  /** (Re)start a loop from its first beat. */
  private roll(f: string, at: number) { const b = this.b[f]; if (!b || !this.x) return; const n = this.x.createBufferSource(); n.buffer = b; n.loop = true; n.loopStart = f === 'pulse' ? 0 : .06; n.loopEnd = b.duration - (f === 'pulse' ? 0 : .06); n.connect(this.g[f]); try { this.loop[f]?.stop(at); } catch { /* not started yet */ } n.start(at); this.loop[f] = n; }
  toggle() { this.on = !this.on; if (this.on && !this.x) this.start().catch(() => { this.on = false; }); if (this.on) this.x?.resume(); if (this.x) { this.master.gain.cancelScheduledValues(0); this.master.gain.setTargetAtTime(this.on ? .9 : 0, this.x.currentTime, this.on ? .25 : .08); } }
  /** How loud seven bands are right now, 0 to 1, for the sound switch. */
  levels(dt: number) {
    if (this.on) this.ear?.getByteFrequencyData(this.bins); const B = [1, 2, 4, 7, 12, 22, 42, 80], order = [5, 3, 1, 0, 2, 4, 6];
    for (let i = 0; i < 7; i++) { let m = 0; const k = order[i]; if (this.on && this.ear) for (let j = B[k]; j < B[k + 1]; j++) m = Math.max(m, this.bins[j]); const v = clamp((m / 255 - .18) * 1.25); this.bars[i] += (v - this.bars[i]) * (1 - Math.exp(-dt * (v > this.bars[i] ? 26 : 7))); }
    return this.bars;
  }
  /** Time between asking for a sound and hearing it, longest on wireless headphones. */
  private get lag() { return this.x ? Math.min(.3, (this.x.baseLatency || 0) + (this.x.outputLatency || 0)) : 0; }
  private left(az: number) { return Math.sin(clamp(az - this.az, -1.5, 1.5)) * .85; }
  private play(f: string, v: number, o: { rate?: number; in?: number; from?: number; az?: number; to?: AudioNode } = {}): Shot | undefined {
    const b = this.b[f]; if (!this.go || !this.on || !this.x || !b) return; const x = this.x, src = x.createBufferSource(), vol = x.createGain(), pan = x.createStereoPanner(), shot: Shot = { src, vol, pan, az: o.az };
    src.buffer = b; src.playbackRate.value = o.rate ?? 1; vol.gain.value = v; if (o.az !== undefined) pan.pan.value = this.left(o.az); src.connect(vol).connect(pan).connect(o.to ?? this.master); src.start(x.currentTime + Math.max(0, o.in ?? 0), o.from ?? 0); this.live.add(shot); src.onended = () => { this.live.delete(shot); }; return shot;
  }
  private stop(k: string, t = .15) { const h = this.held[k]; if (h && this.x) { h.vol.gain.setTargetAtTime(0, this.x.currentTime, t); h.src.stop(this.x.currentTime + t * 6); } this.held[k] = undefined; }
  /**
   * A shell that will burst in `due` seconds. Real sound would need two to seven seconds from these towers; films cheat, and so does this:
   * the near ones land on the flash and the far ones roll in just after it.
   */
  shell(due: number, site: number, size: number, az: number) {
    if (!this.x || !this.go || !this.on) return; const now = this.x.currentTime, wait = due + [.03, .20, .38][site], at = now + wait; this.booked = this.booked.filter(b => b > now - .2);
    if (this.booked.some(b => Math.abs(b - at) < .07)) return; this.booked.push(at); const v = [.44, .20, .12][site] * Math.min(1.3, size);
    const pool = site === 0 ? [1, 2, 3, 4, 5] : [1, 3, 5], pick = pool.filter(n => n !== this.take); this.take = pick[Math.floor(Math.random() * pick.length)]; // never the same take twice in a row
    this.play(`boom-${this.take}`, v * [1, 1.15, 1, .9, 1][this.take - 1], { rate: (size > 1.1 ? .84 : .92) + Math.random() * .16, in: wait - this.lag, az, to: this.sky }); note('burst ' + site, due, wait);
    if (site === 0 && Math.random() < .4) this.play(`crackle-${Math.random() < .5 ? 1 : 2}`, v * .42, { rate: .92 + Math.random() * .2, in: wait + .30 - this.lag, az, to: this.sky });
  }
  /**
   * Once per frame.
   * @param s where the film is, 0 to 1
   * @param az where the camera looks: 0 is straight out of the window, positive is right
   * @param count seconds left on the towers; eleven when they show nothing
   */
  at(s: number, az: number, count: number) {
    const from = this.was; this.s = s = clamp(s); this.was = s; this.az = az; if (!this.go || !this.x) return; const x = this.x, t = x.currentTime, set = (p: AudioParam, v: number, k = .12) => p.setTargetAtTime(v, t, k), on = (at: number) => from < at && s >= at, back = (at: number) => from >= at && s < at;
    // turning to the room: the city goes dull, quieter and to the left
    const away = ss(.45, 1.35, Math.abs(az)) * ss(.55, .75, s), gap = ss(.425, .444, s) * (1 - ss(.4545, .4555, s)); // and the held breath before midnight
    set(this.sky.gain, mix(1, .34, away)); set(this.glass.frequency, mix(9000, 1100, away)); for (const l of this.live) if (l.az !== undefined) set(l.pan.pan, this.left(l.az), .06);
    set(this.g.rain.gain, mix(.26, .10, ss(.1, .45, s)) * (1 - .9 * gap)); set(this.wet.frequency, mix(4600, 2200, ss(.08, .45, s))); set(this.side.pan, clamp(-Math.sin(az) * .6, -.6, .6));
    set(this.g.drone.gain, (.30 + .34 * ss(.05, .34, s) - .26 * ss(.62, .80, s)) * (1 - .97 * gap), gap > 0 ? .05 : .12);
    // the pulse builds until the countdown takes over, and starts again on the first beat of the new year
    set(this.g.pulse.gain, .60 * ss(.16, .32, s) * (1 - ss(.335, .352, s)) + .5 * ss(.4555, .47, s) * (1 - ss(.60, .72, s)));
    const digit = count > 10.5 ? 99 : Math.max(0, Math.floor(count)); if (digit < this.digit && s < .455 && s > from) { const near = 1 - digit / 10; this.play('tick', .34 + .46 * near, { rate: (digit % 2 ? .94 : 1) * (1 + .10 * near) }); note('digit ' + digit, 0, 0); } this.digit = digit;
    if (on(.455)) { this.held.hit = this.play('hit', .9); this.roll('pulse', t); note('midnight', 0, 0); } if (back(.455)) { this.stop('hit', .08); this.stop('name', .08); }
    if (on(.466)) this.held.name = this.play('silver', .5, { from: 2.36 }); // the blade and the bell, as the name lands on the towers
    if (on(.80)) this.held.key = this.play('key', .6, { az: 1.45 }); if (back(.78)) this.stop('key', .25);
  }
}
