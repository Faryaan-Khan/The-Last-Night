"""The sound of the name being written on the glass, cut to the same strokes the page draws (src/name.json).

Everything is a real recording from FSD50K, all CC0 (see CREDITS.md): a cutter on glass, wine glasses, a blade leaving its sheath.
Put the clips, as <id>.wav, in one folder and run: python silver.py <folder>
"""
import json, subprocess, sys
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, fftconvolve, sosfilt

SR = 44100; N = json.load(open('../../src/name.json')); WRITE = N['write']; L = int(SR * (WRITE + 4)); t = np.arange(L) / SR; rng = np.random.default_rng(4)
def pas(x, kind, f): return sosfilt(butter(2, f, kind, fs=SR, output='sos'), x)
def clip(i, rate=1.0):
    sr, x = wavfile.read(f'{sys.argv[1]}/{i}.wav'); assert sr == SR; x = x.astype('f8') / 32768; x = x.mean(1) if x.ndim > 1 else x
    if rate != 1: x = np.interp(np.arange(0, len(x) - 1, rate), np.arange(len(x)), x)
    return x / np.abs(x).max()
def struck(x): k = int(np.argmax(np.abs(x) > .2)); return x[max(0, k - 90):]
def put(o, x, at, g, pan=0.0):
    i = int(at * SR); x = x[:L - i]; o[0, i:i + len(x)] += x * g * np.cos((pan + 1) * np.pi / 4); o[1, i:i + len(x)] += x * g * np.sin((pan + 1) * np.pi / 4)

strokes = []; T = 0.0  # letter, start, end, pan
for k, ch in enumerate('FARYAANKHAN'):
    G = N['letters'][ch]
    for s in G['s']:
        d = sum(np.hypot((b[0] - a[0]) * G['w'], b[1] - a[1]) for a, b in zip(s, s[1:])); strokes.append((k, T, T + d)); T += d + N['lift']
T -= N['lift']; strokes = [(k, a / T * WRITE, b / T * WRITE) for k, a, b in strokes]; pan = lambda k: (k / 6 - .5) * 1.1 if k < 7 else ((k - 7) / 3 - .1) * .7

dry = np.zeros((2, L)); far = np.zeros((2, L))
cut = clip('377805'); cut = pas(pas(cut[int(.25 * SR):int(1.2 * SR)], 'hp', 2600), 'lp', 9000); cut /= np.abs(cut).max()
for k, a, b in strokes:  # the cutter: only its thin, bright edge, barely there
    n = int((b - a) * SR) + 900; i = rng.integers(0, max(1, len(cut) - n)); x = cut[i:i + n] * 1.0; e = np.linspace(0, 1, len(x)); x *= np.minimum(1, e * 9) * np.minimum(1, (1 - e) * 5); put(dry, x, a, .10, pan(k)); put(far, x, a, .10, -pan(k))
HZ = {'255619': 313, '255659': 467, '255658': 496, '255651': 885, '255648': 1175, '255654': 1049, '255662': 630}
def glass(hz): i = min(HZ, key=lambda c: abs(np.log(HZ[c] / hz))); return struck(clip(i, hz / HZ[i]))
D = 293.66; notes = [D, 440, 2 * D, 440, 698.5, 880, 4 * D, 440, 2 * D, 698.5, 880]
first = {}
for k, a, b in strokes: first.setdefault(k, a)
for k, a in first.items(): x = pas(glass(notes[k]), 'lp', 7500); g = .20 + .10 * (k in (0, 7)); put(dry, x, a, g * .6, pan(k)); put(far, x, a, g, pan(k))
rim = pas(clip('256222', D / 234), 'lp', 5000); rim = rim[SR:SR + L]; e = np.clip(t / WRITE, 0, 1) ** 2 * np.exp(-np.maximum(0, t - WRITE) * 1.5); put(far, rim * e[:len(rim)], 0, .34); up = pas(clip('256222', 440 / 234), 'lp', 6000)[SR:SR + L]; put(far, up * e[:len(up)], 0, .16, .4)
draw = pas(pas(clip('394338'), 'hp', 900), 'lp', 10500); draw = draw / np.abs(draw).max(); end = int(np.argmax(np.cumsum(draw ** 2) > .93 * np.sum(draw ** 2))) / SR
put(dry, draw, max(0, WRITE - end), .34, .1); put(far, draw, max(0, WRITE - end), .30, -.1)  # the last stroke leaves like a blade
for hz, g in ((D, .5), (2 * D, .34), (880, .26), (4 * D, .2)): put(dry, glass(hz), WRITE, g * .6, 0); put(far, glass(hz), WRITE, g, 0)
n = int(3.4 * SR); hall = [pas(pas(np.random.default_rng(60 + c).normal(size=n) * np.exp(-np.arange(n) / SR * 2.1), 'hp', 220), 'lp', 6500) for c in (0, 1)]
wet = np.stack([fftconvolve(far[c], hall[c])[:L] for c in (0, 1)]); wet *= np.abs(dry).max() / np.abs(wet).max() * .8
y = dry + wet; y *= np.clip((t[-1] - t) / 1.6, 0, 1) ** 1.5; y = np.tanh(y / np.abs(y).max() * 1.25); y *= .62 / np.abs(y).max()
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-b:a', '128k', '../../public/a/silver.mp3'], input=y.T.astype('<f4').tobytes(), check=True)
print([round(a, 2) for _, a, _ in strokes], 'level', [round(float(np.sqrt(np.mean(y[:, int(a * SR):int((a + .5) * SR)] ** 2))), 3) for a in np.arange(0, WRITE + 3.5, .5)])
