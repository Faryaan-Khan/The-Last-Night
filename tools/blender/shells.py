"""Cut the fireworks sounds from real recordings (all CC0, see CREDITS.md).

Put the FSD50K clips named below, as <id>.wav, in one folder and run: python shells.py <folder>
"""
import subprocess, sys
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt

SR = 44100
# name: clip, where the burst starts, seconds kept, seconds of fade at the end
CUTS = {
    'boom-1': ('414515', 0.0, 4.6, 2.2), 'boom-2': ('422079', 0.0, 2.9, 1.3), 'boom-3': ('178265', 0.0, 4.3, 2.4),
    'boom-4': ('202927', 0.4, 3.3, 1.8), 'boom-5': ('336007', 8.9, 2.6, 1.3),
    'crackle-1': ('198348', 0.1, 3.1, 1.2), 'crackle-2': ('198348', 3.5, 2.9, 1.2),
}

def pas(x, kind, f): return sosfilt(butter(2, f, kind, fs=SR, output='sos'), x)

for name, (clip, at, keep, fade) in CUTS.items():
    sr, x = wavfile.read(f'{sys.argv[1]}/{clip}.wav'); assert sr == SR
    x = x.astype('f4') / 32768; x = x.mean(1) if x.ndim > 1 else x; x = x[int(at * SR):]
    if name.startswith('boom'):  # start right on the burst, whatever silence the clip has first
        k = int(np.argmax(np.abs(x[:SR * 2]) > np.abs(x[:SR * 2]).max() * .25)); x = x[max(0, k - int(.012 * SR)):]
    x = pas(x[:int(keep * SR)], 'hp', 38 if name.startswith('boom') else 700)
    n = len(x); t = np.arange(n) / SR; x *= np.minimum(1, t / (.006 if name.startswith('boom') else .35))
    x *= np.cos(np.clip((t - (n / SR - fade)) / fade, 0, 1) * np.pi / 2) ** 2
    x = x / np.abs(x).max()
    if name.startswith('boom'): x = np.tanh(x * 1.5) / np.tanh(1.5)  # bring the rumble up a little under the first crack
    # a mono recording made just wide enough: the tail reaches the two ears a few milliseconds apart
    d = int(.011 * SR); late = np.minimum(1, t / .25) * .35; L = x + np.roll(x, d) * late; R = x - np.roll(x, d) * late
    y = np.stack([L, R], 1); y *= .85 / np.abs(y).max()
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-b:a', '112k', f'../../public/a/{name}.mp3'], input=y.astype('<f4').tobytes(), check=True)
    b = [np.sqrt(np.mean(x[int(a * SR):int((a + .4) * SR)] ** 2)) for a in (0, .4, .8, 1.6)]; print(name, f'{n / SR:.1f}s', ['%.3f' % v for v in b])
