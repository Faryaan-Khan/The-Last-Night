import * as THREE from 'three';
import { FULL, HASH, view } from './shared';
/**
 * The grand piano by the side window. Black lacquer has almost no colour of its own, so nearly everything seen on it is a mirror picture:
 * every point follows its own reflected ray into the room and out through the glass to the living city, so a shell runs along the rim
 * while it burns. The raised lid mirrors the strings, which are path traced from above (tools/blender/piano.py).
 */
const O = [-5.95, 4.05], TURN = 12 * Math.PI / 180, WIDE = 1.48, LONG = 2.11, BACK = .30;
/** Where the old stand-in was baked into the room, and the stretch of floor the shadow picture covers. */
export const PIANO = new THREE.Box3(new THREE.Vector3(-6.9, 0, .8), new THREE.Vector3(-4.2, 2.4, 5.2)), SHADE = new THREE.Vector4(-8, .9, 5.1, 5.5);

/** The room as a ray meets it: glass to the city, stone, walls and the two warm lamps. Shared by the lacquer and the brass. */
const ROOM = `uniform sampler2D tAll,tCity;uniform vec4 uF,uAll;uniform vec3 uIn;
vec3 town(vec3 d,float lod){vec2 q=vec2(atan(d.x,-d.z),asin(clamp(d.y,-1.,1.))),a=(q-uAll.xz)/(uAll.yw-uAll.xz);vec3 c=textureLod(tAll,clamp(a,.004,.996),lod).rgb;
  float out_=max(max(a.x-1.,-a.x),0.)*2.5;return min(c,vec3(7.))*exp(-out_*4.);}
vec3 lamps(vec3 p,vec3 d){vec3 l=vec3(6.6,1.65,1.7)-p;float t=max(dot(l,d),0.);vec3 o=p+d*t-vec3(6.6,1.65,1.7);float s=smoothstep(.24,.10,length(o.xz))*smoothstep(.20,.13,abs(o.y));return vec3(1.,.56,.24)*(s*2.2+.05*exp(-dot(o,o)*1.6));}
float bars(vec3 h,bool front){float a=front?abs(mod(h.x+8.+1.6,3.2)-1.6):abs(mod(h.z-.03+1.30875,2.6175)-1.30875);return smoothstep(.022,.040,a)*smoothstep(.05,.075,h.y)*smoothstep(4.91,4.88,h.y);}
vec3 glassOr(vec3 h,vec3 d,int w,float lod){ // what a ray sees when it ends on one of the walls
  if(w<2){float b=bars(h,w==0);return mix(vec3(.010,.009,.010)+uIn*.02,town(d,lod)*.86,b);}
  if(w==2){float fin=.45+.55*smoothstep(.2,.45,abs(fract(h.z/.15)-.5));return vec3(.085,.040,.018)*fin*(.25+1.6/(1.+dot(h-vec3(7.5,1.6,1.7),h-vec3(7.5,1.6,1.7))*.5));}
  if(w==3)return vec3(.012,.010,.009);
  float cove=exp(-abs(abs(h.x)-6.9)*2.2);return vec3(.020,.017,.016)+vec3(1.,.58,.28)*.060*cove+uIn*.018;}
int hit(vec3 p,vec3 d,out float t){vec3 k=1./(abs(d)+1e-5);float tx=d.x<0.?(p.x+8.)*k.x:(8.-p.x)*k.x,tz=d.z<0.?p.z*k.z:(10.5-p.z)*k.z,ty=d.y<0.?p.y*k.y:(5.-p.y)*k.y;t=min(tx,min(ty,tz));
  if(t==tz)return d.z<0.?0:3;if(t==tx)return d.x<0.?1:2;return d.y<0.?5:4;}
vec3 around(vec3 p,vec3 d,float lod){float t;int w=hit(p,d,t);vec3 h=p+d*t;if(w<5)return glassOr(h,d,w,lod)+lamps(p,d);
  // polished stone: a dark slab with the window in it once more
  vec3 r=vec3(d.x,-d.y,d.z);float t2;h.y=.001;int w2=hit(h,r,t2);float fr=.09+.75*pow(1.-clamp(r.y,0.,1.),4.);return (w2<5?glassOr(h+r*t2,r,w2,lod+2.)+lamps(h,r):vec3(0.))*fr+uIn*.030/(1.+h.z*.35);}`;

// kinds of surface in piano.glb: 0 lacquer, 1 iron plate, 2 brass, 3 ivory, 4 ebony, 5 leather, 6 felt, 7 paper, 8 glow
export class Piano {
  mesh?: THREE.Mesh; readonly box = PIANO; private u: Record<string, THREE.IUniform>;
  /** @param all the whole horizon in one small picture; @param city the sharp stretch in view; @param inside light in the room from the fireworks */
  constructor(all: THREE.Texture, city: THREE.Texture, inside: { value: THREE.Vector3 }, exposure: { value: number }) {
    this.u = { tAll: { value: all }, tCity: { value: city }, uF: view, uAll: { value: FULL }, uIn: inside, tTop: { value: null }, uTop: { value: 1 }, uSoft: { value: 1 }, uK: exposure };
  }
  /** Unpack piano.glb: positions in twentieths of a millimetre, normals, soft light and the material of every corner. */
  build(file: ArrayBuffer, top: THREE.Texture) {
    const data = file.slice(28 + new DataView(file).getUint32(12, true)); // past the container's two headers and its note
    const d = new DataView(data), n = d.getUint32(0, true), m = d.getUint32(4, true), f = [8, 12, 16, 20, 24, 28].map(o => d.getFloat32(o, true)), q = new Int16Array(data, 32, n * 4), nor = new Int8Array(data, 32 + n * 8, n * 4), lit = new Uint8Array(data, 32 + n * 12, n * 4), pos = new Float32Array(n * 3), kind = new Float32Array(n);
    for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) pos[i * 3 + k] = f[k] + q[i * 4 + k] * f[3]; kind[i] = q[i * 4 + 3]; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(nor, 4), 3, 0, true)); g.setAttribute('lit', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(lit, 4), 3, 0, true)); g.setAttribute('kind', new THREE.BufferAttribute(kind, 1)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(data, 32 + n * 16, m), 1));
    this.u.tTop.value = top; this.u.uSoft.value = f[4]; this.u.uTop.value = f[5];
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: 'attribute vec3 lit;attribute float kind;varying vec3 w,n,l;varying float m;void main(){w=position;n=normal;l=lit;m=kind;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 w,n,l;varying float m;uniform sampler2D tTop;uniform float uTop,uSoft,uK;${HASH}${ROOM}
      const vec2 U=vec2(${Math.cos(TURN)},${Math.sin(TURN)}),V=vec2(${Math.sin(TURN)},${-Math.cos(TURN)});
      vec2 own(vec3 p){vec2 q=p.xz-vec2(${O[0]},${O[1]});return vec2(dot(q,U),dot(q,V));} // the piano's own measures
      vec4 strings(vec2 q){vec2 a=vec2(q.x/${WIDE},(q.y-${BACK.toFixed(2)})/${(LONG - BACK).toFixed(2)});if(a.x<0.||a.x>1.||a.y<0.||a.y>1.)return vec4(0.);vec4 c=texture2D(tTop,a);return vec4(c.rgb*c.rgb*uTop,smoothstep(.4,.6,c.a));}
      void main(){int k=int(m+.5);vec3 I=normalize(w-cameraPosition),N=normalize(n);if(dot(N,I)>0.)N=-N;vec3 soft=l*l*uSoft*uK,warm=soft*(1.+.6*uIn);vec2 q=own(w);vec3 c;
        if(k==0){ // lacquer: a clear, deep coat with the faintest wave in it, rubbed by hand
          vec3 wave=vec3(vn(w.xz*5.+w.y*4.)-.5,vn(w.xy*5.+7.)-.5,vn(w.zy*5.+3.)-.5)*.010;N=normalize(N+wave);vec3 R=reflect(I,N);float c1=clamp(-dot(I,N),0.,1.),fr=.13+.87*pow(1.-c1,5.);
          vec3 r=around(w,R,.6)*.85+around(w,R,4.6)*.45+(uIn-vec3(.2,.16,.15))*.016; // a sharp picture in the coat, and the soft shine of the polish round it
          float rim=smoothstep(.02,.12,length(fwidth(N)));r+=rim*(vec3(.05,.042,.038)+uIn*.035);
          if(w.y>1.0&&R.y<-.01){vec3 h=w+R*((w.y-.915)/-R.y);vec4 s=strings(own(h));r=mix(r,s.rgb*uK*1.5+r*.12,s.a);}
          else if(w.y<1.0&&R.y>.01){vec2 g=own(w+R*(1.2-w.y)/R.y);if(q.x>.06&&q.x<1.42&&q.y>.42&&g.x>0.&&g.x<1.4)r*=.35;} // inside the case the lid stands in the way of the room
          float fine=.96+.08*vn(w.xz*90.+w.y*60.);c=r*fr*fine+warm*.8;}
        else if(k==1){vec4 s=strings(q);vec3 R=reflect(I,N);float top_=smoothstep(.3,.8,N.y);c=mix(vec3(.30,.17,.06)*.12,s.rgb,top_*s.a)*uK+vec3(.80,.52,.22)*around(w,R,3.)*.10*(1.-top_*.6);}
        else if(k==2){vec3 R=reflect(I,N);float g=vn(w.xz*70.+w.y*40.);c=vec3(.80,.60,.34)*(around(w,R,1.6+g)*.62+warm*vec3(.42,.46,.52)+.003);}
        else if(k==8)c=vec3(1.,.66,.34)*3.;
        else{float gl=k==3?.05:k==4?.04:k==5?.05:0.;vec3 a=vec3(1.);float grain_=1.;
          if(k==5){float p=vn(w.xz*190.+w.y*90.)*.5+vn(w.xz*70.)*.5;grain_=.72+.56*p;N=normalize(N+(vec3(vn(w.xz*160.),0.,vn(w.xz*160.+5.))-vec3(.5,0.,.5))*.10);}
          if(k==7){float s=fract(w.y*26.),line=smoothstep(.05,.02,abs(fract(s*7.)-.5))*step(s,.70)*.45;a=vec3(1.-line);}
          float fr=gl+.5*pow(1.-clamp(-dot(I,N),0.,1.),5.);c=warm*a*grain_+(gl>0.?around(w,reflect(I,N),k==5?4.5:3.)*fr*(k==5?.6:1.):vec3(0.));}
        gl_FragColor=vec4(c,1.);}` })); // one draw call for the whole instrument
    return this.mesh;
  }
}
