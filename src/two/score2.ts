import { clamp, mix, ss } from '../shared';
import { Score } from '../score';
import type { Dir } from '../space';
import { AT } from './scene2';
/** The sound of scene 2. Scene 1's mix stays as it is and hands over here once the film is past its end. Every cue starts on the thing that is seen. */
const FILES = ['sea', 'air', 'beat', 'strain', 'slip', 'tooth-1', 'tooth-2', 'tooth-3', 'tooth-4', 'wheel-1', 'wheel-2', 'wheel-3', 'wheel-4', 'bolt', 'part', 'hinge', 'clasp', 'lamp-1', 'lamp-2', 'lamp-3', 'pen', 'touch', 'take', 'next', 'drawer', 'folder', 'desk'];
/** Eight lamps, thrown on one after another like the lights of a hall: a heavy switch, no two alike, and nothing that sounds like a note. */
const HALL = [.50, .47, .53, .45, .51, .48, .54, .44], WALL: Dir = [1, -.05, 0], CLOSE: Dir = [1, -.4, .05];
const STEPS = [4, 3, 4, 4];
export class Score2 extends Score {
  private q = 0; private low?: BiquadFilterNode; private teeth = [0, 0, 0, 0]; private asked = false;
  /** Fetched on the way to the painting, not before. */
  async fetch(base: string) { if (this.asked) return; this.asked = true; const dec = new OfflineAudioContext(2, 1, 44100); await Promise.all(FILES.map(async f => { const b = await fetch(base + f + '.mp3').then(r => r.arrayBuffer()).then(a => dec.decodeAudioData(a)).catch(() => undefined); if (b) this.b[f] = b; })); }
  private ready2() {
    if (this.low || !this.x || !this.b.sea || !this.b.air) return; const x = this.x, low = this.low = x.createBiquadFilter(); low.type = 'lowpass'; low.frequency.value = 9000; low.connect(this.master);
    for (const f of ['sea', 'air']) { const g = this.g[f] = x.createGain(); g.gain.value = 0; g.connect(f === 'sea' ? low : this.master); this.roll(f, x.currentTime); }
  }
  /** @param n how far each wheel has come, 0 to 1 */
  wheels(n: number[]) { n.forEach((v, i) => { const k = Math.floor(clamp(v) * STEPS[i] + .001); if (k > this.teeth[i]) { if (k >= STEPS[i]) this.cue(`wheel-${i + 1}`, .55 + .12 * i, WALL, .25 + .12 * i); else this.cue(`tooth-${i + 1}`, .30, WALL, .1); } this.teeth[i] = k; }); }
  cue(f: string, v: number, dir?: Dir, room = 0, rate = 1, wait = 0) { (window as unknown as { __cues?: [string, number, number][] }).__cues?.push([f, this.q, v]); return this.play(f, v, { dir, room, rate, in: wait }); }
  watch(kind: 'tick' | 'slip' | 'strain') { if (kind === 'tick') this.cue('beat', .42, CLOSE, .06, .97 + Math.random() * .06); else if (kind === 'strain') this.cue('strain', .30, CLOSE, .05); else this.cue('slip', .40, CLOSE, .08); }
  piece(what: 'take' | 'next' | 'put' | 'drawer') { if (what === 'take') this.cue('take', .34, WALL, .12); else if (what === 'put') this.cue('take', .26, WALL, .12, .88); else if (what === 'next') this.cue('next', .30, WALL, .08, .95 + Math.random() * .1); else this.cue('drawer', .55, [1, -.6, 0], .15); }
  /** Arrive somewhere: what is already past makes no sound, what goes on there does. */
  land(s: number) {
    for (const k of Object.keys(this.held)) this.stop(k, .08); this.digit = 99; const q = Math.max(0, s - 1); this.teeth = STEPS.map((n, i) => q > AT.wheels[i] + .034 ? n : 0); if (s <= 1) { this.was = s; return; }
    this.q = q; this.was = 1; if (this.x && this.go && q > AT.bolts[3]) this.roll('pulse', this.x.currentTime);
  }
  thunder() { this.held.bang = this.cue('boom-1', .95, undefined, .4); }
  touch(v = .22) { this.cue('touch', v, [1, 0, .15], .35, .94); }
  at(s: number, dir: Dir, count: number, eye: Dir) {
    if (s <= 1) { if (this.q > 0 && this.go) { this.q = 0; for (const k of ['sea', 'air']) if (this.g[k] && this.x) this.g[k].gain.setTargetAtTime(0, this.x.currentTime, .2); } super.at(s, dir, count, eye); return; }
    const from = this.q, q = this.q = s - 1; if (from === 0) super.at(1, dir, count, eye); this.was = 1; if (!this.go || !this.x) return; this.ready2(); const x = this.x, t = x.currentTime, set = (p: AudioParam | undefined, v: number, k = .12) => p?.setTargetAtTime(v, t, k), on = (a: number) => from < a && q >= a, off = (a: number) => from >= a && q < a;
    this.space.look(dir); const turn = (t - this.t0) * .42; this.orbit.forEach((p, i) => p.at([Math.cos(turn + i * Math.PI), .15 * Math.sin(turn * .7), Math.sin(turn + i * Math.PI)]));
    const dip = ss(.02, .15, q) * (1 - ss(AT.bang, AT.bang + .02, q)), sunk = ss(AT.under - .012, AT.under + .022, q), gone = q > AT.black, end = gone && q < AT.lamp - .009 ? 1 : 0;
    // the room: rain and city fall away while the island is there, and come back with the bang
    const far = Math.log2(Math.max(1, Math.min(eye[2], eye[0] + 8))), rain = .26 * Math.pow(10, -(4.5 * far + 15) / 20); set(this.g.rain.gain, gone ? 0 : rain * (1 - dip) * (1 - .5 * ss(1.7, 1.85, q)) * (1 + 1.2 * ss(AT.mirror, AT.again, q)), gone ? .02 : .16); set(this.wet.frequency, 3200, .1);
    const hit = q >= AT.bang ? 1 - ss(AT.bang + .02, AT.bang + .10, q) : 0, back = q > 2.2 ? ss(AT.mirror, AT.again, q) * (1 - ss(AT.tip + .02, AT.black, q)) : 0; set(this.sky.gain, gone ? end * .9 : Math.max(.066 * (1 - dip), hit * .9, back * .62), hit || back || gone ? .015 : .12); set(this.glass.frequency, hit || gone ? 9000 : mix(495, 5200, back), hit || gone ? .015 : .12);
    set(this.g.drone.gain, gone ? 0 : mix(.064, .15, dip) * (1 - .97 * ss(AT.bang - .05, AT.bang - .01, q) * (1 - ss(AT.bang + .1, AT.bang + .2, q))) + .10 * ss(1.40, 1.75, q) * (1 - ss(AT.tip, AT.black, q)), gone ? .02 : .12);
    if (on(AT.bolts[3])) this.roll('pulse', t); set(this.g.pulse.gain, .30 * ss(AT.bolts[0], AT.part, q) * (1 - .55 * ss(1.80, 1.95, q)) * (1 - ss(AT.out, AT.tip + .03, q))); // his minute goes on, low, as the door gives way
    set(this.g.sea?.gain, .62 * ss(.015, .15, q) * (1 - .78 * sunk) * (1 - ss(AT.bang - .03, AT.bang - .004, q)), q > AT.bang - .02 ? .03 : .12); set(this.low?.frequency, 9000 * Math.pow(.045, sunk), .1);
    set(this.g.air?.gain, .26 * ss(AT.open, AT.opened, q) * (1 + .9 * ss(AT.part, AT.parted, q)) * (1 - ss(AT.tip, AT.black, q)));
    if (on(AT.bang)) this.held.bang = this.play('boom-1', .95, { room: .4, in: 0 }); if (off(AT.bang)) this.stop('bang', .08);
    if (on(AT.lid - .004)) this.cue('clasp', .5, CLOSE, .15); if (on(AT.worn)) this.touch(); if (on(AT.open + .004)) this.held.hinge = this.cue('hinge', .30, [1, 0, -.5], .3); if (off(AT.open)) this.stop('hinge', .1);
    AT.bolts.forEach((a, i) => { if (on(a)) this.cue('bolt', .40 + .05 * i, [1, i < 2 ? .5 : -.5, i % 2 ? .3 : -.3], .3, 1 - .05 * i); }); if (on(AT.part)) this.held.part = this.cue('part', .55, WALL, .3); if (off(AT.part)) this.stop('part', .1);
    for (let i = 0; i < 8; i++) if (on(AT.lamps + i * .0165 + .002)) { const z = [-1.13, -.6, .6, 1.13][i % 4], d: Dir = [1, .3, z]; this.cue(`lamp-${i % 2 + 1}`, .42, d, .12); this.cue('bolt', .17, d, .6, HALL[i]); }
    if (on(AT.file + .002)) { this.cue('lamp-1', .5, WALL, .15, .85); this.cue('bolt', .24, WALL, .6, .38); } if (on(AT.ink)) this.held.pen = this.cue('pen', .5, [.12, 0, 1], .02); if (off(AT.ink)) this.stop('pen', .05);
    if (on(AT.out)) this.cue('lamp-3', .5, WALL, .2, .8); if (on(AT.tip + .03)) this.cue('folder', .6, CLOSE, .15); if (on(AT.black + .002)) this.cue('boom-1', .7, [-1, .2, -.6], .5); if (on(AT.lamp)) { this.stop('bang', .05); this.cue('desk', .75, [-.4, 0, 1], .12); }
  }
}
