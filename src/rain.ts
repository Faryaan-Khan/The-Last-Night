import { HASH } from './shared';
/** The window: glass with the room in it, and drops left outside. Works in metres on the pane; each one is a small lens showing the city upside down. */
export const glassVert = `varying vec3 vW,vTan;varying vec2 vP;uniform vec2 uSize;void main(){vP=uv*uSize;vTan=normalize(mat3(modelMatrix)*vec3(1.,0.,0.));vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
export const glassFrag = (taps: number) => `precision highp float;varying vec3 vW,vTan;varying vec2 vP;
uniform sampler2D tCity,tRoom,tMan;uniform float uT,uFocus,uPeak,uGain,uWarm,uYaw,uPitch,uStart;uniform vec4 uF,uMan;uniform vec3 uIn;uniform mat4 uRoom;${HASH}
float man(vec2 h,float lod){vec2 q=vec2(h.x/uMan.w+.5,h.y/uMan.z);if(q.y<0.||q.y>1.)return 0.;return textureLod(tMan,q,lod).a*step(0.,q.x)*step(q.x,1.);}
/* The room behind us, seen in the pane. Two sheets of glass give two images a finger apart, no sheet is perfectly flat,
   and each one hangs at its own slight angle, so the picture steps a little from pane to pane. */
vec3 mirror(vec3 w,vec3 dir,vec3 n,vec2 q,float id){
  vec2 tilt=(vec2(h1(vec2(id,3.1)),h1(vec2(id,7.7)))-.5)*.012+(vec2(vn(q*1.1+id*5.),vn(q*.8+id*9.+4.))-.5)*.010;
  vec4 p=uRoom*vec4(w,1.);vec2 uv=p.xy/p.w+tilt;vec2 e=vec2(.0035,.0012);
  vec3 r=min(textureLod(tRoom,uv,.6).rgb,vec3(3.))*.62+min(textureLod(tRoom,uv+e,1.2).rgb,vec3(3.))*.38;
  vec3 d=reflect(dir,n)+vTan*tilt.x,N=vec3(sin(uYaw),0.,cos(uYaw)),X=vec3(cos(uYaw),0.,-sin(uYaw)),P=vec3(uMan.x,0.,uMan.y);float k=dot(P-w,N)/dot(d,N);
  if(k>0.){vec3 H=w+d*k;vec2 h=vec2(dot(H-P,X),H.y);float b=man(h,2.8);if(b>.01){
      // his front faces the city, so in the glass he is a soft shape lit by it, brightest at the shoulders and shirt
      vec3 cloth=textureLod(tMan,vec2(h.x/uMan.w+.5,h.y/uMan.z),3.5).rgb/max(b,.05);float folds=dot(cloth,vec3(.33)),round_=smoothstep(.25,1.,man(h,6.));
      r=mix(r,(uIn+vec3(.02,.022,.028))*(.03+.17*min(folds,.4))*(.45+.75*round_)*(.35+.65*smoothstep(.1,1.5,h.y)),b);}}
  return r;}
vec3 city(vec3 d,float lod){d=normalize(d);vec2 q=vec2(atan(d.x,-d.z),asin(clamp(d.y,-1.,1.)));vec2 uv=(q-uF.xz)/(uF.yw-uF.xz),in_=clamp(uv,.003,.997);return min(textureLod(tCity,in_,max(lod,min(8.,length(uv-in_)*60.))).rgb,vec3(24.));}
// one layer of resting drops. returns lens offset (xy), cover (z), rim (w)
vec4 beads(vec2 p,float cell,float big,float keep,float soft){
  vec2 g=p/cell,id=floor(g),f=fract(g);vec4 o=vec4(0.);
  float r=h1(id+cell*91.);if(r>keep)return o;float a=h1(id+3.7),b=h1(id+8.1),e=h1(id+5.5);
  float R=big*(.35+.65*a*a)/cell;vec2 c=vec2(mix(R,1.-R,b),mix(R*1.3,1.-R*1.3,e));vec2 d=f-c;
  float ang=atan(d.y,d.x);d.y*=mix(.80,.98,b)+.10*step(0.,d.y);float wob=1.+.10*sin(ang*2.+a*20.)+.06*sin(ang*3.+b*30.);
  float l=length(d)/(R*wob);float k=soft/R/cell;float cover=1.-smoothstep(1.-.10-k,1.+k*.6,l);if(cover<=0.)return o;
  return vec4(d/R,cover,smoothstep(.55,1.,l));}
// a drop that has gathered enough weight to run, and the cleaned path behind it
vec4 runner(vec2 p,float soft,out float path){
  path=0.;float W=.34;float col=floor(p.x/W),r=h1(vec2(col,2.3));float t=uT*(.05+.06*r)+r*9.;float n=floor(t),ph=fract(t);float r2=h1(vec2(col,n+7.));if(r2<.45)return vec4(0.);
  float x=(col+.2+.6*r2)*W;x+=.016*sin(p.y*7.+r2*40.)+.008*sin(p.y*19.+r*60.)+.004*sin(p.y*43.);
  float go=ph*ph*(3.-2.*ph)*.6+ph*.4+.012*sin(ph*60.);float y=5.2-go*6.;vec2 d=p-vec2(x,y);
  float w=.0021+.0008*sin(p.y*31.+r*9.);path=smoothstep(w+soft+.0008,w*.3,abs(d.x))*step(0.,d.y)*smoothstep(1.6,.0,d.y);
  float R=.0052;vec2 e=vec2(d.x,d.y>0.?d.y*.42:d.y)/R;float l=length(e);float cov=1.-smoothstep(.9-soft/R,1.+soft/R,l);
  vec4 o=vec4(e,cov,smoothstep(.55,1.,l));if(cov<=0.&&path>0.)o=vec4(d.x/w*.8,0.,path*.62,abs(d.x/w)*.5);return o;}
void main(){
  vec3 dir=normalize(vW-cameraPosition);vec2 p=vP+vTan.z*3.7;float dist=length(vW-cameraPosition);vec3 up=vec3(0.,1.,0.);
  // out-of-focus lights: a lens disc, not a smear
  vec3 col;if(uFocus<.0004)col=min(city(dir,0.),vec3(uPeak));else{col=vec3(0.);float sum=0.;float rot=h1(gl_FragCoord.xy)*6.283;
    for(int i=0;i<${taps};i++){float k=(float(i)+.5)/${taps}.;float a=float(i)*2.39996+rot;vec3 s=city(dir+(vTan*cos(a)+up*sin(a))*sqrt(k)*uFocus,1.);float w=1.+min(6.,max(s.r,max(s.g,s.b))*2.);col+=s*w;sum+=w;}col/=sum;}
  float px=dist*.0009;float soft=mix(.0016,px,smoothstep(.0,.0025,uFocus))*(.35+dist*.18);float near=1.-smoothstep(2.4,5.2,dist);
  if(near>0.){
    float path;vec4 d=runner(p,soft,path);if(d.z<=.01)d=beads(p,.052,.0056,.42,soft);if(d.z<=.01)d=beads(p+3.1,.021,.0024,.36,soft);if(d.z<=.01&&dist<3.){d=beads(p+1.7,.0085,.0010,.40,soft);d.z*=.7*(1.-smoothstep(1.6,3.,dist));}
    if(d.z>.001){
      vec3 lens=city(dir-vTan*d.x*.62-up*(d.y*.50-.04),2.6+dist*.25);float rim=d.w*d.w;
      vec3 drop=lens*(.96-.62*rim)+city(dir+vec3(0.,.22,0.),5.)*(.25+.5*rim);float glint=smoothstep(.30,.0,length(d.xy-vec2(-.32,.46)));drop+=city(dir+vec3(0.,-.10,0.),4.)*glint*1.1;
      col=mix(col,drop,d.z*near*.92);}}
  float fr=pow(1.-abs(dot(dir,cross(vTan,up))),4.);col*=1.-.5*fr;
  // the lamp behind us, faint in the pane
  col+=vec3(1.,.55,.26)*uWarm*.005*smoothstep(3.2,5.,vW.y)*(1.+.4*vn(p*.7));
  // glass itself: a clear green-grey body, a stronger mirror at a slant, and a polished edge and dark seal where it meets the frame
  vec3 n=cross(vTan,up);n*=-sign(dot(n,dir));float u=(abs(vTan.x)>.5?vW.x+8.:vW.z-uStart)/uPitch,id=floor(u)+(abs(vTan.x)>.5?0.:20.),ex=min(fract(u),1.-fract(u))*uPitch-.0275,ey=min(vW.y-.06,4.9-vW.y),edge=min(ex,ey);
  float c1=clamp(-dot(dir,n),0.,1.),mirrorK=.10+.80*pow(1.-c1,4.);col*=vec3(.955,.985,.972);
  float dust=.5+.5*vn(p*vec2(2.3,.7)+3.);vec3 veil=city(dir,6.);col+=veil*.018*dust;
  col=col*(1.-mirrorK*.55)+mirror(vW,dir,n,p,id)*mirrorK*1.25;
  float fw=dist*.0009;col+=(veil*.30+uIn*.05)*vec3(.72,1.,.90)*(smoothstep(.016+fw,.012,edge)*smoothstep(.007-fw,.010,edge))*min(1.,.004/fw);col*=mix(.25,1.,smoothstep(.0,.008+fw,edge));
  gl_FragColor=vec4(col*uGain,1.);
}`;
