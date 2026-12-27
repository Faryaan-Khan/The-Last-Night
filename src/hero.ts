import * as THREE from 'three';
/** The man at the window: a photographic figure on a card, relit live by the room and by every firework. */
export class Hero {
  group = new THREE.Group();
  u = { tMan: { value: null as THREE.Texture | null }, tRim: { value: null as THREE.Texture | null }, uAmb: { value: new THREE.Vector3(.035, .040, .052) }, uLeft: { value: new THREE.Vector3() }, uRight: { value: new THREE.Vector3() }, uWarm: { value: .06 }, uBounce: { value: new THREE.Vector3() } };
  card: THREE.Mesh;
  constructor(height: number, aspect: number) {
    const g = new THREE.PlaneGeometry(height * aspect, height); g.translate(0, height / 2, 0);
    this.card = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, side: THREE.DoubleSide, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: `varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 u;uniform sampler2D tMan,tRim;uniform vec3 uAmb,uLeft,uRight,uBounce;uniform float uWarm;
      void main(){vec4 m=texture2D(tMan,u);if(m.a<.004)discard;vec3 k=m.rgb/max(m.a,.01),a=pow(k,vec3(2.2));a=mix(pow(k,vec3(1.45))*mix(1.5,.35,smoothstep(.87,.9,u.y)),a,smoothstep(.22,.5,max(k.r,k.g)));/* open up the black cloth so its folds read */vec2 r=texture2D(tRim,u).rg;
        vec3 c=a*(uAmb*2.2+vec3(1.,.62,.34)*uWarm*(.4+.6*u.y))+(a*1.6+.012)*(uLeft*r.x+uRight*r.y);c+=(a*1.9+.004)*uBounce*pow(max(0.,1.-u.y*1.9),2.); // the lit floor shines back up into the hem
        c*=.93+.14*fract(sin(dot(floor(u*vec2(995.,1402.)),vec2(12.9898,78.233)))*43758.5);gl_FragColor=vec4(c*m.a,m.a);}` }));
    this.group.add(this.card);
  }
  face(cam: THREE.Vector3) { const p = this.group.position; this.group.rotation.y = Math.atan2(cam.x - p.x, cam.z - p.z); }
}
