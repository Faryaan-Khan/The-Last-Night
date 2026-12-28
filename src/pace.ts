import { LENGTH } from './two/scene2';
/**
 * The film keeps its own time, as in a cinema. However hard someone scrolls, no moment passes faster than written here; scrolling gently
 * goes as slowly as the hand does. Place in the film (scene 1 is 0 to 1, scene 2 follows on), and the most it may move there in a second.
 */
const PACE: [at: number, most: number][] = [
  [0, .030], [.05, .042], [.20, .044], [.40, .042], [.61, .046], [.80, .044], [.90, .038], [1, .034], // the window, the city, the walk to the painting
  [1.15, .034], [1.20, .027], [1.34, .027], [1.41, .024], // out over the sea, and up without hurry
  [1.47, .026], [1.56, .036], [1.70, .036], [1.735, .034], // a breath above the reef, then the fall
  [1.80, .042], [1.90, .034], [1.955, .017], [2.055, .017], [2.10, .040], [2.17, .030], [2.26, .034], [2.42, .038], // the watch, and the frame that opens
  [2.47, .032], [2.66, .032], [2.72, .028], [2.79, .026], [2.90, .018], [3.02, .018], [3.07, .034], // wheels, bolts, lamps, the wall
  [3.12, .030], [3.21, .036], [3.28, .032], [3.34, .036], [3.41, .042], [3.435, .024], [3.47, .022], [1 + LENGTH, .022]];
export function pace(f: number) { let i = 0; while (i < PACE.length - 2 && f > PACE[i + 1][0]) i++; const [a, A] = PACE[i], [b, B] = PACE[i + 1], t = Math.min(1, Math.max(0, (f - a) / (b - a))); return A + (B - A) * t * t * (3 - 2 * t); }
/** Stretches so quiet that they could be taken for the end. */
export const quietHere = (f: number) => pace(f) < .0245;
