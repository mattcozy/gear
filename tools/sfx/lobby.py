"""The sound of getting into a lobby: a steel blast door slams, two bolts drive home, and a radio squelch crackles open.
Rendered offline with numpy alone: a struck steel slab built from its own resonances, a concrete room around it, and a radio band that is
narrow, crushed and noisy. No samples from anywhere, nothing from another game. Writes src/audio/cues/lobby.m4a and .ogg (needs ffmpeg)."""
import numpy as np, subprocess, wave, os
SR = 44100; R = np.random.default_rng(7); H = os.path.dirname(os.path.abspath(__file__)); OUT = H + '/../../src/audio/cues'
LEN = 2.6; N = int(LEN * SR); T = lambda d: np.arange(int(d * SR)) / SR

def band(x, lo=0, hi=SR / 2, slope=24):
    """an FFT filter with soft edges: `slope` dB an octave outside lo..hi"""
    F = np.fft.rfftfreq(len(x), 1 / SR); g = np.ones_like(F)
    if lo: g *= np.where(F < lo, 10 ** (-slope / 20 * np.log2(lo / np.maximum(F, 1))), 1)
    if hi < SR / 2: g *= np.where(F > hi, 10 ** (-slope / 20 * np.log2(np.maximum(F, 1) / hi)), 1)
    return np.fft.irfft(np.fft.rfft(x) * g, len(x))
def put(buf, x, at, gain=1.):
    i = int(at * SR); n = min(len(x), len(buf) - i); buf[i:i + n] += x[:n] * gain
def env(d, a, tau): t = T(d); return np.minimum(1, t / a) * np.exp(-t / tau)
def slab(d, base, n, spread, dec, bright, seed):
    """a struck plate of steel: many inharmonic modes, the high ones gone first"""
    r = np.random.default_rng(seed); t = T(d); x = np.zeros(len(t)); k = np.sort(r.uniform(1, spread, n)); k[0] = 1
    for q in k:
        f = base * q
        if f > 15000: continue
        x += r.uniform(.4, 1) * np.sin(2 * np.pi * f * t + r.uniform(0, 6)) * np.exp(-t / (dec / q ** .55 * r.uniform(.7, 1.3))) * q ** (bright - 1)
    return x / np.sqrt(n)
def room(x, rt=1.25, tone=2600, pre=.012):
    """a big concrete room: dense noise that dies away, darker as it goes"""
    L = int(rt * 1.6 * SR); t = np.arange(L) / SR; ir = R.normal(0, 1, L) * np.exp(-6.9 * t / rt)
    lo = band(ir, 0, tone * .35, 12) * np.exp(-6.9 * t / (rt * 1.25)); hi = band(ir, tone * .35, tone, 12) * np.exp(-6.9 * t / (rt * .55)); ir = lo + hi * .6
    ir[: int(pre * SR)] = 0; ir /= np.sqrt((ir ** 2).sum()); y = np.fft.irfft(np.fft.rfft(x, len(x) + L) * np.fft.rfft(ir, len(x) + L), len(x) + L)
    return y[: len(x)]

dry = np.zeros(N)
# 1. the swing: air pushed ahead of a heavy door, and its hinge groaning low
sw = band(R.normal(0, 1, int(.32 * SR)), 120, 900) * np.linspace(0, 1, int(.32 * SR)) ** 2.2; put(dry, sw, 0, .18)
hinge = np.sin(2 * np.pi * np.cumsum(np.linspace(62, 48, int(.3 * SR))) / SR) * np.linspace(0, 1, int(.3 * SR)) ** 3 * (1 + .4 * R.normal(0, 1, int(.3 * SR)))
put(dry, band(hinge, 40, 700), .02, .08)
S = .32  # the slam
# 2. the slam: a crack of metal on metal, the slab ringing, the frame and floor taking the weight
crack = band(R.normal(0, 1, int(.04 * SR)), 900, 7000) * env(.04, .0003, .006); put(dry, crack, S, .55)
put(dry, slab(1.6, 88, 34, 18, .55, .2, 3), S, 1.1)
put(dry, slab(.9, 233, 22, 12, .2, .45, 5), S + .002, .45)
w = T(.9); body = np.sin(2 * np.pi * np.cumsum(58 + 64 * np.exp(-w / .03)) / SR) * env(.9, .002, .22); put(dry, body, S, 1.5)
thud = band(R.normal(0, 1, int(.3 * SR)), 30, 260) * env(.3, .001, .07); put(dry, thud, S, 1.4)
rattle = band(R.normal(0, 1, int(.25 * SR)), 2000, 6000) * env(.25, .002, .05) * (1 + np.sign(np.sin(2 * np.pi * 37 * T(.25)))) / 2; put(dry, rattle, S + .03, .18)
# 3. two bolts driven home: a hard steel clack each, the second heavier
for at, g, b in ((S + .2, .75, 1300), (S + .31, 1., 1050)):
    put(dry, band(R.normal(0, 1, int(.02 * SR)), 1500, 9000) * env(.02, .0002, .003), at, g * .9)
    put(dry, slab(.25, b, 16, 6, .045, .8, int(b)), at, g * .8)
    put(dry, np.sin(2 * np.pi * np.cumsum(140 + 300 * np.exp(-T(.12) / .008)) / SR) * env(.12, .0005, .03), at, g * .7)
# 4. the radio: a squelch opens on a narrow, crushed band of static, then cuts off hard with a tail click
Q = S + .5; d = .5; t = T(d); hiss = R.normal(0, 1, len(t))
step = 5; hiss = np.repeat(hiss[::step], step)[: len(t)]; hiss = np.round(hiss * 6) / 6  # crushed: low sample rate, few steps
hiss = band(hiss, 380, 3200, 30); chop = .6 + .4 * (np.sin(2 * np.pi * 23 * t + 3 * np.sin(2 * np.pi * 4 * t)) > -.2); crackle = (R.random(len(t)) < .0025) * R.normal(0, 4, len(t))
sq = (hiss * chop + band(crackle, 600, 5000)) * np.minimum(1, t / .004) * np.where(t < d - .03, 1, np.maximum(0, (d - t) / .03)) * (1 - .25 * t / d)
open_ = band(R.normal(0, 1, int(.03 * SR)), 1500, 8000) * env(.03, .0002, .006); put(dry, open_, Q, .6); put(dry, sq, Q, .32)
put(dry, band(R.normal(0, 1, int(.015 * SR)), 2500, 9000) * env(.015, .0002, .003), Q + d, .5)
hum = np.sign(np.sin(2 * np.pi * 120 * t)) * .5 + np.sin(2 * np.pi * 60 * t); put(dry, band(hum, 150, 1800) * np.where(t < d - .03, 1, 0) * np.minimum(1, t / .01), Q, .035)

wet = room(dry, 1.25)
mix = dry + wet * .55
mix /= np.abs(mix).max(); mix = np.tanh(mix * 1.6) / np.tanh(1.6)  # a little console-speaker bite
mix = band(mix, 35)
mix[-int(.4 * SR):] *= np.linspace(1, 0, int(.4 * SR)) ** 2
mix *= .89 / np.abs(mix).max()
st = np.stack([mix, np.roll(mix, 9) * .97 + band(wet, 0, 4000)[: N] * .03])  # a hair of width from the room
st *= .5 / np.abs(st).max()
p = '/tmp/lobby.wav'
with wave.open(p, 'wb') as o: o.setnchannels(2); o.setsampwidth(2); o.setframerate(SR); o.writeframes((st.T * 32767).astype('<i2').tobytes())
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', p, '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', OUT + '/lobby.m4a'], check=True)
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', p, '-c:a', 'libopus', '-b:a', '96k', OUT + '/lobby.ogg'], check=True)
rms = lambda a, b: round(20 * np.log10(np.sqrt((mix[int(a * SR):int(b * SR)] ** 2).mean()) + 1e-9), 1)
F = lambda a, b: (lambda X: int((np.fft.rfftfreq(len(X) * 2 - 2, 1 / SR) * X).sum() / X.sum()))(np.abs(np.fft.rfft(mix[int(a * SR):int(b * SR)])))
print('centroid Hz: swing', F(0, .3), 'slam', F(.32, .52), 'bolts', F(.52, .8), 'radio', F(.82, 1.3), 'tail', F(1.35, 2))
print('lobby', LEN, 's, peak', round(float(np.abs(st).max()), 2), 'rms by 0.25 s:', [rms(i / 4, i / 4 + .25) for i in range(int(LEN * 4))])
