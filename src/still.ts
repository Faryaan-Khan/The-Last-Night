import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
/**
 * The decanter, tumblers and watch box under the painting. Cut crystal with whisky in it needs real refraction, so it is path
 * traced beforehand (tools/blender/still.py) and set back into the room here: the glasses as upright pictures that turn with the
 * camera, the box and the console by projecting the render onto their shapes.
 */
const EYE = new THREE.Vector3(3.87, 1.86, 5.50), TOP = .6465, SCALE = .30;
const DECODE = `vec3 lit(vec3 c){c*=c;return c*float(${SCALE})*uK;}`;
type Card = { at: [number, number, number]; w: number; h: number; low: number; uv: [number, number, number, number] };
const CARDS: Record<'decanter' | 'tumbler0' | 'tumbler1', Card> = {
  decanter: { at: [7.58, TOP, 3.72], w: .19, h: .32, low: .03, uv: [0, .0, .44909, 1] },
  tumbler0: { at: [7.54, TOP, 3.48], w: .115, h: .118, low: .018, uv: [.45182, .63101, .72364, 1] },
  tumbler1: { at: [7.54, TOP, 3.32], w: .115, h: .118, low: .018, uv: [.72636, .63101, .99818, 1] },
};
export class Still {
  group = new THREE.Group(); private cards: THREE.Mesh[] = []; /** the closed box, which scene 2 replaces with one that opens */ box: THREE.Object3D[] = [];
  /** @param k how bright the picture lamp is; @param sky light from the fireworks */
  constructor(sheet: THREE.Texture, box: THREE.Texture, table: THREE.Texture, private k: { value: number }, private sky: { value: THREE.Vector3 }) {
    this.card(CARDS.decanter, sheet); this.card(CARDS.tumbler0, sheet); this.card(CARDS.tumbler1, sheet); this.card({ ...CARDS.tumbler0, at: [3.70, .5105, 3.80] }, sheet, 1.5, .42);
    const top = new THREE.BoxGeometry(.44, .05, 3.0); top.translate(7.58, TOP - .0265 + .0008, 4.75); this.cast(top, table, [7.58, .66, 4.55], 46, 2600 / 520);
    const lower = new RoundedBoxGeometry(.20, .068, .28, 4, .007), lid = new RoundedBoxGeometry(.204, .036, .284, 4, .011), gap = new THREE.BoxGeometry(.192, .012, .272), clasp = new THREE.BoxGeometry(.012, .046, .034);
    lower.translate(7.58, TOP + .038, 5.55); lid.translate(7.58, TOP + .092, 5.55); gap.translate(7.58, TOP + .0735, 5.55); clasp.translate(7.4785, TOP + .078, 5.55); const n = this.group.children.length; for (const g of [lower, lid, gap, clasp]) this.cast(g, box, [7.58, .70, 5.55], 6.4, 900 / 560); this.box = this.group.children.slice(n);
  }
  private card(c: Card, t: THREE.Texture, dim = 1, body = 1) {
    const g = new THREE.PlaneGeometry(c.w, c.h); g.translate(0, c.h / 2 - c.low, 0); const [a, b, d, e] = c.uv, uv = g.attributes.uv; for (let i = 0; i < 4; i++) uv.setXY(i, a + (d - a) * uv.getX(i), b + (e - b) * uv.getY(i));
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { t: { value: t }, uK: this.k, uSky: this.sky, uDim: { value: dim }, uBody: { value: body } }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -40, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z-=.0009*gl_Position.w;}',
      fragmentShader: `varying vec2 u;uniform sampler2D t;uniform float uK,uDim,uBody;uniform vec3 uSky;${DECODE}void main(){vec4 c=texture2D(t,u);if(c.a<.004)discard;float g=dot(c.rgb,vec3(.33));gl_FragColor=vec4((lit(c.rgb)*uDim+uSky*g*g*.35)/uBody,c.a*uBody);/* away from the dark console it was traced on, the empty glass has to let the wood behind it through */}` }));
    m.position.set(...c.at); m.renderOrder = 6; this.cards.push(m); this.group.add(m);
  }
  private cast(g: THREE.BufferGeometry, t: THREE.Texture, to: [number, number, number], fov: number, aspect: number) {
    const cam = new THREE.PerspectiveCamera(2 * Math.atan(Math.tan(fov * Math.PI / 360) / aspect) * 180 / Math.PI, aspect, .1, 20); cam.position.copy(EYE); cam.lookAt(...to); cam.updateMatrixWorld();
    this.group.add(new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { t: { value: t }, uK: this.k, uSky: this.sky, uP: { value: cam.projectionMatrix.clone().multiply(cam.matrixWorldInverse) } }, vertexShader: 'uniform mat4 uP;varying vec4 q;varying vec3 n;void main(){q=uP*vec4(position,1.);n=normal;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec4 q;varying vec3 n;uniform sampler2D t;uniform float uK;uniform vec3 uSky;${DECODE}void main(){vec2 u=q.xy/q.w*.5+.5;vec3 c=texture2D(t,clamp(u,.002,.998)).rgb;float side=1.-.55*smoothstep(.5,.95,abs(normalize(n).z));gl_FragColor=vec4((lit(c)+uSky*dot(c,vec3(.33))*.05)*side,1.);}` })));
  }
  face(cam: THREE.Vector3) { for (const c of this.cards) c.rotation.y = Math.atan2(cam.x - c.position.x, cam.z - c.position.z); }
}
/** Take the old stand-ins out of the baked room: every triangle that lies inside one of these boxes. */
export function clear(g: THREE.BufferGeometry, boxes: THREE.Box3[]) {
  const ix = g.index!, p = g.attributes.position, keep: number[] = [], c = new THREE.Vector3();
  for (let i = 0; i < ix.count; i += 3) { c.set(0, 0, 0); for (let k = 0; k < 3; k++) { const j = ix.getX(i + k); c.x += p.getX(j) / 3; c.y += p.getY(j) / 3; c.z += p.getZ(j) / 3; } if (!boxes.some(b => b.containsPoint(c))) keep.push(ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)); }
  g.setIndex(keep);
}
