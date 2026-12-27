import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { HASH, phone } from './shared';
/** Lens and film: glow, slight colour fringing, vignette, response curve, grain. */
export function film(R: THREE.WebGLRenderer, scene: THREE.Scene, cam: THREE.Camera) {
  const comp = new EffectComposer(R, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: phone ? 2 : 4 })); comp.addPass(new RenderPass(scene, cam));
  comp.addPass(new UnrealBloomPass(new THREE.Vector2(256, 256), .30, .8, .70));
  const pass = new ShaderPass({ uniforms: { tDiffuse: { value: null }, uT: { value: 0 }, uFade: { value: 1 }, uExp: { value: 1.5 } }, vertexShader: `varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `varying vec2 u;uniform sampler2D tDiffuse;uniform float uT,uFade,uExp;${HASH}
    void main(){vec2 d=u-.5;float r=dot(d,d);vec2 o=d*r*.004;vec3 c=vec3(texture2D(tDiffuse,u+o).r,texture2D(tDiffuse,u).g,texture2D(tDiffuse,u-o).b)*uExp;
      float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,1.06);c=mix(c,c*vec3(.90,.99,1.12),smoothstep(.14,.0,l));c*=1.-.95*r;
      // saturated lamps burn towards white instead of clipping to flat colour
      float m=max(c.r,max(c.g,c.b));c=mix(c,vec3(m),smoothstep(1.1,7.,m)*.55);
      c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);c=pow(clamp(c,0.,1.),vec3(1./2.2));c=smoothstep(-.012,1.02,c);
      float g=grain(gl_FragCoord.xy+floor(fract(uT)*911.))+grain(gl_FragCoord.yx+floor(fract(uT*1.3)*673.)+57.)-1.;c+=g*.015*(1.-l*.6);gl_FragColor=vec4(c*uFade,1.);}` });
  comp.addPass(pass); return { comp, u: pass.uniforms as Record<string, THREE.IUniform> };
}
