import * as THREE from 'three';
import { calm, clamp, mix, phone } from '../shared';
import { LISTS, type Kind, type Piece, type Vault } from './vault';
/**
 * Taking a piece off the wall to look at it. A copy comes to the visitor and the rest goes dark; swiping, scrolling, the arrow keys or the buttons
 * go through everything of its kind, also what lies in the drawer.
 */
const $ = <T extends HTMLElement>(q: string) => document.querySelector(q) as T, V3 = THREE.Vector3, NAMES: Record<Kind, string> = { certificates: 'Certificate', trophies: 'Trophy', medals: 'Medal' };
const SIZE: Record<Kind, [w: number, h: number]> = { certificates: [.50, .39], trophies: [.27, .31], medals: [.17, .24] };
type Held = { i: number; o: THREE.Object3D; k: number };
/**
 * Two fingers on a trackpad send a long stream that runs on by itself after they have left it. One stroke is one step, however hard it was:
 * after a step nothing counts until the stream has stopped, or until it clearly speeds up again, which is the next stroke. A mouse wheel steps notch by notch.
 */
export class Swipe {
  private sum = 0; private last = -1e4; private at = -1e4; private done = false; private low = 0; private was = 0;
  take(x: number, y: number, mode: number, now: number) {
    const d = (Math.abs(x) > Math.abs(y) ? x : y) * (mode === 1 ? 40 : mode === 2 ? 400 : 1), a = Math.abs(d), notch = mode === 1 || a >= 100 && d === this.was; if (now - this.last > 180 || !this.done && d * this.sum < 0) { this.sum = 0; this.done = false; } this.last = now; this.was = d;
    if (this.done) { this.low = Math.min(this.low, a); if (now - this.at < 380) { this.low = Math.max(this.low * .9, a * .9); return 0; } if (!notch && a < Math.max(14, this.low * 2.2)) return 0; this.done = false; this.sum = 0; }
    this.sum += d; if (Math.abs(this.sum) < 30) return 0; const n = Math.sign(this.sum); this.done = true; this.at = now; this.sum = 0; this.low = a; return n;
  }
}
export class Viewer {
  /** 0 on the wall, 1 in front of the visitor */ private near = 0; private kind: Kind | null = null; private i = 0; private slide = 0; private held = new Map<number, Held>(); private hang?: Piece; private spin = 0; private open = false; private can = false; private last = ''; private dark: THREE.Mesh; private grab: { x: number; y: number; id: number; far: boolean; s: number } | null = null; private swipe = new Swipe(); private back?: HTMLElement;
  /** how far the drawer stands out */ drawer = 0; onSound?: (what: 'take' | 'next' | 'put' | 'drawer') => void; private ray = new THREE.Raycaster(); private hit = new THREE.Vector2(); private targets: THREE.Mesh[] = []; private stage = new THREE.Group(); private ui = $('#near');
  constructor(private vault: Vault, scene: THREE.Scene, private cam: THREE.PerspectiveCamera) {
    this.dark = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { k: { value: 0 } }, vertexShader: 'varying vec2 n;void main(){n=position.xy;gl_Position=vec4(position.xy,.0,1.);gl_Position.z=.943;}', fragmentShader: 'varying vec2 n;uniform float k;void main(){gl_FragColor=vec4(.003,.003,.004,k*(.80+.10*dot(n,n)));}' })); this.dark.frustumCulled = false; this.dark.renderOrder = 20; this.dark.visible = false; scene.add(this.stage, this.dark);
    const box = (w: number, h: number, d: number, at: THREE.Vector3, data: object) => { const m = new THREE.Mesh(new THREE.BoxGeometry(d, h, w)); m.position.copy(at); m.updateMatrixWorld(); m.userData = data; this.targets.push(m); };
    for (const p of vault.pieces) { const c = new V3().setFromMatrixPosition(p.home); if (p.kind !== 'certificates') c.y += p.height / 2; box(p.kind === 'certificates' ? .47 : p.kind === 'trophies' ? .30 : .17, p.height, .1, c, p); } box(2.8, .20, .05, new V3(8.04, 1.228, 4.75), { drawer: true });
    const view = $('#view'); view.addEventListener('click', e => { if (this.grab?.far) return; if (this.open) { this.aside(e); return; } const h = this.under(e); if (h) this.take(h); }); view.addEventListener('pointermove', e => { if (!this.open) view.style.cursor = this.can && this.under(e) ? 'pointer' : ''; });
    const list = $('#pieces'); for (const p of vault.pieces) { const b = document.createElement('button'); b.type = 'button'; b.textContent = LISTS[p.kind][p.i].title; b.onclick = () => { this.back = b; this.take(p); }; list.append(b); } if (LISTS.certificates.length > 8) { const b = document.createElement('button'); b.type = 'button'; b.textContent = 'Open the drawer with more certificates'; b.onclick = () => { this.back = b; this.take({ drawer: true }); }; list.append(b); }
    $('#prev').onclick = () => this.go(-1); $('#next').onclick = () => this.go(1); $('#shut').onclick = () => this.shut();
    addEventListener('keydown', e => { if (!this.open) return; const k = e.key; if (k === 'Escape') this.shut(); else if (k === 'ArrowLeft' || k === 'ArrowUp') this.go(-1); else if (k === 'ArrowRight' || k === 'ArrowDown') this.go(1); else if (k === 'Home') this.to(0); else if (k === 'End') this.to(this.n - 1); else if (k === ' ' || k === 'PageDown' || k === 'PageUp') { if (k === ' ' && (e.target as HTMLElement).closest('button')) return; } else return; e.preventDefault(); });
    addEventListener('wheel', e => { if (!this.open) return; e.preventDefault(); const n = this.swipe.take(e.deltaX, e.deltaY, e.deltaMode, performance.now()); if (n) this.go(n); }, { passive: false });
    addEventListener('touchmove', e => { if (this.open) e.preventDefault(); }, { passive: false });
    view.addEventListener('pointerdown', e => { this.grab = this.open ? { x: e.clientX, y: e.clientY, id: e.pointerId, far: false, s: this.slide } : null; if (this.grab) view.setPointerCapture(e.pointerId); });
    view.addEventListener('pointermove', e => { const g = this.grab; if (!g || !this.open || g.id !== e.pointerId) return; const d = e.clientX - g.x; if (Math.abs(d) > 8) g.far = true; if (g.far) this.slide = this.edge(g.s - d / this.pitch()); });
    const drop = (e: PointerEvent) => { const g = this.grab; if (!g || g.id !== e.pointerId) return; const d = e.clientX - g.x; const down = e.clientY - g.y; if (e.pointerType !== 'mouse' && Math.abs(down) > 90 && Math.abs(down) > Math.abs(d) * 1.4) { g.far = true; this.shut(); } else if (g.far && Math.abs(d) > 45) this.go(-Math.sign(d)); if (!g.far && e.type === 'pointercancel') this.grab = null; setTimeout(() => { if (this.grab === g) this.grab = null; }, 0); }; view.addEventListener('pointerup', drop); view.addEventListener('pointercancel', drop);
  }
  get isOpen() { return this.open; }
  private get n() { return this.kind ? LISTS[this.kind].length : 0; }
  /** Beyond the first and the last it gives a little and comes back. */
  private edge(s: number) { const n = this.n - 1; return s < 0 ? s * .25 : s > n ? n + (s - n) * .25 : s; }
  /** Screen width of one place, in dots. */
  private pitch() { return innerWidth * (this.cam.aspect > 1 ? .62 : .9); }
  private under(e: MouseEvent) { if (!this.can) return null; this.hit.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / ($('#view').clientHeight || innerHeight) * 2); this.ray.setFromCamera(this.hit, this.cam); const d = this.ray.intersectObjects(this.targets, false)[0]?.object.userData as Piece | { drawer: true } | undefined; return d && 'drawer' in d && LISTS.certificates.length < 9 ? null : d ?? null; }
  /** A click beside the piece: left and right go on, anywhere above or below puts it back. */
  private aside(e: MouseEvent) { const x = e.clientX / innerWidth, w = this.cam.aspect > 1 ? .15 : .06; if (this.outside(e)) this.shut(); else if (x < w) this.go(-1); else if (x > 1 - w) this.go(1); else if (this.outside(e)) this.shut(); }
  private corner = ''; private room = [0, 1];
  private outside(e: MouseEvent) { const y = e.clientY / ($('#view').clientHeight || innerHeight); return y < this.room[0] || y > this.room[1]; }
  take(p: Piece | { drawer: true }) {
    if (this.open || !this.can) return; const d = 'drawer' in p; this.clear(); this.kind = d ? 'certificates' : p.kind; this.i = d ? 8 : p.i; this.slide = this.i; this.hang = d ? undefined : p; this.open = true; this.spin = 0; this.near = 0; this.hold(this.i); document.documentElement.style.overflow = 'hidden'; this.ui.hidden = false; $('#view').style.cursor = 'grab'; this.say(); this.onSound?.(d ? 'drawer' : 'take'); document.body.classList.add('held'); $('#shut').focus({ preventScroll: true, focusVisible: !!this.back } as FocusOptions);
  }
  go(d: number) { this.to(this.i + d); }
  private to(i: number) { const j = clamp(i, 0, this.n - 1); if (!this.open || j === this.i) return; this.i = j; this.spin = 0; this.say(); this.onSound?.('next'); }
  shut(now = false) { if (now) { this.open = false; this.near = 0; this.clear(); this.drawer = 0; this.dark.visible = false; this.ui.hidden = true; document.body.classList.remove('held'); document.documentElement.style.overflow = ''; return; } if (!this.open) return; this.open = false; this.ui.hidden = true; document.body.classList.remove('held'); document.documentElement.style.overflow = ''; $('#view').style.cursor = ''; this.hang = this.vault.pieces.find(p => p.kind === this.kind && p.i === this.i); this.onSound?.('put'); this.back?.focus({ preventScroll: true }); this.back = undefined; }
  private say() { const k = LISTS[this.kind!][this.i], more = [k.from, k.date].filter(Boolean).join(', '); $('#what').textContent = k.title; $('#more').textContent = more || 'A place kept for the real one'; $('#count').textContent = `${this.i + 1} / ${this.n}`; this.ui.setAttribute('aria-label', `${NAMES[this.kind!]} ${this.i + 1} of ${this.n}`); $<HTMLButtonElement>('#prev').disabled = this.i === 0; $<HTMLButtonElement>('#next').disabled = this.i === this.n - 1; }
  private hold(i: number) { if (i < 0 || i >= this.n || this.held.has(i)) return; const o = this.vault.copy(this.kind!, i); this.stage.add(o); this.held.set(i, { i, o, k: 0 }); }
  private let(i: number) { const h = this.held.get(i); if (!h) return; h.o.userData.free?.(); h.o.removeFromParent(); this.held.delete(i); }
  private clear() { for (const i of [...this.held.keys()]) this.let(i); for (const p of this.vault.pieces) p.group.visible = true; }
  /** One of each kind, so their programs are built before anyone clicks. */
  warm() { const g = new THREE.Group(); for (const k of ['certificates', 'trophies', 'medals'] as Kind[]) { this.kind = k; this.hold(0); const h = this.held.get(0)!; g.add(h.o); this.held.delete(0); } this.kind = null; g.add(this.dark.clone()); this.warmed = g; return g; } private warmed?: THREE.Object3D; cool() { this.warmed?.traverse(o => o.userData.free?.()); this.warmed = undefined; }

  private away(T: number, wide: boolean, h: number, w: number, room: number) { return Math.max(h / 2 / (T * room), w / 2 / (T * this.cam.aspect * (wide ? .62 : .90))); }
  /** Put the close button on the upper right corner of what is held. */
  private seat() {
    const { cam } = this, [w, h] = SIZE[this.kind!], T = Math.tan(cam.fov * Math.PI / 360), wide = cam.aspect > 1, d = this.away(T, wide, h, w, phone && wide ? .70 : wide ? .76 : .62), H = $('#view').clientHeight || innerHeight, mid = wide ? .05 : .06, up = .5 - (mid + h / 2 / (T * d)) / 2, low = .5 - (mid - h / 2 / (T * d)) / 2, side = .5 + Math.max(w, .34) / 2 / (T * cam.aspect * d) / 2;
    this.room = [up - .01, low + .01]; const at = `${Math.max(16, Math.round(innerWidth * (1 - side)))}px ${Math.round(up * H)}px`; if (at === this.corner) return; this.corner = at; const [x, y] = at.split(' '); this.ui.style.setProperty('--x', x); this.ui.style.setProperty('--y', y);
  }

  frame(_t: number, dt: number, can: boolean) {
    this.can = can; $('#pieces').hidden = !can || this.open; if (!can && this.open) this.shut(); const go = (a: number, b: number, r: number) => a + (b - a) * (1 - Math.exp(-dt * r)); this.near = clamp(this.near + (this.open ? 1 : -1) * dt / (calm ? .01 : .75)); const fromDrawer = this.kind === 'certificates' && (this.i > 7 || !this.hang); this.drawer = go(this.drawer, fromDrawer && (this.open || this.near > .35) ? 1 : 0, 6); if (this.drawer < .002) this.drawer = 0;
    const e = this.near * this.near * (3 - 2 * this.near), U = (this.dark.material as THREE.ShaderMaterial).uniforms; U.k.value = e; this.dark.visible = e > .002; if (!this.kind) return; if (!this.open && this.near <= 0) { this.clear(); this.kind = null; return; }
    if (this.open) { if (!this.grab?.far) this.slide = calm ? this.i : go(this.slide, this.i, 7.5); this.spin += dt * (calm ? 0 : .35); const c = Math.round(this.slide); for (const j of [c, this.i, this.i + 1, this.i - 1]) this.hold(j); for (const j of [...this.held.keys()]) if (Math.abs(j - this.i) > 2 && Math.abs(j - this.slide) > 1.5) this.let(j); } else for (const j of [...this.held.keys()]) if (j !== this.i) this.let(j);
    // the way out hangs on the corner of the piece itself
    this.seat();
    // the piece that is held is not on the wall at the same time
    for (const p of this.vault.pieces) p.group.visible = !(p.kind === this.kind && p.i === this.i && this.hang === p) && !(p.kind === this.kind && this.hang === p);
    const { cam } = this, [w, h] = SIZE[this.kind], T = Math.tan(cam.fov * Math.PI / 360), wide = cam.aspect > 1, room = phone && wide ? .70 : wide ? .76 : .62, d = this.away(T, wide, h, w, room), q = cam.quaternion.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new V3(0, 1, 0), Math.PI / 2)), across = 2 * T * cam.aspect * d * (wide ? .62 : 1.02);
    for (const p of this.held.values()) {
      const x = p.i - this.slide, at = new V3(x * across, d * T * (wide ? .05 : .06), -d - Math.abs(x) * d * .22), turn = this.kind === 'certificates' ? -x * .32 : (p.i === this.i ? Math.sin(this.spin) * .75 : 0) - x * .4, r = q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new V3(0, 1, 0), turn)); at.applyMatrix4(cam.matrixWorld);
      const s = new V3(1, 1, 1); if (e < 1 && p.i === this.i) { const a = new V3(), b = new THREE.Quaternion(), c = new V3(1, 1, 1); if (this.hang) { this.hang.home.decompose(a, b, c); if (this.kind !== 'certificates') a.y += this.hang.height / 2; } else { a.set(7.95, 1.25, 4.75); b.setFromAxisAngle(new V3(0, 0, 1), -Math.PI / 2 * .9); } at.lerpVectors(a, at, e); at.y += Math.sin(e * Math.PI) * .03; r.copy(b.slerp(r, e)); s.lerpVectors(c, s, e); }
      p.o.visible = e >= 1 || p.i === this.i || this.near > .7; p.o.position.copy(at); p.o.quaternion.copy(r); p.o.scale.copy(s);
    } void mix;
  }
}
