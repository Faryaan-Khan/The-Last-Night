import { calm, clamp } from './shared';
/**
 * The opening: a wall of smoked glass in front of the rain, and a searchlight that finds the name.
 * The light follows the pointer when there is one and patrols on its own when there is not.
 */
export class Gate {
  open = false; ready = false;
  private el = document.querySelector<HTMLElement>('#gate')!; private words = [...this.el.querySelectorAll<HTMLElement>('h1 span')]; private beam = this.el.querySelector<HTMLElement>('.beam')!; private bar = this.el.querySelector<HTMLElement>('.bar')!;
  private x = -.2; private y = .4; private tx = 0; private ty = 0; private moved = -9; private t = 0; private box: DOMRect[] = []; private done = 0; private shown = 0;
  constructor() {
    addEventListener('pointermove', e => { this.tx = e.clientX / innerWidth; this.ty = e.clientY / innerHeight; this.moved = this.t; }, { passive: true });
    addEventListener('resize', () => { this.box = []; });
  }
  /** share of the files that have arrived */
  loaded(k: number) { this.done = Math.max(this.done, k); }
  start() { this.ready = true; this.box = []; this.el.classList.add('ready'); }
  frame(t: number, dt: number) {
    if (this.open) return; this.t = t; const own = calm || t - this.moved > 2.4;
    const X = own ? (calm ? .5 : .5 + .44 * Math.sin(t * .42 - 1.2)) : this.tx, Y = own ? .40 + (calm ? 0 : .10 * Math.sin(t * .77)) : this.ty, k = 1 - Math.exp(-dt * (own ? 1.5 : 5));
    this.x += (X - this.x) * k; this.y += (Y - this.y) * k; this.shown += (this.done - this.shown) * (1 - Math.exp(-dt * 6)); this.bar.style.transform = `scaleX(${this.shown.toFixed(3)})`;
    if (!this.box.length) this.box = this.words.map(w => w.getBoundingClientRect());
    const px = this.x * innerWidth, py = this.y * innerHeight; this.words.forEach((w, i) => { w.style.setProperty('--x', (px - this.box[i].left).toFixed(0) + 'px'); w.style.setProperty('--y', (py - this.box[i].top).toFixed(0) + 'px'); });
    this.beam.style.transform = `rotate(${(Math.atan2(px - innerWidth * .5, innerHeight * 1.12 - py) * 180 / Math.PI).toFixed(2)}deg)`;
    this.el.style.setProperty('--px', clamp(this.x - .5, -.5, .5).toFixed(3));
  }
  leave() { this.open = true; this.el.classList.add('off'); this.el.inert = true; setTimeout(() => this.el.remove(), 2600); }
}
