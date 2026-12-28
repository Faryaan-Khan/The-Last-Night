import * as THREE from 'three';
import type { City } from '../city';
import type { Fireworks } from '../fireworks';
import type { Hero } from '../hero';
import type { Still } from '../still';
import { HASH, calm, clamp, mix, phone, ss, still } from '../shared';
import { Casket } from './casket';
import { ASPECT, HORIZON, Isle, TALL } from './isle';
import { Morne } from './morne';
import { U, surface } from './light';
import { fonts } from './paper';
import { picture, turn, uploader } from './pictures';
import type { Score2 } from './score2';
import { Vault } from './vault';
import { Viewer } from './viewer';
/**
 * Scene 2, the painting. It starts on the last picture of scene 1 and ends where the night begins again.
 * The scroll runs on: q is the way through this scene, in the same measure as scene 1 (one is the whole length of that scene).
 */
export const LENGTH = 2.5;
/** When things happen. Everything, sound included, reads from here. */
export const AT = { swap: .17, /** highest above the reef */ above: .40, /** back in paint */ dive: .53, tilt: .34, down: .56, bang: .72, lid: .86, watch: .97, leave: 1.08, worn: 1.17, open: 1.25, opened: 1.42, wheels: [1.46, 1.50, 1.54, 1.58], bolts: [1.625, 1.643, 1.661, 1.679], part: 1.70, parted: 1.80, lamps: 1.79, browse: 1.93, file: 2.05, ink: 2.12, mirror: 2.23, out: 2.33, again: 2.285, tip: 2.35, black: 2.44, lamp: 2.465 };
export type Stage = {
  R: THREE.WebGLRenderer; scene: THREE.Scene; cam: THREE.PerspectiveCamera; look: THREE.Vector3; dir: THREE.Vector3; ptr: { x: number; y: number }; sky: THREE.Vector3; city: City; shells: Fireworks; hero: Hero; still3: Still; floor: THREE.Mesh; panes: THREE.Object3D[];
  canvas: THREE.Mesh; paint: THREE.Texture; /** cut the wall open behind the painting, or close it */ open(on: boolean): void; holed(): THREE.Mesh[]; pass: { scene: THREE.Scene; camera: THREE.Camera }; bar(): number;
  shot(s: number, t: number): void; town(s: number, t: number, dt: number, rate: number): void; indoors(s: number, t: number): void; outside(cam: THREE.PerspectiveCamera, dir: THREE.Vector3): void; mirrorWalls(): void; mirrorFloor(): void; quiet(run: () => void): void; develop(t: number, fade: number): void;
};
type View = [x: number, y: number, z: number, lx: number, ly: number, lz: number, tan: number];
/** A smooth way through the stops that never swings past one: where the camera rests, it really rests. */
function along(keys: [number, View][], q: number): View {
  let i = 0; while (i < keys.length - 2 && q > keys[i + 1][0]) i++; const [a, A] = keys[i], [b, B] = keys[i + 1], t = clamp((q - a) / (b - a)), t2 = t * t, t3 = t2 * t;
  return A.map((_, k) => { const at = (j: number) => keys[j][1][k], d = (j: number) => (at(j + 1) - at(j)) / (keys[j + 1][0] - keys[j][0]), m = (j: number) => { if (j <= 0 || j >= keys.length - 1) return 0; const u = d(j - 1), v = d(j); return u * v <= 0 ? 0 : 2 * u * v / (u + v); }; return (2 * t3 - 3 * t2 + 1) * A[k] + (t3 - 2 * t2 + t) * m(i) * (b - a) + (-2 * t3 + 3 * t2) * B[k] + (t3 - t2) * m(i + 1) * (b - a); }) as View;
}
const HINGE = [7.815, 3.105] as const, OPEN = 101 * Math.PI / 180, V3 = THREE.Vector3;
/** Raw linen on its stretcher, the way the back of every painting looks. */
const LINEN = 'float a=sin(q.z*3400.)*.5+.5,b=sin(q.y*3400.)*.5+.5,w=mix(.5,a*.5+b*.5,near),st=vn(q.zy*3.)*.6+vn(q.zy*11.)*.4;c=mix(vec3(.17,.125,.075),vec3(.33,.26,.17),w*.6+.4*vn(q.zy*vec2(60.,340.)))*(.55+.6*st);s=0.;F=vec3(0.);';

/** The same moulding as scene 1's frame, turned finely enough to be looked at from arm's length. */
function moulding() {
  const p = [[0, .010], [.012, .034], [.030, .040], [.045, .028], [.075, .030], [.110, .062], [.135, .088], [.158, .092], [.176, .080], [.186, .050], [.190, 0]].map(q => new V3(q[0], q[1], 0)), c = new THREE.CatmullRomCurve3(p, false, 'centripetal').getPoints(56), v: number[] = [], n: number[] = [], uv: number[] = [], ix: number[] = [], cs = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  for (let k = 0; k < 4; k++) { const A = cs[k], B = cs[(k + 1) % 4], o = [[0, -1], [1, 0], [0, 1], [-1, 0]][k], from = v.length / 3; c.forEach((q, i) => { const a = c[Math.max(0, i - 1)], b = c[Math.min(c.length - 1, i + 1)], dx = b.x - a.x, dz = b.y - a.y, l = Math.hypot(dx, dz); [A, B].forEach((e, j) => { v.push(e[0] * (1.44 + q.x), e[1] * (.94 + q.x), q.y); n.push(-dz / l * o[0], -dz / l * o[1], dx / l); uv.push(j * (k % 2 ? 1.9 : 2.9), q.x); }); }); for (let i = 0; i < c.length - 1; i++) { const m = from + i * 2; ix.push(m, m + 2, m + 1, m + 1, m + 2, m + 3); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); return g;
}

export class Scene2 {
  ready = false; private sent = false; isle = new Isle(); morne = new Morne(); vault = new Vault(); casket = new Casket(); viewer!: Viewer; /** how far each part has come, for the sound */ q = 0;
  private door = new THREE.Group(); private back = new THREE.Group(); private group = new THREE.Group(); private fly = new THREE.PerspectiveCamera(); private burst = -9; private t = 0; private was = 0; private keys: [number, View][] = []; private asp = 0; private ghost = new THREE.PerspectiveCamera(); private toured = false; private cubes: THREE.CubeCamera[] = [];
 
  private score?: Score2; hear(s: Score2) { this.score = s; }
  constructor(private S: Stage) {
    for (const c of [0, 1]) { const rt = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), cc = new THREE.CubeCamera(.03, 40, rt); cc.position.set(...(c ? [7.35, 2.05, 4.75] : [8.16, 2.10, 4.75]) as [number, number, number]); this.cubes.push(cc); }
    this.frame3.rotation.y = -Math.PI / 2; this.frame3.position.set(7.815, 2.05, 4.75); S.scene.add(this.frame3);
    // pulling at the frame sideways opens it, as well as scrolling
    let x = 0, on = false; const view = S.R.domElement; view.addEventListener('pointerdown', e => { on = this.q > AT.worn - .03 && this.q < AT.opened; x = e.clientX; }); addEventListener('pointerup', () => { on = false; }); addEventListener('pointercancel', () => { on = false; });
    view.addEventListener('pointermove', e => { if (on && this.q < AT.opened) { scrollBy(0, Math.max(0, x - e.clientX) * 2.2); x = Math.min(x, e.clientX); } if (!on) view.classList.toggle('pull', this.q > AT.worn - .03 && this.q < AT.opened - .05); });
  }

  /** Hang the frame in scene 1 and take, once, what its gold mirrors of the room. */
  dress() { this.capture(1); }
  async load(base: string) {
    uploader(this.S.R); const get = (n: string, plain = true) => picture(base + n, plain ? {} : { mip: true, sharp: 8 }), z = phone ? '-phone.webp' : '.webp', { S } = this;
    const [mask, fall, flow, sea, seab, air, airb, cut, ground, land] = await Promise.all([get('alive.webp'), get('fall' + z, false), get('flow.webp'), get('sea' + z, false), get('seab.webp'), get('air' + z, false), get('airb.webp'), get('cut.webp'), fetch(base + 'morne.json').then(r => r.json()), fetch(base + 'morne.bin').then(r => r.arrayBuffer()), fonts(), this.vault.load(base), this.casket.load(base)]); const u = this.isle.u; u.t.value = S.paint; u.tMask.value = mask; u.tFall.value = fall; u.tFlow.value = flow; u.tReal.value = sea; this.morne.build(ground, land, { sea, seab, air, airb, cut }); this.morne.scene.add(this.isle.over);
    // the painting becomes a door: canvas, gilt frame, and the back that was turned to the wall
    this.door.position.set(HINGE[0], 0, HINGE[1]); this.buildBack(); this.door.add(this.back); this.group.add(this.door, this.vault.group, this.casket.group); this.group.visible = false; S.scene.add(this.group);
    this.viewer = new Viewer(this.vault, S.scene, S.cam); this.viewer.onSound = w => this.score?.piece(w); this.casket.onTick = k => this.score?.watch(k);
    // whatever is left to hand over: drawn sheets and numerals; then every surface, then what the vault mirrors, one small piece after another
    const { R } = S, done = new Set<unknown>(); for (const t of this.used(this.group)) { await turn(); R.initTexture(t); }
    const ready = async (o: THREE.Object3D, cam: THREE.Camera, to?: THREE.Scene) => { const parts: THREE.Mesh[] = []; o.traverse(q => { const m = q as THREE.Mesh; if (m.isMesh && !done.has(this.key(m))) { done.add(this.key(m)); parts.push(m); } }); for (const m of parts) { await turn(); const one = new THREE.Mesh(m.geometry, m.material); await R.compileAsync(one, cam, to ?? S.scene); } };
    await ready(this.group, S.cam); await ready(this.viewer.warm(), S.cam); this.viewer.cool(); await ready(this.isle.scene, this.fly, this.isle.scene); await ready(this.morne.scene, this.fly, this.morne.scene); await ready(this.vault.desk.scene, this.vault.desk.camera, this.vault.desk.scene);
    for (const h of S.holed()) { await turn(); await R.compileAsync(new THREE.Mesh(h.geometry, h.material), S.cam, S.scene); }
    U.tCity.value = S.city.target.texture; if (!still) for (let f = 0; f < 6; f++) { await turn(); S.quiet(() => { S.indoors(1, 0); this.capture(0, f); }); } this.toured = !still; this.ready = true;
  }
  /** The pictures a thing is painted with that this scene made itself. */
  private used(o: THREE.Object3D) { const all = new Set<THREE.Texture>(); o.traverse(q => { const m = (q as THREE.Mesh).material as THREE.ShaderMaterial; for (const v of Object.values(m?.uniforms || {})) if (v.value instanceof THREE.CanvasTexture) all.add(v.value); }); return all; }
  /** Two surfaces with the same program need it only once. */
  private key(m: THREE.Mesh) { const a = m.material as THREE.ShaderMaterial; return a.isShaderMaterial ? a.fragmentShader + a.vertexShader + a.side + a.transparent + a.blending : a; }
  /** The gilt frame seen from close by: beads along its lip, cracks in the gesso, and one place where hands have rubbed it through to the red clay and the wood. */
  /** how brightly the picture lamp lies on it */ gold = { value: .05 }; private gilt = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...U, k: this.gold }, vertexShader: 'varying vec2 u;varying vec3 l,W,N0;void main(){u=uv;l=position;N0=mat3(modelMatrix)*normal;vec4 p=modelMatrix*vec4(position,1.);W=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader: `varying vec2 u;varying vec3 l,W,N0;uniform float k,uDim;uniform vec3 uSky;uniform samplerCube tOut;${HASH}void main(){
      bool up=abs(l.x)*.6528>abs(l.y)+.0;up=abs(l.x)-1.44>abs(l.y)-.94;float a=up?l.y:l.x,d=u.y,px=length(fwidth(l)),near=1.-smoothstep(.0005,.0025,px);vec3 along=up?vec3(0.,1.,0.):vec3(0.,0.,1.),N=normalize(N0),I=normalize(W-cameraPosition);if(dot(N,I)>0.)N=-N;vec3 across=normalize(cross(N,along));
      float bd=fract(a*62.),band=smoothstep(.030,.034,d)*smoothstep(.046,.042,d),bx=(bd-.5)*2.,by=(d-.038)*160.;float inb=smoothstep(1.05,.85,length(vec2(bx,by)))*band;
      float lb=fract(a*26.)*2.-1.,lv=smoothstep(.080,.087,d)*smoothstep(.129,.122,d),along2=(d-.104)*50.,lobe=clamp(1.-lb*lb,0.,1.),cut=lv*lobe; // rounded lobes along the outer hollow, the way carvers finish a plain frame
      vec2 g=vec2(a,d);float n1=vn(g*vec2(95.,140.)),n2=vn(g*vec2(330.,420.)),old=vn(g*vec2(9.,22.))*.6+vn(g*vec2(31.,60.))*.4;vec2 cr=g*vec2(46.,70.)+n1*.8;float crack=smoothstep(.045,.0,abs(vn(cr)-.5))*near*.55;
      vec2 at=vec2(l.x-1.548,l.y+.15);float wr=exp(-dot(at/vec2(.075,.120),at/vec2(.075,.120)))+(n1-.5)*.16+(n2-.5)*.10+(old-.5)*.22,thin=smoothstep(.10,.62,wr),bare=smoothstep(.50,.95,wr)*.9;
      N=normalize(N+along*(bx*inb*.75+lb*lv*.62*(1.-bare*.7)+(n1-.5)*.12*(1.-bare))+across*(-by*inb*.6-along2*lv*.30+(n2-.5)*.10*(1.-bare)));vec3 R=reflect(I,N);
      float hollow=smoothstep(.095,.02,l.z)*.55+band*(1.-inb)*.7+lv*(1.-lobe)*.75*(1.-bare*.6),edge=smoothstep(.55,.9,old);vec3 F=mix(vec3(.46,.31,.13),vec3(.86,.64,.32),.30+.70*old)*(1.-.62*hollow)*(1.-.8*crack);F=mix(F,vec3(.40,.25,.14),edge*.14+thin*.60);
      float s=mix(.62+.16*n1,.80,thin);vec3 c=mix(vec3(.05,.028,.008),vec3(.16,.040,.020),max(thin,edge*.35));c=mix(c,vec3(.115,.060,.030)*(.7+.6*vn(vec2(l.x*300.,l.y*18.))),bare);F=mix(F,vec3(.07),bare);
      vec3 P=vec3(7.64,3.30,clamp(W.z,4.05,5.45))-W;float dd=dot(P,P);P/=sqrt(dd);vec3 Q=vec3(6.6,1.62,1.7)-W;float qq=dot(Q,Q);Q/=sqrt(qq);vec3 warm=vec3(1.,.72,.42);
      vec3 E=warm*(max(0.,dot(N,P))*1.7/(dd+.5)+max(0.,dot(N,Q))*1.3/(qq+1.)+.05),H=warm*(pow(max(0.,dot(R,P)),mix(14.,60.,s))*3.0/(dd+.6)+pow(max(0.,dot(R,Q)),24.)*2.2/(qq+1.));
      vec3 o=c*E+F*(textureLod(tOut,R,(1.-s)*6.5).rgb*1.3+H+E*.32)+F*uSky*.10*max(0.,-R.x*.5+.5);gl_FragColor=vec4(o*k*uDim,1.);}` });
  private frame3 = new THREE.Mesh(moulding(), this.gilt);
  private buildBack() {
    const wood = surface('walnut', 'free'), brass = surface('brass', 'free'), linen = surface('dark', 'free', { uLinen: { value: 1 } }, LINEN), add = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z - HINGE[1]); this.back.add(o); return o; }, plank = (h: number, w: number, d: number) => new THREE.BoxGeometry(d, h, w);
    for (const s of [-1, 1]) { add(plank(2.255, .150, .070), wood, .037, 2.05, 4.75 + s * 1.552); add(plank(.150, 2.955, .069), wood, .037, 2.05 + s * 1.052, 4.75); add(plank(1.94, .070, .022), wood, .086, 2.05, 4.75 + s * 1.44); add(plank(.070, 2.82, .022), wood, .086, 2.05 + s * .945, 4.75); }
    add(plank(1.83, .060, .018), wood, .084, 2.05, 4.75); add(plank(.060, 2.82, .018), wood, .083, 2.05, 4.75); const l = new THREE.PlaneGeometry(2.86, 1.87); l.rotateY(Math.PI / 2); add(l, linen, .0735, 2.05, 4.75);
    for (const y of [1.25, 2.05, 2.85]) { const g = new THREE.CylinderGeometry(.011, .011, .20, 24); add(g, brass, .062, y, HINGE[1] - .006); for (const s of [-1, 1]) add(new THREE.SphereGeometry(.014, 20, 12), brass, .062, y + s * .104, HINGE[1] - .006); add(plank(.13, .040, .003), brass, .073, y, HINGE[1] + .034); }
    // paper tape round the edge, browned with age
    const tape = surface('dark', 'free', { uTape: { value: 1 } }, 'float a=vn(q.zy*30.)*.5+vn(q.zy*130.)*.5;c=vec3(.21,.135,.07)*(.6+.6*a);s=.05;F=vec3(.0);'); for (const s of [-1, 1]) { add(plank(1.98, .052, .0012), tape, .0725, 2.05, 4.75 + s * 1.492); add(plank(.052, 2.98, .0012), tape, .0726, 2.05 + s * .992, 4.75); }
  }
  /** The stops of the camera. Views square to the wall are given as what must fit, so every shape of screen gets the whole of it. */
  private plan() {
    const { S } = this, asp = this.asp; S.ptr.x = S.ptr.y = 0; S.shot(1, 0); const c = S.cam.position, l = S.look, tan = Math.tan(S.cam.fov * Math.PI / 360), tall = clamp(1.5 - asp);
    const fit = (x: number, y: number, z: number, w: number, h: number, t = tan): View => [x - Math.max(h / 2 / t, w / 2 / (t * asp)), y, z, x, y, z, t], from: View = [4.70, 1.98, 4.80, 8, 2.05, 4.75, tan]; void c; void l; from[0] -= 2.1 * tall;
    const near = .955 * Math.min(.95 / tan, 1.45 / (tan * asp)), full: View = [7.885 - near, 2.05, 4.75, 7.885, 2.05, 4.75, tan], dial = (k: number) => Math.max(.066 * k / .43, .053 * k / .43 / asp), W: View = [7.300, 1.045, 5.55, 7.584, .708, 5.55, 0], wide = asp > 1;
    const room: View = [4.45 - .6 * tall, 2.0, 5.2, 7.95, 2.05, 4.75, Math.max(tan, .40)], plate = fit(7.95, 2.05, 4.75, .92, .56), leaves = fit(7.95, 2.05, 4.75, wide ? 2.75 : 1.62, 1.86), all = (z: number): View => fit(8.10, 2.02, z, wide ? 2.86 : 1.30, wide ? 1.86 : 1.7), file: View = fit(8.45, 2.262, 4.75, .37, .56), m: View = [7.42, 2.33, 5.06, 8.52, 2.24, wide ? 4.36 : 4.60, wide ? .36 : .66];
    this.keys = [[0, from], [AT.swap, full], [AT.bang, full], [.735, full], [.80, [mix(5.5, 5.1, tall), 1.90, 5.05, 7.9, 1.62, 5.12, tan]], [.90, [6.86, 1.30, 5.50, 7.585, .73, 5.55, mix(.30, .44, tall)]], [AT.watch, [...W.slice(0, 6), dial(1)] as View], [AT.leave, [...W.slice(0, 6), dial(.86)] as View], [AT.worn, [7.02, 1.98, 5.98, 7.74, 1.90, 6.27, mix(.33, .50, tall)]], [1.215, [7.00, 1.98, 5.99, 7.74, 1.90, 6.27, mix(.33, .50, tall)]], [1.29, room], [1.40, [room[0] + .1, 2.02, 5.1, 7.95, 2.05, 4.75, room[6]]],
      [1.462, plate], [1.60, [plate[0] + .05, ...plate.slice(1)] as View], [1.68, leaves], [1.80, leaves], ...(wide ? [[1.87, all(4.75)], [2.02, all(4.75)]] : [[1.865, all(4.02)], [1.90, all(4.02)], [2.0, all(5.48)], [2.02, all(5.48)]]) as [number, View][], [2.10, file], [2.20, file], [2.27, m], [2.35, m], [AT.black, [m[0] + .04, 2.32, 4.95, 8.45, 2.24, 4.7, m[6]]], [LENGTH, [m[0] + .04, 2.32, 4.95, 8.45, 2.24, 4.7, m[6]]]];
  }
  /** What shiny things in the room and in the vault mirror, taken once while the painting hides the room. */
  private capture(i: number, face = -1) {
    const { S } = this, g = this.group.visible, f = S.floor.visible, h = S.hero.group.visible, a = U.uOn.value.slice(), keep = [U.tIn.value, U.tOut.value]; U.tIn.value = U.tOut.value = null; S.floor.visible = S.hero.group.visible = false; this.group.visible = i === 0; this.door.visible = false; this.casket.group.visible = false; U.uDim.value = 1;
    if (!i) { U.uOn.value.fill(1); this.vault.pose([1, 1, 1, 1], [1, 1, 1, 1], 1, 0); this.vault.door.group.visible = false; } this.look6(this.cubes[i], face); [U.tIn.value, U.tOut.value] = keep; U[i ? 'tOut' : 'tIn'].value = this.cubes[i].renderTarget.texture as unknown as THREE.CubeTexture; U.uOn.value.set(a); this.group.visible = g; S.floor.visible = f; S.hero.group.visible = h; this.door.visible = this.casket.group.visible = true;
  }
  /** All six sides of a mirror cube, or one of them. */
  private look6(c: THREE.CubeCamera, face: number) { const { R, scene } = this.S; if (face < 0) { c.update(R, scene); return; } const t = c.renderTarget as THREE.WebGLCubeRenderTarget, was = R.getRenderTarget(); if (c.coordinateSystem !== R.coordinateSystem) { c.coordinateSystem = R.coordinateSystem; c.updateCoordinateSystem(); } if (!c.parent) c.updateMatrixWorld(); t.texture.generateMipmaps = face === 5; R.setRenderTarget(t, face); R.render(scene, c.children[face] as THREE.Camera); t.texture.generateMipmaps = true; R.setRenderTarget(was); }
  /** Give everything back to scene 1. */
  leave() { this.S.floor.visible = true; if (!this.ready || !this.group.visible && this.S.canvas.parent === this.S.scene && this.S.pass.scene === this.S.scene) return; const { S } = this; this.group.visible = false; S.open(false); S.pass.scene = S.scene; S.pass.camera = S.cam; S.canvas.visible = true; S.scene.add(this.frame3); this.frame3.position.set(7.815, 2.05, 4.75); for (const b of S.still3.box) b.visible = true; this.viewer.shut(true); this.was = this.q = 0; }

  /** Some moments must not be rushed past: how much of the usual speed is allowed here. */
  pace(q: number) { const slow = (a: number, b: number, k: number, e = .02) => 1 - (1 - k) * ss(a - e, a, q) * (1 - ss(b, b + e, q)); return slow(AT.swap, AT.dive - .02, .62, .04) * slow(AT.watch - .01, AT.leave - .025, .22) * slow(AT.wheels[0], AT.bolts[3], .62) * slow(1.88, AT.file, .6) * slow(AT.ink, AT.ink + .05, .5) * slow(AT.again - .01, AT.again + .04, .45) * slow(AT.black, AT.lamp + .01, .3, .01); }

  frame(q: number, t: number, dt: number) {
    const { S } = this, u = this.isle.u, asp = S.cam.aspect; if (asp !== this.asp) { this.asp = asp; const p = { x: S.ptr.x, y: S.ptr.y }; this.plan(); Object.assign(S.ptr, p); } this.q = q; this.t = t; if (q > 1.2 && !this.sent) { this.sent = true; void this.vault.desk.want().catch(() => { this.sent = false; }); }
    if (q > AT.black) { // black, then the lamp on his desk
      S.town(.02, t, dt, 0); this.was = q; this.viewer.frame(t, dt, false); const e = clamp((q - AT.lamp) / .006); U.uDim.value = 1; this.vault.desk.pose(e <= 0 ? 0 : e < 1 ? e * (.6 + .4 * Math.sin(e * 25)) : 1, asp); S.pass.scene = this.vault.desk.scene; S.pass.camera = this.vault.desk.camera; S.develop(t, 1); return;
    }
    // ---- the sky behind us: silent while we are inside the painting, one shell, then the new year again; at the end the city has gone back a minute
    const late = q > 2.2, bang = this.was < AT.bang && q >= AT.bang; if (bang && !calm) { S.shells.launch(t - 1.47, 0, 1.6); this.burst = t; } if (q < AT.bang) this.burst = -9; if (this.was < AT.again && q >= AT.again && q < AT.black && !calm) for (let i = 0; i < 3; i++) S.shells.launch(t - 1.46 + i * .42, i === 1 ? 1 : 0, 1.5 - i * .15); this.was = q;
    S.town(late ? .02 : 1, t, dt, late ? q > AT.again ? .35 : 0 : q > .40 && q < AT.bang + .06 ? 0 : q > 1.2 ? .25 : .6); S.indoors(1, t); const again = late ? ss(AT.again, AT.again + .015, q) * (1 - ss(AT.again + .03, AT.again + .08, q)) : 0;
    const since = still ? .10 : t - this.burst, flash = q >= AT.bang ? Math.exp(-Math.max(0, since) * 1.5) * (1 - ss(AT.bang + .05, AT.bang + .12, q)) : 0;
    // ---- camera
    const v = along(this.keys, q), free = 1 - ss(.02, AT.swap - .02, q) + ss(AT.bang + .02, AT.bang + .1, q) * (1 - .6 * ss(.9, .97, q) + .5 * ss(1.1, 1.3, q)), br = calm ? 0 : free, k = Math.min(1, (v[3] - v[0]) / 3.3);
    S.cam.position.set(v[0] + (Math.sin(t * .31) * .012 * br) * k + S.ptr.x * .10 * free * k * (q > .5 ? 0 : 1), v[1] + Math.sin(t * .43 + 1) * .009 * br * k - S.ptr.y * .05 * free * k, v[2] + (q > .5 ? S.ptr.x * .16 * free * k : 0)); S.look.set(v[3] + S.ptr.x * .9 * free * (q > .5 ? 0 : 1), v[4] - S.ptr.y * (q > .5 ? .10 : .45) * free * k, v[5] + (q > .5 ? S.ptr.x * .12 * free * k : 0));
    S.cam.fov = Math.atan(v[6]) * 360 / Math.PI; S.cam.lookAt(S.look); S.cam.updateProjectionMatrix(); S.cam.getWorldDirection(S.dir); S.cam.updateMatrixWorld();
    // ---- the painting, alive and then still
    const inside = q >= AT.swap && q < AT.bang; u.uT.value = calm ? 0 : t; u.uLive.value = q < AT.bang ? ss(.01, .13, q) : 0; u.uReal.value = q < AT.above ? ss(.03, .165, q) : 0; u.uDay.value = q < AT.bang ? ss(.02, .155, q) : 0; u.uK.value = q < AT.bang ? 1 : mix(.22, .85, ss(AT.bang + .03, AT.bang + .14, q)); u.uFire.value.copy(S.sky).multiplyScalar(q < AT.bang ? 0 : .10).addScaledVector(new V3(1, .78, .52), flash * .34);
    if (inside) {
      const nx = (this.keys[1][1][6] * asp) * (7.885 - this.keys[1][1][0]) / 2.9, ny = this.keys[1][1][6] * (7.885 - this.keys[1][1][0]) / 1.9, a = ss(AT.swap, AT.tilt + .06, q), b = ss(AT.tilt, AT.down + .03, q), c = ss(AT.down - .05, AT.bang, q), T = mix(.43, .60, clamp(1.4 - asp)), sway = calm ? 0 : Math.sin(t * .23) * .012;
      const w0 = nx * TALL * ASPECT, h0 = ny * TALL, h = mix(h0, T, ss(.24, .5, q)), w = mix(w0, T * asp, ss(.24, .5, q)); u.uWide.value = ss(AT.tilt - .02, AT.tilt + .10, q);
      this.isle.look([.10 * a * b + .30 * ss(.40, .66, q) + sway * b, 1 + .06 * b - .80 * c * c * (3 - 2 * c) * .98, -.18 * a - 1.50 * b - .92 * c], -.96 * b - .40 * c + S.ptr.y * -.012 * a, -S.ptr.x * .02 * a, w, h, mix((.5 - HORIZON) * TALL, 0, ss(.24, .52, q))); u.uDark.value = ss(.60, .715, q);
      // out of the painting into the place itself, up and back until the reef shows its falling sand, and down into it, where the painter takes over again
      const way = (q - AT.swap) / (AT.above - AT.swap), over = ss(AT.above + .055, AT.dive - .005, q), real = q < AT.dive; u.uOver.value = real ? over : 1; this.isle.over.visible = over > .001;
      if (real) { this.morne.live = calm ? .0001 : ss(AT.swap, AT.swap + .03, q); this.morne.look(nx / 1, ny / 1, way < 1 ? way : 1 + clamp((q - AT.above) / (AT.dive - AT.above)), asp, calm ? 0 : t, S.ptr.x, S.ptr.y); }
      S.pass.scene = real ? this.morne.scene : this.isle.scene; S.pass.camera = real ? this.morne.cam : this.fly; if (!this.toured) { this.toured = true; S.quiet(() => this.capture(0)); } S.develop(t, 1); this.viewer.frame(t, dt, false); return;
    }
    S.pass.scene = S.scene; S.pass.camera = S.cam; if (!this.toured) { this.toured = true; S.quiet(() => this.capture(0)); } this.group.visible = true;
    // ---- the painting as a door
    const swing = ss(AT.open, AT.opened, q), nudge = ss(AT.worn + .03, AT.open, q) * .02, turn = -OPEN * (1 - Math.pow(1 - swing, 1.35)) - nudge * (1 - swing), shut = turn > -.0005; this.door.rotation.y = turn; this.door.position.y = .045 * ss(0, .25, swing); this.back.visible = q > .5;
    if (this.frame3.parent !== this.door) { this.door.add(this.frame3); if (!S.canvas.userData.mine) { const m = new THREE.Mesh(S.canvas.geometry, this.isle.wall); m.rotation.y = -Math.PI / 2; m.position.set(7.885 - HINGE[0], 2.05, 4.75 - HINGE[1]); this.door.add(m); S.canvas.userData.mine = m; } } this.frame3.position.set(0, 2.05, 4.75 - HINGE[1]); this.gold.value = mix(1, .25, ss(.1, .7, swing)); S.canvas.visible = false; S.open(!shut && q >= .5);
    if (swing > 0) u.uK.value *= mix(1, .10, ss(0, .7, swing)); 
    // ---- the watch
    const lid = ss(AT.lid, AT.lid + .085, q); for (const o of S.still3.box) o.visible = q < .5; this.casket.group.visible = q >= .5 && q < 1.80; this.casket.light = 1; this.casket.frame(t, lid, q > AT.lid + .07 && q < AT.leave + .05);
    // ---- the vault
    const roll = (a: number) => { const e = clamp((q - a) / .034); return e >= 1 ? 1 : ss(0, 1, e) + Math.sin(e * Math.PI) * .018; }, on = U.uOn.value; this.vault.group.visible = !shut;
    if (!shut) {
      this.score?.wheels(AT.wheels.map(roll)); this.vault.pose(AT.wheels.map(roll), AT.bolts.map(a => ss(a, a + .022, q)), ss(AT.part, AT.parted, q), this.viewer.drawer, 7.985 - S.cam.position.x);
      const dark = ss(AT.out, AT.out + .03, q); for (let i = 0; i < 9; i++) { const a = i < 8 ? AT.lamps + i * .0165 : AT.file, e = clamp((q - a) / .010); on[i] = (e <= 0 ? 0 : e < 1 ? e * e * (.75 + .25 * Math.sin(e * 21)) : 1) * (i < 8 ? mix(1, .30, ss(AT.file, AT.file + .05, q)) : 1) * (1 - dark) * (i < 8 ? 1 : 1.7); }
      U.uRoom.value = 1; U.uPic.value = 1 - .85 * ss(1.70, 1.80, q); U.uSky.value.copy(S.sky).multiplyScalar(.5 + again); U.uCity.value = ss(2.17, 2.25, q) * (1 - ss(AT.black - .02, AT.black, q)); U.uDim.value = 1 - ss(AT.black - .025, AT.black - .003, q); this.vault.front.ink(ss(AT.ink, AT.ink + .05, q));
      const tip = clamp((q - AT.tip) / (AT.black - AT.tip)), f = this.vault.file; f.position.set(8.530, 2.069, 4.75); f.rotation.set(0, 0, 0); if (tip > 0) { f.rotation.z = tip * tip * 1.45; f.position.x -= tip * tip * .72; f.position.y -= tip * tip * tip * .10; f.position.z += .05 * tip; }
    } else { U.uPic.value = 1; U.uSky.value.copy(S.sky).multiplyScalar(.4); U.uDim.value = 1; }
    if (late && q < AT.black + .01) { const p = S.cam.position; this.ghost.position.set(17.1 - p.x, p.y, p.z); this.ghost.lookAt(17.1 - S.look.x, S.look.y, S.look.z); this.ghost.projectionMatrix.copy(S.cam.projectionMatrix); this.ghost.projectionMatrixInverse.copy(S.cam.projectionMatrixInverse); this.ghost.fov = S.cam.fov; this.ghost.aspect = asp; this.ghost.updateMatrixWorld(); const d = new V3(); this.ghost.getWorldDirection(d); S.outside(this.ghost, d); }
    this.viewer.frame(t, dt, q > AT.browse && q < AT.file + .03);
    S.floor.visible = q < 1.44; if (S.floor.visible) S.mirrorFloor(); // the floor is out of sight once we stand at the door
    S.develop(t, 1);
  }
}
