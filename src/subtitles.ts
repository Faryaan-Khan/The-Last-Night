import { calm, clamp, ss, still } from './shared';

/** The subtitles: film capitals in the bottom bar, in the light of the scene they belong to. A small gold light runs along the row and leaves the words behind it. */
interface Line { e: HTMLElement; words: HTMLElement[]; a: number; b: number; on: boolean; }
/** How long the light takes for a whole subtitle, ms, and how long before it sets off. */
const WRITE = 1700, WAIT = 300, TAIL = 230;

export class Subtitles {
  private lines: Line[];
  constructor() {
    void document.fonts.load('500 20px Cinzel');
    this.lines = [...document.querySelectorAll<HTMLElement>('.line')].map(e => {
      const t = document.createElement('span'); t.className = 'text';
      for (const n of [...e.childNodes]) {
        if (n.nodeName === 'BR') { t.append(n); continue; }
        for (const w of (n.textContent ?? '').trim().split(/\s+/)) { const s = document.createElement('span'); s.textContent = w; t.append(s, ' '); }
      }
      e.replaceChildren(t);
      return { e, words: [...t.querySelectorAll('span')], a: +e.dataset.in!, b: +e.dataset.out!, on: false };
    });
    // a little film grain in the letters, made once and kept as a picture
    const c = document.createElement('canvas'), n = c.width = c.height = 192, x = c.getContext('2d')!, d = x.createImageData(n, n); let q = 7;
    for (let i = 3; i < d.data.length; i += 4) { q = q * 16807 % 2147483647; d.data[i] = 178 + q / 2147483647 * 77; }
    x.putImageData(d, 0, 0); document.documentElement.style.setProperty('--grain', `url(${c.toDataURL()})`);
  }
  /** `bar` is the height of the black bar in pixels: too low for two rows, and the words sit on the picture with a soft shade behind them. */
  size(bar: number) {
    const root = document.documentElement; root.style.setProperty('--bar', bar.toFixed(1) + 'px');
    root.classList.toggle('low', !!this.lines[0] && bar < parseFloat(getComputedStyle(this.lines[0].e).fontSize) * 3);
    for (const l of this.lines) if (l.on) this.rows(l);
  }
  show(s: number, entered: boolean) {
    for (const l of this.lines) {
      const o = entered ? ss(l.a, l.a + .025, s) * (1 - ss(l.b - .025, l.b, s)) : 0; if (o <= .003 && !l.on) continue;
      const was = l.on; l.on = o > .003; l.e.style.opacity = o.toFixed(3); l.e.style.visibility = l.on ? 'visible' : 'hidden';
      if (l.on && !was) this.write(l); else if (!l.on) this.clear(l);
    }
  }
  /** Finds the rows as the browser broke them, and dims the words a little towards both ends. */
  private rows(l: Line) {
    const rows: { w: HTMLElement[]; x: number; y: number; n: number }[] = [];
    for (const w of l.words) { const y = w.offsetTop + w.offsetHeight, r = rows.at(-1); if (r && Math.abs(r.y - y) < 4) { r.w.push(w); r.n = w.offsetLeft + w.offsetWidth - r.x; } else rows.push({ w: [w], x: w.offsetLeft, y, n: w.offsetWidth }); }
    for (const r of rows) for (const w of r.w) { const k = (w.offsetLeft - r.x + w.offsetWidth / 2) / r.n * 2 - 1; w.style.setProperty('--o', (1 - .26 * k * k).toFixed(3)); }
    return rows;
  }
  private write(l: Line) {
    const rows = this.rows(l); if (still || calm) return;
    const all = rows.reduce((n, r) => n + r.n, 0); let done = 0;
    for (const r of rows) {
      for (const w of r.w) w.style.animationDelay = (WAIT + (done + w.offsetLeft - r.x) / all * WRITE).toFixed(0) + 'ms';
      const spark = document.createElement('i'), tail = document.createElement('b'), delay = WAIT + done / all * WRITE, duration = r.n / all * WRITE, last = r === rows.at(-1);
      spark.append(tail); spark.style.left = r.x + 'px'; spark.style.top = r.y + 'px'; l.e.append(spark);
      const from = 'translateX(0)', to = `translateX(${r.n}px)`, reach = clamp(TAIL / r.n, .05, 1);
      spark.animate([{ transform: from }, { transform: to }], { delay, duration, fill: 'both' });
      tail.animate([{ transform: 'scaleX(0)' }, { transform: `scaleX(${Math.min(1, r.n / TAIL)})`, offset: reach }, { transform: `scaleX(${Math.min(1, r.n / TAIL)})` }], { delay, duration, fill: 'both' });
      spark.animate([{ opacity: 0 }, { opacity: 1 }], { delay: Math.max(0, delay - 200), duration: 200, fill: 'backwards' });
      spark.animate([{ opacity: 1 }, { opacity: 0 }], { delay: delay + duration, duration: last ? 450 : 180, fill: 'forwards' });
      done += r.n;
    }
    l.e.classList.add('write');
  }
  private clear(l: Line) { l.e.classList.remove('write'); l.e.querySelectorAll('i').forEach(i => i.remove()); }
}
