import * as THREE from 'three';
import { HASH } from '../shared';
/**
 * The painting that comes alive on the wall, until its strokes have sunk into the photograph it was made from. From there src/two/morne.ts goes on.
 */
const TALL = .84, HORIZON = .345, ASPECT = 1536 / 1006;
const SEA = `uniform sampler2D t,tMask,tReal;uniform float uReal;uniform float uT,uLive,uK,uDay;${HASH}
const float TALL=${TALL.toFixed(3)},HZ=${HORIZON.toFixed(3)},ASP=${ASPECT.toFixed(5)};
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
  return c;}`;
export class Isle {
  u = { t: { value: null as THREE.Texture | null }, tMask: { value: null as THREE.Texture | null }, /** the photograph the painting was made from, and how much of it shows */ tReal: { value: null as THREE.Texture | null }, uReal: { value: 0 }, uT: { value: 0 }, uLive: { value: 0 }, uK: { value: 1 }, uDay: { value: 0 }, uFire: { value: new THREE.Vector3() } };
  /** What hangs on the wall. */
  wall = new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 u;uniform vec3 uFire;${SEA}void main(){vec3 c=canvas(u);c*=mix(vec3(1.,.93,.82),vec3(1.),uDay);c=mix(c,vec3(dot(c,vec3(.3,.6,.1))),.10*(1.-uDay));float lamp=mix(.66,1.05,smoothstep(0.,1.,u.y))*(1.-.35*pow(abs(u.x-.5)*2.,2.));gl_FragColor=vec4(c*mix(lamp*.44*uK,uK*.52,uDay)+c*uFire,1.);}` });
}
