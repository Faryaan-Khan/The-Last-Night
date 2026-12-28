import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { HASH, phone } from './shared';
/** The library's glow, but handed to the lens as a picture of its own. Adding it to the scene first would mean writing and resolving the whole multisampled frame a second time. */
class Glow extends UnrealBloomPass {
  get picture() { return this.renderTargetsHorizontal[0].texture; }
  render(R: THREE.WebGLRenderer, _w: THREE.WebGLRenderTarget, from: THREE.WebGLRenderTarget) {
    const auto = R.autoClear, me = this as any, quad = me._fsQuad, pass = (m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget) => { quad.material = m; R.setRenderTarget(to); quad.render(R); }; R.autoClear = false;
    me.highPassUniforms.tDiffuse.value = from.texture; me.highPassUniforms.luminosityThreshold.value = this.threshold; pass(this.materialHighPassFilter, this.renderTargetBright); let last = this.renderTargetBright;
    for (let i = 0; i < this.nMips; i++) { const m = me.separableBlurMaterials[i] as THREE.ShaderMaterial, u = m.uniforms; u.colorTexture.value = last.texture; u.direction.value = (UnrealBloomPass as any).BlurDirectionX; pass(m, this.renderTargetsHorizontal[i]); u.colorTexture.value = this.renderTargetsHorizontal[i].texture; u.direction.value = (UnrealBloomPass as any).BlurDirectionY; pass(m, last = this.renderTargetsVertical[i]); }
    const u = this.compositeMaterial.uniforms; u.bloomStrength.value = this.strength; u.bloomRadius.value = this.radius; u.bloomTintColors.value = this.bloomTintColors; pass(this.compositeMaterial, this.renderTargetsHorizontal[0]); R.autoClear = auto;
  }
}
/** Lens and film: glow, slight colour fringing, vignette, response curve, grain. */
export function film(R: THREE.WebGLRenderer, scene: THREE.Scene, cam: THREE.Camera) {
  const comp = new EffectComposer(R, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: phone ? 2 : 4 })); comp.addPass(new RenderPass(scene, cam));
  const glow = new Glow(new THREE.Vector2(256, 256), .30, .8, .70); comp.addPass(glow);
  const pass = new ShaderPass({ uniforms: { tDiffuse: { value: null }, tGlow: { value: null }, uT: { value: 0 }, uFade: { value: 1 }, uExp: { value: 1.5 }, uUp: { value: new THREE.Vector3(1, 1, 0) } }, vertexShader: `varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `varying vec2 u;uniform sampler2D tDiffuse,tGlow;uniform float uT,uFade,uExp;uniform vec3 uUp;vec3 soft(vec3 c){return c/(1.+max(c.r,max(c.g,c.b)));}${HASH}
    void main(){vec2 d=u-.5;float r=dot(d,d);vec2 o=d*r*.004;vec3 s=vec3(texture2D(tDiffuse,u+o).r,texture2D(tDiffuse,u).g,texture2D(tDiffuse,u-o).b);
      // drawn smaller than the screen: edges get their bite back, never beyond the lightest and darkest neighbour, so nothing rings
      if(uUp.z>0.){vec3 a=soft(texture2D(tDiffuse,u+vec2(uUp.x,0.)).rgb),b=soft(texture2D(tDiffuse,u-vec2(uUp.x,0.)).rgb),e=soft(texture2D(tDiffuse,u+vec2(0.,uUp.y)).rgb),f=soft(texture2D(tDiffuse,u-vec2(0.,uUp.y)).rgb),k=soft(s),lo=min(k,min(min(a,b),min(e,f))),hi=max(k,max(max(a,b),max(e,f)));k=clamp(k+(k-(a+b+e+f)*.25)*1.1*uUp.z,lo,hi);s=k/(1.-min(max(k.r,max(k.g,k.b)),.995));}
      vec3 c=(s+vec3(texture2D(tGlow,u+o).r,texture2D(tGlow,u).g,texture2D(tGlow,u-o).b))*uExp;
      float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,1.06);c=mix(c,c*vec3(.90,.99,1.12),smoothstep(.14,.0,l));c*=1.-.95*r;
      // saturated lamps burn towards white instead of clipping to flat colour
      float m=max(c.r,max(c.g,c.b));c=mix(c,vec3(m),smoothstep(1.1,7.,m)*.55);
      c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);c=pow(clamp(c,0.,1.),vec3(1./2.2));c=smoothstep(-.012,1.02,c);
      float g=grain(gl_FragCoord.xy+floor(fract(uT)*911.))+grain(gl_FragCoord.yx+floor(fract(uT*1.3)*673.)+57.)-1.;c+=g*.015*(1.-l*.6);gl_FragColor=vec4(c*uFade,1.);}` });
  pass.uniforms.tGlow.value = glow.picture; comp.addPass(pass); return { comp, u: pass.uniforms as Record<string, THREE.IUniform> };
}
