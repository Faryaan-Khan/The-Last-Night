import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { calm, clamp, mix, phone, ss } from '../shared';
import { U } from './light';
import { picture } from './pictures';
/**
 * The leather box on the console, now one that opens, and the gold pocket watch in it. Path traced beforehand (tools/blender/watch.py) and laid
 * back over real shapes, so the camera may move round them. Only the long centre hand is drawn live, because it moves.
 */
const T = .6465, B = [7.58, T, 5.55], EYE = { box: [[7.02, 1.24, 5.47], [7.575, .690, 5.55], 34, 1800 / 1300], watch: [[7.315, 1.045, 5.55], [7.592, .716, 5.55], 33, 3400 / 2300], table: [[6.55, 1.42, 5.40], [7.60, .62, 5.35], 58, 2600 / 1500] } as const, HINGE = [B[0] + .100, T + .074], OPEN = 104 * Math.PI / 180;
/** Watch millimetres to page metres, as watch.py lays it down. Blender's z is up, the page's y is. */
const G = [[0, .001151, -.000512, 7.574791], [-.00126, 0, 0, -5.54496], [0, .000512, .001151, .6984]], LAY = new THREE.Matrix4().set(...([...G[0], ...G[2], ...G[1].map(v => -v), 0, 0, 0, 1] as Parameters<THREE.Matrix4['set']>));
const eye = (e: (typeof EYE)[keyof typeof EYE]) => { const c = new THREE.PerspectiveCamera(2 * Math.atan(Math.tan(e[2] * Math.PI / 360) / e[3]) * 180 / Math.PI, e[3], .05, 10); c.position.set(e[0][0], e[0][1], e[0][2]); c.lookAt(e[1][0], e[1][1], e[1][2]); c.updateMatrixWorld(); return c; };
/** the second the hand sets out from, and how many beats it takes to the top */ const FROM = 55, BEATS = 5;
export class Casket {
  group = new THREE.Group(); private lid = new THREE.Group(); private hand = new THREE.Group(); private shade!: THREE.Mesh; private inside: THREE.Object3D[] = [];
  private u = { uOpen: { value: 0 }, uK: { value: 1 }, uSky: U.uSky, uDim: U.uDim, uAng: { value: 0 } }; /** second the hand points at */ second = FROM; private step = 0; private t0 = -1; onTick?: (kind: 'tick' | 'slip' | 'strain') => void;
  async load(base: string) {
    const get = (n: string) => picture(base + n, { mip: true, sharp: 4 }), [box, lining, watch, glint, shut, open, bin, m] = await Promise.all([get('box.webp'), get('lining.webp'), get(phone ? 'watch-phone.webp' : 'watch.webp'), get('glint.webp'), get('table-shut.webp'), get('table-open.webp'), fetch(base + 'watch.bin').then(r => r.arrayBuffer()), fetch(base + 'casket.json').then(r => r.json())]);
    const cb = eye(EYE.box), cw = eye(EYE.watch), PV = (c: THREE.PerspectiveCamera) => c.projectionMatrix.clone().multiply(c.matrixWorldInverse);
    const cast = (t: THREE.Texture, c: THREE.PerspectiveCamera, k: number, body: string, place = 'vec4 p=vec4(position,1.);') => new THREE.ShaderMaterial({ uniforms: { ...this.u, t: { value: t }, uP: { value: PV(c) }, uS: { value: k } }, vertexShader: `uniform mat4 uP;varying vec4 q;varying vec3 n,w;void main(){${place}q=uP*p;n=normal;w=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec4 q;varying vec3 n,w;uniform sampler2D t;uniform float uS,uK,uOpen,uDim;uniform vec3 uSky;void main(){vec2 u=q.xy/q.w*.5+.5;vec3 c=texture2D(t,clamp(u,.001,.999)).rgb;c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)*.010;c*=c*uS;${body}gl_FragColor=vec4((c*uK+c*uSky*.35)*uDim,1.);}` });
    const add = <M extends THREE.Material>(g: THREE.BufferGeometry, mat: M, to: THREE.Object3D = this.group) => { const o = new THREE.Mesh(g, mat); to.add(o); return o; };
    const top = new RoundedBoxGeometry(.204, .036, .284, 4, .009), clasp = new THREE.BoxGeometry(.012, .046, .034); top.translate(B[0], T + .092, B[2]); clasp.translate(7.4785, T + .078, B[2]);
    const side = 'float s_=1.-.45*smoothstep(.5,.95,abs(normalize(n).z));c*=s_;'; // four walls with a rim; shut and open were lit differently, so one picture gives way to the other
    { const wall = cast(box, cb, m.box, `vec3 o=texture2D(tOpen,clamp(u,.001,.999)).rgb;o*=o*${m.lining.toFixed(5)};${side}c=mix(c,o,smoothstep(.02,.5,uOpen));`); wall.uniforms.tOpen = { value: lining }; wall.fragmentShader = 'uniform sampler2D tOpen;' + wall.fragmentShader; for (const [w, d, x, z] of [[.0065, .28, -.09675, 0], [.0065, .28, .09675, 0], [.187, .0065, 0, -.13675], [.187, .0065, 0, .13675]]) { const g = new THREE.BoxGeometry(w, .068, d); g.translate(B[0] + x, T + .038, B[2] + z); add(g, wall); } }
    // the console it stands on: grain under a deep polish, the box mirrored in it and its shadow, for the shut box and for the open one
    { const g = new THREE.PlaneGeometry(.44, 3.0); g.rotateX(-Math.PI / 2); g.rotateY(0); g.translate(B[0], T - .0004, 4.75); const o = add(g, cast(shut, eye(EYE.table), m['table-shut'], `vec3 o=texture2D(tOpen,clamp(u,.001,.999)).rgb;o*=o*${m['table-open'].toFixed(5)};c=mix(c,o,smoothstep(.02,.6,uOpen));float a_=smoothstep(.01,.10,u.x)*smoothstep(.99,.90,u.x);`)), k = o.material; k.uniforms.tOpen = { value: open }; k.fragmentShader = 'uniform sampler2D tOpen;' + k.fragmentShader.replace('*uDim,1.)', '*uDim,a_)'); k.transparent = true; k.depthWrite = false; k.polygonOffset = true; k.polygonOffsetFactor = -2; k.polygonOffsetUnits = -8; o.renderOrder = -1; }
    // the lid turns about its hinge and carries its picture with it
    this.lid.position.set(HINGE[0], HINGE[1], 0); for (const [g, c] of [[top, side], [clasp, side]] as const) { g.translate(-HINGE[0], -HINGE[1], 0); add(g, cast(box, cb, m.box, c, `vec4 p=vec4(position+vec3(${HINGE[0].toFixed(4)},${HINGE[1].toFixed(4)},0.),1.);`), this.lid); }
    const under = new THREE.PlaneGeometry(.2036, .2836, 1, 1); under.rotateX(Math.PI / 2); under.translate(B[0] - HINGE[0], -.0005, B[2]); const co = Math.cos(OPEN), si = Math.sin(OPEN); add(under, cast(lining, cb, m.lining, 'c*=smoothstep(.15,.95,uOpen);', `vec4 p=vec4(position.x*${co.toFixed(6)}+position.y*${si.toFixed(6)}+${HINGE[0].toFixed(4)},-position.x*${si.toFixed(6)}+position.y*${co.toFixed(6)}+${HINGE[1].toFixed(4)},position.z,1.);`), this.lid); this.group.add(this.lid);
    // what lies inside, as deep as it really is
    const [W, H, near, far] = m.grid as number[], z = new Uint16Array(bin), pos = new Float32Array(W * H * 3), v = new THREE.Vector3(), ty = Math.tan(cw.fov * Math.PI / 360), ok = new Uint8Array(W * H), ix: number[] = [];
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const k = j * W + i, d = near + z[k] / 65535 * (far - near); v.set((i / (W - 1) * 2 - 1) * ty * cw.aspect * d, (1 - j / (H - 1) * 2) * ty * d, -d).applyMatrix4(cw.matrixWorld); pos.set([v.x, v.y, v.z], k * 3); ok[k] = +(!(v.x < B[0] - .070 && v.y > T + .050) && v.x > B[0] - .1015 && v.x < B[0] + .0995 && Math.abs(v.z - B[2]) < .1415 && v.y > T + .02 && v.y < T + .14); }
    for (let j = 0; j < H - 1; j++) for (let i = 0; i < W - 1; i++) { const a = j * W + i; if (ok[a] && ok[a + 1] && ok[a + W] && ok[a + W + 1]) ix.push(a, a + W, a + 1, a + 1, a + W, a + W + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals();
    const bed = add(g, cast(watch, cw, m.watch, `float back=(w.x-${(B[0] - .1).toFixed(3)})/.2;c*=smoothstep(back*.55,back*.55+.45,uOpen);c*=1.+.35/(1.+12.*dot(c,vec3(.33)));float hot=dot(c,vec3(.33));c+=uSky*hot*hot*.5;`)); bed.material.side = THREE.DoubleSide;
    const shine = add(g, new THREE.ShaderMaterial({ uniforms: (bed.material as THREE.ShaderMaterial).uniforms, vertexShader: 'uniform mat4 uP;varying vec4 q;void main(){q=uP*vec4(position,1.);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: '' })); shine.material = new THREE.ShaderMaterial({ uniforms: { ...this.u, t: { value: glint }, uP: { value: PV(cw) }, uS: { value: m.glint } }, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'uniform mat4 uP;varying vec4 q;void main(){q=uP*vec4(position,1.);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec4 q;uniform sampler2D t;uniform float uS,uOpen,uK,uDim;uniform vec3 uSky;void main(){vec3 c=texture2D(t,q.xy/q.w*.5+.5).rgb;c*=c*uS;gl_FragColor=vec4((c*uK*.045+uSky*min(dot(c,vec3(.33)),.6)*.10)*uDim*smoothstep(.5,1.,uOpen),1.);}' }); shine.renderOrder = 9;
    // the gilt rail round the inside, as the view from further off shows it, and the bit of velvet that the front rail hides from close by
    const flat = (q: number[]) => { const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(q.flatMap((n, i) => n + B[i % 3]), 3)); o.setIndex(Array.from({ length: q.length / 12 }, (_, i) => [0, 1, 2, 0, 2, 3].map(k => i * 4 + k)).flat()); o.computeVertexNormals(); return o; }, rail = cast(lining, cb, m.lining, 'c*=smoothstep(.05,.5,uOpen);'); rail.side = THREE.DoubleSide;
    { const y = .0732, a = -.0945, b = -.0818, e = .1345, f = .1215; add(flat([a, y, -e, a, y, e, b, y, f, b, y, -f, a, y, -e, b, y, -f, .09, y, -f, .09, y, -e, a, y, e, .09, y, e, .09, y, f, b, y, f]), rail); add(flat([a, y, -e, a, y, e, a, .02, e, a, .02, -e]), rail); }
    { const y = .0731, e = .1262, side2 = cast(lining, cb, m.lining, 'c=vec3(.013,.0062,.003)*uOpen*(.6+.8*smoothstep(-.09,-.02,w.x-7.58));'); side2.side = THREE.DoubleSide; add(flat([-1, 1].flatMap(k => [-.0945, y, k * e, .03, y, k * e, .03, .012, k * e, -.0945, .012, k * e])), side2); }
    const lap = cast(watch, cw, m.watch, 'c*=smoothstep(.1,.6,uOpen)*.75;', `vec4 p=vec4(${(2 * (B[0] - .0548)).toFixed(5)}-position.x,position.y+(${(B[0] - .0548).toFixed(5)}-position.x)*.93,position.z,1.);`); lap.side = THREE.DoubleSide; const under2 = add(flat([-.0935, .0085, -.121, -.0935, .0085, .121, -.0545, .0262, .118, -.0545, .0262, -.118]), lap);
    // the long hand, blued, with its ring and counterweight; and the shadow it throws on the enamel
    const s = new THREE.Shape(); s.moveTo(-.17, -7.2); s.lineTo(.17, -7.2); s.lineTo(.13, 0); s.lineTo(.055, 23.6); s.lineTo(-.055, 23.6); s.lineTo(-.13, 0); s.closePath(); const long = new THREE.ExtrudeGeometry(s, { depth: .12, bevelEnabled: true, bevelSize: .03, bevelThickness: .03, bevelSegments: 1 }), eye2 = new THREE.TorusGeometry(1.05, .22, 10, 40); eye2.translate(0, -8.4, .06); const hub = new THREE.CylinderGeometry(.95, 1.05, .34, 48); hub.rotateX(Math.PI / 2); hub.translate(0, 0, .12);
    const blue = new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: 'varying vec3 n,w;void main(){n=normalize(mat3(modelMatrix)*normal);vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}', fragmentShader: `varying vec3 n,w;uniform float uK,uOpen,uDim;uniform vec3 uSky;void main(){vec3 N=normalize(n),R=reflect(normalize(w-cameraPosition),N);float a=pow(max(0.,dot(R,normalize(vec3(-.45,.85,.45)))),10.),b=pow(max(0.,dot(R,normalize(vec3(-.6,.4,-.8)))),8.);vec3 c=vec3(.006,.013,.045)+vec3(.10,.17,.42)*a*.8+vec3(.05,.10,.26)*b*.6;gl_FragColor=vec4((c*uK+uSky*.02*a)*smoothstep(.2,.9,uOpen)*uDim,1.);}` });
    const dark = new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthTest: false, depthWrite: false, vertexShader: 'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform float uOpen;void main(){gl_FragColor=vec4(.015,.010,.006,.42*uOpen);}' });
    const arm = new THREE.Group(); for (const q of [long, eye2, hub]) { const o = add(q, blue, arm); o.renderOrder = 8; (o.material as THREE.Material).depthTest = false; } this.hand.add(arm); const fall = new THREE.Group(); const f = new THREE.Mesh(long, dark); f.renderOrder = 7; fall.add(f); fall.position.set(.55, -.75, 0); this.shade = f; const lay = new THREE.Group(); lay.matrixAutoUpdate = false; lay.matrix.copy(LAY); this.hand.position.z = 2.5; fall.position.z = .85; lay.add(fall, this.hand); this.group.add(lay); this.inside = [bed, shine, lay, under2];
  }
  /**
   * The minute that will not end. The hand walks up to the twelve, leans on it, shakes, and falls back to where it began.
   * @returns the angle of the hand in seconds
   */
  private walk(t: number) {
    const e = t - this.t0, n = Math.floor(e), f = e - n, kick = (x: number) => 1 - Math.exp(-x * 42) * Math.cos(x * 95); // one beat of the escapement, with its small bounce
    if (e < 0) return FROM; if (n < BEATS) return FROM + (n ? n - 1 + kick(f) : 0);
    const x = e - BEATS; if (x < 1.7) return mix(FROM + BEATS - 1, 59.9, kick(Math.min(x, 1))) + Math.sin(x * 47) * .10 * ss(.25, .9, x) * (calm ? .2 : 1);
    if (x < 2.7) return mix(59.9, FROM, clamp(1 - Math.exp(-(x - 1.7) * 9) * Math.cos((x - 1.7) * 16))); return FROM;
  }
  /** @param open how far the lid stands open; @param run whether the watch is being looked at */
  frame(t: number, open: number, run: boolean) {
    this.u.uOpen.value = open; this.lid.rotation.z = -OPEN * open; for (const o of this.inside) o.visible = open > .02;
    if (!run) { this.t0 = -1; this.second = FROM; this.step = 0; } else { if (this.t0 < 0 || t - this.t0 > BEATS + 3.4) { this.t0 = t; this.step = 0; } const e = t - this.t0, n = e < BEATS ? Math.floor(e) : e < BEATS + 1.7 ? BEATS : BEATS + 1; if (n > this.step) { this.step = n; this.onTick?.(n < BEATS ? 'tick' : n === BEATS ? 'strain' : 'slip'); } this.second = this.walk(t); }
    const a = -this.second / 60 * Math.PI * 2; this.hand.rotation.z = a; this.shade.rotation.z = a;
  }
  still(second: number) { this.second = second; const a = -second / 60 * Math.PI * 2; this.hand.rotation.z = a; this.shade.rotation.z = a; }
  set light(k: number) { this.u.uK.value = k; }
}
