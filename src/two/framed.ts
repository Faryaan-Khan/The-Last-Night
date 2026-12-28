import * as THREE from 'three';
import { mix, phone } from '../shared';
import { U } from './light';
import { picture } from './pictures';
import plan from './vault.json';
/**
 * The frames, and the file. Both are path traced straight on (tools/blender/frame.py, file.py) and laid over their own relief, so they are lit,
 * worn and shadowed like real things and still turn in the hand. The certificate itself stays a separate sheet that can be changed at any time.
 */
const NARROW = 'varying vec2 a;varying vec3 vW;', HEAD = `${NARROW}uniform vec3 uSky;uniform float uDim,uOn[9],uRoom,uShow;`, V = `${NARROW}attribute vec2 at;void main(){a=at;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
/** design measures of frame.py: opening, outer size, how much its picture shows */ const W = .420, H = .2912, OUT = [.576, .4472], S = plan.size[0] / OUT[0], VIEW = [.600, .600 / 1.2877];
/** From the opening outwards: how far, how high. */
const PROFILE = [[0, .0002], [.0022, .0030], [.0340, .0030], [.0341, .0072], [.0375, .0092], [.0430, .0082], [.0431, .0110], [.0475, .0135], [.0485, .0135], [.0560, .0150], [.0620, .0190], [.0675, .0285], [.0720, .0292], [.0770, .0260], [.0776, .0245], [.0780, .0060], [.0780, -.0040]];
function shape() {
  const v: number[] = [], at: number[] = [], ix: number[] = [], add = (x: number, y: number, h: number) => { v.push(-h * S, y * S, x * S); at.push(x / VIEW[0] + .5, y / VIEW[1] + .5); }, cs = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  for (let k = 0; k < 4; k++) { const n = v.length / 3; for (const [o, h] of PROFILE) for (const c of [cs[k], cs[(k + 1) % 4]]) add(c[0] * (W / 2 + o), c[1] * (H / 2 + o), h); for (let i = 0; i < PROFILE.length - 1; i++) { const m = n + i * 2; ix.push(m, m + 1, m + 3, m, m + 3, m + 2); } }
  const n = v.length / 3; for (const c of cs) add(c[0] * W / 2, c[1] * H / 2, .0002); ix.push(n, n + 1, n + 2, n, n + 2, n + 3); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('at', new THREE.Float32BufferAttribute(at, 2)); g.setIndex(ix); return g;
}
export class Frames {
  geometry = shape(); /** glass, just above the mount */ pane = (() => { const g = new THREE.PlaneGeometry((W + .067) * S, (H + .067) * S); g.rotateY(-Math.PI / 2); g.translate(-.0060 * S, 0, 0); return g; })(); /** the picture of the frame */ t!: THREE.Texture; seal!: ImageBitmap | HTMLImageElement; private k = 1;
  async load(base: string) { const i = new Image(); i.src = base + 'seal.webp'; const [t, , m] = await Promise.all([picture(base + (phone ? 'frame-phone.webp' : 'frame.webp'), { mip: true, sharp: 8 }), i.decode(), fetch(base + 'keep.json').then(r => r.json())]); this.t = t; this.seal = i; this.k = m.frame; return m as Record<string, number>; }
  /** @param lamp which of the nine lamps hangs over it; below zero it is held in the hand and brings its own light */
  material(art: THREE.Texture, lamp: number) {
    return new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...U, tFrame: { value: this.t }, tArt: { value: art } }, vertexShader: V, fragmentShader: `${HEAD}uniform sampler2D tFrame,tArt;void main(){vec3 c=texture2D(tFrame,a).rgb;c*=c*${this.k.toFixed(5)};vec2 q=(a-.5)*vec2(${VIEW[0].toFixed(4)},${VIEW[1].toFixed(5)}),u=q/vec2(${W},${H})+.5,e=vec2(${W / 2},${H / 2})-abs(q),w=fwidth(q);vec3 p=pow(texture2D(tArt,clamp(u,.001,.999)).rgb,vec3(1.65))*1.12;c*=mix(vec3(1.),p,clamp(min(e.x/w.x,e.y/w.y)+.5,0.,1.));
      float on=${lamp < 0 ? '1.' : `uOn[${lamp}]`};gl_FragColor=vec4(c*(on+(vec3(.52,.62,.86)*uRoom*.010+uSky*.05)*${lamp < 0 ? '0.' : '1.'})*uDim,1.);}` });
  }
}
/** measures of file.py */ const FS = .44 / .318, FV = [.346 * .78, .346], TOP = .0279;
export class File {
  mesh!: THREE.Mesh; private u = { uInk: { value: 0 } };
  async load(base: string, m: Record<string, number>) {
    const [t, ink, z] = await Promise.all([picture(base + (phone ? 'file-phone.webp' : 'file.webp'), { mip: true, sharp: 8 }), picture(base + 'file-ink.webp'), fetch(base + 'file.bin').then(r => r.arrayBuffer())]), d = new Uint8Array(z), [nx, ny] = (m as unknown as { grid: number[] }).grid, box = (m as unknown as { ink: number[] }).ink, f = (n: number) => n.toFixed(5);
    const v: number[] = [], at: number[] = [], ix: number[] = []; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const x = mix(-.1172, .1172, i / (nx - 1)), y = mix(-.1582, .1582, j / (ny - 1)), h = TOP - .0010 + d[j * nx + i] / 255 * .009; v.push(-.0190 - (h - TOP) * FS - .0014, y * FS + .22, x * FS); at.push(x / FV[0] + .5, y / FV[1] + .5); if (i && j) { const a = j * nx + i; ix.push(a - nx - 1, a - 1, a, a - nx - 1, a, a - nx); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('at', new THREE.Float32BufferAttribute(at, 2)); g.setIndex(ix);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...U, ...this.u, t: { value: t }, tInk: { value: ink } }, vertexShader: V, fragmentShader: `${HEAD}uniform float uInk;uniform sampler2D t,tInk;void main(){vec3 c=texture2D(t,a).rgb;vec2 q=(a-vec2(${f(box[0])},${f(box[1])}))/vec2(${f(box[2])},${f(box[3])});if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.){float k=smoothstep(uInk*1.1-.06,uInk*1.1,q.x+q.y*.06);c=mix(c,texture2D(tInk,q).rgb,k);}c*=c*${f(m.file)};
      gl_FragColor=vec4(c*(uOn[8]*.54+vec3(.52,.62,.86)*uRoom*.010+uSky*.05)*uDim,1.);}` }));
  }
  /** @param k how much of the first entry has been written, 0 to 1 */ ink(k: number) { this.u.uInk.value = k; }
}
/** The last picture: the file on his desk under the lamp. A still photograph of it, one for wide windows and one for tall ones. */
export class Desk {
  scene = new THREE.Scene(); camera = new THREE.Camera(); private u = { t: { value: null as THREE.Texture | null }, uK: { value: 0 }, uSize: { value: new THREE.Vector2(1, 1) }, uFit: { value: new THREE.Vector2(1, 1) }, uS: { value: 1 } }; private kept: Partial<Record<'desk' | 'tall', THREE.Texture>> = {}; private base = ''; private m: Record<string, number> = {};
  constructor() { const o = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, uniforms: this.u, vertexShader: 'uniform vec2 uFit;varying vec2 u;void main(){u=position.xy*uFit*.5+.5;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 u;uniform sampler2D t;uniform float uK,uS;void main(){vec3 c=texture2D(t,u).rgb;gl_FragColor=vec4(c*c*uS*uK,1.);}' })); o.frustumCulled = false; this.scene.add(o); }
  /** the picture itself is sent for on the way, see want */ load(base: string, m: Record<string, number>) { this.base = base; this.m = m; }
  private busy = ''; async want(n: 'desk' | 'tall' = innerWidth < innerHeight ? 'tall' : 'desk') { if (this.busy === n) return; if (this.kept[n]) return this.kept[n]!; this.busy = n; const t = await picture(this.base + n + (n === 'desk' && phone ? '-phone' : '') + '.webp', { mip: false }); this.kept[n] = t; this.busy = ''; return t; }
  pose(light: number, asp: number) {
    const n = asp < 1 ? 'tall' : 'desk', have = this.kept[n] ? n : n === 'tall' ? 'desk' : 'tall', t = this.kept[have]; if (!this.kept[n] && this.busy !== n) void this.want(n).catch(() => { this.busy = ''; }); if (!t) return; const a = have === 'tall' ? 1170 / 1800 : 16 / 9; this.u.t.value = t; this.u.uS.value = this.m[have]; this.u.uK.value = light; this.u.uFit.value.set(asp > a ? 1 : asp / a, asp > a ? a / asp : 1);
  }
}
