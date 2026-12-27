import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { D2R, DEPTH, FULL, HASH, TO_VIEW, WALL, clamp, phone, still, view } from './shared';
import type { Fireworks } from './fireworks';
import { Drones } from './drones';
import { Facades } from './facades';
import WALLS from './walls.json';

type Wall = { id: number; p: number[][]; w: number; h: number; text: 'tall' | 'stack' | 'year'; mode: number };
const dither = `(grain(gl_FragCoord.xy+floor(fract(uT)*911.))-.5)`;

/**
 * The night outside. Buildings come from one long Blender render; everything that moves is added live:
 * the towers' celebration lights, the shows on other facades, fireworks and the light they throw.
 */
/** The colour each building throws the name in, how soft its edge is in metres, and how strong. */
const LIGHT: Record<number, { c: [number, number, number]; soft: number; k: number }> = {
  25: { c: [1, .45, .09], soft: 1.1, k: 1.25 }, // Four Seasons Place, amber like its ribbons
  20: { c: [.12, .52, 1], soft: .6, k: 1.7 }, // Petronas Tower 3, blue on the pale steel
  12: { c: [1, .16, .62], soft: 1.0, k: 1.5 }, // rose out of the mosaic
  27: { c: [.10, .86, .95], soft: 1.0, k: 1.5 }, // cyan
  23: { c: [.58, .34, 1], soft: 1.0, k: 1.5 }, // violet
  13: { c: [1, .40, .12], soft: 1.0, k: 1.5 }, // copper
};
export class City {
  scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera();
  depth: { value: THREE.Texture | null } = { value: null }; ids = { value: null as THREE.Texture | null };
  target: THREE.WebGLRenderTarget; facades: Facades; drones: Drones;
  plate = { tPlate: { value: null as THREE.Texture | null }, tShow: { value: null as THREE.Texture | null }, tGlow: { value: null as THREE.Texture | null }, tFlash: { value: null as THREE.Texture | null }, tSky: { value: null as THREE.Texture | null }, tDepth: this.depth, tAir: { value: null as THREE.Texture | null },
    uF: view, uAll: { value: FULL }, uT: { value: 0 }, uShow: { value: 1 }, uParty: { value: 0 }, uL: { value: [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] }, uSmoke: { value: new THREE.Vector3() }, uAt: { value: [new THREE.Vector2(), new THREE.Vector2(), new THREE.Vector2()] } };
  walls: { u: Record<string, THREE.IUniform>; tex: THREE.CanvasTexture; c: HTMLCanvasElement; wall: Wall }[] = [];
  private digits = document.createElement('canvas'); private digitTex = new THREE.CanvasTexture(this.digits);

  constructor(public shells: Fireworks, depth: { value: THREE.Texture | null }) {
    this.depth = depth; this.plate.tDepth = depth;
    this.target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, depthBuffer: false }); this.target.texture.anisotropy = 4;
    const back = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: this.plate, depthTest: false, depthWrite: false,
      vertexShader: `varying vec2 q;uniform vec4 uF;void main(){q=mix(uF.xz,uF.yw,uv);gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader: `varying vec2 q;uniform sampler2D tPlate,tShow,tGlow,tFlash,tDepth,tSky,tAir;uniform float uT,uShow,uParty;uniform vec3 uL[3],uSmoke;uniform vec2 uAt[3];uniform vec4 uAll;${HASH}${DEPTH}
      vec3 ramp(vec3 a,vec3 b,vec3 c,float x){return x<.5?mix(a,b,smoothstep(0.,1.,x*2.)):mix(b,c,smoothstep(0.,1.,x*2.-1.));}
      // celebration colours, after photographs of the real towers
      vec3 lights(float lon,float v,float near){
        if(lon<${(-52 * D2R).toFixed(4)}){ // Merdeka 118: white, red, gold and blue climbing the edges, an amber mast
          float mast=smoothstep(.765,.785,v),k=fract(v*1.02-uT*.045*(1.+uParty*1.5));
          vec3 c=k<.22?mix(vec3(1.,.9,.88),vec3(1.,.05,.04),smoothstep(.02,.2,k)):k<.5?mix(vec3(1.,.05,.04),vec3(1.,.70,.10),smoothstep(.24,.42,k)):k<.76?mix(vec3(1.,.70,.10),vec3(.05,.20,1.),smoothstep(.54,.70,k)):mix(vec3(.05,.20,1.),vec3(1.,.9,.88),smoothstep(.80,.98,k));
          float run=.75+.9*pow(.5+.5*sin(v*24.-uT*2.4),8.);return mix(c*run*1.9,vec3(1.,.52,.14)*(1.+.8*near*step(.6,h1(vec2(floor(v*260.),floor(uT*9.))))),mast);}
        if(lon<${(-20 * D2R).toFixed(4)}){ // KL Tower: magenta to violet to blue, turning slowly
          float k=.5+.5*sin(uT*.23+v*3.);return ramp(vec3(1.,.05,.42),vec3(.52,.08,1.),vec3(.06,.38,1.),k)*(1.+.7*pow(.5+.5*sin(v*20.+uT*1.9),6.));}
        // Petronas Towers: deep red, gold at the crowns
        float gold=smoothstep(.56,.86,v+.05*sin(uT*.4));vec3 c=mix(vec3(1.,.035,.02),vec3(1.,.50,.10),gold);
        float sweep=pow(.5+.5*sin(v*9.-uT*1.1+smoothstep(${(-2.8 * D2R).toFixed(4)},${(2.2 * D2R).toFixed(4)},lon)*1.6),10.);c+=vec3(1.,.55,.25)*sweep*.55;
        float glint=step(.988-.05*uParty,h1(floor(vec2(lon*2600.,v*150.))+floor(uT*7.)));return c*1.25+vec3(1.,.95,.85)*glint*(.8+3.*uParty)*smoothstep(.2,.5,v)*near;}
      void main(){
        vec2 u=(q-uAll.xz)/(uAll.yw-uAll.xz);vec3 c=texture2D(tPlate,u).rgb;float d=texture2D(tDepth,u).r,sky=step(.995,d);
        // eight bits leave blocks in the dark sky: there take the smooth copy; far towers keep their outline, or their lit crowns would float
        vec3 air=texture2D(tSky,u).rgb*.251+.0784,df=abs(c-air);c=mix(c,air,smoothstep(mix(.020,.062,sky),mix(.008,.034,sky),max(df.r,max(df.g,df.b)))*smoothstep(.70,.80,d));c+=${dither}*.007;c=max(c,0.);c=c*c*c*6.;
        float l=max(c.r,max(c.g,c.b));
        vec2 g=floor(u*vec2(900.,570.));float r=h1(g);c*=1.-.8*step(.97,r)*step(c.r*.25,c.b)*smoothstep(.35,.8,sin(uT*(.10+r*.2)+r*90.))*step(.12,l)*(1.-sky); // a few rooms go dark or come alive
        c*=1.+.12*sin(uT*4.+r*60.)*(1.-sky)*smoothstep(.72,.9,d)*smoothstep(.12,.30,l); // distant lamps shimmer in warm air, the haze between them does not
        vec2 s=texture2D(tShow,u).rg;s*=s;float m=s.x*2.;if(m>.0015)c+=lights(q.x,clamp(s.y/max(s.x,1e-4),0.,1.),1.)*m*uShow*1.5;
        vec2 e=vec2(1./512.,1./253.);vec2 w=(texture2D(tGlow,u+e*vec2(.5,.5)).rg+texture2D(tGlow,u+e*vec2(-.5,.5)).rg+texture2D(tGlow,u+e*vec2(.5,-.5)).rg+texture2D(tGlow,u-e*.5).rg)*.25;w*=w;if(w.x>1e-4){float gv=clamp(w.y/w.x,0.,1.),e2=smoothstep(${(-21.5 * D2R).toFixed(4)},${(-17 * D2R).toFixed(4)},q.x),e1=smoothstep(${(-54 * D2R).toFixed(4)},${(-50 * D2R).toFixed(4)},q.x);vec3 gl=mix(mix(vec3(1.,.62,.26),lights(${(-60 * D2R).toFixed(4)},gv,0.),smoothstep(.62,.40,gv)*.7),lights(${(-30 * D2R).toFixed(4)},gv,0.),e1);gl=mix(gl,lights(max(q.x,${(-19.9 * D2R).toFixed(4)}),gv,0.),e2);c+=gl*w.x*uShow*.34*(1.-.7*smoothstep(.0,.03,m));}
        vec3 f=texture2D(tFlash,u).rgb;f*=f;c+=(f.r*uL[0]+f.g*uL[1]+f.b*uL[2])*.085*(1.-sky);
        if(sky>.5){vec4 air4=texture2D(tAir,u); // cloud base and drifting smoke, lit from inside by the shells
          float cl=.42+.75*smoothstep(.22,.85,air4.x);
          for(int i=0;i<3;i++){vec2 o=q-uAt[i];float big=i==2?.55:1.;float a=exp(-dot(o,o)/(.05*big));c+=uL[i]*a*cl*.018*big;
            float sm=smoothstep(.40,.84,air4[i+1])*exp(-dot(o,o)/(.040*big*big))*uSmoke[i];c=mix(c,vec3(.020,.017,.017)+uL[i]*.055*(.4+sm),sm*.8);}
        }
        for(int i=0;i<2;i++){vec2 o=q-(i==0?vec2(-.0670,.335):vec2(.0698,.350));float w=.010+o.y*.085,x=o.x/w;if(o.y>0.&&x*x<6.){c+=mix(vec3(.55,.80,1.),vec3(1.,.72,.40),.35)*exp(-x*x*1.6)*exp(-o.y*5.5)*(.7+.6*vn(vec2(q.x*30.,q.y*22.-uT*.2)))*.045*sky*(uShow+uParty);}}
        gl_FragColor=vec4(c,1.);}` }));
    back.frustumCulled = false; back.renderOrder = -1; this.scene.add(back);
    for (const wall of WALLS as Wall[]) this.addWall(wall); this.facades = new Facades(this.ids, this.plate.uT, shells); this.drones = new Drones(depth, this.plate.uT); this.scene.add(this.facades.mesh, shells.mesh, this.drones.mesh);
  }

  /** A show on a real facade: light between the floors and mullions, never a flat screen. */
  private addWall(wall: Wall) {
    const light = LIGHT[wall.id] || { c: [1, 1, 1], soft: 0, k: 1 };
    const c = document.createElement('canvas'), k = 1024 / Math.max(wall.w, wall.h); c.width = Math.round(wall.w * k); c.height = Math.round(wall.h * k);
    const tex = new THREE.CanvasTexture(c); tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.anisotropy = 8;
    // small cells, so tall walls follow the curved panorama and the letters stay straight
    const pos: number[] = [], uv: number[] = [], ix: number[] = [], nx = 3, ny = Math.ceil(wall.h / 14), [A, B, , D] = wall.p;
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const a = i / nx, b = j / ny; pos.push(...[0, 1, 2].map(n => A[n] + (B[n] - A[n]) * a + (D[n] - A[n]) * b)); uv.push(a, b); if (i < nx && j < ny) { const q = j * (nx + 1) + i; ix.push(q, q + 1, q + nx + 2, q, q + nx + 2, q + nx + 1); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix);
    const u: Record<string, THREE.IUniform> = { t: { value: tex }, tDigit: { value: this.digitTex }, tWalls: this.ids, uId: { value: wall.id }, uF: view, uAll: { value: FULL }, uT: this.plate.uT, uCount: { value: 11 }, uName: { value: 0 }, uOn: { value: 1 }, uSeed: { value: this.walls.length * 3.7 + 1 }, uM: { value: new THREE.Vector2(wall.w, wall.h) }, uMode: { value: wall.mode }, uBack: { value: wall.text === 'year' ? 0 : 1 }, uTint: { value: new THREE.Vector3(...light.c) }, uSoft: { value: light.soft }, uPower: { value: light.k } };
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, side: THREE.DoubleSide, depthTest: false, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending, premultipliedAlpha: true, // only ever light on top of the building
      vertexShader: `varying vec2 u;varying vec3 vD;uniform vec4 uF,uAll;${TO_VIEW}void main(){u=uv;vec2 q=lonlat(position);vD=vec3((q-uAll.xz)/(uAll.yw-uAll.xz),length(position));gl_Position=onView(q,uF);}`,
      fragmentShader: `varying vec2 u;varying vec3 vD;uniform sampler2D t,tDigit,tWalls;uniform float uId,uT,uCount,uName,uOn,uSeed,uMode,uBack;uniform vec2 uM;uniform vec3 uTint;uniform float uSoft,uPower;${HASH}${WALL}
      // the name out of a projector: 'm' metres of blur, never sharper than the distance allows
      float thrown(vec2 q,float m){vec2 z=vec2(textureSize(t,0));float l=max(log2(max(m*z.y/uM.y,1.)),log2(max(max(fwidth(q.x)*z.x,fwidth(q.y)*z.y),1.)));vec2 o=vec2(m)/uM*.5;return(textureLod(t,q+o,l).r+textureLod(t,q-o,l).r+textureLod(t,q+vec2(o.x,-o.y),l).r+textureLod(t,q+vec2(-o.x,o.y),l).r)*.25;}
      void main(){
        vec2 seen=onWall(tWalls,vD.xy,vec3(uId,0.,0.));if(seen.x<.01)discard; // only where the picture shows this building
        vec2 p=u*uM;float up=u.y;
        float w=vn(vec2(p.x*.045+sin(up*5.+uT*.5+uSeed)*.8,p.y*.020-uT*.34+uSeed));vec3 c=vec3(0.);
        if(uCount<10.5){float n=uCount<.5?0.:uCount;float a=uM.x/uM.y,z=min(1.,a*.95);vec2 v=(u-.5)*vec2(a/z,1./z)*1.0+.5;if(uM.y>uM.x*2.5)v=(vec2(u.x,(u.y-.72)*uM.y/uM.x)-vec2(.5,0.))*1.05+.5;
          float ink=v.x>0.&&v.x<1.&&v.y>0.&&v.y<1.?texture2D(tDigit,vec2((floor(n)+v.x)/11.,v.y)).r:0.;float f=fract(uCount);c=vec3(1.,.90,.74)*ink*(1.5+1.6*smoothstep(.75,1.,f))*smoothstep(0.,.12,f);}
        float thr=0.;
        if(uName>.001){float r,hot=0.,live=1.; // each building brings the name in its own way, always as coloured light on its own glass
          if(uMode<.5){r=smoothstep(up*.8,up*.8+.2,uName);live=.86+.28*w;} // silk, rising
          else if(uMode<1.5){float n=floor((1.-up)*12.)/12.;r=smoothstep(n*.8,n*.8+.08,uName);live=.84+.30*pow(.5+.5*sin(up*7.+uT*1.6),6.);} // letter by letter
          else if(uMode<2.5){float col=h1(vec2(floor(p.x/2.2),uSeed));r=smoothstep((1.-up)*.6+col*.25,(1.-up)*.6+col*.25+.12,uName);live=.82+.30*w;} // falling like rain
          else if(uMode<3.5){float k=h1(floor(p/vec2(4.,4.))+uSeed);r=smoothstep(k*.85,k*.85+.1,uName);live=.88+.18*sin(uT*.6+k*30.);} // tiles turning over
          else{r=smoothstep(u.x*.8,u.x*.8+.2,uName);live=.88+.45*exp(-pow((u.x+u.y*.25-fract(uT*.16)*2.4+.7)*5.,2.));} // a searchlight passing
          if(uBack>.5){hot=smoothstep(0.,.08,r)*(1.-smoothstep(.1,1.,r));float i=thrown(u,uSoft),h=thrown(u,uSoft*5.);c=(uTint*(i*.95+h*.22)+uTint*uTint*i*.25)*live*r*uPower+uTint*hot*i*.5;thr=1.;}
          else{vec3 ink=uMode<1.5?vec3(1.,.70,.26)*(.8+.5*pow(.5+.5*sin(up*7.+uT*1.6),6.)):vec3(.80,.90,1.)*(.9+1.3*exp(-pow((u.x+u.y*.25-fract(uT*.16)*2.4+.7)*7.,2.)));hot=smoothstep(0.,.08,r)*(1.-smoothstep(.1,1.,r));c=mix(vec3(1.,.6,.2)*hot*1.2,ink*texture2D(t,u).r*1.75,r);}} // the year, elsewhere
        // lamps sit on the slab edges and mullions, so the building shows through
        float mx=abs(fract(p.x/1.5)-.5)*2.,fy=fract(p.y/4.);float lamp=smoothstep(.62,.98,mx)*(.35+.65*smoothstep(.0,.10,fy)*smoothstep(1.,.80,fy));lamp+=.30*smoothstep(.86,.98,fy);float bay=.55+.45*smoothstep(.0,.05,abs(fract(p.x/9.)-.5));float full=max(uName,step(uCount,10.5));lamp=mix(lamp,max(lamp,.62),full*.8);
        if(thr>.5){float slab=smoothstep(.0,.10,fy)*smoothstep(1.,.86,fy),post=smoothstep(.0,.16,abs(fract(p.x/3.)-.5)*2.),pane=h1(floor(p/vec2(3.,4.))+uSeed),near=clamp(1.6-fwidth(p.y)*.8,0.,1.);lamp=mix(.62,(.34+.66*slab)*(.55+.45*post)*(.72+.42*pane),near);} // panes take the light unevenly, slabs and mullions cut it
        float edge=smoothstep(0.,.03,u.x)*smoothstep(1.,.97,u.x)*smoothstep(0.,.05,u.y);float haze=exp(-vD.z/2600.);
        gl_FragColor=vec4(c*(.05+lamp)*mix(bay,1.,thr)*edge*uOn*haze*.62*seen.y,0.)*seen.x;}` }));
    m.frustumCulled = false; this.scene.add(m); this.walls.push({ u, tex, c, wall });
  }

  drawText() {
    const face = (z: number) => `800 ${z}px 'Archivo Variable',Arial`;
    this.digits.width = 11 * 256; this.digits.height = 256; const d = this.digits.getContext('2d')!; d.fillStyle = '#000'; d.fillRect(0, 0, 2816, 256); d.fillStyle = '#fff'; d.textAlign = 'center'; d.textBaseline = 'middle';
    for (let i = 0; i < 11; i++) { d.font = face(i === 10 ? 200 : 268); d.fillText(String(i), i * 256 + 128, 140, 250); } this.digitTex.anisotropy = 8; this.digitTex.needsUpdate = true; this.drones.build(); this.facades.write(face(150));
    for (const { c, tex, wall } of this.walls) {
      const x = c.getContext('2d')!, w = c.width, h = c.height; x.fillStyle = '#000'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fontStretch = 'expanded';
      const fit = (t: string, W: number, H: number) => { x.font = face(H); const z = H * Math.min(1, W / x.measureText(t).width); x.font = face(z); return z; };
      if (wall.text === 'tall') { x.save(); x.translate(w / 2, h / 2); x.rotate(-Math.PI / 2); fit('FARYAAN KHAN', h * .88, w * .74); x.fillText('FARYAAN KHAN', 0, w * .03); x.restore(); }
      else if (wall.text === 'stack') { const z = fit('FARYAAN', w * .92, h * .4); x.fillText('FARYAAN', w / 2, h * .10 + z * .5); x.fillText('KHAN', w / 2, h * .10 + z * 1.45); }
      else { const d = new Date(), y = String(d.getFullYear() + (d.getMonth() > 5 ? 1 : 0)); const z = fit(y, w * .88, h * .5); x.fillText(y, w / 2, Math.max(z * .6, h * .28)); }
      tex.needsUpdate = true;
    }
  }

  /** The whole horizon, small, for things in the room that mirror more of it than the camera sees. */
  readonly wide = new THREE.WebGLRenderTarget(phone ? 512 : 896, phone ? 256 : 448, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, depthBuffer: false });
  around(R: THREE.WebGLRenderer) { const keep = this.target, seen = view.value.clone(), px = this.drones.u.uPx.value; this.target = this.wide; this.shells.texel(1 / this.wide.width, true); this.drones.u.uPx.value = 1 / this.wide.width; this.drones.u.uEven.value = 1; this.render(R, null, null, true); this.target = keep; view.value.copy(seen); this.shells.texel(1 / keep.width); this.drones.u.uPx.value = px; this.drones.u.uEven.value = 0; }

  size(w: number, h: number) { if (this.target.width !== w || this.target.height !== h) this.target.setSize(w, h); }

  // Cloud and smoke are soft and drift slowly, but cost more than all the rest of the sky. They are drawn into a picture of their own, a third as fine and every third frame.
  private air = new THREE.WebGLRenderTarget(phone ? 960 : 1536, phone ? 474 : 758, { type: THREE.HalfFloatType, depthBuffer: false }); private beat = 0;
  private airQuad = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: { uT: this.plate.uT, uAt: this.plate.uAt, uF: { value: FULL } }, depthTest: false, depthWrite: false, vertexShader: `varying vec2 q;uniform vec4 uF;void main(){q=mix(uF.xz,uF.yw,uv);gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `varying vec2 q;uniform float uT;uniform vec2 uAt[3];${HASH}
    void main(){if(q.y<-.16){gl_FragColor=vec4(0.);return;}vec4 a=vec4(cloud(vec2(q.x*3.2+uT*.004,q.y*7.)),0.,0.,0.);
      for(int i=0;i<3;i++){vec2 o=q-uAt[i];float big=i==2?.55:1.;if(dot(o,o)>.28*big*big)continue;vec2 p=o*vec2(9.,11.)/big;p.x-=uT*.05;a[i+1]=cloud(p*1.1+vec2(0.,uT*.03)+float(i)*9.);}gl_FragColor=a;}` }));
  // The small picture of the whole horizon, laid under the sharp one where nobody looks through the glass directly
  private under = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: { t: { value: this.wide.texture }, uF: view, uAll: { value: FULL } }, depthTest: false, depthWrite: false, vertexShader: `varying vec2 a;uniform vec4 uF,uAll;void main(){vec2 q=mix(uF.xz,uF.yw,uv);a=(q-uAll.xz)/(uAll.yw-uAll.xz);gl_Position=vec4(position.xy,0.,1.);}`, fragmentShader: `varying vec2 a;uniform sampler2D t;void main(){gl_FragColor=vec4(textureLod(t,a,0.).rgb,1.);}` }));
  private need = new THREE.Vector4(); private ray = new THREE.Vector3();

  /**
   * The stretch of horizon the camera sees through the two glass walls: west, east, down, up. Rays through a grid of picture points,
   * widened by more than one cell so nothing at an edge is missed. `bar` is the share of the picture's height under each black bar.
   */
  private seen(cam: THREE.PerspectiveCamera, bar: number) {
    const n = this.need.set(9, -9, 9, -9), p = cam.position, r = this.ray, ty = Math.tan(cam.fov * D2R / 2), tx = ty * cam.aspect, X = 40, Y = 20;
    for (let j = 0; j <= Y; j++) for (let i = 0; i <= X; i++) {
      r.set((i / X * 2 - 1) * tx, (j / Y * 2 - 1) * ty * (1 - 2 * bar), -1).applyQuaternion(cam.quaternion); const a = r.z < 0 ? -p.z / r.z : 1e9, b = r.x < 0 ? (-8 - p.x) / r.x : 1e9, k = Math.min(a, b); if (k > 1e8) continue;
      const y = p.y + r.y * k; if (y < -.1 || y > 5.1) continue; const lon = Math.atan2(r.x, -r.z), lat = Math.asin(r.y / r.length()); n.x = Math.min(n.x, lon); n.y = Math.max(n.y, lon); n.z = Math.min(n.z, lat); n.w = Math.max(n.w, lat);
    }
    const m = 1.6 * Math.max(2 * tx / X, 2 * ty / Y); if (n.x > n.y) return false; n.x -= m; n.y += m; n.z -= m; n.w += m; return true;
  }

  /** Draw only the stretch of horizon the camera can see, plus room for the drops to bend it. */
  render(R: THREE.WebGLRenderer, cam: THREE.PerspectiveCamera | null, dir: THREE.Vector3 | null, all = false, bar = 0) {
    const whole = all || !cam || !dir; if (whole) view.value.copy(FULL); else {
      // square picture dots, so lights stay round, and no rows spent on sky nobody sees; the polished floor needs the same height upwards as the eye looks down
      const F = FULL, ratio = this.target.height / this.target.width, room = (phone ? 7 : 11) * D2R, yaw = Math.atan2(dir.x, -dir.z), pitch = Math.asin(clamp(dir.y, -1, 1)), tall = cam.fov * D2R / 2;
      const top = tall + Math.abs(pitch) + room, low = tall - pitch + room, wide = Math.max(2 * (Math.atan(Math.tan(tall) * cam.aspect) + room), (top + low) / ratio), high = Math.min(F.w - F.z, wide * ratio), half = wide / 2;
      let a = yaw - half, b = yaw + half; if (a < F.x) { b = Math.min(F.y, F.x + wide); a = F.x; } if (b > F.y) { a = Math.max(F.x, F.y - wide); b = F.y; }
      const c = clamp((top - low) / 2 - high / 2, F.z, F.w - high); view.value.set(a, b, c, c + high);
    }
    this.shells.light.forEach((v, i) => this.plate.uL.value[i].copy(v)); this.plate.uSmoke.value.fromArray(this.shells.smoke);
    if (still || whole || this.beat++ % 3 === 0) { R.setRenderTarget(this.air); this.airQuad.render(R); this.plate.tAir.value = this.air.texture; }
    if (whole) { R.setRenderTarget(this.target); R.render(this.scene, this.cam); R.setRenderTarget(null); return; }
    // everywhere the small picture first, then the sharp one inside the part that shows. What lies outside is only ever read blurred: in the drops, the frames and the glow
    const T = this.target, auto = R.autoClear, V = view.value, shows = this.seen(cam!, bar); R.autoClear = false; T.texture.generateMipmaps = !shows; R.setRenderTarget(T); this.under.render(R); T.texture.generateMipmaps = true;
    if (shows) {
      const N = this.need, px = (v: number, lo: number, hi: number, n: number, up: boolean) => clamp((up ? Math.ceil : Math.floor)((v - lo) / (hi - lo) * n), 0, n), x0 = px(N.x, V.x, V.y, T.width, false), x1 = px(N.y, V.x, V.y, T.width, true), y0 = px(N.z, V.z, V.w, T.height, false), y1 = px(N.w, V.z, V.w, T.height, true);
      T.scissor.set(x0, y0, x1 - x0, y1 - y0); T.scissorTest = true; R.setRenderTarget(T); R.render(this.scene, this.cam); T.scissorTest = false; T.scissor.set(0, 0, T.width, T.height);
    }
    R.autoClear = auto; R.setRenderTarget(null);
  }
}
export const wallTiming = (s: number, i: number) => clamp(s - i * .006);
void phone;
