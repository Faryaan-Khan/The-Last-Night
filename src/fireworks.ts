import * as THREE from 'three';
import { DEPTH, FULL, HASH, TO_VIEW, phone, view } from './shared';

/** Where the shells go up, in metres from the window: x right, y up, z behind. */
export type Site = { at: [number, number, number]; spread: [number, number, number]; size: number };
const SLOTS = phone ? 14 : 26, STARS = phone ? 90 : 150, SEGS = phone ? 5 : 8;
type Kind = 0 | 1 | 2 | 3 | 4 | 5; // peony, chrysanthemum, willow, ring, palm, strobe
const PALETTE = [[1, .16, .10], [1, .62, .20], [1, .86, .62], [.35, .55, 1], [.72, .30, 1], [.25, 1, .55], [1, .35, .62]];

/**
 * Every star's position is a formula of the time since its shell burst, so nothing is simulated on the CPU
 * and scrubbing the scroll back and forth never makes it stutter.
 */
export class Fireworks {
  mesh: THREE.Mesh;
  /** light thrown on the city by each site this frame */
  light = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  smoke = [0, 0, 0];
  /** the six newest bursts, for glass to mirror: seed, age, reach in metres, site; and their colour */
  seen = Array.from({ length: 6 }, () => new THREE.Vector4(0, -1, 0, 0)); seenColour = Array.from({ length: 6 }, () => new THREE.Vector3());
  /** told as soon as a shell goes up: when it will burst, which site, how big, and where it stands */
  onLaunch?: (burst: number, site: number, size: number, at: THREE.Vector4) => void;
  private place = Array.from({ length: SLOTS }, () => new THREE.Vector4(0, 0, 0, -99));
  private tint = Array.from({ length: SLOTS }, () => new THREE.Vector4());
  private form = Array.from({ length: SLOTS }, () => new THREE.Vector4());
  private site = new Array(SLOTS).fill(0);
  private heard = new Array(SLOTS).fill(true);
  private next = 0; private wait = 0; private seed = 5;
  private uT = { value: 0 }; private uTexel = { value: 1 / 1400 }; private uEven = { value: 1 };

  constructor(private sites: Site[], depth: { value: THREE.Texture | null }) {
    const g = new THREE.InstancedBufferGeometry(), v: number[] = [], ix: number[] = [];
    for (let i = 0; i <= SEGS; i++) v.push(i / SEGS, -1, 0, i / SEGS, 1, 0);
    for (let i = 0; i < SEGS; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(ix);
    const n = SLOTS * STARS, dir = new Float32Array(n * 4), slot = new Float32Array(n * 2);
    for (let s = 0; s < SLOTS; s++) for (let i = 0; i < STARS; i++) {
      const k = s * STARS + i, y = 1 - 2 * (i + .5) / STARS, r = Math.sqrt(1 - y * y), a = i * 2.39996 + s;
      dir.set([Math.cos(a) * r + (this.rnd() - .5) * .16, y + (this.rnd() - .5) * .16, Math.sin(a) * r + (this.rnd() - .5) * .16, this.rnd()], k * 4);
      slot.set([s, i], k * 2);
    }
    g.setAttribute('dir', new THREE.InstancedBufferAttribute(dir, 4)); g.setAttribute('slot', new THREE.InstancedBufferAttribute(slot, 2)); g.instanceCount = n;
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { uP: { value: this.place }, uC: { value: this.tint }, uK: { value: this.form }, uT: this.uT, uF: view, uAll: { value: FULL }, uTexel: this.uTexel, uEven: this.uEven, tDepth: depth },
      transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: `attribute vec4 dir;attribute vec2 slot;uniform vec4 uP[${SLOTS}],uC[${SLOTS}],uK[${SLOTS}],uF,uAll;uniform float uT,uTexel,uEven;varying vec3 vC;varying float vA,vS;varying vec3 vD;${TO_VIEW}
      vec3 fly(vec3 d,float t,float v,float drag,float g){float e=(1.-exp(-drag*t))/drag;return d*v*e+vec3(2.5*t,-g*(t-e)/drag,0.);}
      void main(){
        int s=int(slot.x);vec4 P=uP[s],K=uK[s];float age=uT-P.w,kind=K.x,life=K.y*(.72+.5*dir.w),v=K.z;
        float u=position.x,drag=kind==2.?1.05:1.75,g=kind==2.?8.5:5.;float tail=kind==0.?.16:(kind==2.?.95:(kind==4.?.75:(kind==5.?.06:.42)));bool heart=(kind==0.||kind==1.)&&fract(slot.y*.2)<.1;if(heart)v*=.42;
        vec3 a,b;float bright;
        if(age<0.){ // the shell climbing
          float up=-age/1.5;if(slot.y>.5||up>1.){gl_Position=vec4(2.,2.,2.,1.);return;}
          float t0=clamp(1.-up-u*.10,0.,1.),t1=max(0.,t0-.012);float H=K.w;a=P.xyz-vec3(sin(t0*9.)*.8,H*(1.-t0)*(1.-t0),0.);b=P.xyz-vec3(sin(t1*9.)*.8,H*(1.-t1)*(1.-t1),0.);
          bright=.5*(1.-u);vC=vec3(1.,.72,.42);
        }else{
          if(age>life*1.15){gl_Position=vec4(2.,2.,2.,1.);return;}
          vec3 d=dir.xyz;if(kind==4.){float m=floor(mod(slot.y,11.)),h=m*2.39996+slot.x;d=normalize(vec3(cos(h),.45+.5*fract(m*.37),sin(h)))+(dir.xyz)*.075;d*=.82+.28*dir.w;}if(kind==3.)d=normalize(vec3(d.x,d.y*.10,d.z))*1.02+vec3(0.,d.x*.35,0.);
          float t=max(0.,age-u*tail*min(1.,age*1.6)),e=.02;a=P.xyz+fly(d,t,v*(.9+.2*dir.w),drag,g);b=P.xyz+fly(d,max(0.,t-e),v*(.9+.2*dir.w),drag,g);if(t<=0.)b=P.xyz-d;
          float x=age/life;bright=(1.-smoothstep(kind==2.?.18:.45,kind==2.?.80:1.,x))*(1.-u*.92)*(1.+1.1*exp(-age*7.))*smoothstep(0.,.30,age)*mix(.35,1.,smoothstep(.1,.6,age));if(kind==5.)bright*=x>.22?step(.72,fract(sin(dot(vec2(slot.y,floor(uT*11.+dir.w*9.)),vec2(12.9,78.2)))*43758.5))*2.6:1.;
          float spark=step(.62,x)*step(.35,dir.w);bright*=mix(1.,step(.55,fract(sin(dot(vec2(slot.y,floor(uT*17.)),vec2(12.9,78.2)))*43758.5))*2.2,spark);
          vec3 hot=vec3(1.,.93,.82),end=kind==2.?vec3(1.,.46,.13):uC[s].rgb;vec3 tone=heart?mix(vec3(1.,.95,.85),uC[s].brg,.45):uC[s].rgb;if(heart)end=tone;if(kind==5.)tone=vec3(1.,.95,.88);if(kind==4.){tone=vec3(1.,.60,.22);end=uC[s].rgb;}vC=mix(mix(hot,tone,smoothstep(.0,.16,x)),end*.8,smoothstep(.4,1.,x));
        }
        vec2 q=lonlat(a),o=q-lonlat(b);float L=length(o);vec2 n=L>1e-6?vec2(-o.y,o.x)/L:vec2(1.,0.);
        float px=(uF.y-uF.x)*uTexel,w=max(px*.85,.75/length(a));bright*=min(1.,(.75/length(a))/(px*.55*uEven));
        q+=n*position.y*w+(L>1e-6?o/L:vec2(0.))*(u<.01?w:0.);vS=position.y;vA=bright*uC[s].a;vD=vec3((lonlat(a)-uAll.xz)/(uAll.yw-uAll.xz),length(a));gl_Position=onView(q,uF);
      }`,
      fragmentShader: `uniform sampler2D tDepth;varying vec3 vC,vD;varying float vA,vS;${DEPTH}
      void main(){if(metres(texture2D(tDepth,vD.xy).r)<vD.z)discard;float c=1.-vS*vS;gl_FragColor=vec4(min(vC*vA*c*2.2,vec3(6.)),1.);}`,
    }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 5;
  }
  private rnd() { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; }

  launch(t: number, site: number, big = 1, kind?: Kind, colour?: number) {
    const S = this.sites[site], i = this.next; this.next = (i + 1) % SLOTS;
    const k = kind ?? ([0, 1, 1, 2, 0, 3, 4, 5, 2][Math.floor(this.rnd() * 9)] as Kind), c = PALETTE[k === 2 ? 1 : colour ?? Math.floor(this.rnd() * PALETTE.length)];
    const j = () => (this.rnd() - .5) * 2, R = S.size * big * (.65 + .6 * this.rnd()), drag = k === 2 ? 1.05 : 1.75;
    this.place[i].set(S.at[0] + j() * S.spread[0], S.at[1] + j() * S.spread[1], S.at[2] + j() * S.spread[2], t + 1.5);
    this.tint[i].set(c[0], c[1], c[2], (.75 + .4 * this.rnd()) * (phone ? 1.3 : 1)); this.form[i].set(k, k === 2 ? 4.6 : k === 5 ? 3.6 : 2.3 + this.rnd() * .8, R * drag, Math.min(260, S.at[1] + 150));
    this.site[i] = site; this.heard[i] = false; this.onLaunch?.(t + 1.5, site, this.form[i].z / 150, this.place[i]);
  }

  /** Width of one picture dot, for drawing into another picture. In a small one the sparks are drawn wider than they are, and `even` dims them to the same light. */
  texel(v: number, even = false) { this.uTexel.value = v; this.uEven.value = even ? 1.55 : 1; }
  /** @param rate shells per second across the city */
  update(t: number, dt: number, rate: number, texel: number) {
    this.uT.value = t; this.uTexel.value = texel;
    this.wait -= dt * rate;
    while (this.wait < 0) { this.wait += .55 + this.rnd() * .9; const r = this.rnd(); this.launch(t, r < .66 ? 0 : r < .84 ? 1 : 2); }
    for (let s = 0; s < 3; s++) { this.light[s].set(0, 0, 0); this.smoke[s] *= Math.exp(-dt / 16); }
    for (let i = 0; i < SLOTS; i++) {
      const age = t - this.place[i].w; if (age < 0 || age > 5) continue; const s = this.site[i], c = this.tint[i];
      const e = (Math.exp(-age * 9) * 2.2 + Math.exp(-age * 1.5) * .8) * (this.form[i].z / 150);
      this.light[s].x += (c.x * .8 + .2) * e; this.light[s].y += (c.y * .8 + .18) * e; this.light[s].z += (c.z * .8 + .14) * e;
      if (!this.heard[i]) { this.heard[i] = true; this.smoke[s] = Math.min(1, this.smoke[s] + .085); }
    }
    let n = 0;
    for (let j = 1; j <= SLOTS && n < 6; j++) { const i = (this.next - j + SLOTS) % SLOTS, age = t - this.place[i].w; if (age < 0 || age > 3.2) continue; const c = this.tint[i]; this.seen[n].set(this.place[i].x * .137 + i, age, this.form[i].z / 1.75, this.site[i]); this.seenColour[n++].set(c.x, c.y, c.z).multiplyScalar(c.w); }
    while (n < 6) this.seen[n++].y = -1;
    for (const l of this.light) l.multiplyScalar(1 / (1 + .32 * Math.max(l.x, l.y, l.z))); // many shells at once must not wash the night out
  }
  reset(t: number) { this.place.forEach(p => { if (p.w > t) p.w = -99; }); }
}
