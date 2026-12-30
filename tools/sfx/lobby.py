"""The sound of getting into a lobby, in the spirit of the menus of the late-2000s military shooters Matt grew up on, but made here:
a short pull of air, a heavy mechanical latch that seats twice ("ka-chunk"), and one cold electronic ping with a long dark tail and a breath of data under it.
No melody and no beeps in a row. Rendered offline with numpy alone; no samples from anywhere and nothing taken from another game.
Writes src/audio/cues/lobby.m4a and .ogg (needs ffmpeg)."""
import numpy as np, subprocess, wave, os
SR = 44100; R = np.random.default_rng(12); H = os.path.dirname(os.path.abspath(__file__)); OUT = H + '/../../src/audio/cues'
LEN = 2.2; N = int(LEN * SR); T = lambda d: np.arange(int(d * SR)) / SR

def band(x, lo=0, hi=SR / 2, slope=24):
    F = np.fft.rfftfreq(len(x), 1 / SR); g = np.ones_like(F)
    if lo: g *= np.where(F < lo, 10 ** (-slope / 20 * np.log2(lo / np.maximum(F, 1))), 1)
    if hi < SR / 2: g *= np.where(F > hi, 10 ** (-slope / 20 * np.log2(np.maximum(F, 1) / hi)), 1)
    return np.fft.irfft(np.fft.rfft(x) * g, len(x))
def put(buf, x, at, gain=1.):
    i = int(at * SR); n = min(len(x), len(buf) - i); buf[i:i + n] += x[:n] * gain
def env(d, a, tau): t = T(d); return np.minimum(1, t / a) * np.exp(-t / tau)
def modes(d, base, n, spread, dec, bright, seed):
    r = np.random.default_rng(seed); t = T(d); x = np.zeros(len(t)); k = np.sort(r.uniform(1, spread, n)); k[0] = 1
    for q in k:
        f = base * q
        if f < 15000: x += r.uniform(.4, 1) * np.sin(2 * np.pi * f * t + r.uniform(0, 6)) * np.exp(-t / (dec / q ** .5 * r.uniform(.7, 1.3))) * q ** (bright - 1)
    return x / np.sqrt(n)
def verb(x, rt, lo, hi, seed):
    r = np.random.default_rng(seed); L = int(rt * 1.7 * SR); t = np.arange(L) / SR; ir = band(r.normal(0, 1, L), lo, hi, 12) * np.exp(-6.9 * t / rt); ir[: int(.015 * SR)] = 0; ir /= np.sqrt((ir ** 2).sum())
    return np.fft.irfft(np.fft.rfft(x, len(x) + L) * np.fft.rfft(ir, len(x) + L), len(x) + L)[: len(x)]

mech = np.zeros(N); elec = np.zeros(N)
# 1. a pull of air rising into the latch, like a hatch drawn shut by pressure
d = .26; t = T(d); air = band(R.normal(0, 1, len(t)), 300, 2400) * (t / d) ** 2.5; put(mech, air, 0, .22)
A = .26  # the latch
# 2. ka-chunk: a sharp steel click, then the heavy part seating with a low knock, twice, the second lower
for at, g, base, low in ((A, .8, 610, 150), (A + .075, 1., 430, 105)):
    put(mech, band(R.normal(0, 1, int(.012 * SR)), 2500, 11000) * env(.012, .0001, .0018), at, g * .55)
    put(mech, modes(.35, base, 20, 9, .08, .4, int(base)), at + .002, g * .85)
    k = T(.25); put(mech, np.sin(2 * np.pi * np.cumsum(low * .55 + low * 1.8 * np.exp(-k / .01)) / SR) * env(.25, .0006, .06), at, g * 1.1)
    put(mech, band(R.normal(0, 1, int(.09 * SR)), 60, 600) * env(.09, .0005, .02), at, g * .5)
# 3. the electronic answer: one ping, two detuned voices a fifth apart under a closing filter, falling a hair, with a data shimmer
P = A + .13; d = 1.5; t = T(d); f0 = 760 * (1 - .035 * (1 - np.exp(-t / .25)))
ping = sum(w * np.sign(np.sin(2 * np.pi * np.cumsum(f0 * m * (1 + det)) / SR)) for w, m, det in ((1, 1, 0), (.8, 1, .006), (.35, 1.5, -.004), (.25, .5, .002)))
ping = band(ping * env(d, .004, .32), 250, 2800, 18); put(elec, ping, P, .3)
sh = band(R.normal(0, 1, len(t)), 3000, 9000) * env(d, .003, .09) * (np.sin(2 * np.pi * 61 * t) > 0); put(elec, sh, P, .12)
sub = np.sin(2 * np.pi * 59 * t) * env(d, .01, .25); put(elec, sub, P, .25)

def save(name, mech, elec, width=.18):
    mix = mech + verb(mech, .9, 120, 5000, 3) * .35 + elec + verb(elec, 1.6, 400, 6000, 4) * .7
    mix /= np.abs(mix).max(); mix = np.tanh(mix * 1.4) / np.tanh(1.4); mix = band(mix, 35)
    mix[-int(.4 * SR):] *= np.linspace(1, 0, int(.4 * SR)) ** 2
    side = verb(elec, 1.6, 400, 6000, 9) * width; st = np.stack([mix + side, mix - side]); st *= .5 / np.abs(st).max()
    p = f'/tmp/{name}.wav'
    with wave.open(p, 'wb') as o: o.setnchannels(2); o.setsampwidth(2); o.setframerate(SR); o.writeframes((st.T * 32767).astype('<i2').tobytes())
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', p, '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', f'{OUT}/{name}.m4a'], check=True)
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', p, '-c:a', 'libopus', '-b:a', '96k', f'{OUT}/{name}.ogg'], check=True)
    m = st.mean(0); rms = lambda a, b: round(20 * np.log10(np.sqrt((m[int(a * SR):int(b * SR)] ** 2).mean()) + 1e-9), 1)
    print(name, round(len(m) / SR, 2), 's, peak', round(float(np.abs(st).max()), 2), 'rms by 0.2 s:', [rms(i / 5, i / 5 + .2) for i in range(int(len(m) / SR * 5))])
save('lobby', mech, elec)

# Somebody leaving: the same parts run the other way round. The ping comes first and falls away a fourth, the latch lets go once, lighter, and air escapes
LEN = 1.8; N = int(LEN * SR); mech = np.zeros(N); elec = np.zeros(N); d = 1.2; t = T(d); f0 = 700 * (1 - .25 * (1 - np.exp(-t / .18)))
ping = sum(w * np.sign(np.sin(2 * np.pi * np.cumsum(f0 * m * (1 + det)) / SR)) for w, m, det in ((1, 1, 0), (.8, 1, -.007), (.3, .5, .003)))
put(elec, band(ping * env(d, .004, .22), 250, 2400, 18), 0, .3); put(elec, band(R.normal(0, 1, len(t)), 2500, 8000) * env(d, .003, .06) * (np.sin(2 * np.pi * 47 * t) > 0), 0, .1)
U = .2
put(mech, band(R.normal(0, 1, int(.012 * SR)), 2500, 11000) * env(.012, .0001, .0018), U, .4); put(mech, modes(.3, 520, 18, 9, .06, .4, 77), U + .002, .6)
k = T(.2); put(mech, np.sin(2 * np.pi * np.cumsum(70 + 160 * np.exp(-k / .01)) / SR) * env(.2, .0006, .045), U, .7)
d = .35; t = T(d); put(mech, band(R.normal(0, 1, len(t)), 400, 3000) * np.exp(-t / .1) * np.minimum(1, t / .01), U + .03, .2)
save('leave', mech, elec, .12)
