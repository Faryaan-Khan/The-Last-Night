import * as THREE from 'three';
import { FULL, HASH, view } from '../shared';
import plan from './vault.json';
/** Everything in the vault shares these: nine lamps, what is left of the room's light, the fireworks, and what shiny things mirror. */
export const lampAt = plan.lamps.map(l => new THREE.Vector3(...(l as [number, number, number])));
export const U = {
  uOn: { value: new Float32Array(9) }, uRoom: { value: 1 }, uPic: { value: 1 }, uSky: { value: new THREE.Vector3() }, uLamp: { value: lampAt }, uDim: { value: 1 }, uShow: { value: 0 },
  tL0: { value: null as THREE.Texture | null }, tL1: { value: null as THREE.Texture | null }, tL2: { value: null as THREE.Texture | null }, tL3: { value: null as THREE.Texture | null }, uScale: { value: new Array(12).fill(1) as number[] },
  tIn: { value: null as THREE.CubeTexture | null }, tOut: { value: null as THREE.CubeTexture | null }, tCity: { value: null as THREE.Texture | null }, uF: view, uAll: { value: FULL }, uCity: { value: 0 }, /** a desk lamp, for the last picture; below zero there is none */ uPool: { value: -1 }, uT: { value: 0 },
};
/** Every surface by hand: colour c, shine s (0 matt to 1 mirror), metal tint F, small unevenness in the normal n. Coordinates q are on the object itself, in metres. */
const SURFACE: Record<string, string> = {
  walnut: `vec3 a=abs(vN0);vec2 g=a.y>.6?vec2(q.x,q.z):a.x>.6?vec2(q.y,q.z):vec2(q.x,q.y);if(a.x>.6||a.y>.6)g=g.xy;g.x+=vn(g*vec2(9.,1.1))*.012;float ring=vn(vec2(g.x*58.,g.y*1.5)),st=vn(vec2(g.x*210.,g.y*4.)+4.),po=vn(vec2(g.x*900.,g.y*24.));float w=ring*.55+st*.45;c=mix(vec3(.058,.031,.018),vec3(.165,.092,.052),smoothstep(.12,.92,w))*(.76+.36*po*near+.18*(1.-near));s=.52+.18*st;F=vec3(.045);n+=vec3(st-.5)*.05;`,
  velvet: `float b=vn(q.zy*vec2(5.,7.)+q.x*3.)*.6+vn(q.zy*vec2(23.,31.)+q.x*9.)*.4,p=mix(.5,h1(floor((q.zy+q.x)*1500.)),near);c=mix(vec3(.0045,.010,.0085),vec3(.013,.029,.024),b)*(.6+.8*p);sheen=vec3(.075,.115,.10)*(.45+.8*b);s=0.;F=vec3(.0);`,
  brass: `float g=vn(vec2((q.x+q.z)*40.,q.y*900.))*.6+vn(q.zy*330.+q.x*90.)*.4,old=vn(q.zy*16.+q.x*9.);c=vec3(.02,.013,.006);g=mix(.5,g,near);F=mix(vec3(.52,.34,.14),vec3(.86,.62,.31),.35+.65*g*(1.-old*.5));s=.62-.18*old+.06*g;n+=vec3(0.,(vn(vec2((q.x+q.z)*24.,q.y*1300.))-.5)*.030,(old-.5)*.05)*near;`,
  steel: `float g=mix(.5,vn(vec2(q.z*9.,q.y*1500.)),near)*.45+mix(.5,vn(vec2(q.z*2.,q.y*610.)+3.),1.-smoothstep(.0012,.0045,px))*.40+.075,old=vn(q.zy*5.)*.6+vn(q.zy*17.)*.4,scr=smoothstep(.965,1.,vn(vec2(dot(q.zy,vec2(.8,.6))*4.,dot(q.zy,vec2(-.6,.8))*620.)))*near;c=vec3(.012);F=vec3(.50,.505,.515)*(.78+.30*g)*(.84+.26*old)+scr*.10;s=.58+.10*old;n+=vec3(0.,(g-.5)*.20,(old-.5)*.03);brushed=1.;`,
  silver: `float g=vn(q.zy*400.+q.x*300.),old=vn(q.zy*22.+q.x*30.);c=vec3(.01);F=vec3(.86,.85,.82)*(.74+.26*old);s=.86-.16*old;n+=(vec3(g)-.5)*.02*near;`,
  gold: `float g=vn(q.zy*420.+q.x*310.),old=vn(q.zy*24.+q.x*33.);c=vec3(.02,.012,.003);F=mix(vec3(.70,.42,.14),vec3(.96,.68,.30),.4+.6*old);s=.86-.17*old;n+=(vec3(g)-.5)*.025*near;`,
  marble: `float f=vn(q.zy*11.+q.x*13.)+.5*vn(q.zy*29.+q.x*23.),v=smoothstep(.05,.0,abs(f-.82));c=vec3(.010,.010,.011)+vec3(.13,.12,.105)*v*.6;s=.90;F=vec3(.05);`,
  silk: `float t=mix(.5,sin(q.y*5200.)*.5+.5,near);float e=smoothstep(.0085,.0095,abs(fract((q.z+.0125)/.025)-.5)*.025);c=mix(vec3(.13,.007,.013),vec3(.03,.002,.004),step(.5,fract(q.y*0.)))*(.7+.5*t);sheen=vec3(.30,.03,.05)*.6;s=.30;F=vec3(.05);`,
  cover: `float a=vn(q.zy*240.)*.5+vn(q.zy*95.+3.)*.5,b=vn(q.zy*7.);vec2 e=vec2(0.);c=mix(vec3(.012,.0115,.012),vec3(.036,.033,.032),a)*(.75+.5*b);s=.42+.12*a;F=vec3(.045);n+=vec3(0.,vn(q.zy*240.+.7)-a,vn(q.zy*240.+vec2(.7,0.))-a)*.35*near;`,
  paper: `float a=vn(vec2(q.x*3800.,q.y*6.));c=vec3(.56,.50,.39)*(.70+.35*a);s=0.;F=vec3(.0);`,
  dark: `c=vec3(.004);s=.2;F=vec3(.02);`, glow: ``,
};
const HEAD = `varying vec2 vL;varying vec3 vQ,vN,vW,vN0;uniform float uOn[9],uScale[12],uRoom,uPic,uDim,uCity,uShow,uPool,uT;uniform vec3 uSky,uLamp[9];uniform sampler2D tL0,tL1,tL2,tL3,tCity;uniform samplerCube tIn,tOut;uniform vec4 uF,uAll;${HASH}
const vec3 WARM=vec3(1.,.71,.44),COLD=vec3(.52,.62,.86);
/** A dark studio with two tall soft lights and a low warm one: what a jeweller sets round gold so its shape can be read. */
vec3 studio(vec3 r,float s){vec3 v=normalize((viewMatrix*vec4(r,0.)).xyz);float k=mix(.55,.05,s);float a=smoothstep(k,0.,abs(v.x+.62)-.13)*smoothstep(-.75,.1,v.y),b=smoothstep(k,0.,abs(v.x-.80)-.05)*smoothstep(-.5,.3,v.y),t=smoothstep(k,0.,abs(v.y-.86)-.08),f=smoothstep(.0,-.9,v.y);return vec3(1.,.93,.82)*(a*1.15+t*.9)+vec3(.72,.82,1.)*b*.75+vec3(.36,.22,.12)*f*.35+vec3(.035,.034,.036)+vec3(.10,.09,.08)*smoothstep(.3,1.,v.z);}
/** The city as a pane inside the room mirrors it: follow the line to the window it leaves through. */
vec3 town(vec3 p,vec3 r,float soft){float a=r.z<0.?-p.z/r.z:1e9,b=r.x<0.?(-8.-p.x)/r.x:1e9,k=min(a,b);if(k>1e8)return vec3(0.);vec3 h=p+r*k;if(h.y<.06||h.y>4.9)return vec3(0.);float bar=a<b?abs(mod(h.x+9.6,3.2)-1.6):abs(mod(h.z-.03+1.30875,2.6175)-1.30875);
  vec2 g=vec2(atan(r.x,-r.z),asin(clamp(r.y,-1.,1.))),u=(g-uF.xz)/(uF.yw-uF.xz);vec2 e=smoothstep(vec2(-.02),vec2(.03),u)*smoothstep(vec2(1.02),vec2(.97),u);return textureLod(tCity,clamp(u,.002,.998),soft).rgb*smoothstep(.026,.034,bar)*e.x*e.y;}
vec3 mirror(vec3 r,float s){float m=(1.-s)*6.5;vec3 q=r;float lit=0.;for(int i=0;i<9;i++)lit+=uOn[i];return textureLod(tIn,q,m).rgb*lit/9.*step(8.05,vW.x+.0)+textureLod(tOut,q,m).rgb*(vW.x<8.05?1.:.10);}
`;
const VERT = `varying vec2 vL;varying vec3 vQ,vN,vW,vN0;void main(){vL=uv;vQ=position;vN0=normal;vN=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
/**
 * @param name which surface
 * @param lit 'in' and 'door' read the light baked for them; 'free' things move about, so their light is worked out from the nine lamps
 */
export function surface(name: string, lit: 'in' | 'door' | 'free', extra: Record<string, THREE.IUniform> = {}, paint = '') {
  if (name === 'glow') return new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT, fragmentShader: `${HEAD}void main(){float k=0.,d=9.;for(int i=0;i<9;i++){float e=distance(vW,uLamp[i]);if(e<d){d=e;k=uOn[i];}}gl_FragColor=vec4((vec3(1.,.70,.38)*5.*min(k,1.)+.004)*uDim,1.);}` });
  const light = lit === 'in' ? `vec3 a=texture2D(tL0,vL).rgb,b=texture2D(tL1,vL).rgb,d=texture2D(tL2,vL).rgb;float r=texture2D(tL3,vL).r;a*=a;b*=b;d*=d;r*=r;float l=0.;for(int i=0;i<3;i++)l+=a[i]*uOn[i]*uScale[i]+b[i]*uOn[3+i]*uScale[3+i]+d[i]*uOn[6+i]*uScale[6+i];E=WARM*l*3.2+(COLD*uRoom+uSky*.9)*r*uScale[9]*.05;`
    : lit === 'door' ? `vec3 a=texture2D(tL3,vL).rgb;a*=a;E=vec3(1.,.76,.50)*a.g*uScale[10]*uPic*5.2+(COLD*uRoom*.05+uSky*.06)*a.b*uScale[11];`
    : `for(int i=0;i<9;i++){vec3 v=uLamp[i]-vW;float dd=dot(v,v);v/=sqrt(dd);E+=WARM*uOn[i]*(.28*max(0.,dot(N,v)*.75+.25)*smoothstep(-.25,.5,v.y))/(dd+.02)*.085;H+=WARM*uOn[i]*pow(max(0.,dot(R,v)),mix(6.,220.,s*s))*mix(.05,1.8,s*s)/(dd*3.+.25);}E+=(COLD*.012*uRoom+uSky*mix(.07,.014,step(8.12,vW.x)))*(.5-.5*N.x)+(vec3(1.,.76,.50)*uPic*.42*max(0.,N.y*.45-N.x*.35+.12)+COLD*.05*uRoom)*step(vW.x,8.12);
      {float up=1.+5.5*smoothstep(1.86,1.62,vW.y)*step(8.1,vW.x);E*=up;H*=up;} // the lamps on the shelf's side are nearer than the nine points
      if(uPool>=0.){vec3 v=vec3(-.30,.46,-.24)-vW;float dd=dot(v,v);v/=sqrt(dd);float cone=smoothstep(.50,.93,v.y);E=vec3(1.,.74,.45)*uPool*cone*max(0.,dot(N,v))*.42/(dd+.10);H=vec3(1.,.74,.45)*uPool*cone*pow(max(0.,dot(R,v)),mix(5.,90.,s*s))*.5*s/(dd+.10);}
      if(uShow>0.){vec3 v=normalize(cameraPosition+vec3(0.,.42,.18)-vW),w=normalize(cameraPosition+vec3(0.,.10,-.6)-vW);E=mix(E,vec3(1.,.86,.68)*(.46*max(0.,dot(N,v))+.07)+COLD*.10*max(0.,dot(N,w)),uShow);H=mix(H,vec3(1.,.86,.68)*(pow(max(0.,dot(R,v)),mix(5.,160.,s*s))*2.2*s)+COLD*pow(max(0.,dot(R,w)),30.)*.5*s,uShow);}`;
  return new THREE.ShaderMaterial({ side: name === 'silk' ? THREE.DoubleSide : THREE.FrontSide, uniforms: { ...U, ...extra }, vertexShader: VERT, fragmentShader: `${HEAD}${Object.keys(extra).filter(k => !(k in U)).map(k => `uniform ${k.startsWith('t') ? 'sampler2D' : 'float'} ${k};`).join('')}
  void main(){${lit === 'door' ? 'if(abs(vW.z-4.75)>1.449)discard;' : ''}
    vec3 q=vQ,c=vec3(0.),F=vec3(.04),n=vec3(0.),sheen=vec3(0.),E=vec3(0.),H=vec3(0.);float s=.3,brushed=0.,px=length(fwidth(vW)),near=1.-smoothstep(.0004,.0019,px);{${SURFACE[name] || SURFACE.dark}}
    vec3 I=normalize(vW-cameraPosition),N=normalize(vN);if(dot(N,I)>0.)N=-N;N=normalize(N+n);vec3 R=reflect(I,N);${paint}{${light}}
    float fr=pow(1.-clamp(-dot(I,N),0.,1.),5.);vec3 f=F+(max(vec3(s*s),F)-F)*fr*.6;vec3 M=uShow>.5?studio(R,s)*mix(.25,.80,s*s):mirror(R,s);
    ${lit === 'door' ? 'M*=1.-.93*smoothstep(.5,.9,abs(vN.z));' : ''}
    if(brushed>.5&&abs(vN.z)<.7){vec3 up=normalize(R+vec3(0.,.30,0.)),dn=normalize(R-vec3(0.,.30,0.));M=(M+mirror(up,s)+mirror(dn,s))/3.;H+=E*pow(max(0.,1.-abs(dot(N,normalize(vec3(-.35,1.,0.))))*.0-abs(R.y-.55)),3.)*.9;}
    if(uCity>0.&&s>.5)M+=town(vW,R,(1.-s)*9.+2.)*uCity*.6;
    vec3 o=c*E+f*(M*smoothstep(.0,.25,s)*mix(1.,2.4-2.*smoothstep(.5,.9,abs(N.z)),step(vW.x,8.12)*step(.5,uPic)*(1.-uShow))+H+E*mix(.10,.62,max(brushed,step(vW.x,8.03)*step(.5,F.r)*(1.-uShow)))*s)+sheen*E*pow(1.-clamp(-dot(I,N),0.,1.),2.2)*.55;gl_FragColor=vec4(o*uDim,1.);}` });
}
