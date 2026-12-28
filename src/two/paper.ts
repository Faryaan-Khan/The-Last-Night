import * as THREE from 'three';
/** Everything printed or written in the vault, drawn on canvases so it stays sharp and can be changed in the lists. */
export type Keepsake = { title: string; from?: string; date?: string; image?: string };
const SERIF = `'Old Standard TT',Georgia,serif`;
export const fonts = () => Promise.all([`700 60px 'Old Standard TT'`, `400 60px 'Old Standard TT'`, `700 60px 'Playfair Display'`].map(f => document.fonts.load(f, 'FARYAAN 1159 A')));
const tex = (c: HTMLCanvasElement) => { const t = new THREE.CanvasTexture(c); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 8; return t; };
const sheet = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')!] as const; };
/** The gold seal, as frame.py pressed it; Frames hands it over once it has arrived. */
export const press: { seal?: CanvasImageSource } = {};
/** Real certificate if there is a picture of one, otherwise an empty sheet that keeps its place. */
export function certificate(k: Keepsake, W = 1024): { t: THREE.Texture; ready: Promise<void> } {
  const u = W / 3400, H = Math.round(W * .6933), [c, x] = sheet(W, H), t = tex(c), m = 2357, P = `'Playfair Display',${SERIF}`; x.fillStyle = 'rgb(238,229,207)'; x.fillRect(0, 0, W, H);
  if (k.image) {
    const img = new Image(), ready = new Promise<void>(done => { img.onload = () => { const s = Math.min(W / img.width, H / img.height), w = img.width * s, h = img.height * s; x.drawImage(img, (W - w) / 2, (H - h) / 2, w, h); t.needsUpdate = true; done(); }; img.onerror = () => done(); });
    img.src = /^https?:|^\//.test(k.image) ? k.image : import.meta.env.BASE_URL + k.image; return { t, ready };
  }
  const gold = 'rgb(150,108,48)', ink = 'rgb(38,30,26)', rule = (d: number, w: number) => { x.strokeStyle = gold; x.lineWidth = w; x.strokeRect(d, d, 3400 - 2 * d, m - 2 * d); }; x.save(); x.scale(u, u); rule(155, 10); rule(174, 3); rule(302, 3); rule(316, 8);
  // a wound band between the rules, as on old banknotes
  x.strokeStyle = 'rgb(168,128,66)'; x.lineWidth = 3; for (let q = 0; q < 6; q++) for (let s = 0; s < 4; s++) { const L = (s % 2 ? m : 3400) - 472, n = 900, turns = Math.round(L / 150); x.beginPath(); for (let i = 0; i <= n; i++) { const a = i / n * L, v = Math.sin(i / n * turns * Math.PI * 2 + q * Math.PI / 3) * 46, [X, Y] = s === 0 ? [236 + a, 236 + v] : s === 1 ? [3164 + v, 236 + a] : s === 2 ? [236 + a, m - 236 + v] : [236 + v, 236 + a]; x[i ? 'lineTo' : 'moveTo'](X, Y); } x.stroke(); }
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = ink; x.font = `700 300px ${P}`; x.fillText(k.title, 1700, 640, 2500); x.strokeStyle = gold; x.lineWidth = 5; x.beginPath(); x.moveTo(1250, 835); x.lineTo(2150, 835); x.stroke(); x.fillStyle = gold; x.beginPath(); x.moveTo(1700, 817); x.lineTo(1722, 835); x.lineTo(1700, 853); x.lineTo(1678, 835); x.fill();
  x.fillStyle = ink; x.font = `400 120px ${SERIF}`; x.fillText('This place is being kept', 1700, 1040); x.fillText('The real certificate will hang here', 1700, 1210); x.strokeStyle = ink; x.lineWidth = 4; x.font = `400 64px ${SERIF}`; for (const [a, n] of [[620, 'Date'], [2180, 'Signature']] as [number, string][]) { x.beginPath(); x.moveTo(a, 1865); x.lineTo(a + 600, 1865); x.stroke(); x.fillText(n, a + 300, 1922); }
  if (press.seal) { const s = .070 / .420 * 3400; x.shadowColor = 'rgba(30,18,6,.55)'; x.shadowBlur = 26 * u; x.shadowOffsetY = 12 * u; x.drawImage(press.seal, 1700 - s / 2, m / 2 + .0815 / .420 * 3400 - s / 2, s, s); }
  x.restore(); t.needsUpdate = true; return { t, ready: Promise.resolve() };
}
