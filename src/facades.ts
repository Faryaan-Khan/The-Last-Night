import * as THREE from 'three';
import { FULL, HASH, TO_VIEW, WALL, view } from './shared';
import type { Fireworks } from './fireworks';
import FEST from './festive.json';

type Fest = { n: string; s: number; h: number; seed: number; id: number; w: number; f: number[][] };
const NAMED = ['Four Seasons Place', 'Menara 3 Petronas', 'ONE KL', 'Equatorial Plaza', 'Menara Permata Sapura', 'Menara Maxis']; // these go quiet at midnight, so the name can be read
const FOOT = 178; // the window stands this far above the street

/**
 * Light shows on real buildings. The pattern runs on one measure round the whole plan, so it wraps every corner
 * and no side stays blank, and every building has its own design and its own kind of lamp.
 */
export class Facades {
  mesh: THREE.Mesh; u: Record<string, THREE.IUniform>; private word = document.createElement('canvas'); private wordTex = new THREE.CanvasTexture(this.word);
  constructor(walls: { value: THREE.Texture | null }, uT: THREE.IUniform, shells: Fireworks) {
    const pos: number[] = [], uv: number[] = [], info: number[] = [], named: number[] = [], side: number[] = [], own: number[] = [], ix: number[] = [];
    for (const b of FEST as Fest[]) for (const [ax, az, bx, bz, u0, L, wall] of b.f) {
      // the picture is a curved panorama: tall, near walls need small cells to follow it
      const nx = Math.ceil(L / 14), ny = Math.ceil(b.h / 16), n = pos.length / 3;
      for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
        const k = i / nx, y = 6 + (b.h - 6) * j / ny;
        pos.push(ax + (bx - ax) * k, y - FOOT, az + (bz - az) * k); uv.push(u0 + L * k, y); info.push(b.h, b.s, b.seed); named.push(b.n === 'Menara Maxis' ? 2 : NAMED.some(n => b.n.startsWith(n)) ? 1 : 0); side.push(L * k, L); own.push(b.id, wall, b.w);
        if (i < nx && j < ny) { const q = n + j * (nx + 1) + i; ix.push(q, q + 1, q + nx + 2, q, q + nx + 2, q + nx + 1); }
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('info', new THREE.Float32BufferAttribute(info, 3)); g.setAttribute('side', new THREE.Float32BufferAttribute(side, 2)); g.setAttribute('own', new THREE.Float32BufferAttribute(own, 3)); g.setAttribute('named', new THREE.Float32BufferAttribute(named, 1)); g.setIndex(ix);
    this.u = { tWalls: walls, tWord: { value: this.wordTex }, uF: view, uAll: { value: FULL }, uT, uDim: { value: 1 }, uName: { value: 0 }, uParty: { value: 0 }, uBeat: { value: 0 }, uSeen: { value: shells.seen }, uSeenC: { value: shells.seenColour } };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.u, side: THREE.DoubleSide, depthTest: false, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending,
      vertexShader: `attribute vec3 info;attribute vec2 side;attribute vec3 own;attribute float named;varying vec3 ow;varying float nm;varying vec2 p,e;varying vec3 vD,b;uniform vec4 uF,uAll;${TO_VIEW}void main(){p=uv;e=side;ow=own;nm=named;b=info;vec2 q=lonlat(position);vD=vec3((q-uAll.xz)/(uAll.yw-uAll.xz),length(position));gl_Position=onView(q,uF);}`,
      fragmentShader: `varying float nm;varying vec2 p,e;varying vec3 ow;varying vec3 vD,b;uniform sampler2D tWalls,tWord;uniform float uT,uDim,uName,uParty,uBeat;uniform vec4 uSeen[6];uniform vec3 uSeenC[6];${HASH}${WALL}
      // a lamp line of width w repeated every d metres; fades to its average before it can shimmer
      float rows(float x,float d,float w){float a=fwidth(x),f=abs(fract(x/d)-.5)*d;float l=1.-smoothstep(w*.5-a*.5,w*.5+a*.5+.02,.5*d-f);return mix(w/d,l,clamp(d/(a*2.6)-.6,0.,1.));}
      vec3 mix3(vec3 a,vec3 c,vec3 d,float x){return x<.5?mix(a,c,x*2.):mix(c,d,x*2.-1.);}
      // Fireworks in the glass. Every pane sits a hair out of true, so a burst arrives in pieces, bent and cut at the corners.
      vec3 mirrored(vec2 q,vec2 side,float H,float k){
        vec2 pane=vec2(3.,4.),id=floor(q/pane),f=fract(q/pane);float a=h1(id+k),c=h1(id*1.7+k+5.),px=fwidth(q.x)+.001,fine=clamp(1.7-px/2.,0.,1.);
        vec2 bend=((vec2(a,c)-.5)*3.6+(f-.5)*vec2(a-.5,c-.5)*5.)*fine+vec2(sin(q.y*.09+k),sin(q.x*.12+k))*1.6;
        float gap=mix(.85,smoothstep(0.,.05,f.x)*smoothstep(1.,.95,f.x)*smoothstep(0.,.14,f.y),fine),face=floor(q.x-side.x+.5);vec3 sum=vec3(0.);
        for(int i=0;i<6;i++){vec4 b=uSeen[i];float r1=h1(vec2(b.x,face+k)),r2=h1(vec2(b.x+3.,face*.7+k));if(b.y<0.||r2>.46)continue; // only some walls face the right way for each burst
          vec2 o=q-vec2(q.x-side.x+side.y*(.5+(r1-.5)*.9),H*(.52+.85*r2))+bend;o.y*=.8;float R=b.z*(.30+.16*r1)*(1.-exp(-b.y*2.1)),r=length(o),n=20.,g=atan(o.y,o.x)/6.2832*n+r1*3.,ray=h1(vec2(floor(g),b.x)),far=R*(.70+.36*ray);
          float w=max(.55,px*.6),across=abs(fract(g)-.5)*6.2832*r/n,spark=(1.-smoothstep(w*.5,w*1.5,across))*smoothstep(far*.45,far*.97,r)*(1.-smoothstep(far,far+1.5,r))*min(1.,1.1/px);
          float fade=1.-smoothstep(1.0,2.9,b.y);sum+=uSeenC[i]*(spark*1.5+exp(-r*r/(R*R*.55+20.))*.10)*fade+vec3(1.,.93,.82)*exp(-b.y*8.)*exp(-r*r/60.)*.9;}
        sum*=gap*(.55+.9*a);return sum/(1.+max(sum.r,max(sum.g,sum.b))*.7);
      }
      void main(){
        vec2 seen=onWall(tWalls,vD.xy,ow);if(seen.x<.01)discard;float vis=seen.x*seen.y; // only where the picture shows this very wall, or the one it meets at the corner
        float H=b.x,s=b.y,k=b.z,up=p.y/H,t=uT*(1.+uParty*.5);vec3 c=vec3(0.);float lamp=1.;
        float corner=min(e.x,e.y-e.x),aw=fwidth(p.x)+fwidth(p.y);
        if(s<.5){ // two ribbons of floor light climbing round the tower in opposite directions
          float a=fract((p.x+p.y*.82)/74.-t*.055),g=fract((p.x-p.y*.60)/112.+t*.035);float r=smoothstep(0.,.10,a)*smoothstep(.40,.26,a),w=smoothstep(0.,.05,g)*smoothstep(.17,.11,g);
          c=vec3(1.,.045,.025)*r*(.7+.6*smoothstep(.10,.26,a))+vec3(1.,.66,.24)*w*1.5+vec3(1.,.9,.7)*r*smoothstep(.06,.0,abs(a-.10))*1.3;lamp=rows(p.y,4.,.9)*2.1+.10;c+=vec3(1.,.72,.36)*smoothstep(9.,0.,H-p.y)*1.4;
        }else if(s<1.5){ // songket: woven gold diamonds on crimson
          vec2 q=vec2(p.x/11.,p.y/15.);vec2 f=abs(fract(q)-.5);float m=f.x+f.y;float w=1.4*aw/11.;float l=smoothstep(.055+w,.02,abs(m-.5))+smoothstep(.05+w,.015,abs(m-.27))*.8+smoothstep(.10,.02,m);
          float roll=.35+.9*pow(.5+.5*sin(floor(q.y)*.55+floor(q.x)*.4-t*1.3),2.);c=vec3(1.,.55,.13)*l*roll+vec3(.75,.02,.03)*(.16+.12*sin(p.y*.05-t));lamp=mix(1.,rows(p.x,1.5,.6)*2.,.55);
        }else if(s<2.5){ // the outline: corners and crown drawn in white light, a pulse running up them
          float w=.8+aw;float l=smoothstep(w,w*.35,corner)+smoothstep(w*1.4,w*.4,abs(H-p.y-1.))+.55*rows(p.y+k,34.,1.1);float run=.45+2.2*pow(fract(up*1.3-t*.17+k*.13),7.);c=mix(vec3(1.,.90,.74),vec3(.35,.62,1.),step(.5,fract(k*.37)))*l*run;c+=vec3(1.,.8,.5)*.05*smoothstep(.6,1.,up);
        }else if(s<3.5){ // light falling down the mullions like rain
          float col=floor(p.x/2.6),r=h1(vec2(col,k)),v=fract(p.y/(60.+50.*r)+t*(.10+.14*r)+r*7.);float drop=pow(1.-v,9.)*1.0+smoothstep(.985,1.,1.-v)*2.;c=mix(vec3(.16,.42,1.),vec3(.72,.9,1.),pow(1.-v,14.))*drop*step(.25,h1(vec2(col,k+3.)));lamp=rows(p.x+1.3,2.6,.7)*2.6;
        }else if(s<4.5){ // columns that dance with the music
          float col=floor(p.x/5.),n=.5*vn(vec2(col*.9+k,t*1.9))+.5*vn(vec2(col*2.3,t*3.7+k));float top=.10+.92*pow(n,1.3)*(1.+uBeat*.5);float on=step(up,top),cap=smoothstep(.030,.0,abs(up-top-.02));c=mix3(vec3(.30,.06,1.),vec3(1.,.05,.55),vec3(1.,.62,.20),clamp(up*1.15,0.,1.))*(on*(.35+.8*up)+cap*1.6);lamp=rows(p.y,4.,2.1)*(1.-rows(p.x,5.,1.2))*1.7;
        }else if(s<5.5){ // floodlit stone and steel: warm pools climbing the piers, a bright crown
          float y=mod(p.y,H*.34);float pool=exp(-y/26.)*1.15+exp(-(H-p.y)/14.)*1.7;c=mix(vec3(1.,.52,.16),vec3(1.,.80,.50),exp(-(H-p.y)/20.))*pool*(.82+.18*sin(t*.5+k));lamp=.35+rows(p.x,3.4,1.5)*1.25;
        }else if(s<6.5){ // rings of light lifting off the ground
          float r=pow(.5+.5*sin(p.y*.105-t*1.7+k),9.)+.35*pow(.5+.5*sin(p.y*.047-t*.8),16.);c=mix(vec3(.02,.85,.50),vec3(.05,.42,1.),.5+.5*sin(up*4.+t*.3+k))*r*1.5+vec3(.7,1.,.95)*pow(r,4.)*.4;lamp=rows(p.y,4.,1.5)*2.1+.06;
        }else if(s<7.5){ // bunga raya opening one after the other
          vec2 q=p/27.;q.x+=.5*mod(floor(q.y),2.);vec2 id=floor(q),f=fract(q)-.5;float a=atan(f.y,f.x)+h1(id+k)*6.+t*.12,r=length(f),o=smoothstep(-.3,.6,sin(t*.55+h1(id+k)*6.283));float edge=(.20+.17*pow(abs(cos(a*2.5)),.7))*(.35+.65*o);float pet=smoothstep(edge+.012+aw/27.,edge-.02,r);
          c=mix(vec3(1.,.03,.07),vec3(1.,.28,.40),smoothstep(.10,.36,r))*pet*(.45+.9*r/.37)*(1.-.55*smoothstep(.09,.0,abs(sin(a*2.5))*r))+vec3(1.,.78,.20)*smoothstep(.055,.03,r)*1.8*o;lamp=.35+rows(p.x,1.5,.8)*rows(p.y,2.,1.1)*2.4;
        }else if(s<8.5){ // slow mosaic
          vec2 id=floor(p/vec2(6.,8.));float r=h1(id+k),v=smoothstep(.25,1.,sin(t*(.35+.6*r)+r*40.));vec3 h=mix3(vec3(1.,.06,.42),vec3(.45,.10,1.),vec3(.04,.62,1.),fract(r*3.7+up*.6+t*.03));c=h*v*1.05;vec2 f=fract(p/vec2(6.,8.));lamp=smoothstep(.0,.10,f.x)*smoothstep(1.,.90,f.x)*smoothstep(0.,.10,f.y)*smoothstep(1.,.88,f.y)*(.5+rows(p.y,2.,.9)*1.2);
        }else{ // fireworks drawn in lamps
          for(int i=0;i<3;i++){float n=float(i),z=t*.36+n*.333+k*.1,id=floor(z),a=fract(z);vec2 o=vec2(12.+h1(vec2(id,n+k))*40.,H*(.40+.5*h1(vec2(id+3.,n))));vec2 q=vec2(mod(p.x-o.x+26.,52.)-26.,p.y-o.y);float R=24.*(1.-exp(-a*4.)),r=length(q),g=atan(q.y,q.x);float ray=pow(abs(cos(g*9.)),5.);c+=mix3(vec3(1.,.75,.35),vec3(1.,.10,.30),vec3(.35,.45,1.),fract(id*.37+n*.3))*smoothstep(R+1.,R-1.,r)*smoothstep(R*.25,R,r)*ray*pow(1.-a,1.3)*2.4;}
          c+=vec3(1.,.70,.35)*exp(-(H-p.y)/9.)*.5;lamp=.3+rows(p.x,1.8,.9)*rows(p.y,2.2,1.2)*2.6;
        }
        float glass=.62+.38*smoothstep(.22,.30,fract(p.y/4.));float haze=exp(-vD.z/2400.);float tower=nm>.5?1.-.86*uName:1.;
        if(nm>1.5&&uName>.001){ // round Menara Maxis the name bends with the wall, below the terraces
          vec2 v=vec2((H-52.-p.y)/80.,.5+(p.x-14.)/12.8);float ink=v.x>0.&&v.x<1.&&v.y>0.&&v.y<1.?(textureLod(tWord,vec2(1.-v.x,1.-v.y),max(3.2,log2(fwidth(v.x)*1024.+.001))).r*.95+textureLod(tWord,vec2(1.-v.x,1.-v.y),5.4).r*.25)*(.72+.42*h1(floor(p/vec2(3.,4.))+k)):0.;ink*=smoothstep(v.x*.8,v.x*.8+.15,uName);
          c=c*lamp*tower+vec3(.16,1.,.56)*ink*2.2;lamp=1.;tower=1.;}
        gl_FragColor=vec4(min(c*lamp,vec3(3.))*glass*uDim*tower*(1.+.35*uBeat)*haze*.42+mirrored(p,e,H,k)*(s>4.5&&s<5.5?.40:.82)*(nm>.5?1.-.72*uName:1.)*haze,1.)*vis;}` }));
    this.wordTex.anisotropy = 8; this.mesh.frustumCulled = false; this.mesh.renderOrder = 1;
  }
  write(font: string) {
    const c = this.word, x = c.getContext('2d')!; c.width = 1024; c.height = 164; x.fillStyle = '#000'; x.fillRect(0, 0, 1024, 164); x.fillStyle = '#fff'; x.font = font; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.translate(512, 88); x.scale(980 / x.measureText('FARYAAN KHAN').width, 1); x.fillText('FARYAAN KHAN', 0, 0); this.wordTex.needsUpdate = true;
  }
}
