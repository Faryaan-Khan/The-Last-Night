import { calm, clamp, mix, ss } from './shared';
import { Swipe } from './two/viewer';
/**
 * The menu is a thread like the one of the sound switch, with a gold light on it where the visitor is. Opened, the light runs off the loose end,
 * grows into his watch and drops; the thread goes taut, gives, sways and hangs straight, the way a real one does. The parts of the film sit on a wheel behind it: the chosen one in front, the others turned away above and below, so the thread stays as short with twenty parts
 * as with two. A new part is one more line in index.html, with its place in the film.
 */
const $ = <T extends Element>(q: string) => document.querySelector(q) as T, SHORT = 40, PIN = 5, STEP = .62, LINKS = 14, TICK = 1 / 240;
export class Menu {
  private box = $<HTMLElement>('#menu'); private knob = $<HTMLButtonElement>('#open'); private rows = [...document.querySelectorAll<HTMLButtonElement>('#parts button')].map(e => ({ e, at: +e.dataset.at! }));
  private thread = $('#chain .thread'); private arms = $('#chain .arms'); private fob = $('#chain .fob'); private bead = $('#chain .bead'); private drawn = ''; private here = -1; private swipe = new Swipe();
  /** the wheel: which part is in front, and how far it has turned */ private pick = 0; private turned = 0; private grab: { y: number; from: number; far: boolean } | null = null;
  /** the thread: where each knot is, and where it was a moment ago */ private at = Array.from({ length: LINKS + 1 }, (_, i) => ({ x: i / LINKS * SHORT, y: 0, u: i / LINKS * SHORT, v: 0 })); private since = 9; private rest = 0; private tilt = 0; private spin = 0; private open = false;
  constructor(go: (at: number) => void) {
    $('#chain .marks').setAttribute('d', Array.from({ length: 12 }, (_, i) => { const a = i * Math.PI / 6, c = Math.cos(a), s = Math.sin(a); return `M${(12 * c).toFixed(1)} ${(21 + 12 * s).toFixed(1)}L${(10 * c).toFixed(1)} ${(21 + 10 * s).toFixed(1)}`; }).join(''));
    this.knob.onclick = () => this.turn(!this.open); const list = $<HTMLElement>('#parts');
    this.rows.forEach((r, i) => { r.e.onclick = () => { if (this.grab?.far) return; this.pick = i; this.turn(false); this.knob.focus({ preventScroll: true }); go(r.at); }; r.e.onfocus = () => { this.pick = i; }; });
    addEventListener('keydown', e => { if (!this.open) return; const k = e.key, d = k === 'ArrowDown' ? 1 : k === 'ArrowUp' ? -1 : k === 'Home' ? -99 : k === 'End' ? 99 : 0; if (d) { this.step(d); this.rows[this.pick].e.focus({ preventScroll: true }); } else if (k === 'Escape') { this.turn(false); this.knob.focus({ preventScroll: true }); } else return; e.preventDefault(); e.stopImmediatePropagation(); }, { capture: true });
    addEventListener('wheel', e => { if (!this.open) return; e.preventDefault(); e.stopImmediatePropagation(); this.step(this.swipe.take(0, e.deltaY, e.deltaMode, performance.now())); }, { passive: false, capture: true });
    addEventListener('pointerdown', e => { if (!this.open) return; if (!this.box.contains(e.target as Node)) { this.turn(false); return; } if (list.contains(e.target as Node)) this.grab = { y: e.clientY, from: this.turned, far: false }; });
    addEventListener('pointermove', e => { const g = this.grab; if (!g) return; const d = g.y - e.clientY; if (Math.abs(d) > 6) g.far = true; if (g.far) { this.turned = clamp(g.from + d / 42, -.3, this.rows.length - .7); this.pick = clamp(Math.round(this.turned), 0, this.rows.length - 1); } });
    for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => setTimeout(() => { this.grab = null; }, 0)); list.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
  }
  get isOpen() { return this.open; }
  show() { this.box.hidden = false; }
  private step(d: number) { this.pick = clamp(this.pick + d, 0, this.rows.length - 1); }
  private turn(on: boolean) { this.open = on; this.since = this.rest = 0; if (on) { this.pick = this.turned = Math.max(0, this.here); this.drawn = ''; } this.box.classList.toggle('down', on); this.knob.setAttribute('aria-expanded', String(on)); const [a, b] = this.knob.querySelectorAll('b'); a.toggleAttribute('aria-hidden', on); b.toggleAttribute('aria-hidden', !on); }
  /** One small step of a thread with a weight on its end: every knot falls, then the links pull it back to their length, the watch least of all. The edge of the screen is near, so to that side it swings less. */
  private fall(long: number) {
    const a = this.at, l = long / LINKS, g = 2500 * TICK * TICK, last = a[LINKS], slow = this.since > .5 ? .9935 : .9985;
    for (let i = 1; i <= LINKS; i++) { const p = a[i], x = p.x, y = p.y, k = i === LINKS ? slow : .988; p.x += (p.x - p.u) * (i === LINKS ? Math.min(k, .9955) : k) - (p.x < 0 ? p.x * 260 * TICK * TICK : 0); p.y += (p.y - p.v) * k + g; p.u = x; p.v = y; }
    for (let n = 0; n < 14; n++) for (let i = 1; i <= LINKS; i++) { const p = a[i - 1], q = a[i], dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy) || 1e-6; if (d <= l) continue; const e = (d - l) / d, wp = i === 1 ? 0 : 1, wq = i === LINKS ? .06 : 1, w = wp + wq; p.x += dx * e * wp / w; p.y += dy * e * wp / w; q.x -= dx * e * wq / w; q.y -= dy * e * wq / w; }
    // the watch turns after the thread, a little late
    const b = a[LINKS - 2], to = Math.atan2(-(last.x - b.x), Math.max(6, last.y - b.y)); this.spin += ((to - this.tilt) * 190 - this.spin * 7) * TICK; this.tilt += this.spin * TICK;
  }
  /** @param f where the film is @param end where it ends */
  frame(f: number, end: number, dt: number) {
    if (this.box.hidden) return; const small = innerWidth < 600 || innerHeight < 460, R = small ? 50 : 58, mid = R + (small ? 24 : 28), full = mid + R + 14, a = this.at, was = this.since; this.since += dt; const T = this.since;
    if (calm) { a.forEach((p, i) => { const s = i / LINKS; p.x = p.u = this.open ? 0 : s * SHORT; p.y = p.v = this.open ? s * full : 0; }); this.tilt = 0; this.turned = this.pick; this.since += 9; }
    else if (this.open) { this.rest += Math.min(dt, .05); while (this.rest >= TICK) { this.rest -= TICK; this.fall(full); } }
    else if (was < 1.2) { const k = 1 - Math.exp(-dt * 13); a.forEach((p, i) => { p.x += (i / LINKS * SHORT - p.x) * k; p.y -= p.y * k; p.u = p.x; p.v = p.y; }); this.tilt *= 1 - k; this.spin = 0; }
    if (!calm && !this.grab?.far) this.turned += (this.pick - this.turned) * (1 - Math.exp(-dt * 11));
    let here = 0; this.rows.forEach((r, i) => { if (f >= r.at - .06) here = i; }); if (here !== this.here) { this.rows.forEach((r, i) => { if (i === here) r.e.setAttribute('aria-current', 'true'); else r.e.removeAttribute('aria-current'); }); this.here = here; }
    const n = (v: number) => v.toFixed(1), turn = (i: number) => clamp((i - this.turned) * STEP, -1.5, 1.5), y = (i: number) => mid + Math.sin(turn(i)) * R, late = calm ? 9 : T, grown = this.open ? ss(.03, .40, late) : 1 - ss(0, .30, late), shown = this.open ? ss(.95, 1.5, late) : 1 - ss(0, .12, late), tip = a[LINKS], key = [n(tip.x), n(tip.y), n(a[LINKS >> 1].x), n(grown * 50), n(shown * 50), (this.turned * 200).toFixed(0), n(f / end * SHORT), R].join();
    if (key === this.drawn) return; this.drawn = key; /** the point of the thread at this height */ const across = (h: number) => { let i = 1; while (i < LINKS && a[i].y < h) i++; const p = a[i - 1], q = a[i]; return p.x + (q.x - p.x) * clamp((h - p.y) / ((q.y - p.y) || 1)); };
    let d = `M${PIN} 0`; for (let i = 1; i < LINKS; i++) { const p = a[i], q = a[i + 1], m = i === LINKS - 1 ? q : { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 }; d += `Q${n(PIN + p.x)} ${n(p.y)} ${n(PIN + m.x)} ${n(m.y)}`; } this.thread.setAttribute('d', d);
    // the light: on its place along the level thread; then off the end and into the watch; and lit again beside the part the visitor is in
    const s = clamp(f / end) * LINKS, i = Math.min(LINKS - 1, Math.floor(s)), run = this.open ? ss(0, .14, late) : 1 - ss(.12, .42, late), lit = this.open && shown > 0, hx = lit ? across(y(here)) : mix(mix(a[i].x, a[i + 1].x, s - i), tip.x, run), hy = lit ? y(here) : mix(mix(a[i].y, a[i + 1].y, s - i), tip.y, run);
    this.bead.setAttribute('transform', `translate(${n(PIN + hx)} ${n(hy)}) scale(${(lit ? .4 + .6 * shown : 1 + grown * 1.6).toFixed(2)})`); this.bead.setAttribute('opacity', (lit ? shown : 1 - ss(.35, .9, grown)).toFixed(2));
    let arms = ''; this.rows.forEach((r, i) => { const t = turn(i), c = Math.cos(t), near = Math.max(0, c * 1.35 - .35), seen = near > .06; if (seen && shown > 0) { const x = across(y(i)); arms += `M${n(PIN + x)} ${n(y(i))}L${n(PIN + x + (23 * c * c - x) * shown)} ${n(y(i))}`; } r.e.style.transform = `translateY(${n(y(i))}px) translateY(-50%) perspective(420px) translateZ(${n((c - 1) * 90)}px) rotateX(${n(-t * 57.3)}deg)`; r.e.style.opacity = Math.pow(near, 1.35).toFixed(3); r.e.style.pointerEvents = seen ? '' : 'none'; });
    this.arms.setAttribute('d', arms); this.arms.setAttribute('opacity', shown.toFixed(2)); this.fob.setAttribute('transform', `translate(${n(PIN + tip.x)} ${n(tip.y)}) rotate(${n(this.tilt * 57.3)}) scale(${grown.toFixed(3)})`); this.fob.setAttribute('opacity', ss(.12, .5, grown).toFixed(2));
  }
}
