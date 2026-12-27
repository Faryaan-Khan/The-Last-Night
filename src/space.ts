/**
 * Where sounds are. On headphones and two speakers every sound is filtered the way a head and two ears would hear it from its
 * direction (HRTF). When the device has five or more speakers, or a headset that offers itself as surround, each sound goes to
 * the speakers that really stand on that side instead. Directions are the page's own: x right, y up, z into the room.
 */
export type Dir = [number, number, number];
export interface Placed { in: AudioNode; out: AudioNode; at(d: Dir, k?: number): void; sweep(path: [number, Dir][]): void; dir: Dir }
const DEG = Math.PI / 180;
/** Channel order and angles of the two common layouts; the fourth channel is the subwoofer. */
const RIGS: Record<number, (number | null)[]> = { 6: [-30, 30, 0, null, -110, 110], 8: [-30, 30, 0, null, -150, 150, -90, 90] };

export class Space {
  readonly channels: number; readonly out: GainNode; private rig?: (number | null)[]; private yaw = 0; private placed = new Set<Placed>(); private sub?: GainNode; private back: GainNode;
  constructor(private x: AudioContext, dest: (n: number) => AudioNode) {
    const max = x.destination.maxChannelCount, n = this.channels = max >= 8 ? 8 : max >= 6 ? 6 : 2; this.rig = RIGS[n]; this.out = x.createGain();
    if (n > 2) { x.destination.channelCount = n; x.destination.channelCountMode = 'explicit'; x.destination.channelInterpretation = 'discrete'; this.out.channelCount = n; this.out.channelCountMode = 'explicit'; }
    this.out.connect(dest(n));
    // the room answers from the sides and from behind: a few hard early echoes off stone and lacquer, then a short dark tail
    this.back = x.createGain(); this.back.gain.value = .55; const len = Math.round(x.sampleRate * 1.5), ir = x.createBuffer(2, len, x.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let low = 0; for (let i = 0; i < len; i++) { const t = i / x.sampleRate, k = Math.exp(-t * 11); low += (Math.random() * 2 - 1 - low) * (.55 * k + .10); d[i] = low * Math.exp(-t * 4.6) * Math.min(1, t / .03) * .5; } for (const [ms, g] of [[13, .5], [21, -.38], [34, .30], [47, -.22]]) d[Math.round((ms + c * 4.3) / 1000 * x.sampleRate)] += g; }
    const hall = x.createConvolver(); hall.buffer = ir; this.back.connect(hall);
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
  place(d: Dir): Placed {
    const x = this.x; let P: Placed;
    if (this.rig) {
      const i = x.createGain(), m = x.createChannelMerger(this.channels); i.channelCount = 1; i.channelCountMode = 'explicit'; const g = this.speakers(d).map((v, c) => { const n = x.createGain(); n.gain.value = v; i.connect(n).connect(m, 0, c); return n; });
      P = { in: i, out: m, dir: d, at: (e, k = .05) => { P.dir = e; this.speakers(e).forEach((v, c) => g[c].gain.setTargetAtTime(v, x.currentTime, k)); }, sweep: path => { const t = x.currentTime; for (const [s, e] of path) this.speakers(e).forEach((v, c) => s ? g[c].gain.linearRampToValueAtTime(v, t + s) : g[c].gain.setValueAtTime(v, t)); } };
    } else {
      const n = x.createPanner(); n.panningModel = 'HRTF'; n.distanceModel = 'linear'; n.rolloffFactor = 0; const set = (e: Dir) => { if (n.positionX) { n.positionX.value = e[0]; n.positionY.value = e[1]; n.positionZ.value = e[2]; } else n.setPosition(...e); }; set(d);
      P = { in: n, out: n, dir: d, at: e => { P.dir = e; set(e); }, sweep: path => { if (!n.positionX) return; const t = x.currentTime, p = [n.positionX, n.positionY, n.positionZ]; for (const [s, e] of path) p.forEach((q, c) => s ? q.linearRampToValueAtTime(e[c], t + s) : q.setValueAtTime(e[c], t)); } };
    }
    this.placed.add(P); return P;
  }
  drop(p: Placed) { this.placed.delete(p); p.out.disconnect(); }
  /** Turn the listener's head with the camera. */
  look(d: Dir) {
    this.yaw = Math.atan2(d[0], -d[2]); if (this.rig) { for (const p of this.placed) p.at(p.dir); return; }
    const l = this.x.listener; if (l.forwardX) { l.forwardX.value = d[0]; l.forwardY.value = d[1]; l.forwardZ.value = d[2]; l.upX.value = 0; l.upY.value = 1; l.upZ.value = 0; } else l.setOrientation(d[0], d[1], d[2], 0, 1, 0);
  }
}
