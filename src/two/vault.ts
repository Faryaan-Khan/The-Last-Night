import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { mix } from '../shared';
import keep from '../keepsakes.json';
import { Door } from './door';
import { Desk, File, Frames } from './framed';
import { U, surface } from './light';
import { certificate, fonts, press, type Keepsake } from './paper';
import { picture, turn } from './pictures';
import plan from './vault.json';
/** The vault behind the painting: door, number wheels, bolts, the lit cabinet, and everything he keeps in it. */
export type Kind = 'certificates' | 'trophies' | 'medals';
export const LISTS = keep as Record<Kind, Keepsake[]>;
export type Piece = { kind: Kind; i: number; group: THREE.Group; home: THREE.Matrix4; height: number };
const CODE = [2, 0, 0, 4], [, FH] = plan.size;
/** Only what the glass gives back: the city, the lamp above, a faint film of the room. */
const glass = (show: THREE.IUniform) => new THREE.ShaderMaterial({ uniforms: { ...U, uShown: show, uGlare: { value: 9 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: surface('dark', 'free').vertexShader,
  fragmentShader: surface('dark', 'free').fragmentShader.replace(/void main\(\)\{[\s\S]*$/, '') + `uniform float uShown,uGlare;void main(){vec3 I=normalize(vW-cameraPosition),N=normalize(vN);if(dot(N,I)>0.)N=-N;N=normalize(N+vec3(0.,vn(vQ.zy*3.)-.5,vn(vQ.zy*3.+9.)-.5)*.004);vec3 R=reflect(I,N);float fr=.045+.95*pow(1.-clamp(-dot(I,N),0.,1.),5.);vec3 o=town(vW,R,1.2)*uCity*fr*uGlare;
    for(int i=0;i<9;i++){vec3 v=normalize(uLamp[i]-vW);o+=vec3(1.,.70,.40)*uOn[i]*pow(max(0.,dot(R,v)),900.)*.5;}o+=mirror(R,.93)*fr*.8*(1.-uShown);vec2 q=vQ.zy;o+=vec3(.75,.85,1.)*uShown*.011*smoothstep(.03,.0,abs(q.x+q.y*.45+.05)-.035);gl_FragColor=vec4(o*uDim,1.);}` });

const SHOWN = { uShow: { value: 1 } };

export class Vault {
  group = new THREE.Group(); inner = new THREE.Group(); pieces: Piece[] = []; file = new THREE.Group(); door = new Door(); frames = new Frames(); front = new File(); desk = new Desk(); drawer!: THREE.Object3D;
  private nodes: Record<string, THREE.Object3D> = {};
  async load(base: string) {
    const get = (n: string) => picture(base + n, { flip: false, mip: true }), [glb, a, b, c, d, meta] = await Promise.all([fetch(base + 'vault.glb').then(r => r.arrayBuffer()).then(async b => { await turn(); return new GLTFLoader().parseAsync(b, ''); }), get('lamps-1.webp'), get('lamps-2.webp'), get('lamps-3.webp'), get('lamps-4.webp'), fetch(base + 'lamps.json').then(r => r.json()), fonts().then(turn).then(() => this.door.load(base, this.numerals())), this.frames.load(base).then(m => Promise.all([this.front.load(base, m), this.desk.load(base, m)]))]); press.seal = this.frames.seal; await turn();
    U.tL0.value = a; U.tL1.value = b; U.tL2.value = c; U.tL3.value = d; U.uScale.value = meta.scale;
    for (const o of [...glb.scene.children]) this.nodes[o.name] = o;
    const dress = (n: string, lit: 'in' | 'free') => { this.nodes[n].traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) { m.userData.surface = (m.material as THREE.Material).name; m.material = surface(m.userData.surface, lit); } }); return this.nodes[n]; };
    this.inner.add(dress('in', 'in'), dress('glow', 'free')); this.drawer = dress('drawer', 'in'); this.inner.add(this.drawer); this.group.add(this.inner, this.door.group, dress('jamb', 'free'));
    for (const n of ['cup', 'urn', 'medal', 'stand', 'file']) dress(n, 'free');
    for (const [i, p] of plan.frames.entries()) if (LISTS.certificates[i]) { await turn(); this.put('certificates', i, this.framed(i, 1024), p, 1, FH); } await turn();
    const cups = [...plan.cups, ...plan.urns]; cups.forEach((p, i) => LISTS.trophies[i] && this.put('trophies', i, this.trophy(i), p, p[3], i ? .253 : .29));
    plan.medals.forEach((p, i) => { const s = this.nodes.stand.clone(); s.position.set(p[0], p[1], p[2]); s.scale.setScalar(p[3]); this.inner.add(s); if (LISTS.medals[i]) this.put('medals', i, this.nodes.medal.clone() as THREE.Group, p, p[3], .2); });
    this.file.add(this.nodes.file.clone(), this.front.mesh); this.file.position.set(plan.file[0], plan.file[1], plan.file[2]); this.group.add(this.file);
  }
  /** Ten engraved numerals to go round the wheels, one above the other. */
  private numerals() {
    const c = document.createElement('canvas'); c.width = 356; c.height = 2560; const x = c.getContext('2d')!; x.fillStyle = '#000'; x.fillRect(0, 0, 356, 2560); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.font = `700 211px 'Old Standard TT',serif`; for (let i = 0; i < 10; i++) { const m = x.measureText(String(i)); x.fillText(String(i), 178, i * 256 + 128 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2); x.globalAlpha = .75; x.fillRect(36, i * 256 - 2, 284, 4); x.globalAlpha = 1; } x.globalAlpha = .75; x.fillRect(36, 2558, 284, 2);
    const t = new THREE.CanvasTexture(c); t.anisotropy = 8; t.wrapT = THREE.RepeatWrapping; return t;
  }
  /** The same surfaces, lit by a reading light that comes with them: for the piece held close. */
  private near = new Map<string, THREE.Material>(); private close(name: string) { let m = this.near.get(name); if (!m) this.near.set(name, m = surface(name, 'free', SHOWN)); return m; }
  framed(i: number, size: number, held = false) {
    const g = new THREE.Group(), { t } = certificate(LISTS.certificates[i], size), a = this.frames.material(t, held ? -1 : i), b = glass({ value: held ? 1 : 0 }); g.add(new THREE.Mesh(this.frames.geometry, a), new THREE.Mesh(this.frames.pane, b)); g.userData.free = () => { t.dispose(); a.dispose(); b.dispose(); }; return g;
  }
  trophy(i: number) { return (i ? this.nodes.urn : this.nodes.cup).clone() as THREE.Group; }
  /** A second copy for looking at closely, its middle at the origin. */
  copy(kind: Kind, i: number) {
    if (kind === 'certificates') return this.framed(i, 2048, true); const o = kind === 'trophies' ? this.trophy(i) : this.nodes.medal.clone(), g = new THREE.Group(); g.add(o); o.traverse(q => { const m = q as THREE.Mesh; if (m.isMesh) m.material = this.close(m.userData.surface); });
    if (kind === 'trophies') o.position.y = -(i ? .127 : .145); else { o.rotation.z = -.279; o.position.set(-.034, -.128, 0); } return g;
  }
  private put(kind: Kind, i: number, g: THREE.Object3D, p: number[], k: number, height: number) { const h = new THREE.Group(); h.add(g); h.position.set(p[0], p[1], p[2]); h.scale.setScalar(k); this.inner.add(h); h.updateMatrixWorld(true); this.pieces.push({ kind, i, group: h, home: h.matrixWorld.clone(), height }); }
  /**
   * @param turn four numbers 0 to 1, how far each wheel has come; @param bolt the same for the bolts; @param part how far the leaves stand open; @param away metres from the camera to the door
   */
  pose(turn: number[], bolt: number[], part: number, drawer: number, away = 2) {
    this.door.pose(turn.map((k, i) => mix([7, 4, 16, 13][i], CODE[i] + (i % 2 ? 0 : 10), k)), bolt, part, away); this.door.group.visible = true; this.inner.visible = part > 0; this.file.visible = part > 0; this.drawer.position.x = -.30 * drawer + .07 * Math.max(0, 1 - part * 3);
  }
}
