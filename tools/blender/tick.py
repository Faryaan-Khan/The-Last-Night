"""One second of the countdown: a real pendulum clock (FSD50K 323626 by Duasun, CC0) with a low drum under it. Run: python tick.py <folder>"""
import subprocess, sys
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt
SR = 44100; sr, x = wavfile.read(f'{sys.argv[1]}/323626.wav'); assert sr == SR; x = x.astype('f8') / 32768; x = x.mean(1) if x.ndim > 1 else x
x = sosfilt(butter(2, 260, 'hp', fs=SR, output='sos'), x); k = int(np.argmax(np.abs(x) > np.abs(x).max() * .3)); n = int(.9 * SR); t = np.arange(n) / SR; c = x[max(0, k - 40):][:n]; c = c / np.abs(c).max() * np.exp(-np.maximum(0, t - .10) * 14)
low = np.sin(2 * np.pi * (47 * t + 2.2 * (1 - np.exp(-t * 45)))) * np.exp(-t * 7.5) * np.minimum(1, t * 900); y = c * .62 + low * .75; y *= np.clip((t[-1] - t) / .2, 0, 1); y *= .85 / np.abs(y).max()
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-b:a', '96k', '../../public/a/tick.mp3'], input=y.astype('<f4').tobytes(), check=True)
