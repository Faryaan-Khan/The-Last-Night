import * as THREE from 'three';
import name from './name.json';
/**
 * The name as the glass shader needs it: how deep every pixel lies inside its letter, for the bevels, and when the pen gets there.
 * The strokes and their timing live in name.json, which the sound is cut to as well (tools/blender/silver.py).
 */
type P = [number, number]; type Letter = { ch: string; x: number; w: number; y: number; h: number };
interface Seg { a: P; b: P; t0: number; t1: number }
export const WRITE = name.write;
const LET = name.letters as unknown as Record<string, { w: number; s: P[][] }>;
export interface Lettering { tex: THREE.DataTexture; box: THREE.Vector4; em: number; path: Seg[] }

/** Start and end of every straight piece of the writing, 0 to 1. */
function timing(text: string) {
  const out: { i: number; a: P; b: P; t0: number; t1: number }[] = []; let t = 0;
  [...text].forEach((ch, i) => { const L = LET[ch]; for (const s of L.s) { for (let k = 0; k + 1 < s.length; k++) { const d = Math.hypot((s[k + 1][0] - s[k][0]) * L.w, s[k + 1][1] - s[k][1]); out.push({ i, a: s[k], b: s[k + 1], t0: t, t1: t += d }); } t += name.lift; } });
  const all = t - name.lift; for (const o of out) { o.t0 /= all; o.t1 /= all; } return out;
}
/** Squared distance to the nearest marked cell, one line at a time (Felzenszwalb and Huttenlocher). */
function edt(g: Float32Array, w: number, h: number) {
  const n = Math.max(w, h), f = new Float32Array(n), v = new Int32Array(n), z = new Float32Array(n + 1);
  const line = (o: number, step: number, len: number) => {
    for (let q = 0; q < len; q++) f[q] = g[o + q * step]; v[0] = 0; z[0] = -1e20; z[1] = 1e20;
    for (let q = 1, k = 0; q < len; q++) { let s: number; do { const r = v[k]; s = (f[q] - f[r] + q * q - r * r) / (q - r) / 2; } while (s <= z[k] && --k > -1); k++; v[k] = q; z[k] = s; z[k + 1] = 1e20; }
    for (let q = 0, k = 0; q < len; q++) { while (z[k + 1] < q) k++; const r = v[k]; g[o + q * step] = f[r] + (q - r) * (q - r); }
  };
  for (let x = 0; x < w; x++) line(x, w, h); for (let y = 0; y < h; y++) line(y * w, 1, w);
}
export function lettering(words: HTMLElement[], maxWidth: number): Lettering {
  const em = parseFloat(getComputedStyle(words[0]).fontSize), font = (px: number) => `800 expanded ${px}px "Archivo Variable", Arial, sans-serif`, c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true })!;
  const set = (px: number) => { x.font = font(px); x.fillStyle = '#fff'; };
  set(100); const cap = x.measureText('H').actualBoundingBoxAscent / 100 * em, letters: Letter[] = [], track = -.035 * em;
  for (const w of words) {
    const r = w.getBoundingClientRect(), text = w.textContent!.toUpperCase(), y = r.top + (r.height - cap) / 2; let at = 0;
    [...text].forEach((ch, i) => { const m = x.measureText(ch), k = em / 100; if (i) at = x.measureText(text.slice(0, i + 1)).width * k - m.width * k + i * track; letters.push({ ch, x: r.left + at - m.actualBoundingBoxLeft * k, w: (m.actualBoundingBoxLeft + m.actualBoundingBoxRight) * k, y, h: cap }); });
  }
  const pad = 26, x0 = Math.min(...letters.map(l => l.x)) - pad, x1 = Math.max(...letters.map(l => l.x + l.w)) + pad, y0 = letters[0].y - pad, y1 = letters.at(-1)!.y + cap + pad;
  const k = Math.min(Math.max(1.5, devicePixelRatio || 1), maxWidth / (x1 - x0), 2), W = Math.round((x1 - x0) * k), H = Math.round((y1 - y0) * k); c.width = W; c.height = H; set(em * k);
  const when = timing(letters.map(l => l.ch).join('')), path: Seg[] = when.map(o => { const l = letters[o.i], at = (p: P): P => [l.x + p[0] * l.w, l.y + p[1] * l.h]; return { a: at(o.a), b: at(o.b), t0: o.t0, t1: o.t1 }; });
  const cover = new Float32Array(W * H), time = new Float32Array(W * H), best = new Float32Array(W * H).fill(1e9);
  letters.forEach((l, i) => {
    const bx = Math.max(0, Math.floor((l.x - x0) * k) - 8), by = Math.max(0, Math.floor((l.y - y0) * k) - 8), bw = Math.min(W - bx, Math.ceil(l.w * k) + 16), bh = Math.min(H - by, Math.ceil(l.h * k) + 16);
    x.clearRect(0, 0, W, H); x.fillText(l.ch, (l.x - x0) * k + x.measureText(l.ch).actualBoundingBoxLeft, (l.y - y0 + cap) * k); const px = x.getImageData(bx, by, bw, bh).data;
    const seg = path.filter((_, j) => when[j].i === i).map(s => ({ ax: (s.a[0] - x0) * k, ay: (s.a[1] - y0) * k, dx: (s.b[0] - s.a[0]) * k, dy: (s.b[1] - s.a[1]) * k, t0: s.t0, dt: s.t1 - s.t0 }));
    for (let j = 0; j < bh; j++) for (let q = 0; q < bw; q++) {
      const o = (by + j) * W + bx + q, a = px[(j * bw + q) * 4 + 3] / 255, X = bx + q, Y = by + j; let near = 1e9, tm = 0;
      for (const s of seg) { const u = Math.min(1, Math.max(0, ((X - s.ax) * s.dx + (Y - s.ay) * s.dy) / (s.dx * s.dx + s.dy * s.dy))), d = (X - s.ax - u * s.dx) ** 2 + (Y - s.ay - u * s.dy) ** 2; if (d < near) { near = d; tm = s.t0 + u * s.dt; } }
      cover[o] = Math.max(cover[o], a); const rank = Math.sqrt(near) - 9999 * a; if (rank < best[o]) { best[o] = rank; time[o] = tm; }
    }
  });
  const out = new Float32Array(W * H), inn = new Float32Array(W * H); for (let i = 0; i < W * H; i++) { const a = cover[i]; out[i] = a >= 1 ? 0 : a <= 0 ? 1e10 : Math.max(0, .5 - a) ** 2; inn[i] = a >= 1 ? 1e10 : a <= 0 ? 0 : Math.max(0, a - .5) ** 2; }
  edt(out, W, H); edt(inn, W, H);
  // a small blur, or slanted edges would show the pixel steps as ridges in the metal
  const sd = out; for (let i = 0; i < W * H; i++) sd[i] = (Math.sqrt(inn[i]) - Math.sqrt(out[i])) / k;
  for (let n = 0; n < 5; n++) for (const o of [1, W]) { inn.set(sd); for (let i = 2 * o; i < W * H - 2 * o; i++) sd[i] = (inn[i - 2 * o] + 4 * inn[i - o] + 6 * inn[i] + 4 * inn[i + o] + inn[i + 2 * o]) / 16; }
  const data = new Uint16Array(W * H * 4), half = THREE.DataUtils.toHalfFloat; for (let i = 0; i < W * H; i++) { data[i * 4] = half(sd[i]); data[i * 4 + 1] = half(time[i]); }
  const tex = new THREE.DataTexture(data, W, H, THREE.RGBAFormat, THREE.HalfFloatType); tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.needsUpdate = true;
  return { tex, box: new THREE.Vector4(x0, y0, x1 - x0, y1 - y0), em, path };
}
