import * as THREE from 'three';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { lettering, WRITE, type Lettering } from './lettering';
import { HASH, calm, clamp, phone } from './shared';
/**
 * The opening: one thick sheet of smoked glass in front of the rain, with the name set on it in dark silver.
 * The page only lays out text and buttons. The glass, the metal and the light on them are drawn here, over the
 * finished picture, so the city really bends in the edges and the fireworks really glint in the letters.
 */
const FRAG = `varying vec2 u;uniform sampler2D tDiffuse,tName;uniform vec2 uRes,uLight,uPtr,uHov;uniform vec4 uBox,uPane,uPlate,uB[2];uniform vec3 uTip,uR;uniform float uEm,uPen,uOld,uGo,uOn,uCard;${HASH}
vec2 at0;
vec3 scene(vec2 o){vec2 q=(at0+o)/uRes;return texture2D(tDiffuse,vec2(q.x,1.-q.y)).rgb;}
// a rounded box whose corners ease into the sides instead of starting abruptly
float rb(vec2 p,vec4 b,float r){float P=r>=b.w?2.:2.6;vec2 q=abs(p-b.xy)-b.zw+r;vec2 m=max(q,0.);return pow(pow(m.x,P)+pow(m.y,P)+1e-6,1./P)+min(max(q.x,q.y),0.)-r;}
vec2 nrm(vec2 p,vec4 b,float r){vec2 e=vec2(.7,0.);return normalize(vec2(rb(p+e,b,r)-rb(p-e,b,r),rb(p+e.yx,b,r)-rb(p-e.yx,b,r))+1e-5);}
const vec3 AG=vec3(.80,.86,.95);
// light caught by a polished edge: bright towards the lamp, a second, softer line where it leaves the glass again
float rim(vec2 n,vec2 p){vec2 l=normalize(uLight-p+vec2(0.,-.35*uRes.y));float d=dot(n,l);return .16+.95*pow(max(d,0.),2.)+.5*pow(max(-d,0.),3.);}
float lamp(vec2 p,float r){vec2 d=(p-uLight)/(uRes.x*r);return exp(-dot(d,d));}
vec3 frost(vec2 o,float r){vec3 c=vec3(0.);float a=h1(gl_FragCoord.xy)*6.28;for(int i=0;i<12;i++){float f=sqrt((float(i)+.5)/12.);a+=2.39996;c+=scene(o+vec2(cos(a),sin(a))*f*r);}return c/12.;}
vec3 tint(vec3 c){return c*.56+vec3(.010,.012,.016);}
vec3 room(vec3 r,vec2 p){ // what the metal sees: a black room, two long lamps and the city
  float y=r.y,lx=(uLight.x/uRes.x-.5)*1.15,e=mix(.27,.070,smoothstep(-.55,.35,y));e*=1.-.55*smoothstep(-.02,.03,y)*smoothstep(.30,.05,y);
  float a=(r.x-lx-y*.42)/.085,b=(r.x-lx+.40-y*.42)/.05,c=(r.x-lx-.52-y*.42)/.13;e+=.90*exp(-a*a)+.30*exp(-b*b)+.24*exp(-c*c);
  vec2 q=vec2(p.x+r.x*uRes.x*.3,uRes.y*(.60+.18*r.y))-at0;vec3 k=(scene(q)+scene(q+vec2(17.,9.))+scene(q+vec2(-15.,12.))+scene(q+vec2(3.,-19.)))*.25;return AG*e+k*k*.34;}
vec3 metal(vec2 p,float s,vec2 g,float lit){
  float w=max(1.5,uEm*.026),t=clamp(s/w,0.,1.),tilt=1.-smoothstep(.72,1.,t);vec2 c=(p-uRes*.5)/uRes.x;
  float grain=(vn(p*vec2(.035,1.9))-.5)*.030+(vn(p*vec2(.012,.55)+9.)-.5)*.022;vec3 N=normalize(vec3(-g*1.05*tilt+c*.42+vec2(grain*.4,grain),1.)),V=normalize(vec3(-c*.9,1.)),R=reflect(-V,N);
  vec3 o=room(R,p);vec3 L=normalize(vec3(uLight-p,uRes.x*.16));float sp=pow(max(dot(N,normalize(L+V)),0.),tilt>.5?46.:90.);o+=AG*sp*(tilt>.5?.95:.35);
  o*=mix(1.,.55,smoothstep(.10,.0,abs(t-.86))*step(t,.999)*(1.-lamp(p,.2)));return o*lit;}
float written(float tm){return max(uOld,smoothstep(0.,.0035,uPen-tm));}
vec3 capsule(vec3 c,vec2 p,vec4 b,float hov,float solid){
  float r=b.w,d=rb(p,b,r);if(d>7.)return c;c*=1.-.38*solid*exp(-max(d,0.)/3.)*step(0.,d);vec2 n=nrm(p,b,r);float in_=smoothstep(.6,-.6,d),e=clamp(1.+d/11.,0.,1.),y=(p.y-b.y)/b.w;
  vec3 g=frost(-n*e*e*e*26.,3.)*.72+.045+.05*hov;g+=AG*(.10*smoothstep(0.,-1.,y)+.05*smoothstep(.5,1.,y));
  float sweep=exp(-pow((p.x-uLight.x-(p.y-b.y)*.5)/70.,2.));vec3 m=AG*(.70-.16*y+.10*smoothstep(-.1,-.9,y)+(vn(p*vec2(.05,2.2))-.5)*.035+.18*sweep+.10*hov);m=mix(m,m*.80,e*e*smoothstep(0.,1.,y));
  g=mix(g,m,solid);g+=AG*smoothstep(-2.4,-.7,d)*rim(n,p)*mix(.62,.35,solid);return mix(c,g,in_);}
void main(){
  at0=vec2(u.x,1.-u.y)*uRes;vec3 bare=scene(vec2(0.));if(uOn<=0.){gl_FragColor=vec4(bare,1.);return;}
  vec2 mid=uPane.xy,p=mid+(at0-mid)/(1.+uGo*uGo*1.9);float gone=1.-smoothstep(.30,1.,uGo);
  // the sheet
  float d=rb(p,uPane,uR.x);vec3 c=bare;
  if(d>0.)c*=1.-.45*exp(-d/16.);
  else{vec2 n=nrm(p,uPane,uR.x);float e=clamp(1.+d/15.,0.,1.);c=tint(scene(-n*e*e*30.));
    vec2 q=(p-uPtr*vec2(26.,10.))/uRes.x;float s=q.x+q.y*.42;c+=AG*(.048*smoothstep(.16,.20,s)*smoothstep(.43,.36,s)+.030*smoothstep(.45,.47,s)*smoothstep(.55,.52,s)+.034*smoothstep(.93,.99,s)*smoothstep(1.22,1.1,s))*(1.1-.8*p.y/uRes.y);
    float l=lamp(p,.17);c+=AG*l*(.050+.045*smoothstep(.45,.8,vn(p*.021)*.65+vn(p*vec2(.11,.05))*.35)); // a wiped pane is never quite clean
    c+=AG*(smoothstep(-2.,-.5,d)*.85*rim(n,p)+smoothstep(2.,0.,abs(d+11.))*.20*rim(-n,p));c*=1.-.35*smoothstep(-15.,-8.,d)*smoothstep(-2.,-6.,d);}
  // the name
  vec2 nq=(p-uBox.xy)/uBox.zw;
  if(d<0.&&nq.x>0.&&nq.x<1.&&nq.y>0.&&nq.y<1.){
    vec2 px=1./uBox.zw,drop=vec2(0.,uEm*.030)+(p-uLight)/uRes.x*uEm*.055;vec4 t=texture2D(tName,nq),h=texture2D(tName,nq-drop*px),k=texture2D(tName,nq-drop*1.7*px);
    c*=1.-.62*smoothstep(-uEm*.045,uEm*.02,h.r)*written(h.g);c+=AG*.055*smoothstep(-.8,.8,k.r)*written(k.g)*(.4+lamp(p,.3)); // shadow on the front of the glass, reflection from the back of it
    if(t.r>-1.){vec2 e=vec2(1.5,0.);vec2 g=vec2(texture2D(tName,nq+e*px).r-texture2D(tName,nq-e*px).r,texture2D(tName,nq+e.yx*px).r-texture2D(tName,nq-e.yx*px).r)/3.;
      float fresh=step(t.g,uPen),lit=mix(.62,1.,max(fresh,1.-uOld)),since=(uPen-t.g)*${WRITE.toFixed(2)},hot=fresh*exp(-since/.22);vec3 m=metal(p,t.r,g/max(length(g),.6),lit);
      m+=vec3(.62,.80,1.)*hot*(.9+.5*smoothstep(3.,0.,t.r))+vec3(1.)*fresh*exp(-since/.035);c=mix(c,min(m,1.25),smoothstep(-.55,.55,t.r)*written(t.g));}
    else if(t.r>-uEm*.12){float since=(uPen-t.g)*${WRITE.toFixed(2)};c+=vec3(.55,.72,1.)*step(0.,since)*exp(-since/.16)*exp(t.r/(uEm*.03))*.30;}}
  float td=length(p-uTip.xy);c+=vec3(.80,.90,1.)*uTip.z*(1.3*exp(-td*td/(uEm*uEm*.0011))+.22*exp(-td/(uEm*.15)));
  // the smaller, clearer piece that holds the buttons
  float f=rb(p,uPlate,uR.y);
  if(uCard>0.&&f<26.){vec3 b=c;if(f>0.)b*=1.-.34*exp(-f/9.);else{vec2 n=nrm(p,uPlate,uR.y);float e=clamp(1.+f/20.,0.,1.);b=frost(-n*e*e*e*46.,mix(9.,2.,e))*.62+vec3(.026,.029,.035);
      b+=AG*.055*smoothstep(uPlate.y+uPlate.w*.2,uPlate.y-uPlate.w,p.y)+AG*.05*lamp(p,.16);b+=AG*smoothstep(-1.9,-.5,f)*.80*rim(n,p)+AG*smoothstep(-9.,-1.,f)*.07;
      b=capsule(b,p,uB[0],uHov.x,1.);b=capsule(b,p,uB[1],uHov.y,0.);}
    c=mix(c,b,uCard);}
  c+=(grain(gl_FragCoord.xy)-.5)*.008;gl_FragColor=vec4(mix(bare,c,uOn*gone),1.);}`;

export class Gate {
  open = false;
  readonly pass = new ShaderPass({ uniforms: { tDiffuse: { value: null }, tName: { value: null }, uRes: { value: new THREE.Vector2(1, 1) }, uLight: { value: new THREE.Vector2() }, uPtr: { value: new THREE.Vector2() }, uHov: { value: new THREE.Vector2() }, uBox: { value: new THREE.Vector4(0, 0, 1, 1) }, uPane: { value: new THREE.Vector4() }, uPlate: { value: new THREE.Vector4() }, uB: { value: [new THREE.Vector4(), new THREE.Vector4()] }, uTip: { value: new THREE.Vector3() }, uR: { value: new THREE.Vector3(34, 30, 0) }, uEm: { value: 100 }, uPen: { value: -1 }, uOld: { value: 0 }, uGo: { value: 0 }, uOn: { value: 0 }, uCard: { value: 0 } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: FRAG });
  private U = this.pass.uniforms as Record<string, THREE.IUniform>; private el = document.querySelector<HTMLElement>('#gate')!; private q = <T extends HTMLElement>(s: string) => [...this.el.querySelectorAll<T>(s)]; private words = this.q('h1 span'); private plate = this.q('.plate')[0]; private buttons = this.q<HTMLButtonElement>('#go button'); private bar = this.q('.bar')[0];
  private x = -.15; private y = .3; private tx = 0; private ty = 0; private moved = -9; private t = 0; private done = 0; private shown = 0; private ready = false; private script?: Lettering; private hov = [0, 0]; private going = false; private then?: () => void; private late = 0; private began = 0;
  constructor() {
    addEventListener('pointermove', e => { this.tx = e.clientX / innerWidth; this.ty = e.clientY / innerHeight; this.moved = this.t; }, { passive: true });
    addEventListener('resize', () => { clearTimeout(this.late); this.late = window.setTimeout(() => this.measure(), 120); });
    this.buttons.forEach((b, i) => { const on = () => { this.hov[i] = 1; }, off = () => { this.hov[i] = 0; }; b.onpointerenter = on; b.onpointerleave = off; b.onfocus = () => { if (b.matches(':focus-visible')) on(); }; b.onblur = off; });
  }
  /** share of the files that have arrived */
  loaded(k: number) { this.done = Math.max(this.done, k); this.bar.style.transform = `scaleX(${this.done.toFixed(3)})`; }
  /** Everything is here: raise the glass and start writing. */
  start() { this.ready = true; this.el.classList.add('ready'); this.measure(); if (calm) { this.U.uPen.value = 2; this.U.uOn.value = this.U.uCard.value = 1; } else this.U.uPen.value = -.30; }
  private measure() {
    if (!this.ready || this.open) return; const W = innerWidth, H = this.el.clientHeight, U = this.U, bars = clamp((H - W / 2.2) / 2, 0, H * .11), m = Math.max(12, Math.min(W * .024, 40)), box = (v: THREE.Vector4, e: Element) => { const r = e.getBoundingClientRect(); v.set(r.left + r.width / 2, r.top + r.height / 2, r.width / 2, r.height / 2); };
    U.uRes.value.set(W, H); const top = bars + m, low = Math.max(bars + m, H - this.q('small')[0].getBoundingClientRect().top + 8); U.uPane.value.set(W / 2, (top + H - low) / 2, W / 2 - m, (H - top - low) / 2); U.uR.value.set(Math.min(44, W * .075), parseFloat(getComputedStyle(this.plate).borderRadius), 0);
    box(U.uPlate.value, this.plate); this.buttons.forEach((b, i) => box(U.uB.value[i], b));
    this.script?.tex.dispose(); this.script = lettering(this.words, phone ? 900 : 1500); U.tName.value = this.script.tex; U.uBox.value.copy(this.script.box); U.uEm.value = this.script.em;
  }
  frame(t: number, dt: number) {
    if (this.open && !this.going) return; this.t = t; const U = this.U, W = U.uRes.value.x, H = U.uRes.value.y, own = calm || t - this.moved > 2.4, ease = (k: number) => 1 - Math.exp(-dt * k);
    const X = own ? (calm ? .3 : .5 + .52 * Math.sin(t * .40 - 1.4)) : this.tx, Y = own ? .30 + (calm ? 0 : .12 * Math.sin(t * .71)) : this.ty; this.x += (X - this.x) * ease(own ? 1.4 : 5); this.y += (Y - this.y) * ease(own ? 1.4 : 5);
    U.uLight.value.set(this.x * W, this.y * H); U.uPtr.value.set(this.x - .5, this.y - .5); U.uHov.value.x += (this.hov[0] - U.uHov.value.x) * ease(12); U.uHov.value.y += (this.hov[1] - U.uHov.value.y) * ease(12);
    U.uOn.value = Math.min(1, U.uOn.value + dt / 1.1); U.uCard.value = clamp(U.uCard.value + (this.then ? -dt / .35 : dt / .8));
    if (this.began) U.uPen.value = (performance.now() - this.began) / 1000 / WRITE; else if (U.uPen.value < 1.6) U.uPen.value += dt / WRITE; this.tip(U.uPen.value); if (this.then && U.uPen.value > .93) { this.then(); this.then = undefined; }
    if (this.going) { U.uGo.value = Math.min(1, U.uGo.value + dt / (calm ? .6 : 1.5)); if (U.uGo.value >= 1) this.end(); }
  }
  private tip(pen: number) {
    const v = this.U.uTip.value as THREE.Vector3, s = this.script?.path.find(s => pen <= s.t1); if (!s || pen < 0 || !this.script) { v.z *= .8; return; }
    const k = clamp((pen - s.t0) / (s.t1 - s.t0)); v.set(s.a[0] + (s.b[0] - s.a[0]) * k, s.a[1] + (s.b[1] - s.a[1]) * k, pen < s.t0 ? .25 : 1);
  }
  /** Run the light through the name once more, then call back as the last stroke lands. */
  again(then: () => void) { this.el.classList.add('sing'); this.el.inert = true; this.U.uOld.value = 1; this.began = performance.now(); this.then = then; }
  /** The sheet comes towards the camera and passes it. */
  leave() { this.open = this.going = true; if (calm) this.U.uGo.value = .3; this.el.classList.add('off'); this.el.inert = true; }
  private end() { this.going = false; this.pass.enabled = false; this.script?.tex.dispose(); this.el.remove(); }
  /** For stills: put the pen and the exit at a given moment. */
  pose(t: number, pen: number, go = 0) { for (let i = 0; i < 120; i++) this.frame(t - 2 + i / 60, 1 / 60); this.U.uPen.value = pen; this.U.uOn.value = this.U.uCard.value = 1; this.U.uGo.value = go; this.U.uTip.value.z = 0; this.tip(pen); }
}

