import * as THREE from 'three';
/** Everything printed or written in the vault, drawn on canvases so it stays sharp and can be changed in the lists. */
export type Keepsake = { title: string; from?: string; date?: string; image?: string };
const SERIF = `'Old Standard TT',Georgia,serif`, HAND = `'Homemade Apple',cursive`, TYPE = `'Special Elite','Courier New',monospace`;
export const fonts = () => Promise.all([`700 60px 'Old Standard TT'`, `400 60px 'Old Standard TT'`, `400 60px 'Homemade Apple'`, `400 60px 'Special Elite'`].map(f => document.fonts.load(f, 'FARYAAN 1159 A')));
const tex = (c: HTMLCanvasElement) => { const t = new THREE.CanvasTexture(c); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 8; return t; };
const sheet = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')!] as const; };
/** A line pattern like the one on banknotes: many waves wound round a ring. */
function rosette(x: CanvasRenderingContext2D, cx: number, cy: number, r: number, lobes: number, col: string, w: number) {
  x.strokeStyle = col; x.lineWidth = w; for (let k = 0; k < 7; k++) { x.beginPath(); for (let i = 0; i <= 720; i++) { const a = i / 720 * Math.PI * 2, q = r * (.70 + .30 * Math.sin(a * lobes + k * .45) * Math.cos(a * 2 + k * .3) * .6 + .05 * k); x[i ? 'lineTo' : 'moveTo'](cx + q * Math.cos(a), cy + q * Math.sin(a)); } x.stroke(); }
}
/** Real certificate if there is a picture of one, otherwise an empty sheet that keeps its place. Sides 4 to 3. */
export function certificate(k: Keepsake, W = 1024): { t: THREE.Texture; ready: Promise<void> } {
  const H = Math.round(W * .728), [c, x] = sheet(W, H), u = W / 1024, t = tex(c); x.fillStyle = '#efe6d2'; x.fillRect(0, 0, W, H);
  if (k.image) {
    const img = new Image(), ready = new Promise<void>(done => { img.onload = () => { const s = Math.min(W / img.width, H / img.height), w = img.width * s, h = img.height * s; x.drawImage(img, (W - w) / 2, (H - h) / 2, w, h); t.needsUpdate = true; done(); }; img.onerror = () => done(); });
    img.src = /^https?:|^\//.test(k.image) ? k.image : import.meta.env.BASE_URL + k.image; return { t, ready };
  }
  const g = x.createRadialGradient(W * .5, H * .42, 40 * u, W * .5, H * .5, W * .7); g.addColorStop(0, '#f6eedc'); g.addColorStop(1, '#e2d5b8'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.globalAlpha = .16; rosette(x, W / 2, H * .5, 250 * u, 18, '#6d5426', 1.1 * u); x.globalAlpha = 1;
  // border: two rules with a wound band between them
  const b = 34 * u, d = 62 * u; x.strokeStyle = '#5d4720'; x.lineWidth = 2.6 * u; x.strokeRect(b, b, W - 2 * b, H - 2 * b); x.lineWidth = 1.2 * u; x.strokeRect(d, d, W - 2 * d, H - 2 * d);
  x.lineWidth = 1 * u; x.strokeStyle = '#8a6c34'; for (let q = 0; q < 3; q++) for (const [x0, y0, x1, y1] of [[b, b, W - b, b], [b, H - d, W - b, H - d], [b, b, b, H - b], [W - d, b, W - d, H - b]]) { const hor = y0 === y1, L = hor ? x1 - x0 : y1 - y0, n = Math.round(L / (24 * u)), m = (d - b) / 2; x.beginPath(); for (let i = 0; i <= n * 12; i++) { const s = i / (n * 12), v = m + Math.sin(s * n * Math.PI * 2 + q * 2.09) * m * .86; x[i ? 'lineTo' : 'moveTo'](hor ? x0 + s * L : x0 + v, hor ? y0 + v : y0 + s * L); } x.stroke(); }
  x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.fillStyle = '#2b2012'; x.font = `400 ${74 * u}px ${SERIF}`; x.fillText(k.title, W / 2, H * .36);
  x.font = `400 ${33 * u}px ${SERIF}`; x.fillStyle = '#4d3c22'; x.fillText('This place is being kept.', W / 2, H * .50); x.fillText('The real certificate will hang here.', W / 2, H * .565);
  x.strokeStyle = '#4d3c22'; x.lineWidth = 1.4 * u; for (const p of [.24, .76]) { x.beginPath(); x.moveTo(W * (p - .11), H * .80); x.lineTo(W * (p + .11), H * .80); x.stroke(); } x.font = `400 ${22 * u}px ${SERIF}`; x.fillText('Date', W * .24, H * .845); x.fillText('Signature', W * .76, H * .845);
  const s = x.createRadialGradient(W * .49, H * .765, 6 * u, W * .5, H * .78, 56 * u); s.addColorStop(0, '#e9c979'); s.addColorStop(.6, '#b98d3c'); s.addColorStop(1, '#84601f'); x.fillStyle = s; x.beginPath(); for (let i = 0; i <= 96; i++) { const a = i / 96 * Math.PI * 2, q = (i % 2 ? 50 : 56) * u; x[i ? 'lineTo' : 'moveTo'](W / 2 + q * Math.cos(a), H * .78 + q * Math.sin(a)); } x.fill(); x.strokeStyle = '#6b4c17'; x.lineWidth = 1.6 * u; for (const q of [40, 36]) { x.beginPath(); x.arc(W / 2, H * .78, q * u, 0, 7); x.stroke(); } x.globalAlpha = .7; rosette(x, W / 2, H * .78, 26 * u, 9, '#6b4c17', .9 * u); x.globalAlpha = 1;
  t.needsUpdate = true; return { t, ready: Promise.resolve() };
}
/** The front of the file: a typed label, a card held by a clip, and one letter by hand. Colour and, in the alpha, where paper lies. */
export class FileFront {
  readonly t: THREE.CanvasTexture; private c: HTMLCanvasElement; private x: CanvasRenderingContext2D; private last = -1;
  constructor() { const [c, x] = sheet(1024, 1408); this.c = c; this.x = x; this.t = tex(c); this.ink(0); }
  /** @param k how much of the first entry has been written, 0 to 1 */
  ink(k: number) {
    k = Math.round(k * 60) / 60; if (k === this.last) return; this.last = k; const x = this.x, { width: W, height: H } = this.c; x.clearRect(0, 0, W, H);
    const old = (X: number, Y: number, w: number, h: number, a: string, b: string, turn: number) => { x.save(); x.translate(X, Y); x.rotate(turn); const g = x.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2); g.addColorStop(0, a); g.addColorStop(1, b); x.fillStyle = g; x.fillRect(-w / 2, -h / 2, w, h); let r = 9; const rnd = () => (r = r * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 240; i++) { x.fillStyle = `rgba(90,62,24,${.02 + rnd() * .05})`; const q = 1 + rnd() * 5; x.fillRect(-w / 2 + rnd() * (w - q), -h / 2 + rnd() * (h - q), q, q * rnd()); } x.strokeStyle = 'rgba(70,48,20,.35)'; x.lineWidth = 2; x.strokeRect(-w / 2 + 1, -h / 2 + 1, w - 2, h - 2); };
    // label
    old(W * .46, H * .235, 620, 210, '#e9dfc6', '#d8c9a4', -.008); x.strokeStyle = '#7c2a22'; x.lineWidth = 3; x.strokeRect(-296, -91, 592, 182); x.fillStyle = '#1c1712'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `400 104px ${TYPE}`; x.fillText('FARYAAN', 0, 8); x.restore();
    // card with four lines
    old(W * .535, H * .665, 640, 560, '#efe8d6', '#ddd0b0', .022); x.fillStyle = '#2a231a'; x.textAlign = 'left'; x.textBaseline = 'alphabetic'; x.font = `400 50px ${TYPE}`; x.fillText('Opened', -270, -150); x.strokeStyle = '#8c7f66'; x.lineWidth = 2.4; for (let i = 0; i < 4; i++) { x.beginPath(); x.moveTo(-270, -40 + i * 92); x.lineTo(270, -40 + i * 92); x.stroke(); }
    if (k > 0) { x.save(); x.beginPath(); x.rect(-290, -160, 24 + 420 * k, 150); x.clip(); x.fillStyle = '#152046'; x.font = `400 58px ${HAND}`; x.fillText('11:59 PM', -250, -56); x.restore(); } x.restore();
    // the clip is a real thing; here only its bite
    x.save(); x.translate(W * .885, H * .945); x.rotate(-.12); x.fillStyle = '#b9b2a2'; x.textAlign = 'center'; x.font = `400 96px ${HAND}`; x.fillText('A', 0, 0); x.restore(); this.t.needsUpdate = true;
  }
}
