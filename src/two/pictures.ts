import * as THREE from 'three';
import { still } from '../shared';
/**
 * Pictures and turns. While scene 1 still plays, scene 2 is made ready behind it, and nobody may notice. A picture is fetched and unpacked away from
 * the drawing thread, and what only that thread can do (hand a picture to the graphics chip, build a shape, prepare a surface) is cut into small
 * pieces that each wait for their turn: some frames apart, and never during the last seconds of the year.
 */
const ua = navigator.userAgent, safari = /^((?!chrome|android).)*safari/i.test(ua) ? +(ua.match(/Version\/(\d+)/)?.[1] ?? 0) : 99, able = typeof createImageBitmap === 'function' && safari >= 17;
const line: (() => void)[] = []; let since = 0, chip: THREE.WebGLRenderer | undefined, last: Promise<unknown> = Promise.resolve();
/** Wait for the next free moment. */ export const turn = () => still ? Promise.resolve() : new Promise<void>(r => line.push(r));
/** Called once a frame. @param free whether the film can spare a moment here @param gap frames between two pieces of work @returns whether a piece of work follows this frame */
export function give(free: boolean, gap: number) { since++; if (!free || since < gap || !line.length) return false; since = 0; line.shift()!(); return true; }
/** Pictures go to this one's graphics chip as soon as they arrive. */ export const uploader = (r: THREE.WebGLRenderer) => { chip = r; };
/** Hand over a picture in strips of about half a million dots, each in its own turn: first the empty room for it, then its rows, and the smaller copies with the last. */
async function hand(R: THREE.WebGLRenderer, t: THREE.Texture, w: number, h: number) {
  const mip = t.generateMipmaps, rows = Math.max(64, Math.round(5e5 / w)), from = new THREE.Texture(t.image as HTMLImageElement); await turn(); t.source.dataReady = false; R.initTexture(t); t.source.dataReady = true; t.generateMipmaps = false;
  for (let y = 0; y < h; y += rows) { await turn(); if (y + rows >= h) t.generateMipmaps = mip; R.copyTextureToTexture(from, t, new THREE.Box2(new THREE.Vector2(0, y), new THREE.Vector2(w, Math.min(h, y + rows))), new THREE.Vector2(0, y)); }
}
export type Kind = { /** first row at the bottom, as three.js has it */ flip?: boolean; mip?: boolean; sharp?: number };
export async function picture(url: string, { flip = true, mip = false, sharp = 1 }: Kind = {}): Promise<THREE.Texture> {
  const load = async () => { const r = await fetch(url); if (!r.ok) throw new Error(`${r.status} ${url}`); return r.blob(); }, blob = able ? load() : undefined; blob?.catch(() => 0);
  // only one is unpacked at any time: a picture takes far more room open than closed
  const mine = last.then(async () => {
    let t: THREE.Texture, b: ImageBitmap | undefined;
    if (blob) { const f = await blob; await turn(); b = await createImageBitmap(f, { imageOrientation: flip ? 'flipY' : 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); t = new THREE.Texture(b as unknown as HTMLImageElement); t.flipY = false; }
    else { t = await new THREE.TextureLoader().loadAsync(url); t.flipY = flip; }
    t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = mip; t.minFilter = mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.anisotropy = sharp; t.needsUpdate = true;
    if (chip && b && !still) { await hand(chip, t, b.width, b.height); b.close(); } else if (chip) { await turn(); chip.initTexture(t); b?.close(); } return t;
  });
  last = mine.catch(() => 0); return mine;
}
