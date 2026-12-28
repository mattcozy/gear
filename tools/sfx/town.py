"""Last Call's town, quiet and far off: birds, a lawnmower, the oven, neon, and the soft machine in the yard. Run in a scratch folder, then:
ffmpeg -i town.wav -c:a aac -b:a 64k -movflags +faststart town.m4a and ffmpeg -i town.wav -c:a libopus -b:a 64k town.ogg, and put both and town.json in src/audio.
The four that hold (mower, oven, neon, works) fade in and out over half a second, so one turn laid half over the next never stops."""
import json, wave
import numpy as np
SR = 44100; R = np.random.default_rng(12); T = lambda s: np.arange(int(s * SR)) / SR
def band(x, lo, hi):
    F = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); F *= 1 / (1 + (lo / np.maximum(f, 1)) ** 6) / (1 + (f / hi) ** 6); return np.fft.irfft(F, len(x))
def held(x, f=0.5):
    n = int(f * SR); w = np.ones(len(x)); r = np.sin(np.linspace(0, np.pi / 2, n)); w[:n] = r; w[-n:] = r[::-1]; return x * w
def norm(x, p): return x / np.abs(x).max() * p
def bird(kind):
    y = np.zeros(int(1.5 * SR)); t0 = 0.02
    notes = [(3400, 4300, .09), (4300, 3600, .11), (3900, 3900, .07), (3500, 4700, .13)] if kind == 0 else [(2700, 2550, .2), (2250, 2150, .26)] if kind == 1 else [(5200, 4600, .045)] * 7
    for a, b, d in notes:
        t = T(d * 1.0); u = t / d; f = a + (b - a) * u + 60 * np.sin(2 * np.pi * 38 * t); ph = 2 * np.pi * np.cumsum(f) / SR; n = (np.sin(ph) + 0.16 * np.sin(2 * ph)) * np.sin(np.pi * u) ** 0.8; i = int(t0 * SR); y[i:i + len(n)] += n * R.uniform(.7, 1); t0 += d + (0.03 if kind == 2 else R.uniform(.03, .08))
    for d, g in ((.031, .22), (.073, .15), (.12, .1)): k = int(d * SR); y[k:] += y[:-k] * g
    return norm(y, .5)
def mower():
    t = T(3); f = 47 + 1.6 * np.sin(2 * np.pi * .31 * t) + .8 * np.sin(2 * np.pi * 1.3 * t); ph = np.cumsum(f) / SR; fire = np.exp(-((ph % 1) * 7)); y = band(fire * (1 + .25 * R.standard_normal(len(t))), 70, 900) + .35 * band(R.standard_normal(len(t)), 700, 2600) * (.6 + .4 * fire); return norm(held(y), .5)
def oven():
    t = T(3); y = band(R.standard_normal(len(t)), 50, 260) * (1 + .3 * np.sin(2 * np.pi * .7 * t)) * 2
    for _ in range(26): i = int(R.uniform(.2, 2.7) * SR); n = int(R.uniform(.002, .012) * SR); y[i:i + n] += R.standard_normal(n) * np.exp(-np.arange(n) / n * 5) * R.uniform(.3, 1.3) * np.abs(y).max() * .6
    y = np.tanh(y / np.percentile(np.abs(y), 98) * .9)
    return norm(held(y), .5)
def neon():
    t = T(3); y = sum(np.sin(2 * np.pi * 120 * k * t + k) * a for k, a in ((1, .8), (2, .5), (3, .32), (5, .16), (9, .06))) * (1 + .05 * np.sin(2 * np.pi * 7 * t)) + .1 * band(R.standard_normal(len(t)), 2500, 6000) * (np.sin(2 * np.pi * 60 * t) > .6); return norm(held(y), .4)
def works():
    t = T(4); y = .5 * np.sin(2 * np.pi * 82 * t) + .3 * np.sin(2 * np.pi * 123.4 * t + .4 * np.sin(2 * np.pi * .5 * t)) + .12 * np.sin(2 * np.pi * 329 * t) * (1 + np.sin(2 * np.pi * .25 * t))
    for k in range(5):
        i = int((.55 + k * .62) * SR); n = int(.06 * SR); u = np.arange(n) / SR; y[i:i + n] += (np.sin(2 * np.pi * (1450 + 90 * (k % 2)) * u) * .22 + band(R.standard_normal(n), 900, 4200) * .5) * np.exp(-u * 85)
    return norm(held(y), .5)
out = np.zeros(int(.4 * SR)); out[int(.1 * SR):int(.1 * SR) + 6] = .98; idx = {}
for name, takes in (('tn_bird', [bird(0), bird(1), bird(2)]), ('tn_mower', [mower()]), ('tn_oven', [oven()]), ('tn_neon', [neon()]), ('tn_works', [works()])):
    idx[name] = []
    for x in takes: idx[name].append([round(len(out) / SR, 5), round(len(x) / SR, 4)]); out = np.concatenate([out, x, np.zeros(int(.03 * SR))])
w = wave.open('town.wav', 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(out, -1, 1) * 32767).astype('<i2').tobytes()); w.close(); json.dump(idx, open('town.json', 'w'), separators=(',', ':')); print(round(len(out) / SR, 1), 's')
