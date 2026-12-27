/**
 * Where sounds are, without touching how they sound. On headphones and two speakers a sound reaches the far ear a little later,
 * softer and darker, the way it does round a head; straight ahead the recording passes through unchanged. (The browser's own head
 * filter was tried first: it swelled the bass and took up to 12 dB off the top, so rain and fireworks came out muffled.) When the device has
 * five or more speakers each sound goes to the ones that really stand on that side. Directions are the page's own: x right, y up, z into the room.
 */
export type Dir = [number, number, number];
export interface Placed { in: AudioNode; out: AudioNode; at(d: Dir, k?: number): void; sweep(path: [number, Dir][]): void; dir: Dir; busy: number }
const DEG = Math.PI / 180;
/** Channel order and angles of the two common layouts; the fourth channel is the subwoofer. */
const RIGS: Record<number, (number | null)[]> = { 6: [-30, 30, 0, null, -110, 110], 8: [-30, 30, 0, null, -150, 150, -90, 90] };

export class Space {
  readonly channels: number; readonly out: GainNode; private rig?: (number | null)[]; private yaw = 0; private placed = new Set<Placed>(); private sub?: GainNode; private back: GainNode;
  constructor(private x: AudioContext, dest: (n: number) => AudioNode) {
    const max = x.destination.maxChannelCount, n = this.channels = max >= 8 ? 8 : max >= 6 ? 6 : 2; this.rig = RIGS[n]; this.out = x.createGain();
    if (n > 2) { x.destination.channelCount = n; x.destination.channelCountMode = 'explicit'; x.destination.channelInterpretation = 'discrete'; this.out.channelCount = n; this.out.channelCountMode = 'explicit'; }
    this.out.connect(dest(n));
    // the room answers with a short, smooth tail. No single hard echoes: added to a bang they ring like sheet metal
    this.back = x.createGain(); this.back.gain.value = .5; const thin = x.createBiquadFilter(); thin.type = 'highpass'; thin.frequency.value = 180; const len = Math.round(x.sampleRate * 1.5), ir = x.createBuffer(2, len, x.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let low = 0; for (let i = 0; i < len; i++) { const t = i / x.sampleRate, k = Math.exp(-t * 11); low += (Math.random() * 2 - 1 - low) * (.55 * k + .10); d[i] = low * Math.exp(-t * 4.6) * Math.min(1, t / .03) * .5; } }
    const hall = x.createConvolver(); hall.buffer = ir; this.back.connect(thin).connect(hall);
    if (n > 2) { const s = x.createChannelSplitter(2), m = x.createChannelMerger(n); hall.connect(s); for (const [from, to] of n === 8 ? [[0, 4], [1, 5], [0, 6], [1, 7]] : [[0, 4], [1, 5]]) s.connect(m, from, to); m.connect(this.out); const lp = x.createBiquadFilter(), sm = x.createChannelMerger(n); lp.type = 'lowpass'; lp.frequency.value = 95; this.sub = x.createGain(); this.sub.gain.value = .6; this.sub.channelCount = 1; this.sub.channelCountMode = 'explicit'; this.sub.connect(lp).connect(sm, 0, 3); sm.connect(this.out); }
    else hall.connect(this.out);
  }
  /** Let a sound fill the room (and shake the subwoofer when there is one). */
  room(from: AudioNode, amount: number, low = false) { const g = this.x.createGain(); g.gain.value = amount; from.connect(g).connect(this.back); if (low && this.sub) from.connect(this.sub); }
  private speakers(d: Dir) { // share between the two speakers on either side of the direction
    const rig = this.rig!, a = ((Math.atan2(d[0], -d[2]) - this.yaw) / DEG % 360 + 540) % 360 - 180, ring = rig.map((s, i) => [s, i] as [number | null, number]).filter((s): s is [number, number] => s[0] !== null).sort((p, q) => p[0] - q[0]), g = new Array(rig.length).fill(0);
    for (let i = 0; i < ring.length; i++) { const p = ring[i], q = ring[(i + 1) % ring.length], span = (q[0] - p[0] + 360) % 360, k = ((a - p[0]) % 360 + 360) % 360; if (k <= span) { g[p[1]] = Math.cos(k / span * Math.PI / 2); g[q[1]] = Math.sin(k / span * Math.PI / 2); break; } }
    return g;
  }
  /** Pan, the delay to each ear in seconds and how much each ear loses of the top in dB. */
  private heard(d: Dir) { const a = Math.atan2(d[0], -d[2]) - this.yaw, side = Math.sin(a), behind = Math.max(0, -Math.cos(a)) * 3.5; return [side * .9, Math.max(0, side) * .0006, Math.max(0, -side) * .0006, -behind - Math.max(0, side) * 5, -behind - Math.max(0, -side) * 5]; }
  place(d: Dir): Placed {
    const x = this.x; let P: Placed;
    if (this.rig) {
      const i = x.createGain(), m = x.createChannelMerger(this.channels); i.channelCount = 1; i.channelCountMode = 'explicit'; const g = this.speakers(d).map((v, c) => { const n = x.createGain(); n.gain.value = v; i.connect(n).connect(m, 0, c); return n; });
      P = { in: i, out: m, dir: d, busy: 0, at: (e, k = .05) => { P.dir = e; this.speakers(e).forEach((v, c) => g[c].gain.setTargetAtTime(v, x.currentTime, k)); }, sweep: path => { const t = x.currentTime; for (const [s, e] of path) this.speakers(e).forEach((v, c) => s ? g[c].gain.linearRampToValueAtTime(v, t + s) : g[c].gain.setValueAtTime(v, t)); } };
    } else {
      const pan = x.createStereoPanner(), cut = x.createChannelSplitter(2), join = x.createChannelMerger(2), ear = [0, 1].map(c => { const late = x.createDelay(.01), dark = x.createBiquadFilter(); dark.type = 'highshelf'; dark.frequency.value = 3200; cut.connect(late, c).connect(dark).connect(join, 0, c); return { late, dark }; }); pan.connect(cut);
      const all = [pan.pan, ear[0].late.delayTime, ear[1].late.delayTime, ear[0].dark.gain, ear[1].dark.gain]; this.heard(d).forEach((v, k) => { all[k].value = v; });
      P = { in: pan, out: join, dir: d, busy: 0, at: (e, k = .06) => { P.dir = e; this.heard(e).forEach((v, i) => all[i].setTargetAtTime(v, x.currentTime, k)); },
        sweep: path => { const t = x.currentTime; P.busy = t + path[path.length - 1][0]; path.forEach(([s, e], i) => { if (!i) { this.heard(e).forEach((v, k) => all[k].setValueAtTime(v, t)); return; } const [s0, e0] = path[i - 1]; for (let q = 1; q <= 8; q++) this.heard([0, 1, 2].map(c => e0[c] + (e[c] - e0[c]) * q / 8) as Dir).forEach((v, k) => all[k].linearRampToValueAtTime(v, t + s0 + (s - s0) * q / 8)); }); } };
    }
    this.placed.add(P); return P;
  }
  drop(p: Placed) { this.placed.delete(p); p.out.disconnect(); }
  /** Turn the listener's head with the camera. */
  look(d: Dir) {
    const yaw = Math.atan2(d[0], -d[2]); if (Math.abs(yaw - this.yaw) < .002) return; this.yaw = yaw; const t = this.x.currentTime; for (const p of this.placed) if (p.busy < t) p.at(p.dir);
  }
}
