# La petite musique de l'intro : piano feutré, nappe de cordes et une note de cristal quand le titre s'illumine.
# Tout est calculé ici, note par note : aucune musique existante, aucun échantillon.
# python3 tools/intro/musique.py sortie.wav
# ffmpeg -i sortie.wav -c:a libmp3lame -b:a 128k www/img/intro.mp3
import sys, wave
import numpy as np
SR, DUR = 44100, 10.5
N = int(SR * DUR); rng = np.random.default_rng(7); dry = np.zeros((N, 2)); wet = np.zeros((N, 2))
hz = lambda m: 440 * 2 ** ((m - 69) / 12)

def put(x, at, vol, pan=0.0, send=0.5):
    i = int(at * SR); x = x[:N - i]; lr = np.array([np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)])
    y = x[:, None] * lr * vol; dry[i:i + len(x)] += y; wet[i:i + len(x)] += y * send

def piano(m, at, vel=0.6, pan=0.0):
    f = hz(m); t = np.arange(int(SR * 4.5)) / SR; x = np.zeros_like(t); base = 2.6 * (220 / f) ** 0.45
    for k in range(1, 13):  # partiels légèrement étirés, l'aigu s'éteint plus vite ; marteau doux
        fk = k * f * np.sqrt(1 + 0.0004 * k * k)
        if fk > 9000: break
        a = np.exp(-k * (0.95 - 0.35 * vel)) * (1 + 0.25 * np.cos(k * 2.1))
        for d in (-0.35, 0.35): x += a * np.sin(2 * np.pi * (fk + d * 0.4) * t + k) * np.exp(-t / (base / (1 + 0.33 * k)))
    x *= 1 - np.exp(-t / 0.006); x *= np.clip((4.5 - t) / 0.6, 0, 1)
    thump = np.convolve(rng.standard_normal(2200), np.ones(60) / 60, 'same') * np.exp(-np.arange(2200) / 400); x[:2200] += 0.12 * vel * thump
    put(x, at, vel * 0.30, pan)

def pad(notes, at, dur, vol):
    n = int(SR * (dur + 1.6)); t = np.arange(n) / SR; env = np.sin(np.pi / 2 * np.clip(t / 1.1, 0, 1)) ** 2 * np.cos(np.pi / 2 * np.clip((t - dur) / 1.6, 0, 1)) ** 2
    for m in notes:
        for d, p in ((-5, -0.7), (0, 0), (6, 0.7)):
            f = hz(m) * 2 ** (d / 1200); vib = 0.0025 * f / 5.1 * np.sin(2 * np.pi * 5.1 * t + d) * np.clip(t - 0.6, 0, 1); ph = 2 * np.pi * f * t + 2 * np.pi * vib
            put(sum(np.sin(k * ph + k * d) / k ** 1.9 for k in range(1, 9)) * env, at, vol, p, 0.8)

def crystal(m, at, vol):
    t = np.arange(int(SR * 4)) / SR; f = hz(m)
    put(sum(a * np.sin(2 * np.pi * f * r * t) * np.exp(-t / d) for r, a, d in ((1, 1, 1.5), (2.32, .3, .7), (4.25, .12, .3))) * (1 - np.exp(-t / 0.002)), at, vol, 0.25, 1.2)

# si mineur 9, sol majeur 7, la suspendu, puis ré majeur ouvert quand la vague de vin arrive (vers 6,3 s)
B = 0.35
for at, bass, arp, chord in ((0.15, 35, [59, 62, 66, 69, 73, 69], [47, 54, 62]), (2.25, 31, [59, 62, 66, 71, 74, 71], [43, 55, 62]), (4.35, 33, [57, 62, 64, 69, 71, 73], [45, 57, 64])):
    piano(bass, at, 0.62, -0.2); piano(bass + 12, at, 0.42, -0.15); pad(chord, max(0, at - 0.1), 2.0, 0.016)
    for i, m in enumerate(arp): piano(m, at + i * B + rng.uniform(-.008, .008), 0.40 + 0.07 * (i % 3 == 0) + 0.02 * i, -0.3 + i * 0.12)
for m, at, v in ((78, 1.20, .5), (76, 2.25, .46), (74, 3.65, .5), (76, 4.70, .5), (81, 5.75, .46)): piano(m, at, v, 0.3)
for i, m in enumerate((26, 38, 57, 62, 66, 69, 76, 78)): piano(m, 6.42 + i * 0.045, 0.6 - i * 0.02, -0.4 + i * 0.1)
pad([38, 50, 57, 66], 6.2, 1.7, 0.017); crystal(90, 1.35, 0.022); crystal(86, 6.75, 0.04); crystal(93, 7.1, 0.022)

n = int(SR * 2.6); t = np.arange(n) / SR; M = 2 ** int(np.ceil(np.log2(N + n)))  # petite cave voûtée
out = dry.copy()
for c in range(2):
    ir = rng.standard_normal(n) * np.exp(-t / 0.55) * np.clip(t / 0.012, 0, 1); F = np.fft.rfft(ir, M); fr = np.fft.rfftfreq(M, 1 / SR); F *= 1 / (1 + (fr / 2600) ** 2) * (fr / (fr + 180))
    r = np.fft.irfft(np.fft.rfft(wet[:, c], M) * F, M)[:N]; out[:, c] += r * 0.030
tt = np.arange(N) / SR; out *= (np.clip(tt / 0.05, 0, 1) * np.cos(np.pi / 2 * np.clip((tt - 8.3) / 2.1, 0, 1)) ** 2)[:, None]
out *= 0.5 / np.abs(out).max()  # -6 dB : une petite musique, pas un générique
with wave.open(sys.argv[1], 'wb') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((out * 32767).astype('<i2').tobytes())
for i in range(0, 10): print(i, round(20 * np.log10(np.sqrt((out[i * SR:(i + 1) * SR] ** 2).mean()) + 1e-9), 1), end=' | ')
print('sec/total', np.sqrt((dry ** 2).mean()) / np.abs(dry).max())
