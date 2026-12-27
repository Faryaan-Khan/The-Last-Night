import * as THREE from 'three';
export const phone = matchMedia('(pointer:coarse)').matches;
export const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
export const still = new URLSearchParams(location.search).has('still');
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const ss = (a: number, b: number, x: number) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const D2R = Math.PI / 180;

/** The part of the horizon the city render covers: west, east, down, up (radians, 0 = straight ahead). */
export const FULL = new THREE.Vector4(-100 * D2R, 58 * D2R, -36 * D2R, 42 * D2R);
/** The part being drawn this frame. Everything that looks at the city reads it through this window. */
export const view = { value: FULL.clone() };

export const HASH = `float grain(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
// soft cloud with no visible lattice: slopes instead of values at the corners, and every layer turned against the last
float gn(vec2 p){vec2 i=floor(p),f=p-i,w=f*f*f*(f*(f*6.-15.)+10.);vec4 a=6.2832*vec4(grain(i),grain(i+vec2(1,0)),grain(i+vec2(0,1)),grain(i+1.));
  return mix(mix(dot(vec2(cos(a.x),sin(a.x)),f),dot(vec2(cos(a.y),sin(a.y)),f-vec2(1,0)),w.x),mix(dot(vec2(cos(a.z),sin(a.z)),f-vec2(0,1)),dot(vec2(cos(a.w),sin(a.w)),f-1.),w.x),w.y);}
float cloud(vec2 p){float o=0.,a=.62;for(int i=0;i<4;i++){o+=a*gn(p);p=mat2(1.52,1.16,-1.16,1.52)*p+17.3;a*=.5;}return clamp(.5+o,0.,1.);}
float h1(vec2 p){p=fract(p*vec2(234.34,435.35));p+=dot(p,p+34.23);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+1.),f.x),f.y);}`;
/** Direction to window position and back. */
export const TO_VIEW = `vec2 lonlat(vec3 p){vec3 d=normalize(p);return vec2(atan(d.x,-d.z),asin(clamp(d.y,-1.,1.)));}
vec4 onView(vec2 q,vec4 w){return vec4((q.x-w.x)/(w.y-w.x)*2.-1.,(q.y-w.z)/(w.w-w.z)*2.-1.,0.,1.);}`;
/** How much of this spot is the given wall (building, wall or 0 for any, walls in the plan), and how deep it lies in the shade of what stands in front. */
export const WALL = `vec2 onWall(sampler2D t,vec2 u,vec3 b){vec2 n=vec2(textureSize(t,0)),q=u*n-.5;ivec2 i=ivec2(floor(q)),m=ivec2(n)-1;vec2 f=q-floor(q),o=vec2(0.);
  for(int k=0;k<4;k++){ivec2 e=ivec2(k&1,k>>1);vec3 c=floor(texelFetch(t,clamp(i+e,ivec2(0),m),0).rgb*255.+.5);float g=(e.x==1?f.x:1.-f.x)*(e.y==1?f.y:1.-f.y)*step(abs(c.r-b.x),.5)*(b.y<.5?1.:max(step(abs(c.g-b.y),1.5),step(b.z-1.5,abs(c.g-b.y))));o+=vec2(1.,c.b/248.)*g;}return vec2(o.x,o.y/max(o.x,1e-3));}`;
/** Distances are stored as a logarithm from 40 m to 9 km. */
export const DEPTH = `float metres(float v){return v>.995?1e6:40.*exp(v*log(225.));}`;
