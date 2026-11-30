"""Turn a recorded drone into a seamless, pitch-steady loop.

Usage: python3 makeloop.py in.wav out.wav TARGET_HZ START_S END_S
(the bass: 73.416 2 22; the choir: 164.814 1.5 27.5). Then: afconvert -f m4af -d aac out.wav out.m4a
"""
import sys, wave, numpy as np
src, out = sys.argv[1], sys.argv[2]
TARGET_ARG, START, END = float(sys.argv[3]), float(sys.argv[4]), float(sys.argv[5])
w = wave.open(src); sr = w.getframerate(); n = w.getnframes()
x = np.frombuffer(w.readframes(n), dtype=np.int16).reshape(-1, 2).astype(float) / 32768
m = x.mean(1)
TARGET = TARGET_ARG
LO, HI = TARGET * 0.94, TARGET * 1.05

# 1. Pitch track every 0.1 s (2 s windows, harmonics 1-4 band centroid), smoothed over ~1 s.
N = 1 << 18; fr = np.fft.rfftfreq(N, 1 / sr); hop = 0.1
times = np.arange(START - 0.5, END + 1.0, hop); f0 = []
for t in times:
    a = int((t - 1.0) * sr); seg = m[a:a + 2 * sr]
    S = np.abs(np.fft.rfft(seg * np.hanning(len(seg)), N))
    ests = []
    for h in (1, 2, 3, 4):
        lo, hi = np.searchsorted(fr, h * LO), np.searchsorted(fr, h * HI)
        band = S[lo:hi] ** 2; ests.append((fr[lo:hi] * band).sum() / band.sum() / h)
    f0.append(np.median(ests))
f0 = np.convolve(np.array(f0), np.ones(9) / 9, mode="same")

# 2. Varispeed: read faster where the choir sags, slower where it rises, so the pitch holds at TARGET.
pos = [START * sr]
while pos[-1] < END * sr - 2:
    t = pos[-1] / sr
    pos.append(pos[-1] + TARGET / np.interp(t, times, f0))
pos = np.array(pos); i0 = np.floor(pos).astype(int); fr_ = (pos - i0)[:, None]
# cubic (Catmull-Rom) interpolation
p0, p1, p2, p3 = x[i0 - 1], x[i0], x[i0 + 1], x[i0 + 2]
z = p1 + 0.5 * fr_ * (p2 - p0 + fr_ * (2 * p0 - 5 * p1 + 4 * p2 - p3 + fr_ * (3 * (p1 - p2) + p3 - p0)))

# 2b. Even out the slow swells of loudness (about 3 dB) so the drone holds level, without touching its texture.
win = sr  # 1 s
pw = np.convolve((z ** 2).mean(1), np.hanning(win) / np.hanning(win).sum(), mode="same")
env = np.sqrt(pw); gain = np.clip(np.sqrt(np.mean(pw[win:-win])) / np.maximum(env, 1e-6), 10 ** (-4 / 20), 10 ** (4 / 20))
z = z * gain[:, None]
z = z[win // 2: len(z) - win // 2]

# 3. Loop body with a 2 s equal-power crossfade from the end back into the start.
X = 2 * sr; M = len(z); L = M - X
body = z[X:M].copy()
k = np.arange(X) / X
fade_out = np.cos(k * np.pi / 2)[:, None]; fade_in = np.sin(k * np.pi / 2)[:, None]
body[L - X:] = z[M - X:M] * fade_out + z[0:X] * fade_in
# 4. A quarter second of the start appended, so the loop can sit inside the file away from its edges.
T = sr // 4
data = np.concatenate([body, body[:T]])
data *= 10 ** (-1 / 20) / np.abs(data).max()
pcm = (np.clip(data, -1, 1) * 32767).astype(np.int16)
o = wave.open(out, "wb"); o.setnchannels(2); o.setsampwidth(2); o.setframerate(sr); o.writeframes(pcm.tobytes()); o.close()
print("sr", sr, "loop length samples", L, "seconds", L / sr, "tail", T)
# check: pitch drift after correction and loudness swing across the loop (played twice)
y = np.concatenate([body, body]).mean(1)
for t in np.arange(1, 2 * L / sr - 2, 2.0):
    seg = y[int(t * sr):int((t + 2) * sr)]; S = np.abs(np.fft.rfft(seg * np.hanning(len(seg)), N))
    ests = []
    for h in (1, 2, 3, 4):
        lo, hi = np.searchsorted(fr, h * LO), np.searchsorted(fr, h * HI)
        band = S[lo:hi] ** 2; ests.append((fr[lo:hi] * band).sum() / band.sum() / h)
    print(f"{t:5.1f}s {1200*np.log2(np.median(ests)/TARGET):+5.1f} c", end=" |")
print()
h = sr // 20; r = np.array([np.sqrt(np.mean(y[i:i + h] ** 2)) for i in range(0, len(y) - h, h)])
db = 20 * np.log10(r); print("loudness p1..p99 dB", np.percentile(db, 1).round(1), np.percentile(db, 99).round(1), "min/max", db.min().round(1), db.max().round(1))
w2 = int((L - 0.1 * sr)); seam = y[w2:w2 + int(0.2 * sr)]; print("max sample step at seam", np.abs(np.diff(y[L - 5:L + 5])).max().round(4), "typical step", np.abs(np.diff(y)).mean().round(4))
