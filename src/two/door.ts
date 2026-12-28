import * as THREE from 'three';
import { clamp, mix, phone, ss } from '../shared';
import { U } from './light';
import { picture } from './pictures';
/**
 * The steel door of the vault with its number lock and four bolts. Path traced from two places on the way to it (tools/blender/door.py) and laid
 * over real shapes, so it keeps its depth while the camera moves. The numbers, the wheels, the bolts and the leaves are live.
 * Everything here is in the measures of door.py: x to the right, y away from the visitor, z up. One of them is 2.08 metres of the page.
 */
const K = 2.08, FACE = 7.985, FAR = [1.187, .72, 3072 / 2010], NEAR = [.375, .272, 2720 / 1760], WX = [-.144, -.057, .057, .144], BZ = [.285, .170, -.170, -.285], CY = .0165, R = .0400, HW = .0175, SLIDE = -.276, HINGE = .697, WIDE = 92 * Math.PI / 180;
/** Design measures to the page. */
const LAY = new THREE.Matrix4().set(0, K, 0, FACE, 0, 0, K, 2.05, K, 0, 0, 4.75, 0, 0, 0, 1);
type Quad = [a: number[], b: number[], c: number[], d: number[]];
const mesh = (q: Quad[]) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(q.flat(2), 3)); g.setIndex(q.flatMap((_, i) => [0, 1, 2, 0, 2, 3].map(k => i * 4 + k))); return g; };
/** A flat piece facing the visitor, and a block with its four sides. */
const plane = (x0: number, x1: number, z0: number, z1: number, y: number): Quad => [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]];
const block = (x0: number, x1: number, z0: number, z1: number, y: number, to: number): Quad[] => [plane(x0, x1, z0, z1, y), [[x0, to, z0], [x0, y, z0], [x0, y, z1], [x0, to, z1]], [[x1, y, z0], [x1, to, z0], [x1, to, z1], [x1, y, z1]], [[x0, y, z1], [x1, y, z1], [x1, to, z1], [x0, to, z1]], [[x0, to, z0], [x1, to, z0], [x1, y, z0], [x0, y, z0]]];
/** Half a cylinder lying along x, its round side to the visitor. */
const round = (x0: number, x1: number, r: number, y: number, z: number, n = 28): Quad[] => Array.from({ length: n }, (_, i) => { const a = (k: number) => (k / n - .5) * Math.PI, p = (k: number, x: number) => [x, y - r * Math.cos(a(k)), z + r * Math.sin(a(k))]; return [p(i, x0), p(i, x1), p(i + 1, x1), p(i + 1, x0)] as Quad; });
/** The flat end of a rod. */
const cap = (x: number, r: number, y: number, z: number, n = 28): Quad[] => Array.from({ length: n }, (_, i) => { const a = (k: number) => (k / n - .5) * Math.PI, p = (k: number) => [x, y - r * Math.cos(a(k)), z + r * Math.sin(a(k))], m = [x, y, z]; return [m, p(i), p(i + 1), m] as Quad; });
const COMMON = `varying vec3 p;uniform vec3 uSky;uniform float uDim,uPic,uSwing;
vec2 at(vec3 e){float d=e.x+p.y;return vec2(p.x,p.z*e.z)*e.x/(d*e.y)*.5+.5;}
vec4 lit(vec3 c){float k=mix(.16,1.,uPic)*mix(1.,.34,uSwing);return vec4((c*k+c*uSky*.30)*uDim,1.);}`;
const VERT = 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const v3 = (a: number[]) => new THREE.Vector3(...(a as [number, number, number]));

export class Door {
  group = new THREE.Group(); private leaves: THREE.Group[] = []; private bolts: THREE.Mesh[] = []; private wheels: THREE.ShaderMaterial[] = []; textures: THREE.Texture[] = [];
  private u = { uSky: U.uSky, uDim: U.uDim, uPic: U.uPic, uSwing: { value: 0 }, uClose: { value: 1 }, uSlide: { value: [0, 0, 0, 0] } };
  async load(base: string, numerals: THREE.Texture) {
    const z = phone ? '-phone.webp' : '.webp', get = (n: string) => picture(base + n, { mip: true, sharp: 8 }), [far, near, wheel, bolt, shade, m] = await Promise.all([get('door' + z), get('lock' + z), get('wheels' + z), get('bolts.webp'), get('door-shade.webp'), fetch(base + 'door.json').then(r => r.json())]); this.textures = [far, near, wheel, bolt, shade, numerals];
    const eyes = { uFar: { value: v3(FAR) }, uNear: { value: v3(NEAR) } }, f = (n: number) => n.toFixed(5);
    const steel = new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: VERT, uniforms: { ...this.u, ...eyes, tFar: { value: far }, tNear: { value: near }, tShade: { value: shade } }, fragmentShader: `uniform sampler2D tFar,tNear,tShade;uniform vec3 uFar,uNear;uniform float uClose,uSlide[4];${COMMON}void main(){
      vec2 a=at(uFar),b=at(uNear);vec3 c=texture2D(tFar,a).rgb;c*=c*${f(m.door)};vec2 e=min(b,1.-b);float k=uClose*smoothstep(.0,.05,min(e.x,e.y));vec3 d=texture2D(tNear,clamp(b,.001,.999)).rgb;d*=d*${f(m.lock)};c=mix(c,d,k);
      if(p.y>-.012){float s=.70711;${BZ.map((q, i) => `if(abs(p.z-(${f(q)}))<.0575)s=texture2D(tShade,a-vec2(uSlide[${i}]*uFar.x/((uFar.x+p.y)*uFar.y)*.5,0.)).r;`).join('')}c*=s*s*2.;}
      if(p.y>.001){vec2 q=vec2(.30+.24*abs(p.x)/.697,.02+.10*(p.z/.457));c=texture2D(tFar,q*vec2(1.,uFar.z)/uFar.y*.5+.5).rgb;c*=c*${f(m.door)}*.55;}
      gl_FragColor=lit(c);}` });
    const rod = new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, vertexShader: VERT, uniforms: { ...this.u, ...eyes, t: { value: bolt } }, fragmentShader: `uniform sampler2D t;uniform vec3 uFar;${COMMON}void main(){vec4 q=texture2D(t,at(uFar));if(q.a<.02)discard;vec3 c=q.rgb/max(q.a,.01);c*=c*${f(m.bolts)};gl_FragColor=lit(c);gl_FragColor.a=smoothstep(.1,.9,q.a);}` });
    const W = m.wheel as number[]; // the strip in the picture that holds the four wheels: middle to edge, across and up
    for (const s of [-1, 1]) {
      const leaf = new THREE.Group(), g = new THREE.Group(), q: Quad[] = [], X = (a: number, b: number): [number, number] => s < 0 ? [-b, -a] : [a, b]; g.position.x = -s * HINGE; leaf.position.x = s * HINGE;
      q.push(plane(...X(.0006, .6966), -.4566, .4566, 0)); { const [a, b] = X(.0006, .6966), t = .020; q.push(plane(a, b, -.4566, .4566, t)); const e = s < 0 ? b : a; q.push([[e, 0, -.4566], [e, t, -.4566], [e, t, .4566], [e, 0, .4566]]); for (const h of [-.4566, .4566]) q.push([[a, 0, h], [b, 0, h], [b, t, h], [a, t, h]]); }
      // the lock plate with its two windows, their raised frames, and the dark behind the wheels
      const P = -.0235, wx = WX.filter(x => x * s > 0).sort((a, b) => a - b), [l, r] = X(.0006, .2), ww = .0284, wh = .0364; q.push(...block(l, r, -.084, .084, P, 0).slice(1), plane(l, r, wh, .084, P), plane(l, r, -.084, -wh, P)); let from = l; for (const x of wx) { q.push(plane(from, x - ww, -wh, wh, P)); from = x + ww; const o = .036, h = .045; q.push(...block(x - o, x + o, wh, h, -.0288, P), ...block(x - o, x + o, -h, -wh, -.0288, P), ...block(x - o, x - ww, -wh, wh, -.0288, P), ...block(x + ww, x + o, -wh, wh, -.0288, P), plane(x - ww, x + ww, -wh, wh, .0009)); } q.push(plane(from, r, -wh, wh, P));
      for (const x of [-.130, .040, .250]) if (x * s > 0) for (const h of BZ) { const w = x > .2 ? .017 : .020; q.push(...block(x - w, x + w, h - .030, h + .030, -.047, 0), ...block(x - w - .008, x + w + .008, h - .049, h + .049, -.011, 0)); }
      g.add(new THREE.Mesh(mesh(q), steel));
      for (const x of wx) {
        const i = WX.indexOf(x), mat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: VERT, uniforms: { ...this.u, ...eyes, t: { value: wheel }, tNum: { value: numerals }, uN: { value: 0 } }, fragmentShader: `uniform sampler2D t,tNum;uniform vec3 uNear;uniform float uN;${COMMON}
          vec3 strip(vec2 u,float k){vec3 c=texture2D(t,vec2(u.x,(clamp(u.y,.004,.996)+5.-k)/6.)).rgb;return c*c*${f(m.wheels)};}
          void main(){vec2 u=((at(uNear)-.5)/vec2(${f(W[0])},${f(W[1])}))*.5+.5;float g=mod(uN*36.,6.),k=floor(g);vec3 c=mix(strip(u,k),strip(u,mod(k+1.,6.)),smoothstep(0.,1.,g-k));
            float x=(p.x-(${f(x)}))/${f(HW * 2)};if(abs(x)<.5){float a=(uN+.5)/10.-asin(clamp(p.z/${f(R)},-1.,1.))/6.28318;vec2 n=vec2(x+.5,1.-a);float i=texture2D(tNum,n).r,lo=texture2D(tNum,n+vec2(0.,.0012)).r;c=mix(c,vec3(.010,.008,.006)+c*.035,i);c+=c*max(0.,i-lo)*.5*(1.-i)+c*max(0.,lo-i)*.8;}
            gl_FragColor=lit(c);}` });
        this.wheels[i] = mat; g.add(new THREE.Mesh(mesh([...round(x - HW, x + HW, R, CY, 0, 40), ...round(x - HW - .0087, x - HW, R + .0028, CY, 0, 40), ...round(x + HW, x + HW + .0087, R + .0028, CY, 0, 40)]), mat));
      }
      if (s < 0) for (const h of BZ) { const o = new THREE.Mesh(mesh([...round(-.099, .270, .0168, -.027, h), ...cap(.270, .0168, -.027, h)]), rod); o.renderOrder = 2; g.add(o); this.bolts.push(o); }
      leaf.add(g); this.leaves.push(leaf); this.group.add(leaf);
    }
    this.group.matrixAutoUpdate = false; this.group.matrix.copy(LAY); this.group.matrixWorldNeedsUpdate = true;
  }
  /** @param numbers what each wheel shows, whole when a number stands in its window; @param bolt how far each bolt is drawn back; @param part how far the leaves have swung; @param away metres from the camera to the door */
  pose(numbers: number[], bolt: number[], part: number, away: number) {
    this.wheels.forEach((w, i) => { w.uniforms.uN.value = numbers[i]; }); this.bolts.forEach((b, i) => { const x = SLIDE * bolt[i]; b.position.x = x; this.u.uSlide.value[i] = x; });
    const e = part * part * (3 - 2 * part); this.leaves.forEach((l, i) => { l.rotation.z = (i ? 1 : -1) * WIDE * e; }); this.u.uSwing.value = ss(.05, .8, part); this.u.uClose.value = 1 - ss(.95, 2.0, away); void clamp; void mix;
  }
}
