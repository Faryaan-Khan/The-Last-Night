import * as THREE from 'three';
import { HASH, clamp, mix, phone, ss } from '../shared';
/**
 * Le Morne itself: the photograph the painting was made from, and the same place from above, both laid on the real ground from height data.
 * Each picture is two sheets, the mountain and what lies behind and around it, standing at their true distances, so the way from one to the other is one flight.
 * Lengths are kilometres, x east, y north, z up.
 */
type Shot = { o: number[]; fw: number[]; r: number[]; u: number[]; l: number; rr: number; t: number; b: number; box: number[]; top: number };
type Pose = { o: THREE.Vector3; q: THREE.Quaternion; l: number; r: number; t: number; b: number };
const V3 = THREE.Vector3, v3 = (a: number[]) => new V3(a[0], a[1], a[2]);
const VERT = 'varying vec2 u;varying vec3 w;void main(){u=uv;w=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}';
const FRAG = `varying vec2 u;varying vec3 w;uniform sampler2D tPic,tFill,tCut;uniform float uT,uA,uEdge,uFront,uWhich,uK,uNear,uLow;uniform vec3 uEye;${HASH}
void main(){
  float cut=mix(texture2D(tCut,u).r,texture2D(tCut,u).g,uWhich);vec3 k=texture2D(tPic,u).rgb;float far=length(w-uEye);
  // the sea moves: ripples bend the light, the sun glints on them, less with distance
  float wet=(1.-uFront)*(1.-smoothstep(.001,.006,abs(w.z)))*smoothstep(.02,.12,min(k.g,k.b)-k.r)*uNear;vec2 p=w.xy*1000./26.;
  vec2 r=vec2(vn(p+uT*vec2(.5,.8)),vn(p*1.1-uT*vec2(.7,.4)))-.5;r+=.6*(vec2(vn(p*3.1+uT*1.3),vn(p*2.8-uT*1.1))-.5);float fine=1./(1.+far*far*.35);
  vec3 c=mix(k,texture2D(tPic,u+r*wet*vec2(.0032,.0026)*fine).rgb,step(.001,wet));vec2 g=w.xy*1000./5.;float n=vn(g+r*2.+uT*.9)*.6+vn(g*2.7-uT*1.4)*.4-.5;c*=1.+wet*fine*(r.y*.14+n*.30*smoothstep(1.6,.3,far));
  c+=pow(vn(g*vec2(1.7,.8)+uT*1.6)*vn(g*vec2(1.5,.7)-uT*1.3),5.)*wet*fine*smoothstep(1.2,.2,far)*.5*smoothstep(.25,.7,k.g);
  // low over the water the photograph only gives the colour; the waves are made here, each as soon as it is wide enough to be seen
  if(uLow>0.&&uFront<.5){vec2 m=w.xy*1000.;float px=length(fwidth(m))*.7;vec2 s=vec2(0.);float L=46.,A=.34;mat2 R=mat2(.80,.60,-.60,.80);vec2 q=m;
    for(int i=0;i<9;i++){float see=smoothstep(.34,.10,px/L);if(see>0.){vec2 a=q/L+uT*vec2(.10,.16)*sqrt(46./L)*.5;float n0=vn(a),h=1.-abs(n0*2.-1.);vec2 g=vec2(vn(a+vec2(.09,0.)),vn(a+vec2(0.,.09)))-n0;s+=g*(1.4-h*.6)*A*see*7.;}q=R*q+7.3;L*=.47;A*=.86;}
    vec3 N=normalize(vec3(-s*.55,1.)),I=normalize(w-uEye),F=reflect(I,N);float fr=.02+.98*pow(1.-max(0.,dot(-I,N)),5.);vec3 up=mix(vec3(.62,.78,.92),vec3(.20,.42,.72),clamp(F.z,0.,1.)),sun=normalize(vec3(.45,.30,.84));
    float sheen=dot(s,vec2(.7,.5));vec3 wtr=k*(1.+sheen*.75)+vec3(.01,.13,.17)*smoothstep(.10,.9,sheen);wtr=mix(wtr,up,clamp(fr*1.1,0.,.75));wtr+=vec3(1.,.97,.88)*(pow(max(0.,dot(F,sun)),420.)*.9+pow(max(0.,dot(F,sun)),30.)*.07);
    c=mix(c,wtr,uLow*smoothstep(.01,.07,min(k.g,k.b)-k.r)*(1.-smoothstep(.001,.006,abs(w.z))));}
  if(uFront<.5){vec4 f=texture2D(tFill,u);c=mix(c,f.rgb,f.a);}
  float a=uA*mix(1.,cut,uFront);vec2 e=smoothstep(vec2(0.),vec2(.07,.20),u);e.x*=smoothstep(1.,.93,u.x);a*=mix(1.,e.x*e.y,uEdge*(1.-uFront));
  gl_FragColor=vec4(pow(max(c,0.),vec3(2.2))*uK*.52,a);}`;
export class Morne {
  scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(); private at: { sea: Shot; air: Shot } | null = null; private mats: THREE.ShaderMaterial[][] = []; private sea!: Pose; private air!: Pose;
  private all = { uT: { value: 0 }, uK: { value: 1 }, uNear: { value: 0 }, uLow: { value: 0 }, uEye: { value: new V3() }, tCut: { value: null as THREE.Texture | null } };
  /** a cloud on the way up; behind it one photograph gives place to the other */
  private veil = { uK: this.all.uK, uMist: { value: 0 }, uRush: { value: 0 }, uAsp: { value: 1.7 } };
  private mist = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: this.veil, transparent: true, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 n;void main(){n=position.xy;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `varying vec2 n;uniform float uK,uMist,uRush,uAsp;${HASH}
    float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;a*=.5;}return s;}
    void main(){vec2 p=n*vec2(uAsp,1.)*.6+vec2(.05,.12);float d=0.;for(int i=0;i<3;i++){float z=fract(uRush*.55+float(i)/3.),s=mix(2.6,.30,z);d+=smoothstep(.36,.74,fb(p*s+float(i)*17.))*sin(z*3.1416);}
      float D=clamp(uMist*uMist*1.15+uMist*(d*1.1-.12),0.,1.),l=fb(p*1.3+uRush*.8);vec3 c=mix(vec3(.60,.72,.84),vec3(.97,.98,.99),smoothstep(.22,.74,l+n.y*.18));gl_FragColor=vec4(pow(c,vec3(2.2))*uK*.52*1.02,smoothstep(0.,1.,D));}` }));
  /** under the surface: sand running down on every side into the dark, the light left behind above, and the air we took along */
  private under = { uK: this.all.uK, uT: this.all.uT, uIn: { value: 0 }, uFar: { value: 0 }, uAsp: this.veil.uAsp };
  private deep = new THREE.Mesh(this.mist.geometry, new THREE.ShaderMaterial({ uniforms: this.under, transparent: true, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 n;void main(){n=position.xy;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `varying vec2 n;uniform float uK,uT,uIn,uFar,uAsp;${HASH}
    float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;a*=.5;}return s;}
    // the air we took along: small round beads of every size, drawn out along their way, a few near and large
    float air(vec2 v,float run,float many){float o=0.;for(int i=0;i<5;i++){float z=fract(run+float(i)*.2),s=mix(34.,3.2,sqrt(z));vec2 q=v*s+float(i)*9.7,c=floor(q),f=q-c-.5,r=vec2(h1(c),h1(c+4.1))-.5;float big=h1(c+8.3),R=.035+.17*big*big*big;vec2 e=f-r*.6,w=normalize(c+.5-float(i)*9.7+1e-3);e-=w*dot(e,w)*.42*(1.-big*big);float d=length(e)/R;
      o+=(exp(-d*d*1.6)*.35+smoothstep(.75,0.,length(e/R+vec2(.25,-.35)))*.9+smoothstep(.30,0.,abs(d-.82))*.16)*step(1.-many*(.35+.5*vn(q*.31)),h1(c+2.7))*sin(z*3.1416)*(1.-.45*big);}return o;}
    void main(){vec2 p=n*vec2(uAsp,1.)*.6,v=p-vec2(.03,-.20);float r=length(v)+1e-4,l=log(r);vec2 d=v/r;
      float run=uFar*2.6+uT*.05;vec2 bend=vec2(vn(d*2.+l*.9+run*.6),vn(d*2.3-l*.8+4.+run*.5))-.5;
      float a=fb(d*5.5+bend*1.3+vec2(l*.55-run*.9,l*.35)),b=fb(d*15.+bend*2.6+vec2(l*.9-run*1.7,3.-l*.5)),sand=smoothstep(.36,.78,a*.68+b*.42)*(.55+.75*b);
      float wall=smoothstep(.05,.85,r+.22*(a-.5)),top=smoothstep(-.55,.75,n.y+.35*(a-.5));
      vec3 c=mix(vec3(.002,.008,.050),vec3(.006,.085,.245),wall);c=mix(c,vec3(.10,.46,.56),wall*sand*(.35+.65*top));c+=vec3(.16,.20,.15)*wall*wall*sand*sand*top;
      float ray=pow(vn(vec2(atan(v.x,v.y+1.6)*9.+uT*.05,uT*.08))*.6+vn(vec2(atan(v.x,v.y+1.6)*23.-uT*.07,4.))*.4,2.2);c+=vec3(.10,.42,.50)*ray*top*(1.-uFar)*.55;
      if(uFar<.98)c+=vec3(.52,.80,.86)*air(v,uIn*.45+uFar*1.3+uT*.05,mix(1.,.10,smoothstep(0.,.42,uFar)))*(1.-uFar);
      float lost=smoothstep(0.,1.,uFar);c*=mix(1.,exp(-dot(n,n)*1.5)*.55,lost)*(1.-smoothstep(.55,1.,uFar));
      // breaking through: white water over the whole view at once, and it clears from us as fast as it came
      float A=1.;if(uIn<1.){float rad=smoothstep(.06,.55,r)*.5;vec2 out_=v*(1.-uIn*.45);float n1=mix(fb(out_*7.+1.7),fb(d*7.+vec2(l*2.2-uIn*3.)),rad),n2=mix(fb(out_*13.+fb(out_*6.)*1.6+8.),fb(d*13.+vec2(l*3.-uIn*5.,2.)),rad*.7);A=smoothstep(0.,.22,uIn*2.3-n1*1.05-.12);float gone=smoothstep(0.,.42,(uIn-.36)*2.6-n2*1.15);
      c=mix(mix(vec3(.03,.26,.44),vec3(.68,.87,.92),smoothstep(.28,.74,n1*.35+n2*.65)),c,gone);}
      gl_FragColor=vec4(pow(max(c,0.),vec3(1.35))*uK*.52,A);}` }));
  textures: THREE.Texture[] = [];
  build(d: { nx: number; ny: number; sea: Shot; air: Shot }, bin: ArrayBuffer, t: Record<string, THREE.Texture>) {
    this.at = d; const { nx, ny } = d, n = nx * ny, raw = new Uint16Array(bin); this.all.tCut.value = t.cut; this.textures = Object.values(t);
    (['sea', 'air'] as const).forEach((name, i) => {
      const s = d[name], u = { ...this.all, tPic: { value: t[name] }, tFill: { value: t[name + 'b'] }, uWhich: { value: i }, uA: { value: 1 }, uEdge: { value: 0 } };
      this.mats[i] = [0, 1].map(front => {
        const m = new THREE.ShaderMaterial({ uniforms: { ...u, uFront: { value: front } }, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide }), g = new THREE.BufferGeometry(), v = new Float32Array(n * 3), uv = new Float32Array(n * 2), ix: number[] = [], [x0, y0, x1, y1] = front ? s.box : [0, 0, 1, 1];
        // the sheets go on past their picture, above and to the sides, with the colour of the edge: sky and haze
        const past = (n: number, i: number, more: number, end: number) => front ? i / (n - 1) : i === 0 ? -more : i === n - 1 ? 1 + end : (i - 1) / (n - 3);
        for (let j = 0; j < ny; j++) for (let k = 0; k < nx; k++) { const e = j * nx + k, a = mix(x0, x1, past(nx, k, .8, .8)), b = mix(y0, y1, past(ny, j, 1.6, 0)), D = 1 / (raw[(i * 2 + front) * n + e] / 65535 * s.top), tx = mix(s.l, s.rr, a), ty = mix(s.t, s.b, b); for (let c = 0; c < 3; c++) v[e * 3 + c] = s.o[c] + D * (s.fw[c] + tx * s.r[c] + ty * s.u[c]); uv[e * 2] = a; uv[e * 2 + 1] = 1 - b; if (k < nx - 1 && j < ny - 1) ix.push(e, e + nx, e + 1, e + 1, e + nx, e + nx + 1); }
        g.setAttribute('position', new THREE.BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(ix); const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = (1 - i) * 2 + front; this.scene.add(o); return m;
      });
    });
    this.mist.frustumCulled = false; this.mist.renderOrder = 8; this.scene.add(this.mist); this.deep.frustumCulled = false; this.deep.renderOrder = 9; this.scene.add(this.deep);
    const pose = (s: Shot): Pose => ({ o: v3(s.o), q: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(v3(s.r), v3(s.u), v3(s.fw).negate())), l: s.l, r: s.rr, t: s.t, b: s.b }); this.sea = pose(d.sea); this.air = pose(d.air);
  }
  /** @param w,h half of the painting's width and height that show, as a share of the whole @param q the way: 0 at the canvas, 1 above the reef, 2 at the surface of the falling water, 3 lost in it */
  look(w: number, h: number, q: number, asp: number, t: number, px: number, py: number) {
    const { sea, air, cam } = this, a = clamp(q), b = clamp(q - 1), k = a * a * (3 - 2 * a), rise = ss(.15, 1, a), W = (sea.r - sea.l), H = (sea.t - sea.b), cx = (sea.l + sea.r) / 2, cy = (sea.t + sea.b) / 2;
    const th = Math.min((air.t - air.b) / 2, (air.r - air.l) / 2 / asp) * .93, tw = th * asp, fall = b * b * (1.6 - .6 * b), z = mix(1, .86, ss(0, .6, b));
    // the lens: exactly the piece of the painting that showed, then a plain one
    const turn = ss(.34, 1, a), near = 1 - .15 * ss(0, .34, a), hw = mix(W * w * near, tw, turn) * z, hh = mix(H * h * near, th, turn) * z, ox = mix(cx, -.16 * clamp(1.4 - asp), turn), oy = mix(cy, 0, turn), N = .0008; cam.projectionMatrix.makePerspective((ox - hw) * N, (ox + hw) * N, (oy + hh) * N, (oy - hh) * N, N, 80); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    const o = new V3(mix(sea.o.x, air.o.x, k), mix(sea.o.y, air.o.y, k), mix(sea.o.z, air.o.z, rise)), g = sea.q.clone().slerp(air.q, turn); o.x += (Math.sin(t * .21) * .006 + px * .02) * k; o.z += Math.sin(t * .33) * .004 * k - py * .01 * k;
    if (b > 0) { // one long fall onto the blue that seems to pour into the deep: the nearer, the steeper
      const [gx, gy] = this.goal, high = Math.exp(-4.0 * fall), wide = high * (1 - .55 * ss(.1, .9, b)), to = new V3(gx, gy, 0), from = o.clone(), m = new THREE.Matrix4(); o.set(gx + (from.x - gx) * wide, gy + (from.y - gy) * wide, from.z * high); m.lookAt(o, to, new V3(0, 0, 1)); g.slerp(new THREE.Quaternion().setFromRotationMatrix(m), ss(0, .75, b)); }
    this.all.uLow.value = ss(.35, .75, b); this.under.uIn.value = clamp((q - 1.93) / .14); this.under.uFar.value = clamp((q - 2.03) / .97); this.deep.visible = q > 1.93; const hid = q > 2.075; for (const m of this.mats[1]) m.visible = !hid; // nothing shows through the deep
    cam.position.copy(o); cam.quaternion.copy(g); cam.updateMatrixWorld(); cam.matrixWorldInverse.copy(cam.matrixWorld).invert(); this.all.uEye.value.copy(o); this.all.uT.value = t;
    const [A] = this.mats; for (const m of A) { m.uniforms.uA.value = 1 - ss(.46, .54, a); m.uniforms.uEdge.value = ss(.28, .37, a); m.visible = m.uniforms.uA.value > .002; }
    const c = ss(.20, .46, a) * (1 - ss(.53, .71, a)); this.mist.visible = c > .002; this.veil.uMist.value = c; this.veil.uRush.value = a * 2.6 + t * .015; this.veil.uAsp.value = asp;
  }
  /** where the sand falls, on the map */ goal = [5.63, -5.70];
  set light(k: number) { this.all.uK.value = k; } set live(k: number) { this.all.uNear.value = k; }
  file = (n: string) => n + (phone ? '-phone.webp' : '.webp');
}
