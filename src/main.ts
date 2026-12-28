import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { City } from './city';
import type { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { film } from './film';
import { Fireworks } from './fireworks';
import { Gate } from './gate';
import { Hero } from './hero';
import { glassFrag, glassVert } from './rain';
import { PIANO, Piano, SHADE } from './piano';
import { Still, clear } from './still';
import { preload } from './score';
import { Menu } from './menu';
import { pace, quietHere } from './pace';
import { give } from './two/pictures';
import { Score2 } from './two/score2';
import { AT as BEAT, LENGTH, Scene2 } from './two/scene2';
import { HASH, calm, clamp, mix, phone, ss, still, view } from './shared';
import places from './places.json';

const $ = <T extends HTMLElement>(q: string) => document.querySelector(q) as T, A = import.meta.env.BASE_URL + 'a/', TWO = import.meta.env.BASE_URL + 'b/';
document.body.classList.add('locked'); history.scrollRestoration = 'manual'; scrollTo(0, 0);
const gate = new Gate();
const canvas = $<HTMLCanvasElement>('#view');
let R: THREE.WebGLRenderer;
try { R = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: still }); }
catch { $('#load').textContent = 'This browser cannot draw 3D. Please open the page in a current version of Chrome, Edge, Safari or Firefox.'; throw new Error('no webgl2'); }
R.toneMapping = THREE.NoToneMapping; R.outputColorSpace = THREE.LinearSRGBColorSpace;

// Quality steps: the page starts high and settles on the best one the machine holds at full speed.
const LEVELS = phone ? [[1.5, 1536], [1.25, 1280], [1, 1024], [.8, 768]] : [[1.75, 3072], [1.4, 2816], [1.1, 2304], [.9, 1792], [.7, 1280]];
let level = 1, ceiling = 0, smooth = 0, rose = false, spent = 0;
const scene = new THREE.Scene(); scene.background = new THREE.Color(0); const cam = new THREE.PerspectiveCamera(40, 1, .05, 60);

const depth = { value: null as THREE.Texture | null };
const shells = new Fireworks([phone ? { at: [-20, 330, -760], spread: [170, 60, 60], size: 88 } : { at: [95, 265, -760], spread: [235, 80, 60], size: 98 }, { at: places.klt as [number, number, number], spread: [70, 70, 50], size: 90 }, { at: places.mk as [number, number, number], spread: [190, 110, 80], size: 150 }], depth);
const city = new City(shells, depth);
[[40, 265, -740], places.klt, places.mk].forEach((p, i) => city.plate.uAt.value[i].set(Math.atan2(p[0], -p[2]), Math.atan2(p[1], Math.hypot(p[0], p[2]))));

// ---------- the room ----------
const SIDE_PITCH = 2.6175;
const glassU = { tCity: { value: city.target.texture }, uT: { value: 0 }, uFocus: { value: 0 }, uPeak: { value: 24 }, uGain: { value: 1 }, uWarm: { value: 1 }, uF: view };
// the room as each glass wall sees it, drawn small from the mirrored camera
const half = () => new THREE.WebGLRenderTarget(256, 256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
const inGlass = [half(), half()].map(target => ({ target, m: { value: new THREE.Matrix4() } })), manU = { tMan: { value: null as THREE.Texture | null }, uMan: { value: new THREE.Vector4(0, 1.35, 1, 1) }, uYaw: { value: 0 }, uIn: { value: new THREE.Vector3() } };
const pane = (w: number, i: number, pitch: number) => new THREE.Mesh(new THREE.PlaneGeometry(w, 5), new THREE.ShaderMaterial({ uniforms: { ...glassU, ...manU, tRoom: { value: inGlass[i].target.texture }, uRoom: inGlass[i].m, uPitch: { value: pitch }, uStart: { value: .03 }, uSize: { value: new THREE.Vector2(w, 5) } }, vertexShader: glassVert, fragmentShader: glassFrag(phone ? 8 : 16) }));
const glass = pane(16, 0, 3.2); glass.position.set(0, 2.5, 0); const side = pane(10.5, 1, SIDE_PITCH); side.position.set(-8, 2.5, 5.25); side.rotation.y = Math.PI / 2; scene.add(glass, side);
const bake = { uA: { value: null as THREE.Texture | null }, uB: { value: null as THREE.Texture | null }, uKA: { value: 1 }, uKB: { value: 0 }, uSky: { value: new THREE.Vector3() } };
const LOOK: Record<string, [number, number]> = { plaster: [.8, 0], ceiling: [.9, 0], walnut: [.42, 0], blackmetal: [.35, .6], brass: [.30, 1], lacquer: [.05, 0], leather: [.42, 0], rug: [.95, 0], stone: [.32, 0], ivory: [.3, 0], glass: [.04, 0], glow: [1, 0], shade: [.95, 0], bulb: [1, 0] };
// linen lit from behind by the bulb: uneven threads, a stitched seam, darker hems; and the bulb itself
const GLOWS: Record<string, string> = {
  shade: `float an2=atan(lp.z,lp.x),hy=vWp.y-1.5,th=vn(vec2(an2*190.,hy*26.))*.5+vn(vec2(an2*21.,hy*620.))*.5,slub=vn(vec2(an2*8.,hy*210.))*vn(vec2(an2*3.+7.,hy*90.));
    float r=length(lp.xz),halo=exp(-pow((hy-.125)*7.2,2.));bool inside=dot(vWn.xz,lp.xz)<0.;float hem=smoothstep(.016,.011,hy)+smoothstep(.284,.289,hy),seam=smoothstep(.022,.008,abs(an2-2.2)*r/.2);
    vec3 lin=mix(vec3(1.,.40,.115),vec3(1.,.66,.34),halo)*(.26+1.05*halo)*(.70+.42*th)*(1.-.45*slub)*(1.-.42*hem)*(1.-.30*seam);totalEmissiveRadiance=(inside?vec3(1.,.72,.42)*(.7+1.6*halo)*(.8+.3*th):lin)*min(uKA*.24,1.15);`,
  bulb: 'totalEmissiveRadiance=vec3(1.,.74,.42)*(2.+5.*pow(max(0.,dot(normalize(vWn),normalize(cameraPosition-vWp))),2.));' };
// Anodised window frames: brushed along their length, with a softened edge and a rubber seam. They mirror the live city, so a
// firework runs down the side of every post.
GLOWS.blackmetal = `if(vWp.z<.13||vWp.x<-7.86){
  bool f=vWp.z<.13&&vWp.x>-7.9,post=vWp.y>.062&&vWp.y<4.898;vec3 n0=normalize(vWn),I=normalize(vWp-cameraPosition),ax=f?vec3(1.,0.,0.):vec3(0.,0.,1.);
  float c=post?(f?mod(vWp.x+8.+1.6,3.2)-1.6:mod(vWp.z-.03+PITCH*.5,PITCH)-PITCH*.5)/.0275:(vWp.y<2.?(vWp.y-.03)/.03:(vWp.y-4.95)/.05),px=length(fwidth(vWp));
  vec3 cross_=post?ax:vec3(0.,1.,0.);bool face=abs(dot(n0,f?vec3(0.,0.,1.):vec3(1.,0.,0.)))>.7;
  vec2 br=post?vec2((f?vWp.x+vWp.z:vWp.z+vWp.x),vWp.y):vec2(vWp.y+(f?vWp.z:vWp.x),f?vWp.x:vWp.z);
  float fine=1.-smoothstep(.0012,.004,px),g=mix(.5,vn(vec2(br.x*1500.,br.y*9.)),fine)*.6+vn(vec2(br.x*330.,br.y*2.3))*.4,wear=vn(br.yx*vec2(3.,40.))*.6+vn(br.yx*vec2(11.,90.))*.4;
  vec3 n=normalize(n0+(face?cross_*sign(c)*smoothstep(.62,1.,abs(c))*.95:vec3(0.))+cross_*(g-.5)*.10);vec3 r=reflect(I,n);
  float out_=smoothstep(-.10,.25,f?-r.z:-r.x);vec2 q=vec2(atan(r.x,-r.z),asin(clamp(r.y,-1.,1.))),at=(q-uF.xz)/(uF.yw-uF.xz),uv=clamp(at,.01,.99);float past=7.*smoothstep(.12,.0,min(min(at.x,1.-at.x),min(at.y,1.-at.y)));vec3 town=min(textureLod(tCity,uv,4.+past).rgb*.6+textureLod(tCity,uv,6.+past).rgb*.7,vec3(5.))*(1.-.08*past); // towards the edge of the drawn stretch the mirror fades to its average light, never a streak
  float fr=.34+.66*pow(1.-clamp(-dot(I,n),0.,1.),5.);vec3 metal=vec3(.60,.57,.54)*(.62+.55*g)*(.85+.30*wear);
  vec3 lampD=normalize(vec3(6.6,1.62,1.7)-vWp);float ll=length(vec3(6.6,1.62,1.7)-vWp);vec3 inside=(uIn+.05)*.13*(1.+1.2*smoothstep(1.2,0.,vWp.y))+vec3(1.,.60,.30)*(.9*pow(max(0.,dot(r,lampD)),14.)+.10*max(0.,dot(n,lampD)))/(1.+ll*ll*.10);
  vec3 body=metal*fr*mix(inside,town,out_);float seam=face&&post?smoothstep(.10+px*14.,.03,abs(c))*clamp(.004/max(px,.0005),0.,1.):0.;totalEmissiveRadiance=(totalEmissiveRadiance*.6*(.7+.6*g)+body)*(1.-.75*seam);}`.replaceAll('PITCH', SIDE_PITCH.toFixed(4));
let BAKE = [1, 1];
/** @param hole the same surface with an opening behind the painting, used only while that is open: a shader that can leave out dots costs more, so scene 1 never pays for it */
function baked(name: string, hole = false) {
  const [rough, metal] = LOOK[name] || [.7, 0], matt = ['rug', 'plaster', 'ceiling', 'shade', 'bulb'].includes(name);
  const m = new THREE.MeshStandardMaterial({ color: metal ? (name === 'brass' ? 0xc08a48 : 0x222226) : 0x000000, roughness: rough, metalness: metal, envMapIntensity: matt ? 0 : 1 });
  m.customProgramCacheKey = () => name + (hole ? ' open' : ''); // each surface has its own grain, so it needs its own program
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, bake, name === 'blackmetal' ? { tCity: glassU.tCity, uF: view, uIn: manU.uIn } : {}); s.vertexShader = 'varying vec2 vL;varying vec3 vWn,vWp;\n' + s.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nvL=uv;vWn=mat3(modelMatrix)*normal;vWp=(modelMatrix*vec4(position,1.)).xyz;');
    // baked light for the room as it stands, plus the sky's flicker falling off with distance from the glass
    const SURF: Record<string, string> = {
      // oiled walnut: long streaks along the piece, darker rings, open pores
      walnut: `vec3 an=abs(vWn);vec2 q=an.y>.6?vec2(vWp.x*.9+vWp.z*.45,vWp.z*.9-vWp.x*.45).yx:vWp.x<7.&&vWp.y>.27&&vWp.y<.72?vec2(vWp.y,vWp.x+vWp.z):vec2(vWp.x+vWp.z,vWp.y);q.x+=vn(q*vec2(3.,1.1))*.035;
        float ring=vn(vec2(q.x*26.,q.y*1.3)),st=vn(vec2(q.x*85.,q.y*2.6)+4.),pore=vn(vec2(q.x*420.,q.y*16.));float g=ring*.55+st*.45;
        gc=mix(vec3(.42,.34,.28),vec3(1.75,1.55,1.30),smoothstep(.18,.85,g))*(.78+.34*pore);gr=.7+.6*st;`,
      // a hand-knotted rug: rows of wool tufts, brushed one way and the other, with a carved pattern and a bronze border
      rug: `vec2 q=vWp.xz-vec2(2.9,3.7);q=mat2(.99863,.05234,-.05234,.99863)*q;vec2 hs=vec2(2.3,1.8),ed=hs-abs(q);float e=min(ed.x,ed.y),fw=length(fwidth(q));
        vec2 k=q*vec2(150.,120.);k.x+=.5*mod(floor(k.y),2.);vec2 ki=floor(k),kf=fract(k)-.5;float kn=h1(ki),fine=1.-smoothstep(.003,.009,fw);
        float tuft=mix(.72,1.-dot(kf,kf)*2.2,fine),brush=vn(q*vec2(2.2,3.1))*.6+vn(q*vec2(7.,5.)+9.)*.4,wool=vn(q*vec2(46.,38.))*.55+vn(q*vec2(95.,17.)+3.)*.45;
        vec2 c=abs(fract(q*vec2(1.25,1.25)+.5)-.5);float dm=c.x+c.y,line=smoothstep(.028+fw,.010,abs(dm-.5))+smoothstep(.022+fw,.008,abs(dm-.32))*.8+smoothstep(.10,.07,dm)*.9;line*=step(.34,e);
        float band=smoothstep(.10,.105,e)*smoothstep(.30,.295,e),key=smoothstep(.03+fw,.012,abs(abs(fract(q.x*4.+q.y*4.)-.5)-.25))*band,rim=smoothstep(.012+fw*.5,.004,abs(e-.10))+smoothstep(.012+fw*.5,.004,abs(e-.30));
        float carve=clamp(line+rim,0.,1.),h=tuft*(.55+.9*wool)*(.60+.8*brush)*(.86+.28*kn);
        gc=mix(mix(vec3(1.05,.86,.80),vec3(1.5,.62,.48),band*.8),vec3(2.7,1.75,.95),clamp(carve+key*.9,0.,1.)*.85)*h*1.75;gc*=.55+.45*smoothstep(.0,.05,e);`,
      leather: 'float g=vn(vWp.xz*160.+vWp.y*120.)*.5+vn((vWp.xy+vWp.zz)*70.)*.5;gd=.7+.6*g;gr=.8+.5*g;',
      plaster: 'gd=.90+.20*vn((vWp.xy+vWp.zz)*vec2(2.,3.))*.6+.06*vn((vWp.xy+vWp.zy)*90.);',
      ceiling: 'gd=.94+.12*vn(vWp.xz*2.);',
      brass: 'float g=vn(vec2((vWp.x+vWp.z)*30.,vWp.y*700.))*.6+vn(vWp.xz*260.+vWp.y*90.)*.4,age=vn(vWp.xz*14.+vWp.y*9.);gr=.7+.9*g*age+.3*age;gc=mix(vec3(.30,.21,.12),vec3(.62,.50,.34),age);',
      stone: 'float g=vn(vWp.xz*2.4+vWp.y)+.5*vn(vWp.xz*7.)+.25*vn(vWp.xz*19.+vWp.y*9.);gd=.65+.4*g+.7*smoothstep(.035,.0,abs(g-.86));gr=.7+.4*g;' };
    s.fragmentShader = `varying vec2 vL;varying vec3 vWn,vWp;uniform sampler2D uA,uB;uniform float uKA,uKB;uniform vec3 uSky;${name === 'blackmetal' ? 'uniform sampler2D tCity;uniform vec4 uF;uniform vec3 uIn;' : ''}float gd=1.,gr=1.;vec3 gc=vec3(1.);\n` + HASH + '\n' + s.fragmentShader.replace('#include <roughnessmap_fragment>', `{${!hole ? '' : name === 'plaster' ? 'if(vWp.x>7.9&&abs(vWp.z-4.75)<1.45&&abs(vWp.y-2.05)<.95)discard;' : name === 'brass' ? 'if(vWp.x>7.8&&vWp.x<7.945&&abs(vWp.z-4.75)<1.7&&abs(vWp.y-2.05)<1.15)discard;' : ''}${SURF[name] || ''}}\n#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor*gr,.03,1.);`).replace('#include <emissivemap_fragment>',
      `vec3 la=texture2D(uA,vL).rgb*sqrt(gd*gc),lb=texture2D(uB,vL).rgb*sqrt(gd);vec3 lp=vWp-vec3(6.6,1.62,1.7);float ld=dot(lp,lp);vec3 room=la*la*float(${BAKE[0]});room*=uKA*(1.+vec3(3.4,2.1,1.05)*1.5/(ld+.55));room=mix(room,vec3(dot(room,vec3(.3,.6,.1)))*vec3(1.12,.98,.82),.30);room/=1.+max(room.r,max(room.g,room.b))*.9;totalEmissiveRadiance+=room+lb*lb*uKB*float(${BAKE[1]});
${GLOWS[name] || ''}vec3 nn=normalize(vWn);totalEmissiveRadiance+=la*uSky*(.25+max(0.,-nn.z)+max(0.,-nn.y)*.35)/(1.+vWp.z*vWp.z*.05);`);
  }; return m;
}
const mir = new THREE.WebGLRenderTarget(512, 512, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), mirCam = new THREE.PerspectiveCamera();
const floorU = { t: { value: mir.texture }, m: { value: new THREE.Matrix4() }, tShade: { value: null as THREE.Texture | null }, uShade: { value: SHADE }, ...manU };
const floor = new THREE.Mesh(new THREE.PlaneGeometry(16, 10.6), new THREE.ShaderMaterial({ uniforms: floorU, vertexShader: `uniform mat4 m;varying vec4 p;varying vec3 w;void main(){vec4 q=modelMatrix*vec4(position,1.);w=q.xyz;p=m*q;gl_Position=projectionMatrix*viewMatrix*q;}`,
  // Polished stone. The man is traced into it here rather than drawn into the blurred mirror picture, so his reflection is sharp
  // where he touches the floor and softens with distance, and he blocks the light of the city the way a body does.
  fragmentShader: `uniform sampler2D t,tMan,tShade;uniform vec4 uMan,uShade;uniform float uYaw;uniform vec3 uIn;varying vec4 p;varying vec3 w;float h(vec2 p){p=fract(p*vec2(234.34,435.35));p+=dot(p,p+34.23);return fract(p.x*p.y);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
  float man(vec2 h,float blur){vec2 q=vec2(h.x/uMan.w+.5,h.y/uMan.z);if(q.y>1.05||abs(q.x-.5)>.52)return 0.;q.y=max(q.y,.004);vec2 e=smoothstep(vec2(-.02),vec2(.02),q)*smoothstep(vec2(1.02),vec2(.98),q);return textureLod(tMan,q,log2(max(1.,blur*1402./uMan.z))).a*e.x*smoothstep(1.05,.98,q.y);}
  void main(){vec2 uv=p.xy/p.w;vec3 v=normalize(cameraPosition-w);vec2 q=w.xz;float f=n(q*1.1)+.5*n(q*2.7+3.)+.25*n(q*6.1);float vein=smoothstep(.05,.0,abs(f-.92))*.6+smoothstep(.02,.0,abs(f-.70))*.4;
    vec2 g=abs(fract(q/1.6)-.5);vec2 fg=fwidth(q/1.6)*.7+.0008,jl=smoothstep(.4975-fg,vec2(.4985),g)*clamp(.0015/fg,0.,1.);float joint=max(jl.x,jl.y);vec2 wob=vec2(n(q*3.)-.5,n(q*3.+9.)-.5)*.0025;float rough=1.2+1.5*n(q*.8+2.)+joint*2.;
    vec3 r=textureLod(t,uv+wob,rough).rgb*.62+textureLod(t,uv+wob,rough+2.).rgb*.38;float fr=.09+.75*pow(1.-max(v.y,0.),4.);
    vec3 X=vec3(cos(uYaw),0.,-sin(uYaw)),N=vec3(sin(uYaw),0.,cos(uYaw)),P=vec3(uMan.x,0.,uMan.y),d=-v;d.xz+=wob*3.;vec3 R=vec3(d.x,-d.y,d.z);
    float k=dot(P-w,N)/min(dot(R,N),-1e-3),front=smoothstep(-.02,.02,dot(w-P,N));vec3 H=w+R*k;float body=k>0.?man(vec2(dot(H-P,X),H.y+.020),.004+k*.030):0.;r=mix(r,r*.05+uIn*.004,body);
    // contact: straight above this spot, as the camera sees it, how close is cloth or leather?
    float ks=dot(P-cameraPosition,N)/min(dot(d,N),-1e-3);vec3 S=cameraPosition+d*ks;vec2 s=vec2(dot(S-P,X),S.y);float touch=0.;if(s.y>-.36&&abs(s.x)<uMan.w*.52)for(int i=0;i<6;i++){float o=.006+float(i*i)*.0052;touch+=man(s+vec2(0.,o),.008+o*.75)*(1.-float(i)*.14);}touch=clamp(touch/2.6,0.,1.)*smoothstep(-.34,-.02,s.y+.02)*step(0.,ks);
    // the city is a wide, low lamp behind him: his shadow falls towards the camera and dissolves
    float z=max(0.,dot(w-P,N)),x=dot(w-P,X),shade=0.;for(int i=0;i<4;i++){float e=.22+.24*float(i);shade+=man(vec2(x*(1.-.03*float(i)),z*e+.01),.03+z*.16);}shade*=.25*front;
    float slab=.80+.40*h(floor(q/1.6)),fine=.75+.35*n(q*34.)+.25*n(q*vec2(90.,70.));vec3 lit=uIn*(.55+.45/(1.+w.z*.5))/(1.+w.z*w.z*.10)*(1.-.85*shade),stone=vec3(.030,.029,.031)*slab*fine*(.55+.75*f)+vec3(.075,.068,.060)*vein;
    vec3 c=r*fr*(1.-.5*joint)*(.90+.16*fine-.25*vein)*(1.-.22*shade)+stone*lit*(1.-.6*joint)+vec3(.0012,.0014,.0017)*(1.+vein*4.);c*=1.-.88*touch;
    // what stands on the left takes its share of the light: the stone darkens under the piano, and most where its casters rest
    vec2 sh=(w.xz-uShade.xy)/uShade.zw;if(sh.x>0.&&sh.x<1.&&sh.y>0.&&sh.y<1.){float k1=texture2D(tShade,vec2(sh.x,1.-sh.y)).r;k1=mix(1.,k1,smoothstep(0.,.06,min(min(1.-sh.x,sh.y),1.-sh.y)));c=mix(c,(r*fr*mix(.55,1.,k1)*(.90+.16*fine-.25*vein)+stone*lit*k1*k1)*(1.-.5*joint),1.-k1);}
    gl_FragColor=vec4(c,1.);}` }));
floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, 5.3); scene.add(floor);
const hero = new Hero(places.man.height, places.man.aspect); hero.group.position.set(0, 0, 1.35); scene.add(hero.group); floorU.uMan.value.set(0, 1.35, places.man.height, places.man.height * places.man.aspect);
const piano = new Piano(city.wide.texture, city.target.texture, manU.uIn, bake.uKA); let beat2 = 0;
let barShare = 0, veil = 1; const { comp, u: finish } = film(R, scene, cam);
comp.addPass(gate.pass);

// ---------- camera: scroll position, where it stands, what it looks at, lens ----------
type Key = [number, number[], number[], number];
const K: Key[] = [[0, [-5.60, 1.62, .80], [-12.4, 2.60, -3.0], 44], [.13, [-4.40, 1.62, .95], [-8.2, 2.45, -5.2], 46], [.25, [-2.60, 1.58, 2.3], [-2.6, 2.20, -6.0], 49], [.36, [-1.10, 1.42, 5.4], [-.55, 2.02, -3.0], 50], [.47, [.00, 1.28, 7.4], [-.45, 2.04, -3.0], 50],
  [.58, [.15, 1.26, 7.8], [-.40, 2.02, -3.0], 50], [.69, [1.15, 1.55, 7.6], [5.0, 2.00, 1.8], 48], [.80, [3.30, 1.78, 6.3], [8.0, 1.98, 4.75], 46], [.90, [4.25, 1.92, 4.95], [8.0, 2.02, 4.75], 44], [1, [4.70, 1.98, 4.80], [8.0, 2.05, 4.75], 42]];
function curve(get: (k: Key) => number, s: number) {
  let i = 0; while (i < K.length - 2 && s > K[i + 1][0]) i++; const at = (j: number) => K[clamp(j, 0, K.length - 1)], a = at(i)[0], b = at(i + 1)[0], t = clamp((s - a) / (b - a));
  const sl = (j: number) => j <= 0 || j >= K.length - 1 ? 0 : (get(at(j + 1)) - get(at(j - 1))) / (at(j + 1)[0] - at(j - 1)[0]); const t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * get(at(i)) + (t3 - 2 * t2 + t) * sl(i) * (b - a) + (-2 * t3 + 3 * t2) * get(at(i + 1)) + (t3 - t2) * sl(i + 1) * (b - a);
}
const look = new THREE.Vector3(), dir = new THREE.Vector3(), ptr = { x: 0, y: 0, tx: 0, ty: 0 }; let asp = 1;
function shot(s: number, t: number) {
  const p = [0, 1, 2].map(i => curve(k => k[1][i], s)), l = [0, 1, 2].map(i => curve(k => k[2][i], s)); let f = curve(k => k[3], s);
  const tall = clamp(1.5 - asp); if (tall > 0) { f = mix(f, f * 1.42, tall); p[0] = mix(p[0], p[0] - ss(.74, .92, s) * 2.1, tall); }
  const br = calm ? 0 : 1; cam.position.set(p[0] + Math.sin(t * .31) * .012 * br + ptr.x * .10, p[1] + Math.sin(t * .43 + 1) * .009 * br - ptr.y * .04, p[2]); look.set(l[0] + ptr.x * .9, l[1] - ptr.y * .45, l[2]); cam.fov = f; cam.lookAt(look); cam.updateProjectionMatrix(); cam.getWorldDirection(dir);
}

const lines = [...document.querySelectorAll<HTMLElement>('.line')].map(e => ({ e, a: +e.dataset.in!, b: +e.dataset.out!, on: false })), Q = new THREE.Matrix4(), sky = new THREE.Vector3();
let score: Score2 | undefined, entered = false, intro = 0; const MIDNIGHT = .455, paintU = { value: .1 };
let still3: Still | undefined; const stillK = { value: 0 }, OLD = [new THREE.Box3(new THREE.Vector3(7.3, .60, 3.1), new THREE.Vector3(7.95, 1.1, 6.3)), new THREE.Box3(new THREE.Vector3(3.6, .49, 3.7), new THREE.Vector3(3.8, .65, 3.9))];
const thread = $('#mute path'); let drawn = '';
shells.onLaunch = (burst, site, size, p) => { if (entered) score?.shell(burst - clock, site, size, [p.x, p.y, p.z].map(v => v / 800) as [number, number, number]); };
let was = 0, clock = 0;
const backCam = new THREE.PerspectiveCamera(), seenBy = new THREE.Frustum(), HALF = new THREE.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1);
/** What the glass walls reflect: the furnished room without floor, figure or glass. Only for walls the camera can see. */
function mirrorWalls() {
  cam.updateMatrixWorld(); seenBy.setFromProjectionMatrix(Q.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const see = [glass, side].map(g => seenBy.intersectsObject(g)); glass.visible = side.visible = floor.visible = hero.group.visible = false;
  inGlass.forEach(({ target, m }, i) => {
    if (!see[i]) return; const p = cam.position; if (i) { backCam.position.set(-16 - p.x, p.y, p.z); backCam.lookAt(-16 - look.x, look.y, look.z); } else { backCam.position.set(p.x, p.y, -p.z); backCam.lookAt(look.x, look.y, -look.z); }
    backCam.updateMatrixWorld(); backCam.projectionMatrix.copy(cam.projectionMatrix); backCam.projectionMatrixInverse.copy(cam.projectionMatrixInverse); m.value.copy(HALF).multiply(backCam.projectionMatrix).multiply(backCam.matrixWorldInverse); R.setRenderTarget(target); R.render(scene, backCam);
  });
  glass.visible = side.visible = floor.visible = hero.group.visible = true;
}
/** The town at one point of the night: countdown, names, drones, fireworks. */
function town(s: number, t: number, dt: number, rate = 1) {
  // the last ten seconds of the year run with the scroll; at zero the whole sky goes up
  const count = clamp((MIDNIGHT - s) / .0105, 0, 11), after = ss(MIDNIGHT, MIDNIGHT + .02, s), party = after * (1 - .45 * ss(.60, .75, s));
  if (rate === 1 && was < MIDNIGHT && s >= MIDNIGHT && !calm) for (let i = 0; i < (phone ? 7 : 12); i++) shells.launch(t - 1.3 + (i % 4) * .22, i % 5 === 3 ? 1 : i % 5 === 4 ? 2 : 0, 1.25); was = s;
  shells.update(t, dt, calm ? .12 : mix(.55, phone ? 2.4 : 4.2, party) * (1 - .8 * ss(MIDNIGHT - .05, MIDNIGHT - .012, s) * (1 - after)) * rate, 1 / city.target.width);
  city.walls.forEach(({ u }, i) => { const v = s - i * .0015; u.uCount.value = v < MIDNIGHT ? count : 11; u.uName.value = ss(MIDNIGHT + .004, MIDNIGHT + .035, v); });
  const inCount = count < 10.6 ? 1 : 0, beat = inCount ? Math.pow(count % 1, 3) : 0, F = city.facades.u, dr = city.drones.u, tick = ss(MIDNIGHT - .115, MIDNIGHT - .10, s) * (1 - after);
  F.uDim.value = mix(1, .30, tick) * (1 + .35 * party); F.uName.value = after; F.uParty.value = party; F.uBeat.value = beat;
  dr.uM.value.set(ss(.13, .22, s), ss(.27, .345, s), ss(MIDNIGHT + .002, MIDNIGHT + .055, s), 0); dr.uGo.value = ss(.11, .15, s) * (1 - ss(.70, .76, s)); dr.uPx.value = 1 / city.target.width;
  city.plate.uT.value = t; city.plate.uParty.value = party; city.plate.uShow.value = mix(mix(.8, 1.1, party), phone ? .25 : .55, tick);
}
/** The light that comes in, and what it does to the room. */
function indoors(s: number, t: number) {
  glassU.uT.value = t * (calm ? .15 : 1); const pic = ss(.79, .88, s); glassU.uGain.value = mix(1, .6, pic); glassU.uFocus.value = entered ? 0 : .0040; glassU.uPeak.value = mix(24, 3.6, ss(.29, .42, s)); // the city stays in focus from first step to last; the brightest sparks are held back at the window so their glow does not wash it out
  sky.copy(shells.light[0]).addScaledVector(shells.light[1], .3).addScaledVector(shells.light[2], .12);
  bake.uKB.value = pic; bake.uKA.value = mix(4.6, 1.5, pic); bake.uSky.value.copy(sky).multiplyScalar(.062); paintU.value = mix(.05, 1, pic); if (two) two.gold.value = paintU.value;
  stillK.value = mix(.65, 1.9, pic); still3?.face(cam.position); hero.face(cam.position); hero.u.uT.value = t; hero.u.uLeft.value.set(.34, .20, .44).addScaledVector(sky, .30); hero.u.uRight.value.set(.62, .20, .12).addScaledVector(sky, .38);
  hero.u.uBounce.value.set(.10, .085, .08).addScaledVector(sky, .30); floorU.uYaw.value = hero.group.rotation.y; floorU.uIn.value.set(.20, .16, .15).addScaledVector(sky, .55); hero.u.uIn.value.copy(floorU.uIn.value);
}
function outside(eye: THREE.PerspectiveCamera, to: THREE.Vector3) {
  cam.updateMatrixWorld(); if (still || beat2++ % 2 === 0) city.around(R); // the whole sky, small, half as often as the picture is drawn: the piano mirrors it, and it lies under the sharp stretch
  city.render(R, eye, to, false, barShare);
}
function mirrorFloor() {
  mirCam.position.set(cam.position.x, -cam.position.y, cam.position.z); mirCam.up.set(0, -1, 0); mirCam.lookAt(look.x, -look.y, look.z); mirCam.updateMatrixWorld(); mirCam.projectionMatrix.copy(cam.projectionMatrix); mirCam.projectionMatrixInverse.copy(cam.projectionMatrixInverse);
  floorU.m.value.copy(Q.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1)).multiply(mirCam.projectionMatrix).multiply(mirCam.matrixWorldInverse); floor.visible = hero.group.visible = false; R.setRenderTarget(mir); R.render(scene, mirCam); floor.visible = hero.group.visible = true; R.setRenderTarget(null);
}
function draw(f: number, t: number, dt: number) {
  clock = t; const s = Math.min(f, 1);
  if (f > 1 && two?.ready) { two.frame(f - 1, t, dt); was = s; }
  else { two?.leave(); shot(s, t); town(s, t, dt); indoors(s, t); outside(cam, dir); mirrorWalls(); mirrorFloor(); develop(t, 1); }
  captions(f);
}
/** Run something with no firework in the sky and none of its light in the room: what is mirrored once must not freeze a burst. */
function quiet(run: () => void) {
  const lights = [...shells.light, ...city.plate.uL.value, bake.uSky.value], kept = lights.map(v => v.clone()), seen = shells.mesh.visible;
  lights.forEach(v => v.setScalar(0)); shells.mesh.visible = false; run(); lights.forEach((v, i) => v.copy(kept[i])); shells.mesh.visible = seen;
}
function develop(t: number, k: number) {
  finish.uT.value = calm ? .3 : t; finish.uFade.value = intro * k * veil; comp.render();
}
function captions(s: number) {
  for (const l of lines) { const o = entered ? ss(l.a, l.a + .025, s) * (1 - ss(l.b - .025, l.b, s)) : 0; if (o > .003 || l.on) { l.e.style.opacity = o.toFixed(3); l.on = o > .003; l.e.style.visibility = l.on ? 'visible' : 'hidden'; } }
}
function size() {
  const w = innerWidth, h = canvas.clientHeight || innerHeight; asp = w / h; barShare = clamp((h - w / 2.2) / 2, 0, innerHeight * .11) / h * .96; const [q, c] = LEVELS[level], pr = Math.min(devicePixelRatio || 1, q); R.setPixelRatio(pr); R.setSize(w, h, false); comp.setPixelRatio(pr); comp.setSize(w, h); cam.aspect = asp;
  const m = phone ? .4 : .5; mir.setSize(Math.round(w * pr * m), Math.round(h * pr * m)); for (const g of inGlass) g.target.setSize(Math.round(w * pr * m * .8), Math.round(h * pr * m * .8)); city.size(asp < 1 ? Math.round(c * .75) : c, Math.round(c * .72));
}
// However hard someone scrolls, the film keeps its own time (src/pace.ts); a gentle hand goes as slowly as it likes.
// The scrollbar may run ahead a little; once it rests it is brought back to where the film really is.
let goal = 0, bar = 0, moved = 0, held = false; /** where the film ends: scene 2 joins once it has arrived */ let end = 1; let two: Scene2 | undefined;
addEventListener('scroll', () => { moved = performance.now(); }, { passive: true }); addEventListener('touchstart', () => { held = true; }, { passive: true }); for (const e of ['touchend', 'touchcancel']) addEventListener(e, () => { held = false; moved = performance.now(); }, { passive: true });
/**
 * The last five seconds of the year belong to the clock, not to the hand on the wheel. From there on the film runs by itself, one real second for
 * every second on the towers, through midnight and the great fireworks, until the view turns away to the painting. Then the scroll takes over again.
 */
const SECOND = .0105, RUN = MIDNIGHT - 5 * SECOND, FREE = .578; let back = 0, ran = false;
const running = () => { if (sNow < RUN) ran = false; else if (sNow >= FREE) ran = true; return sNow >= RUN && !ran && back < 24; };
/** How fast the film may go here: it comes down to the clock's own pace just before the run, and picks up again after it. */
const cap = (s: number) => s < RUN ? mix(pace(s), SECOND, ss(RUN - .022, RUN, s)) : s < FREE ? mix(SECOND, SECOND * 1.75, ss(MIDNIGHT + .012, MIDNIGHT + .035, s)) : mix(SECOND * 1.75, pace(s), ss(FREE, FREE + .03, s));
function follow(now: number) {
  const r = clamp(scrollY / track, 0, 1 + LENGTH), d = (r - bar) * track; back = d > 0 || sNow < RUN ? 0 : Math.min(48, back - d); // going back on purpose is always allowed
  if (running()) { goal = sNow; bar = r; if (!held && now - moved > 180 && Math.abs(goal - r) * track > 2) { scrollTo(0, goal * track); bar = clamp(scrollY / track, 0, 1 + LENGTH); } return goal; }
  if (Math.abs(d) > 1 && (goal - sNow) * d < 0) goal = sNow; // turning round takes effect at once
  const lead = clamp(pace(sNow) * 2.2, .03, .09); goal = clamp(clamp(goal + r - bar, 0, end), sNow - lead, sNow + lead); goal = clamp(goal, 0, end); bar = r;
  if (!held && now - moved > 180 && Math.abs(goal - r) * track > 2) { scrollTo(0, goal * track); bar = clamp(scrollY / track, 0, 1 + LENGTH); }
  return goal;
}
let speed = 0, fetching = false, worked = false, last = 0, sNow = 0, bad = 0, seen = 0; /** one length of scene 1 in dots */ const maxS = () => document.documentElement.scrollHeight - innerHeight;
if (location.search.includes('probe')) (window as any).__film = () => sNow; // for the timing test
let track = 1, pinned = 0; // the film always opens on its first shot, whatever scroll position the browser remembers
addEventListener('pageshow', e => { if (e.persisted) location.reload(); });
function frame(ms: number) {
  const t = ms / 1000, raw = t - last, dt = Math.min(.05, raw || .016); last = t;
  if (entered && !fetching && (sNow > .12 || menu.isOpen || trip && trip.to > 1)) { fetching = true; two!.hear(score!); Promise.all([two!.load(TWO), score!.fetch(TWO)]).then(() => { end = 1 + LENGTH; }).catch(e => { console.error(e); if (trip && !trip.in) trip = undefined, veil = 1, wait.hidden = true; }); } // scene 2 is fetched on the way to it
  const v = (follow(ms) - sNow) * (calm ? 9 : 2.6); const auto = entered && running(), top = v < 0 ? pace(sNow) * 1.5 : cap(sNow); if (auto) { speed = cap(sNow); sNow += speed * Math.min(raw, .25); } else { speed += (top * Math.tanh(v / top) - speed) * (1 - Math.exp(-dt / .15)); sNow = clamp(sNow + speed * dt, 0, end); } if (trip) travel(raw); hint(raw); ptr.x += (ptr.tx - ptr.x) * (1 - Math.exp(-dt * 2.2)); ptr.y += (ptr.ty - ptr.y) * (1 - Math.exp(-dt * 2.2));
  if (entered) intro = Math.min(1, intro + dt / 2.6); else { sNow = 0; intro = Math.min(1, intro + dt / 2.2); } gate.frame(t, dt);
  if (t < pinned) { scrollTo(0, 0); sNow = goal = bar = 0; } draw(sNow, t, dt); score?.at(sNow, [dir.x, dir.y, dir.z], clamp((MIDNIGHT - sNow) / .0105, 0, 11), [cam.position.x, cam.position.y, cam.position.z]); if (score) { // one thread, pinned at both ends, that the sound sets swinging
    const v = score.levels(dt); let d = 'M0 10';
    for (let i = 1; i <= 32; i++) { const x = i / 32, pin = Math.sin(Math.PI * x); d += `L${(x * 40).toFixed(1)} ${(10 + pin * (v[3] * 6.5 * Math.sin(x * 8 - t * 5) + v[1] * 3.4 * Math.sin(x * 17 + t * 7.5) + v[5] * 1.8 * Math.sin(x * 33 - t * 12))).toFixed(1)}`; }
    if (d !== drawn) thread.setAttribute('d', drawn = d);
  }
  // step down when frames keep arriving late; ignore single hiccups and tab switches
  const own = !worked; if (trip && !trip.in) for (let i = 0; i < 3; i++) give(true, 0);
  worked = give(entered && sNow > .15 && (sNow < RUN - .01 || sNow > FREE + .005), sNow > .9 ? 1 : 2); // a frame that also carried work for scene 2 says nothing about this machine
  if (raw < .25 && own) { seen++; spent += raw; if (raw > .0215) bad++;
    // a machine at under half speed is not left to struggle down one step at a time: it takes two at once, after a third of the wait
    if (seen === 16 && spent > .62 && level < LEVELS.length - 1) { if (rose) ceiling = level + 1; level = Math.min(LEVELS.length - 1, level + 2); smooth = seen = bad = spent = 0; rose = false; size(); }
    if (seen >= 50) {
    // a slow start must not leave the picture soft for good: after six smooth seconds it tries one step sharper, and never again a step that proved too heavy
    if (bad > 22) { if (rose) ceiling = level + 1; smooth = 0; rose = false; if (level < LEVELS.length - 1) { level++; size(); } }
    else if (bad < 3) { if (++smooth >= 7) { rose = level > ceiling; if (rose) { level--; size(); } smooth = 0; } } else smooth = 0;
    seen = bad = spent = 0; } }
  menu.frame(sNow, 1 + LENGTH, dt); requestAnimationFrame(frame);
}
// ---------- the menu, and the way to a part of the film ----------
type Trip = { to: number; t: number; in: boolean }; let trip: Trip | undefined, rest = 0, moving = 0, hinted = false; const wait = $('#wait'), on = $('#on');
/** a tall screen shows the wall in two halves: there the vault opens on the first of them */ const leaveFor = (at: number) => { if (!trip) trip = { to: at > 2.9 && at < 3 && asp < 1 ? 2.9 : at, t: 0, in: false }; };
const menu = new Menu(leaveFor);
/** The picture goes dark, and comes back somewhere else: the vault in the light of a thunderbolt, the beginning as it began. */
function travel(raw: number) {
  const g = trip!, t = g.t += Math.min(raw, .1);
  if (!g.in) {
    veil = 1 - ss(0, calm ? .05 : .45, t); if (t < .5 || g.to > 1 && end <= 1) { wait.hidden = t < 1.1; return; }
    wait.hidden = true; g.in = true; g.t = 0; veil = 0; sNow = goal = g.to; speed = back = rest = 0; ran = false; scrollTo(0, sNow * track); bar = clamp(scrollY / track, 0, 1 + LENGTH); was = Math.min(1, sNow); two!.land(sNow - 1); score?.land(sNow); if (sNow > 1) score?.thunder(); return;
  }
  const bolt = g.to > 1 && !calm ? 1.5 * Math.exp(-t * 11) + (t > .19 ? 1.15 * Math.exp(-(t - .19) * 5.5) : 0) : 0; veil = ss(.1, 1.5, t) + bolt * (1 - ss(.9, 1.6, t)); if (t > 1.6) { veil = 1; trip = undefined; }
}
/** A quiet sign for whoever takes a slow passage, or a rest, for the end. */
function hint(raw: number) {
  if (Math.abs(speed) < .0012) { rest += raw; moving = 0; } else { moving += raw; if (moving > .4) rest = 0; }
  const show = entered && !trip && !menu.isOpen && !two?.viewer?.isOpen && sNow > .04 && sNow < end - .02 && !running() && (rest > 2.4 || rest === 0 && quietHere(sNow)); if (show !== hinted) on.classList.toggle('show', hinted = show);
}
addEventListener('pointermove', e => { ptr.tx = (e.clientX / innerWidth - .5) * 2; ptr.ty = (e.clientY / innerHeight - .5) * 2; }, { passive: true }); addEventListener('resize', () => { size(); track = Math.max(1, maxS() / (1 + LENGTH)); });

// ---------- loading ----------
const say = (t: string) => { $('#load').textContent = t; }, tl = new THREE.TextureLoader();
let got = 0; const tex = (f: string, linear = true) => tl.loadAsync(A + f).then(t => { gate.loaded(.9 * ++got / 19); t.colorSpace = THREE.NoColorSpace; if (linear) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; } else t.anisotropy = 8; return t; });
(async () => {
  BAKE = (await fetch(A + 'meta.json').then(r => r.json())).bake; const z = phone ? '-phone.webp' : '.webp';
  const [plate, show, glow, flash, dist, heaven, ids, a, b, paint, man, rim, shape, sheet, boxTex, tableTex, strings, shade, grand, room] = await Promise.all([tex('city' + z), tex('show' + z), tex('glow.webp'), tex('flash.webp'), tex('depth' + z), tex('sky.webp'), tex('walls' + z), tex('light-a.webp', false), tex('light-b.webp', false), tex('painting.webp', false), tex('man.webp', false), tex('man-rim.webp'), tex('man-shape.webp', false), tex('still.webp', false), tex('still-box.webp', false), tex('still-table.webp', false), tex('piano-top.webp', false), tex('piano-floor.webp'), fetch(A + 'piano.glb').then(r => r.arrayBuffer()), new GLTFLoader().loadAsync(A + 'room.glb'), document.fonts.load("800 60px 'Archivo Variable'", 'FARYAAN')]);
  for (const t of [a, b]) t.flipY = false; Object.assign(city.plate.tPlate, { value: plate }); city.plate.tShow.value = show; city.plate.tGlow.value = glow; city.plate.tFlash.value = flash; city.plate.tSky.value = heaven; depth.value = dist; city.ids.value = ids; hero.u.tMan.value = floorU.tMan.value = man; man.minFilter = THREE.LinearMipmapLinearFilter; man.generateMipmaps = true; hero.u.tRim.value = rim; hero.u.tShape.value = shape; hero.u.tAll.value = city.wide.texture; bake.uA.value = a; bake.uB.value = b; city.drawText();
  const names = new Map<THREE.Mesh, string>(), holed: { m: THREE.Mesh; shut: THREE.Material; open: THREE.Material }[] = [], box: THREE.Mesh[] = []; room.scene.updateMatrixWorld(true); const parts: THREE.Mesh[] = []; room.scene.traverse(o => { if ((o as THREE.Mesh).isMesh) parts.push(o as THREE.Mesh); }); parts.forEach(m => { { const n = (m.material as THREE.Material).name; if (['glass', 'leather', 'lacquer', 'ivory', 'brass'].includes(n)) { m.geometry.applyMatrix4(m.matrixWorld); m.position.set(0, 0, 0); m.quaternion.identity(); m.scale.set(1, 1, 1); m.removeFromParent(); room.scene.add(m); clear(m.geometry, n === 'glass' || n === 'leather' ? [...OLD, PIANO] : [PIANO]); } names.set(m, (m.material as THREE.Material).name); m.material = baked(names.get(m)!); box.push(m); } }); scene.add(room.scene); floorU.tShade.value = shade; scene.add(piano.build(grand, strings));
  const pm = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 1.9), new THREE.ShaderMaterial({ uniforms: { t: { value: paint }, k: paintU }, vertexShader: `varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 u;uniform sampler2D t;uniform float k;void main(){vec3 c=pow(texture2D(t,u).rgb,vec3(2.2));vec2 e=1./vec2(1536.,1024.);float a=dot(texture2D(t,u+vec2(0.,e.y)).rgb-texture2D(t,u-vec2(0.,e.y)).rgb,vec3(.33));c*=1.+a*-1.6;c*=vec3(1.,.93,.82);c=mix(c,vec3(dot(c,vec3(.3,.6,.1))),.10);float lamp=mix(.66,1.05,smoothstep(0.,1.,u.y))*(1.-.35*pow(abs(u.x-.5)*2.,2.));gl_FragColor=vec4((c*lamp+vec3(1.,.8,.55)*max(0.,-a)*.06)*k*.44,1.);}` }));
  pm.position.set(7.885, 2.05, 4.75); pm.rotation.y = -Math.PI / 2; scene.add(pm);
  still3 = new Still(sheet, boxTex, tableTex, stillK, bake.uSky); scene.add(still3.group);
  two = new Scene2({ R, scene, cam, look, dir, ptr, sky, city, shells, hero, still3, floor, panes: [glass, side], canvas: pm, paint, open: on => { for (const h of holed) h.m.material = on ? h.open : h.shut; }, holed: () => holed.map(h => new THREE.Mesh(h.m.geometry, h.open)), pass: comp.passes[0] as RenderPass, bar: () => barShare, shot, town, indoors, outside, mirrorWalls, mirrorFloor, develop, quiet });
  size(); track = Math.max(1, maxS() / (1 + LENGTH)); shot(.45, 1); city.render(R, cam, dir, true); city.around(R);
  const cr = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType }), cc = new THREE.CubeCamera(.1, 50, cr); cc.position.set(1.6, 1.5, 3.6); hero.group.visible = false; floor.visible = false; cc.update(R, scene); floor.visible = true; hero.group.visible = true;
  const env = new THREE.PMREMGenerator(R).fromCubemap(cr.texture).texture; box.forEach(m => { (m.material as THREE.MeshStandardMaterial).envMap = env; const n = names.get(m)!; if (n === 'plaster' || n === 'brass') { const o = baked(n, true); o.envMap = env; holed.push({ m, shut: m.material as THREE.Material, open: o }); } });
  await R.compileAsync(scene, cam); for (const s of [.05, .3, .5, .9]) draw(s, 1, 0); quiet(() => { shot(1, 0); indoors(1, 0); city.render(R, cam, dir, true); two!.dress(); }); was = 0; // every shader and texture is ready before the curtain rises
  document.documentElement.dataset.ready = '1'; say(''); $('#load').hidden = true; $('#go').hidden = false; gate.loaded(1); gate.start(); if (!still) preload(A);
  if (still && location.search.includes('gate')) { intro = 1; (window as any).__gate = (t: number, pen = 2, go = 0) => { gate.pose(t, pen, go); draw(0, t, .016); }; return; }
  if (still) { (window as any).__menu = menu; await two.load(TWO); entered = true; intro = 1; gate.pass.enabled = false; $('#gate').remove(); let T = 0; (window as any).__step = (s: number, n: number) => { for (let i = 0; i < n; i++) { T += 1 / 30; if (i < n - 1) two!.viewer.frame(T, 1 / 30, true); else draw(s, T, 1 / 30); } }; (window as any).__shot = (s: number, run = 5) => { for (let i = 0; i < run * 12; i++) { T += 1 / 12; shells.update(T, 1 / 12, s < MIDNIGHT ? .55 : 4.2, 1 / city.target.width); } was = s; draw(s, T, 0); }; return; }
  last = performance.now() / 1000; requestAnimationFrame(frame);
})().catch(e => { console.error(e); say('The scene did not load. Check your connection and reload the page.'); });
$('#go').addEventListener('click', e => {
  const b = (e.target as HTMLElement).closest('button'); if (!b) return; const loud = b.dataset.sound === '1'; score = new Score2(A, loud);
  // with sound, the name is written once more so it can be heard: browsers keep a page silent until the first click
  if (loud && !calm) Promise.race([score.silver, new Promise(r => setTimeout(r, 900))]).then(() => gate.again(enter)); else enter();
});
function enter() {
  entered = true; was = 0; sNow = goal = bar = 0; scrollTo(0, 0); pinned = performance.now() / 1000 + 1.1; document.body.classList.remove('locked'); track = Math.max(1, maxS() / (1 + LENGTH)); gate.leave();
  menu.show(); const m = $('#mute'); m.hidden = false; const label = () => m.setAttribute('aria-checked', String(score!.on)); label(); m.onclick = () => { score!.toggle(); label(); };
}
