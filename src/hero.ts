import * as THREE from 'three';
import { FULL, HASH, calm } from './shared';
/**
 * The man at the window. His colours come from a photograph; his body is a real surface. Every point stands out as far as it does on a person,
 * faces its own way and knows how much of the room the folds let it see (tools/blender/body.py), so the city lights his edges from behind,
 * the lamp reaches round his right side, and each firework slides over the cloth.
 */
const NX = 96, NY = 136;
export class Hero {
  group = new THREE.Group();
  u = { tMan: { value: null as THREE.Texture | null }, tRim: { value: null as THREE.Texture | null }, tShape: { value: null as THREE.Texture | null }, tAll: { value: null as THREE.Texture | null }, uAll: { value: FULL }, tGold: { value: null as THREE.Texture | null }, uT: { value: 0 }, uSize: { value: new THREE.Vector2() }, uIn: { value: new THREE.Vector3() }, uLeft: { value: new THREE.Vector3() }, uRight: { value: new THREE.Vector3() }, uBounce: { value: new THREE.Vector3() } };
  card: THREE.Mesh;
  constructor(height: number, aspect: number) {
    this.u.uSize.value.set(height * aspect, height); const g = new THREE.PlaneGeometry(height * aspect, height, NX, NY); g.translate(0, height / 2, 0);
    this.card = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: `varying vec2 u;varying vec3 w,X;uniform sampler2D tRim;uniform float uT;uniform vec2 uSize;void main(){u=uv;float z=(textureLod(tRim,uv,0.).b*256.-120.)/1402.*uSize.y;vec3 p=position;
        // he breathes, and the long cloth hangs from his shoulders like a slow pendulum. Millimetres, never enough to notice, only enough to miss
        ${calm ? '' : `float b=sin(uT*1.35)*.5+.5,chest=exp(-pow((uv.y-.80)*9.,2.)),low=pow(1.-uv.y,2.)*smoothstep(.02,.16,uv.y)*smoothstep(.10,.34,abs(uv.x-.49));p.z+=b*.0045*chest;p.y+=b*.0022*smoothstep(.55,.82,uv.y);p.x+=(sin(uT*.62+uv.y*3.)*.006+sin(uT*1.07+uv.x*5.)*.003)*low;z+=sin(uT*.8+uv.x*7.)*.006*low;`}
        p.z+=z;vec4 q=modelMatrix*vec4(p,1.);w=q.xyz;X=normalize(mat3(modelMatrix)*vec3(1.,0.,0.));gl_Position=projectionMatrix*viewMatrix*q;}`,
      fragmentShader: `varying vec2 u;varying vec3 w,X;uniform sampler2D tMan,tRim,tShape,tAll,tGold;uniform vec4 uAll;uniform vec3 uIn,uLeft,uRight,uBounce;uniform vec2 uSize;${HASH}
      vec3 town(vec3 d,float lod){vec2 q=vec2(atan(d.x,-d.z),asin(clamp(d.y,-1.,1.))),a=(q-uAll.xz)/(uAll.yw-uAll.xz);return min(textureLod(tAll,clamp(a,.02,.98),lod).rgb,vec3(5.));}
      // the gold thread lies on three places of the cloth, side by side in one picture (tools/blender/gold.py): where each starts, how large, and where it is in there
      vec4 dg;float thread(vec2 p,float soft){return textureGrad(tGold,vec2(p.x/2472.,1.-p.y/1488.),dg.xy*soft,dg.zw*soft).r;}
      bool sewn(vec2 q,out vec2 p,out float k){vec4 b=q.y<900.?vec4(380.,232.,220.,496.):q.x<480.?vec4(8.,980.,332.,422.):vec4(600.,980.,385.,422.);k=q.y<900.?3.:2.5;p=q-b.xy;bool i=p.x>1.&&p.y>1.&&p.x<b.z-1.&&p.y<b.w-1.;p=p*k+vec2(q.y<900.?0.:q.x<480.?668.:1506.,0.);return i;}
      void main(){vec4 m=texture2D(tMan,u);if(m.a<.004)discard;vec3 k=m.rgb/max(m.a,.01),s=texture2D(tShape,u).rgb,o=texture2D(tRim,u).rgb;float lum=dot(k,vec3(.333));
        vec2 mm=u*uSize*1000.;float px=length(fwidth(mm)),skin=smoothstep(.10,.22,k.r-k.b)*step(.84,u.y),hair=(1.-skin)*smoothstep(.860,.870,u.y),wool=1.-max(skin,hair),legs=wool*(1.-smoothstep(.478,.482,u.y))*step(abs(u.x-.49),.13);
        // twill: fine diagonal cords, uneven yarn and a little fuzz; it dissolves into its average before it could shimmer
        vec2 c=mat2(.82,.57,-.57,.82)*mm;float near=1.-smoothstep(.5,1.6,px),mid=1.-smoothstep(2.,7.,px),cord=(sin(c.x*2.6)*.5)*near,yarn=(vn(c*vec2(.9,.12))-.5)*mid,fuzz=(vn(mm*.35)-.5)*mid*.8+(vn(mm*.03)-.5)*.18;
        vec2 nn=s.xy*2.-1.,base=nn,q=vec2(u.x*995.,(1.-u.y)*1402.),dx=dFdx(q),dy=dFdy(q),gp;float gk,gm=0.,gh=0.,gs=0.;vec3 gN=vec3(0.);
        if(sewn(q,gp,gk)){dg=vec4(dx.x/2472.,-dx.y/1488.,dy.x/2472.,-dy.y/1488.)*gk;float t=thread(gp,1.);gs=thread(gp+vec2(1.6,-2.2)*gk,3.);gm=smoothstep(.03,.22,t)*wool;
          if(gm>.002){float e=clamp((t-.2)*1.25,0.,1.);gm*=.55+.45*e;gh=.05+.95*pow(e,1.35);vec2 a=vec2(thread(gp-vec2(1.,0.),1.)-thread(gp+vec2(1.,0.),1.),thread(gp+vec2(0.,1.),1.)-thread(gp-vec2(0.,1.),1.));
            // couched thread: fine cords side by side, turning with the drawing, and here and there one that lies at its own angle and catches the light alone
            float way=vn(q*.045)*5.,fine=1.-smoothstep(.7,1.7,px),flat_=1.-smoothstep(1.2,3.2,px);vec2 dir=vec2(cos(way),sin(way)),cell=floor(mm/vec2(1.9,3.1));a=a*1.5+dir*sin(dot(mm,dir)*2.5)*.34*fine+(vec2(h1(cell),h1(cell+7.))-.5)*.7*flat_;gN=vec3(base+a,0.);}}
        nn+=wool*(1.-gm)*(vec2(cord*.16+yarn*.22,yarn*.12)+(vec2(vn(mm*.02),vn(mm*.02+9.))-.5)*.05);vec3 n=vec3(nn,sqrt(max(.02,1.-dot(nn,nn))));vec3 Y=vec3(0.,1.,0.),Z=cross(X,Y),N=normalize(X*n.x+Y*n.y+Z*n.z),V=normalize(cameraPosition-w);
        if(gm>.002){gN.z=sqrt(max(.05,1.-dot(gN.xy,gN.xy)));gN=normalize(X*gN.x+Y*gN.y+Z*gN.z);}float nv=clamp(dot(N,V),0.,1.),ao=s.z*s.z,edge=1.-n.z;
        vec3 wall=vec3(.0235,.0228,.0255)*(1.+.45*fuzz+.5*(lum-.09)*4.),a=mix(wall,vec3(.018,.014,.012)+k*k*.55,hair);a=mix(a,pow(k,vec3(1.8))*vec3(.50,.33,.26),skin);
        // 1. the room behind the camera: dim, from above
        vec3 E=(vec3(.125,.128,.150)+uIn*.12)*(.55+.45*N.y)*ao;
        // 2. the lamp by the armchair, low and warm, from the right
        vec3 l=vec3(6.6,1.62,1.7)-w;float ld=length(l);l/=ld;E+=vec3(1.,.58,.28)*max(0.,dot(N,l)*.85+.15)*o.g*o.g*1.5/(1.+ld*ld*.10);
        // 3. the city, a wall of light in front of him: it wraps round both sides and finds the outer folds
        float wl=pow(edge,1.6)*smoothstep(-.15,.75,-n.x)*o.r,wr=pow(edge,1.6)*smoothstep(-.15,.75,n.x)*o.g;vec3 cl=uLeft/(1.+.55*max(uLeft.r,max(uLeft.g,uLeft.b))),cr=uRight/(1.+.55*max(uRight.r,max(uRight.g,uRight.b)));cl=mix(vec3(dot(cl,vec3(.3,.5,.2))),cl,.62);cr=mix(vec3(dot(cr,vec3(.3,.5,.2))),cr,.62);E+=(cl*wl+cr*wr)*1.05;E+=(cl+cr)*.30*pow(clamp(n.y,0.,1.),2.)*edge*ao;
        // 4. the lit floor shines back up into the hem
        E+=uBounce*1.1*pow(max(0.,1.-u.y*1.7),2.)*(.35+.65*max(0.,-N.y+.3))*ao;
        vec3 col=a*E*3.1416;
        // wool catches light in its nap at a slant; the trousers are smoother and hold a duller, longer sheen
        vec3 R=reflect(-V,N);float g=pow(1.-nv,3.5);vec3 T=town(normalize(R+vec3(0.,0.,-.9)),5.2);col+=wool*(T*(.012+.10*g)*(.8+.4*fuzz+cord*.5)*mix(1.,1.7,legs)+(cl*wl+cr*wr)*g*.10)*mix(ao,1.,.3);
        // the thread stands on the wool and shades it; the metal has no colour of its own but the light it throws back, from the lamp, the dim room and the city round his sides
        col*=1.-.5*smoothstep(.02,.5,gs)*(1.-gm);
        if(gm>.002){vec3 h_=normalize(l+V),G=mix(vec3(1.,.66,.26),vec3(1.,.80,.46),gh);float up=max(0.,gN.y*.7+.45),sp=pow(max(0.,dot(gN,h_)),14.)*1.5+pow(max(0.,dot(gN,h_)),70.)*2.2+max(0.,dot(gN,l))*.5;
          vec3 e=(vec3(.105,.095,.085)+uIn*.12)*(.35+.9*up)+vec3(1.,.66,.36)*sp*o.g*1.9/(1.+ld*ld*.10)+(cl+cr)*.16*(.25+max(0.,gN.y))+(cl*wl+cr*wr)*1.3+uBounce*(.25+.5*pow(max(0.,1.-u.y*3.),2.))*max(0.,-gN.y+.2);
          col=mix(col,G*e*(.80+.45*yarn+.2*fuzz)*(.35+.9*gh)*mix(ao,1.,.25)*1.05,gm);}
        // hair: two bands of light across every lock, white from the surface and warm from within, and thin ends that let the city through
        if(hair>.01){vec3 t=normalize(cross(N,X)+X*(vn(mm*vec2(.10,.05))-.5)*.9);vec3 L1=normalize(vec3(-.6,.45,-.65)),L2=normalize(vec3(.62,.40,-.68));float lock_=smoothstep(.10,.55,lum);
          float h1_=pow(max(0.,1.-pow(dot(t,normalize(L1+V)),2.)),42.)*wl,h2_=pow(max(0.,1.-pow(dot(t,normalize(L2+V)),2.)),42.)*wr;
          col+=hair*((cl*h1_+cr*h2_)*(.10+.9*lock_)*.9+(cl*wl+cr*wr)*vec3(.62,.36,.24)*pow(edge,2.)*.22*(.3+.7*lock_)+vec3(1.,.6,.32)*pow(max(0.,dot(N,l)),3.)*lock_*o.g*.05);}
        col+=skin*(cl*wl+cr*wr)*vec3(.55,.14,.07)*.10*edge; // light bleeding through the rim of the ear
        gl_FragColor=vec4(min(col,vec3(4.))*m.a,m.a);}` }));
    this.group.add(this.card);
  }
  /** He turns with the camera less than half as far as it walks round him, so his far side comes into view. */
  face(cam: THREE.Vector3) { const p = this.group.position; this.group.rotation.y = Math.atan2(cam.x - p.x, cam.z - p.z) * .42; }
}
