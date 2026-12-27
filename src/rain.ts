import { HASH } from './shared';
/** Drops left on the window. Works in metres on the pane; each one is a small lens showing the city upside down. */
export const glassVert = `varying vec3 vW,vTan;varying vec2 vP;uniform vec2 uSize;void main(){vP=uv*uSize;vTan=normalize(mat3(modelMatrix)*vec3(1.,0.,0.));vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
export const glassFrag = (taps: number) => `precision highp float;varying vec3 vW,vTan;varying vec2 vP;
uniform sampler2D tCity;uniform float uT,uFocus,uGain,uWarm;uniform vec4 uF;${HASH}
vec3 city(vec3 d,float lod){d=normalize(d);vec2 q=vec2(atan(d.x,-d.z),asin(clamp(d.y,-1.,1.)));vec2 uv=(q-uF.xz)/(uF.yw-uF.xz);return min(textureLod(tCity,clamp(uv,.003,.997),lod).rgb,vec3(24.));}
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
  vec3 col;if(uFocus<.0004)col=city(dir,0.);else{col=vec3(0.);float sum=0.;float rot=h1(gl_FragCoord.xy)*6.283;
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
  gl_FragColor=vec4(col*uGain,1.);
}`;
