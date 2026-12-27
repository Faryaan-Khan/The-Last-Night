"""Cut the sounds of scene 2 out of real recordings (FSD50K, all CC0; see CREDITS.md). Run: python scene2.py <folder with <id>.wav files>
Nothing is made up by the computer: takes are trimmed, slowed or quickened, cleaned below and laid over each other."""
import subprocess, sys
import numpy as np, soundfile as sf
from scipy.signal import butter, resample, sosfiltfilt
RAW, OUT, R = sys.argv[1], '../../public/b/', 44100
def take(i, a=0., b=None, rate=1., stereo=False):
    x, r = sf.read(f'{RAW}/{i}.wav', always_2d=True); x = x[int(a * r):None if b is None else int(b * r)]
    x = x[:, :2] if stereo and x.shape[1] > 1 else np.repeat(x.mean(1, keepdims=True), 2 if stereo else 1, 1); return resample(x, int(len(x) / r / rate * R))
def cut(x, lo=None, hi=None): 
    if lo: x = sosfiltfilt(butter(2, lo, 'high', fs=R, output='sos'), x, 0)
    if hi: x = sosfiltfilt(butter(2, hi, 'low', fs=R, output='sos'), x, 0)
    return x
def fade(x, a=.003, b=.03): x = x.copy(); n, m = int(a * R), int(b * R); x[:n] *= np.linspace(0, 1, n)[:, None]; x[-m:] *= (np.cos(np.linspace(0, np.pi, m)) * .5 + .5)[:, None]; return x
def peak(x, db): return x * 10 ** (db / 20) / np.abs(x).max()
def lay(*p):  # (sound, seconds in)
    n = max(int(t * R) + len(x) for x, t in p); o = np.zeros((n, p[0][0].shape[1])); [o.__setitem__(slice(int(t * R), int(t * R) + len(x)), o[int(t * R):int(t * R) + len(x)] + x) for x, t in p]; return o
def loop(x, s):  # the end melts into the beginning
    n = int(s * R); w = np.linspace(0, 1, n)[:, None]; y = x[:-n].copy(); y[:n] = x[:n] * np.sqrt(w) + x[-n:] * np.sqrt(1 - w); return y
S = {}
S['sea'] = peak(loop(cut(take(388408, .5, 20, stereo=True), 60), 3), -4)
S['air'] = peak(loop(cut(take(362431, 1, 15, .8, True), 35, 900), 2), -8)
S['beat'] = peak(fade(cut(take(117280, .205, .46), 300), .001, .08), -4)            # one beat of a pocket watch
S['strain'] = peak(fade(cut(take(94131, 0, .8, .9), 500), .02, .3), -8)              # a small ratchet that will not go further
S['slip'] = peak(fade(cut(take(353108, 8.02, 8.95, 1.25), 400), .002, .15), -5)     # a stopwatch crown, wound quickly
for n, (rate, low, k) in enumerate([(1, 1.15, .25), (.86, 1., .42), (.74, .86, .62), (.62, .70, .95)]):  # number wheels: a tooth passing, the stop, and a body that grows
    S[f'tooth-{n + 1}'] = peak(fade(cut(take(386205, 1.665 + .14 * n, 1.765 + .14 * n, rate), 250), .001, .04), -6)
    S[f'wheel-{n + 1}'] = peak(lay((peak(fade(take(414763, .14, .38, rate), .001, .08), -3), 0), (peak(fade(cut(take(336487, 0, .95, low), 28), .002, .4), -3) * k, 0)), -3)
S['bolt'] = peak(lay((peak(fade(cut(take(164649, .10, .6, .62), 120), .002, .2), -4), 0), (peak(fade(cut(take(406197, .28, 1.5, .9), 40), .004, .7), -7), .20)), -3)
S['part'] = peak(lay((peak(fade(cut(take(371013, .2, 4.6, .82), 30), .15, 1.6), -5), 0), (peak(fade(take(107640, 0, 1.1, .6), .10, .9), -9), 0)), -3)
S['hinge'] = peak(fade(cut(take(273466, .1, 4.9, .86), 70), .25, 1.2), -5)
S['clasp'] = peak(lay((peak(fade(cut(take(424371, 1.80, 2.25, .9), 150), .002, .15), -5), 0), (peak(fade(cut(take(424371, 2.80, 3.35, .75), 90), .01, .35), -11), .28)), -4)
for n, a in enumerate((2.085, 4.925, 6.285)): S[f'lamp-{n + 1}'] = peak(fade(cut(take(366897, a, a + .16, .92), 180), .001, .09), -4)
S['pen'] = peak(fade(cut(take(326961, 0, 2.45, 1.05), 260), .02, .2), -4)
S['touch'] = peak(fade(cut(take(256222, 4, 8.5, 1), 120), .9, 2.6), -6)              # a wet finger on a wine glass
S['take'] = peak(fade(cut(take(396429, .36, 1.75, 1.0), 220), .03, .4), -6)
S['next'] = peak(fade(cut(take(211246, .35, 1.0, 1.15), 250), .02, .2), -6)
S['drawer'] = peak(fade(cut(take(364106, .02, .98, .85), 45), .05, .15), -4)
S['folder'] = peak(lay((peak(fade(cut(take(382654, 13.9, 15.1, .8), 90), .08, .4), -7), 0), (peak(fade(cut(take(396429, .3, 1.5, .8), 60), .05, .5), -6), .35)), -4)
S['desk'] = peak(lay((peak(fade(cut(take(366897, 4.90, 5.12, .72), 70), .001, .12), -3), 0), (peak(fade(take(336487, 0, .5, 1.3), .002, .3), -14), .01)), -3)
for n, x in S.items():
    sf.write('/tmp/x.wav', x, R); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', '/tmp/x.wav', '-map_metadata', '-1', '-b:a', '192k' if x.shape[1] > 1 else '128k', f'{OUT}{n}.mp3'], check=True); print(n, round(len(x) / R, 2))
