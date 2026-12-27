import * as THREE from 'three';
import { DEPTH, D2R, FULL, TO_VIEW, phone, view } from './shared';

const N = phone ? 620 : 1100;
type Spot = { lon: number; lat: number; far: number; wide: number };
/** Drones over the park, like the shows KLCC really puts on: a flower, a greeting, a name. */
export class Drones {
  mesh: THREE.Points; u: Record<string, THREE.IUniform>; private g = new THREE.BufferGeometry(); private seed = 11;
  constructor(depth: { value: THREE.Texture | null }, uT: THREE.IUniform) {
    this.u = { tDepth: depth, uF: view, uAll: { value: FULL }, uT, uM: { value: new THREE.Vector4() }, uPx: { value: 1 }, uEven: { value: 0 }, uGo: { value: 0 } };
    const r = new Float32Array(N * 3); for (let i = 0; i < N * 3; i++) r[i] = this.rnd(); this.g.setAttribute('rnd', new THREE.BufferAttribute(r, 3));
    for (const k of ['position', 'pB', 'pC', 'pD', 'cB', 'cC', 'cD']) this.g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    this.mesh = new THREE.Points(this.g, new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute vec3 rnd,pB,pC,pD,cB,cC,cD;uniform vec4 uF,uAll,uM;uniform float uT,uPx,uGo,uEven;varying vec3 c,vD;${TO_VIEW}
      float step2(float m){float x=clamp(m*1.7-rnd.x*.7,0.,1.);return x*x*x*(x*(x*6.-15.)+10.);}
      void main(){
        float a=step2(uM.x),b=step2(uM.y),d=step2(uM.z);vec3 p=mix(position,pB,a);p=mix(p,pC,b);p=mix(p,pD,d);
        float mid=a*(1.-a)+b*(1.-b)+d*(1.-d);p+=(rnd-.5)*vec3(26.,18.,40.)*mid*4.;p+=vec3(sin(uT*.7+rnd.x*40.),sin(uT*.9+rnd.y*40.),0.)*.35;
        c=mix(mix(mix(vec3(1.,.25,.12)*.5,cB,a),cC,b),cD,d);float dark=max(c.r,max(c.g,c.b));c*=(.85+.3*sin(uT*2.+rnd.z*30.))*(1.-mid*1.6)*uGo;
        vec2 q=lonlat(p);float L=length(p),px=(uF.y-uF.x)*uPx;float z0=${phone ? 1.3 : 1.45}/L/px,z=max(z0,1.8);c*=${phone ? ".78" : ".80"}*mix(min(1.,1.3/L/px),z0*z0/(z*z),uEven);vD=vec3((q-uAll.xz)/(uAll.yw-uAll.xz),L);gl_Position=dark<.01?vec4(2.,2.,2.,1.):onView(q,uF);gl_PointSize=z*2.2;}`,
      fragmentShader: `uniform sampler2D tDepth;varying vec3 c,vD;${DEPTH}void main(){if(metres(texture2D(tDepth,vD.xy).r)<vD.z)discard;float r=length(gl_PointCoord-.5)*2.;float g=smoothstep(.50,.15,r)+.16*exp(-r*r*5.)*step(r,1.);gl_FragColor=vec4(c*g*2.6,1.);}` }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 6;
  }
  private rnd() { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; }

  /** Turn a drawing into evenly spaced lights: tighten the grid until it holds as many as there are drones. */
  private fill(draw: (x: CanvasRenderingContext2D, w: number, h: number) => void, w: number, h: number, share = .97) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true })!; draw(x, w, h); const d = x.getImageData(0, 0, w, h).data; let best: number[][] = [];
    for (let s = 30; s > 2; s *= .97) { const pts: number[][] = []; let odd = 0; for (let j = s / 2; j < h; j += s * .87, odd ^= 1) for (let i = s / 2 + odd * s / 2; i < w; i += s) { const o = ((j | 0) * w + (i | 0)) * 4; if (d[o + 3] > 130) pts.push([i / w - .5, .5 - j / h, d[o] / 255, d[o + 1] / 255, d[o + 2] / 255]); } if (pts.length > N * share) break; best = pts; }
    return best;
  }
  build() {
    const face = (z: number, x: CanvasRenderingContext2D) => { x.font = `700 ${z}px 'Archivo Variable',Arial`; x.textAlign = 'center'; x.textBaseline = 'middle'; };
    const lines = (t: string[], cols: string[]) => (x: CanvasRenderingContext2D, w: number, h: number) => t.forEach((s, i) => { const H = h / t.length; face(H * .98, x); const k = Math.min(1, w * .97 / x.measureText(s).width); face(H * .98 * k, x); const g = x.createLinearGradient(0, H * i, 0, H * (i + 1)); g.addColorStop(0, cols[0]); g.addColorStop(1, cols[1]); x.fillStyle = g; x.fillText(s, w / 2, H * (i + .55)); });
    const flower = (x: CanvasRenderingContext2D, w: number, h: number) => { x.translate(w * .5, h * .48); for (let i = 0; i < 5; i++) { x.save(); x.rotate(i * Math.PI * .4); const g = x.createLinearGradient(0, 0, 0, -h * .46); g.addColorStop(0, '#ff1030'); g.addColorStop(1, '#ff6a78'); x.fillStyle = g; x.beginPath(); x.moveTo(0, -h * .05); x.bezierCurveTo(-h * .30, -h * .20, -h * .20, -h * .50, 0, -h * .43); x.bezierCurveTo(h * .20, -h * .50, h * .25, -h * .20, 0, -h * .05); x.fill(); x.globalCompositeOperation = 'destination-out'; x.lineWidth = h * .022; x.strokeStyle = '#000'; x.stroke(); x.restore(); }
      x.strokeStyle = '#ffd060'; x.lineWidth = h * .035; x.lineCap = 'round'; x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(h * .10, -h * .10, h * .27, -h * .17); x.stroke(); x.fillStyle = '#ffd060'; for (let i = 0; i < 5; i++) { x.beginPath(); x.arc(h * (.19 + .035 * i), -h * (.19 + (i % 2) * .05 - .01 * i), h * .016, 0, 7); x.fill(); } };
    // on a phone the towers fill the middle, so the flower and the name take the open sky to their left
    const S: Spot[] = phone ? [{ lon: -13.5, lat: 17, far: 480, wide: 130 }, { lon: -3.2, lat: 15.5, far: 480, wide: 150 }, { lon: -14.2, lat: 15.6, far: 480, wide: 124 }] : Array(3).fill({ lon: -16.5, lat: 16.5, far: 620, wide: 235 });
    const forms: [string, number[][], number][] = [
      ['B', this.fill(flower, 520, 520), 520 / 520 * .5],
      ['C', this.fill(phone ? lines(['HAPPY', 'NEW', 'YEAR'], ['#fff3da', '#ffc25a']) : lines(['HAPPY', 'NEW YEAR'], ['#fff3da', '#ffc25a']), 900, phone ? 760 : 460), 1],
      ['D', this.fill(lines(['FARYAAN', 'KHAN'], ['#ffffff', '#ffd68a']), 900, 460), 1.04]];
    const site = (o: Spot) => { const l = o.lon * D2R, c = Math.cos(o.lat * D2R) * o.far; return [Math.sin(l) * c, Math.sin(o.lat * D2R) * o.far, -Math.cos(l) * c, Math.cos(l), Math.sin(l)]; };
    const put = (a: THREE.BufferAttribute, i: number, x: number, y: number, q: number[]) => a.setXYZ(i, q[0] + q[3] * x, q[1] + y, q[2] + q[4] * x), A = (k: string) => this.g.getAttribute(k) as THREE.BufferAttribute, start = site(S[0]);
    for (let i = 0; i < N; i++) put(A('position'), i, (this.rnd() - .5) * 190, -150 - start[1] + this.rnd() * 20, start);
    forms.forEach(([k, pts, z], f) => {
      const q = site(S[f]), w = S[f].wide * z, h = w * [1, phone ? 760 / 900 : 460 / 900, 460 / 900][f]; for (let i = pts.length - 1; i > 0; i--) { const j = Math.floor(this.rnd() * (i + 1)); [pts[i], pts[j]] = [pts[j], pts[i]]; }
      for (let i = 0; i < N; i++) { const p = pts[i]; if (p) { put(A('p' + k), i, p[0] * w, p[1] * h, q); A('c' + k).setXYZ(i, p[2] ** 2.2, p[3] ** 2.2, p[4] ** 2.2); } else { put(A('p' + k), i, (this.rnd() - .5) * w, -h * .5 - 20, q); A('c' + k).setXYZ(i, 0, 0, 0); } }
    });
    for (const k of ['position', 'pB', 'pC', 'pD', 'cB', 'cC', 'cD']) A(k).needsUpdate = true;
  }
}
