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
float h1(vec2 p){p=fract(p*vec2(234.34,435.35));p+=dot(p,p+34.23);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+1.),f.x),f.y);}`;
/** Direction to window position and back. */
export const TO_VIEW = `vec2 lonlat(vec3 p){vec3 d=normalize(p);return vec2(atan(d.x,-d.z),asin(clamp(d.y,-1.,1.)));}
vec4 onView(vec2 q,vec4 w){return vec4((q.x-w.x)/(w.y-w.x)*2.-1.,(q.y-w.z)/(w.w-w.z)*2.-1.,0.,1.);}`;
/** Distances are stored as a logarithm from 40 m to 9 km. */
export const DEPTH = `float metres(float v){return v>.995?1e6:40.*exp(v*log(225.));}`;
