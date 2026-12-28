import * as THREE from 'three';
import { HASH } from '../shared';
/**
 * The painting that comes alive, and the way over the reef behind it.
 * One description of the picture serves both the canvas on the wall and the flight into it: every point is looked up along the line of
 * sight from where the painter stood, so there is no cut when the frame leaves the picture. Past the lower edge of the canvas the sea
 * goes on as a second painting, laid flat on the water, with the sand that seems to pour into the deep.
 */
export const TALL = .84, HORIZON = .345, ASPECT = 1536 / 1006;
/** The stretch of water the second painting covers: middle, size, in heights of the eye above the sea. */
export const FALL = { x: 0, z: -2.72, size: 3.3 };
const SEA = `uniform sampler2D t,tMask,tFall,tFlow,tReal;uniform float uReal;uniform float uT,uLive,uK,uDay,uWide;${HASH}
const float TALL=${TALL.toFixed(3)},HZ=${HORIZON.toFixed(3)},ASP=${ASPECT.toFixed(5)};const vec3 E0=vec3(0.,1.,0.);
vec3 pic(vec2 u){return pow(texture2D(t,u).rgb,vec3(2.2));}
vec3 two(vec2 u,vec2 d,float ph){float a=fract(ph),b=fract(ph+.5);return mix(pic(u-d*(a-.5)),pic(u-d*(b-.5)),abs(a*2.-1.));} // two copies carried along in turn: movement without a jump
// relief of the paint, lit from above, the same as on the wall
vec3 ridge(vec2 u,vec3 c){vec2 e=vec2(0.,1./1006.);float a=dot(texture2D(t,u+e).rgb-texture2D(t,u-e).rgb,vec3(.33));float k=1.-smoothstep(0.,.7,uReal);return c*(1.+a*-1.6*k)+vec3(1.,.8,.55)*max(0.,-a)*.06*k;}
vec3 canvas(vec2 u){
  vec3 m=texture2D(tMask,u).rgb;float sky=m.g,sea=m.r,far=clamp((HZ-u.y)/HZ,0.,1.);
  // the strokes themselves loosen first: each one leans a little to and fro
  vec2 q=u*vec2(ASP,1.);vec2 lean=vec2(gn(q*34.+vec2(uT*.31,0.)),gn(q*34.+vec2(7.,uT*.27)))*.0042*uLive*(.35+.65*max(sky,sea));
  vec2 v=u+lean;
  float swell=sin(far*62./(.25+far)-uT*1.15+gn(q*5.)*4.);v.y+=swell*.0022*sea*uLive*(.3+far);
  vec3 c=two(v,vec2(.020,.0015)*sky*uLive+vec2(.006,-.010*(.2+far))*sea*uLive,uT*mix(.055,.16,sea));
  c=ridge(u,c);
  // light running over the water, and foam that keeps arriving at the reef and the beach
  float glint=smoothstep(.36,.62,gn(vec2(q.x*70.,q.y*190.)+vec2(uT*.35,-uT*1.1))+.25*gn(q*9.-uT*.15));c+=vec3(.75,1.,.95)*glint*sea*uLive*.22*(.25+far);
  float b=m.b,wash=fract(uT*.115+gn(q*3.)*1.2);float broken=smoothstep(.42,.75,vn(q*vec2(150.,260.)+vec2(uT*.4,0.))*.55+vn(q*vec2(38.,70.)-uT*.12)*.45);float line=smoothstep(.16,.0,abs(b-.62-wash*.34))*(1.-wash)*smoothstep(.0,.15,wash)*step(.02,b);c=mix(c,vec3(.80,.93,.92),line*broken*.42*uLive*max(sea,.0));
  // the same view as it is in life: the strokes sink into it, first where the picture is quiet, and nothing moves from its place
  if(uReal>0.){vec3 r=pow(texture2D(tReal,u+lean*(1.-uReal)).rgb,vec3(2.2));c=mix(c,r,smoothstep(0.,1.,clamp(uReal*1.35-.35*vn(q*3.+5.),0.,1.)));}
  return c;}
// the water beyond the canvas: the second painting, its sand carried along the way it falls
vec3 deep(vec2 p){
  vec2 u=vec2((p.x-(${FALL.x.toFixed(2)}))/${FALL.size.toFixed(2)}+.5,-(p.y-(${FALL.z.toFixed(2)}))/${FALL.size.toFixed(2)}+.5);vec4 f=texture2D(tFlow,u);vec2 d=(f.rg*2.-1.);float s=f.b;float a=fract(uT*.11),b=fract(a+.5);vec2 w=vec2(gn(p*24.+uT*.3),gn(p*24.-uT*.27+5.))*.0016;
  vec2 h=d*.030*s;vec3 c=mix(texture2D(tFall,u+w-h*(a-.5)).rgb,texture2D(tFall,u+w-h*(b-.5)).rgb,abs(a*2.-1.));c=pow(c,vec3(2.2));
  float n=gn(p*3.1)*.5+gn(p*9.)*.25+gn(p*27.)*.12;vec3 open=mix(vec3(.03,.42,.50),vec3(.30,.66,.58),smoothstep(-.25,.55,n+gn(p*1.1+4.)*.8));open=mix(open,vec3(.004,.10,.25),smoothstep(-2.75,-3.45,p.y+n*.5));vec2 v=u+vec2(gn(p*2.3),gn(p*2.3+7.))*.10+vec2(gn(p*7.),gn(p*7.+3.))*.03,e=smoothstep(vec2(0.),vec2(.20),v)*smoothstep(vec2(1.),vec2(.80),v);e=max(e,0.);
  c=mix(open,c,e.x*e.y);
  float net=1.-abs(gn(p*13.+vec2(uT*.35,uT*.22))+gn(p*21.-vec2(uT*.28,-uT*.31)))*2.6;c*=1.+.34*smoothstep(.55,1.,net)*(1.-.75*f.a); // sunlight bent by the ripples, weaker where it is deep
  return c;}
vec3 world(vec3 o,vec3 r){
  vec3 c;if(r.y<0.&&(o.y/-r.y)*-r.z-o.z<9.){vec3 P=o+r*(o.y/-r.y),e=P-E0;float z=max(-e.z,1e-3);vec2 u=vec2(e.x/z/(TALL*ASP)+.5,e.y/z/TALL+HZ);float k=smoothstep(.0,.0004+.075*uWide,u.y)*step(e.z,-.05);
    float side=mix(1.,smoothstep(.0,.05,u.x)*smoothstep(1.,.95,u.x),uWide);vec3 near=k<1.?deep(P.xz):vec3(0.);c=k>0.?mix(near,canvas(clamp(vec2(1.-abs(1.-abs(u.x)),u.y),.002,.998)),k):near;c=mix(c,mix(c,vec3(.02,.42,.50)*(.8+.5*gn(P.xz*4.)),.55),(1.-side)*k);}
  else{float k=(-6.4-o.z)/min(r.z,-1e-3);vec3 e=o+r*k-E0;vec2 u=vec2(e.x/-e.z/(TALL*ASP)+.5,e.y/-e.z/TALL+HZ);c=canvas(clamp(vec2(1.-abs(1.-abs(u.x)),u.y),.002,.998));}
  return c;}`;
export class Isle {
  u = { t: { value: null as THREE.Texture | null }, tMask: { value: null as THREE.Texture | null }, tFall: { value: null as THREE.Texture | null }, tFlow: { value: null as THREE.Texture | null }, /** the photograph the painting was made from, and how much of it shows */ tReal: { value: null as THREE.Texture | null }, uReal: { value: 0 }, /** how much of this scene covers the one below it */ uOver: { value: 1 }, uT: { value: 0 }, uLive: { value: 0 }, uK: { value: 1 }, uDay: { value: 0 }, uFire: { value: new THREE.Vector3() },
    uEye: { value: new THREE.Vector3(0, 1, 0) }, uTurn: { value: new THREE.Matrix3() }, uLens: { value: new THREE.Vector3() }, uDark: { value: 0 }, /** 0 while only the canvas shows, 1 once the view leaves it */ uWide: { value: 0 } };
  scene = new THREE.Scene(); /** the same picture again, to be laid over the flight */ over!: THREE.Mesh;
  /** What hangs on the wall. */
  wall = new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 u;uniform vec3 uFire;${SEA}void main(){vec3 c=canvas(u);c*=mix(vec3(1.,.93,.82),vec3(1.),uDay);c=mix(c,vec3(dot(c,vec3(.3,.6,.1))),.10*(1.-uDay));float lamp=mix(.66,1.05,smoothstep(0.,1.,u.y))*(1.-.35*pow(abs(u.x-.5)*2.,2.));gl_FragColor=vec4(c*mix(lamp*.44*uK,uK*.52,uDay)+c*uFire,1.);}` });
  constructor() {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: this.u, depthTest: false, depthWrite: false, transparent: true, vertexShader: 'varying vec2 n;void main(){n=position.xy;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: `varying vec2 n;uniform vec3 uEye,uLens;uniform mat3 uTurn;uniform float uDark,uOver;${SEA}void main(){vec3 r=normalize(uTurn*vec3(n.x*uLens.x,n.y*uLens.y+uLens.z,-1.));vec3 c=world(uEye,r)*uK*.52;float v=dot(n,n);c*=mix(1.,exp(-v*2.2)*.9,uDark*.9)*(1.-uDark*uDark);gl_FragColor=vec4(c,uOver);}` }));
    m.frustumCulled = false; this.scene.add(m); this.over = new THREE.Mesh(m.geometry, m.material); this.over.frustumCulled = false; this.over.renderOrder = 9; this.over.visible = false;
  }
  /** @param half how much of the canvas shows, as half its width and height, when the camera stands square to it */
  look(eye: number[], pitch: number, yaw: number, w: number, h: number, shift: number) { this.u.uEye.value.set(eye[0], eye[1], eye[2]); this.u.uTurn.value.setFromMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(pitch, yaw, 0, 'YXZ'))); this.u.uLens.value.set(w, h, shift); }
}
