import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clamp, mix, ss } from '../shared';
import keep from '../keepsakes.json';
import { U, surface } from './light';
import { FileFront, certificate, type Keepsake } from './paper';
import plan from './vault.json';
/** The vault behind the painting: door, number wheels, bolts, the lit cabinet, and everything he keeps in it. */
export type Kind = 'certificates' | 'trophies' | 'medals';
export const LISTS = keep as Record<Kind, Keepsake[]>;
export type Piece = { kind: Kind; i: number; group: THREE.Group; home: THREE.Matrix4; height: number };
const CODE = [1, 1, 5, 9], [FW, FH] = plan.size, V3 = THREE.Vector3;

/** A walnut frame with a thin gold lip, a cream mount, the sheet and its glass. Built facing -x like the wall it hangs on. */
function frameShape() {
  const prof = [[0, .004], [.0035, .0075], [.006, .0075], [.008, .006], [.016, .010], [.026, .0165], [.030, .0165], [.033, .012], [.0335, 0]], W = FW / 2 - .0335, H = FH / 2 - .0335, make = (from: number, to: number) => {
    const v: number[] = [], ix: number[] = [], cs = [[-1, -1], [1, -1], [1, 1], [-1, 1]]; for (let k = 0; k < 4; k++) { const A = cs[k], B = cs[(k + 1) % 4]; for (let i = from; i < to; i++) { const n = v.length / 3; for (const [c, q] of [[A, i], [B, i], [B, i + 1], [A, i + 1]] as [number[], number][]) v.push(-prof[q][1], c[1] * (H + prof[q][0]), c[0] * (W + prof[q][0])); ix.push(n, n + 1, n + 2, n, n + 2, n + 3); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(v.length / 3 * 2).fill(0), 2)); g.setIndex(ix); g.computeVertexNormals(); const n = g.attributes.normal, p = g.attributes.position; let out = 0; for (let i = 0; i < n.count; i++) out += -n.getX(i); if (out < 0) { for (let i = 0; i < ix.length; i += 3) [ix[i + 1], ix[i + 2]] = [ix[i + 2], ix[i + 1]]; g.setIndex(ix); g.computeVertexNormals(); } void p; return g; };
  const flat = (w: number, h: number, x: number) => { const g = new THREE.PlaneGeometry(w, h); g.rotateY(-Math.PI / 2); g.translate(x, 0, 0); return g; };
  return { lip: make(0, 3), wood: make(3, prof.length - 1), mount: flat(W * 2 + .004, H * 2 + .004, -.0022), sheet: flat((H * 2 - .052) / .728, H * 2 - .052, -.0026), glass: flat(W * 2 + .002, H * 2 + .002, -.0046) };
}
const SHEET = 'c=texture2D(tArt,vL).rgb;c=pow(c,vec3(2.2))*.80;s=0.;F=vec3(0.);';
const MOUNT = `c=vec3(.50,.46,.37)*(.94+.10*vn(q.zy*700.));{vec2 h=vec2(${((FH - .067 - .052) / .728 / 2).toFixed(4)},${((FH - .067 - .052) / 2).toFixed(4)}),d=abs(q.zy)-h;float e=max(d.x,d.y);c*=mix(.55,1.,smoothstep(.0,.0022,e));c+=.30*smoothstep(.0008,.0,abs(e-.0034));}`;
/** Only what the glass gives back: the city, the lamp above, a faint film of the room. */
const glass = (show: THREE.IUniform) => new THREE.ShaderMaterial({ uniforms: { ...U, uShown: show, uGlare: { value: 9 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: surface('dark', 'free').vertexShader,
  fragmentShader: surface('dark', 'free').fragmentShader.replace(/void main\(\)\{[\s\S]*$/, '') + `uniform float uShown,uGlare;void main(){vec3 I=normalize(vW-cameraPosition),N=normalize(vN);if(dot(N,I)>0.)N=-N;N=normalize(N+vec3(0.,vn(vQ.zy*3.)-.5,vn(vQ.zy*3.+9.)-.5)*.004);vec3 R=reflect(I,N);float fr=.045+.95*pow(1.-clamp(-dot(I,N),0.,1.),5.);vec3 o=town(vW,R,1.2)*uCity*fr*uGlare;
    for(int i=0;i<9;i++){vec3 v=normalize(uLamp[i]-vW);o+=vec3(1.,.70,.40)*uOn[i]*pow(max(0.,dot(R,v)),900.)*.5;}o+=mirror(R,.93)*fr*.8*(1.-uShown);vec2 q=vQ.zy;o+=vec3(.75,.85,1.)*uShown*.011*smoothstep(.03,.0,abs(q.x+q.y*.45+.05)-.035);gl_FragColor=vec4(o*uDim,1.);}` });

const SHOWN = { uShow: { value: 1 } };

export class Vault {
  group = new THREE.Group(); inner = new THREE.Group(); pieces: Piece[] = []; file = new THREE.Group(); front!: FileFront; drawer!: THREE.Object3D;
  private leaves: THREE.Object3D[] = []; private wheels: THREE.Mesh[] = []; private bolts: THREE.Object3D[] = []; private nodes: Record<string, THREE.Object3D> = {}; private shape!: ReturnType<typeof frameShape>; private wood = surface('walnut', 'free'); private lip = surface('gold', 'free'); private mount = surface('dark', 'free', {}, MOUNT); private none = { value: 0 };
  async load(base: string) {
    const L = new THREE.TextureLoader(), get = (n: string) => L.loadAsync(base + n).then(t => { t.colorSpace = THREE.NoColorSpace; t.flipY = false; return t; }), [glb, a, b, c, d, meta] = await Promise.all([new GLTFLoader().loadAsync(base + 'vault.glb'), get('lamps-1.webp'), get('lamps-2.webp'), get('lamps-3.webp'), get('lamps-4.webp'), fetch(base + 'lamps.json').then(r => r.json())]);
    U.tL0.value = a; U.tL1.value = b; U.tL2.value = c; U.tL3.value = d; U.uScale.value = meta.scale; this.shape = frameShape();
    for (const o of [...glb.scene.children]) this.nodes[o.name] = o;
    const dress = (n: string, lit: 'in' | 'door' | 'free') => { this.nodes[n].traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) { m.userData.surface = (m.material as THREE.Material).name; m.material = surface(m.userData.surface, lit); } }); return this.nodes[n]; };
    this.inner.add(dress('in', 'in'), dress('glow', 'free')); this.drawer = dress('drawer', 'in'); this.inner.add(this.drawer); this.leaves = [dress('leafL', 'door'), dress('leafR', 'door')]; this.group.add(this.inner, ...this.leaves, dress('jamb', 'free'));
    for (const n of ['bolt', 'wheel', 'cup', 'urn', 'medal', 'stand', 'file']) dress(n, 'free'); this.numerals();
    plan.bolts.forEach(y => { const o = this.nodes.bolt.clone(); o.position.set(plan.boltX, y, 4.75); this.group.add(o); this.bolts.push(o); });
    plan.frames.forEach((p, i) => LISTS.certificates[i] && this.put('certificates', i, this.framed(i, 1024), p, 1, FH));
    const cups = [...plan.cups, ...plan.urns]; cups.forEach((p, i) => LISTS.trophies[i] && this.put('trophies', i, this.trophy(i), p, p[3], i ? .253 : .29));
    plan.medals.forEach((p, i) => { const s = this.nodes.stand.clone(); s.position.set(p[0], p[1], p[2]); s.scale.setScalar(p[3]); this.inner.add(s); if (LISTS.medals[i]) this.put('medals', i, this.nodes.medal.clone() as THREE.Group, p, p[3], .2); });
    this.front = new FileFront(); const f = this.nodes.file.clone(), g = new THREE.PlaneGeometry(.312, .429); g.rotateY(-Math.PI / 2); g.translate(-.0192, .22, .002); this.file.add(f, new THREE.Mesh(g, surface('cover', 'free', { tArt: { value: this.front.t } }, 'vec4 p=texture2D(tArt,vL);c=mix(c,pow(p.rgb/max(p.a,.001),vec3(2.2))*.82,p.a);s*=1.-p.a;F*=1.-p.a;N=normalize(mix(N,normalize(vN),p.a*.92));')));
    const clip = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, -.052], [0, .004], [.004, .010], [.009, .010], [.013, .004], [.013, -.040], [.010, -.045], [.006, -.045], [.003, -.040], [.003, -.002]].map(p => new V3(0, p[1], p[0]))), 70, .0011, 8), surface('silver', 'free')); clip.position.set(-.0205, .322, .062); clip.rotation.x = -.05; this.file.add(clip); this.file.position.set(plan.file[0], plan.file[1], plan.file[2]); this.group.add(this.file);
  }
  /** Ten engraved numerals round each wheel: a band laid just over the metal. */
  private numerals() {
    const c = document.createElement('canvas'); c.width = 376; c.height = 2560; const x = c.getContext('2d')!; x.fillStyle = '#000'; x.fillRect(0, 0, 376, 2560); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `700 214px 'Old Standard TT',serif`; for (let i = 0; i < 10; i++) { x.fillText(String(i), 188, i * 256 + 142); x.fillRect(24, i * 256 + 254, 328, 3); }
    const t = new THREE.CanvasTexture(c); t.anisotropy = 8; t.wrapT = THREE.RepeatWrapping; const band = new THREE.CylinderGeometry(.0957, .0957, .088, 160, 1, true); band.rotateX(Math.PI / 2);
    const m = surface('brass', 'free', { tArt: { value: t } }, 'vec2 k=vec2(q.z/.088+.5,fract(atan(q.y,-q.x)/6.28318));vec2 e=vec2(0.,1./2560.);float i=texture2D(tArt,k).r,up=texture2D(tArt,k+e*2.).r;F*=mix(1.,.055,i);c*=1.-i;H+=vec3(1.,.75,.45)*max(0.,up-i)*.10*uPic;s=mix(s,.3,i);');
    plan.wheels.forEach(z => { const g = new THREE.Group(), w = this.nodes.wheel.clone(); g.add(w, new THREE.Mesh(band, m)); g.position.set(plan.wheelAt[0], plan.wheelAt[1], z); this.group.add(g); this.wheels.push(g as unknown as THREE.Mesh); });
  }
  /** The same surfaces, lit by a reading light that comes with them: for the piece held close. */
  private near = new Map<string, THREE.Material>(); private close(name: string) { let m = this.near.get(name); if (!m) this.near.set(name, m = name === 'mount' ? surface('dark', 'free', SHOWN, MOUNT) : surface(name, 'free', SHOWN)); return m; }
  framed(i: number, size: number, held = false) {
    const g = new THREE.Group(), s = this.shape, { t } = certificate(LISTS.certificates[i], size), x = held ? SHOWN : {}; g.add(new THREE.Mesh(s.lip, held ? this.close('gold') : this.lip), new THREE.Mesh(s.wood, held ? this.close('walnut') : this.wood), new THREE.Mesh(s.mount, held ? this.close('mount') : this.mount));
    const a = surface('dark', 'free', { tArt: { value: t }, ...x }, SHEET), b = glass({ value: held ? 1 : 0 }); g.add(new THREE.Mesh(s.sheet, a), new THREE.Mesh(s.glass, b)); g.userData.free = () => { t.dispose(); a.dispose(); b.dispose(); }; return g;
  }
  /** The file on his desk, under the lamp, for the last picture. Its own small scene, x to the right, z towards the visitor. */
  desk(pool: THREE.IUniform) {
    const s = new THREE.Scene(), x = { uPool: pool }, f = this.file.clone(true), had = new Map<THREE.Material, THREE.Material>(); s.background = new THREE.Color(0); f.position.set(-.004, .0186, .20); f.rotation.set(0, Math.PI / 2 + .10, -Math.PI / 2, 'YXZ');
    f.traverse(o => { const m = o as THREE.Mesh; if (!m.isMesh) return; const a = m.material as THREE.ShaderMaterial; let b = had.get(a); if (!b) { b = a.clone(); const u = (b as THREE.ShaderMaterial).uniforms; for (const k in a.uniforms) u[k] = a.uniforms[k]; u.uPool = pool; had.set(a, b); } m.material = b; });
    const g = new THREE.PlaneGeometry(3, 2); g.rotateX(-Math.PI / 2); s.add(f, new THREE.Mesh(g, surface('walnut', 'free', x, 'c*=.62*vec3(.92,1.,1.06)*(.72+.56*vn(vec2(q.x*1500.,q.z*40.)));s*=.85;float ao=smoothstep(.0,.045,length(max(abs(vW.xz-vec2(.0,-.02))-vec2(.155,.215),0.)));c*=mix(.30,1.,ao);'))); return s;
  }
  trophy(i: number) { return (i ? this.nodes.urn : this.nodes.cup).clone() as THREE.Group; }
  /** A second copy for looking at closely, its middle at the origin. */
  copy(kind: Kind, i: number) {
    if (kind === 'certificates') return this.framed(i, 2048, true); const o = kind === 'trophies' ? this.trophy(i) : this.nodes.medal.clone(), g = new THREE.Group(); g.add(o); o.traverse(q => { const m = q as THREE.Mesh; if (m.isMesh) m.material = this.close(m.userData.surface); });
    if (kind === 'trophies') o.position.y = -(i ? .127 : .145); else { o.rotation.z = -.279; o.position.set(-.034, -.128, 0); } return g;
  }
  private put(kind: Kind, i: number, g: THREE.Object3D, p: number[], k: number, height: number) { const h = new THREE.Group(); h.add(g); h.position.set(p[0], p[1], p[2]); h.scale.setScalar(k); this.inner.add(h); h.updateMatrixWorld(true); this.pieces.push({ kind, i, group: h, home: h.matrixWorld.clone(), height }); }
  /**
   * @param turn four numbers 0 to 1, how far each wheel has come; @param bolt the same for the bolts; @param part how far the leaves stand apart
   */
  pose(turn: number[], bolt: number[], part: number, drawer: number) {
    this.wheels.forEach((w, i) => { const start = [7, 4, 11, 13][i], end = CODE[i] + (i % 2 ? 0 : 10); w.rotation.z = this.angle(mix(start, end, turn[i])); w.visible = part < .001; }); void clamp;
    this.bolts.forEach((b, i) => { const s = i % 2 ? 1 : -1; b.position.z = 4.75 + s * .30 * ss(0, 1, bolt[i]); b.visible = part < .001 || Math.abs(b.position.z - 4.75) < 1; b.position.z += part * 1.46 * s; b.visible = Math.abs(b.position.z - 4.75) < 1.18; });
    this.leaves.forEach((l, i) => { l.position.z = (i ? 1 : -1) * 1.46 * part; l.visible = part < .999; }); if (part > 0) this.wheels.forEach((w, i) => { w.visible = part < .999; w.position.z = plan.wheels[i] + (i < 2 ? -1 : 1) * 1.46 * part; w.visible = Math.abs(w.position.z - 4.75) < 1.38; }); else this.wheels.forEach((w, i) => { w.position.z = plan.wheels[i]; });
    this.inner.visible = part > 0; this.file.visible = part > 0; this.drawer.position.x = -.30 * drawer; void this.none;
  }
  private angle(n: number) { return -(n + .55) / 10 * Math.PI * 2; }
}
