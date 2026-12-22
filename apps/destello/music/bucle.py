#!/usr/bin/env python3
"""
A piece of a song, made to go round without a seam, and the list of its notes
and beats so that the tree can light up with it.

    python3 bucle.py <song> <first bar, in seconds> <bars> <tempo> <out.m4a> <out.json>

It cuts on the first beat of a bar, lines both ends up by their drums, and melts
the last half beat into the one that comes before the start. The file carries a
little more at each side, so that however a phone decodes it the turn is exact.
"""
import json
import subprocess
import sys

import numpy as np
import scipy.signal as sg

SR = 44100
SPARE = 0.5


def read(path):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-ac", "2", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, 2).astype(np.float64)


def lag(x, a, b, reach=0.03):
    """How many samples later the drums are at b, if a is where they should be."""
    n, w = int(1.2 * SR), int(reach * SR)
    m = x.mean(1)
    lo = sg.butter(3, 120 / (SR / 2))
    s = sg.filtfilt(*lo, m[min(a, b) - 2 * SR : max(a, b) + 3 * SR])
    off = min(a, b) - 2 * SR
    p, q = s[a - off : a - off + n], s[b - off - w : b - off + n + w]
    return int(np.argmax(sg.correlate(q, p, "valid"))) - w


def score(y, beat, bars):
    """The notes that stand out, how high they are, and the beats."""
    m = np.tile(y.mean(1), 2)  # twice round, so that the turn is measured too
    n, hop = len(y), 256
    size = 2 ** int(np.ceil(np.log2(len(m))))
    M = np.fft.rfft(m, size)
    f = np.arange(len(M)) * SR / size
    tones = np.arange(57, 92)
    rows = []
    for t in tones:
        c = 440 * 2 ** ((t - 69) / 12)
        g = np.exp(-0.5 * ((f - c) / (c / 34)) ** 2)
        rows.append(np.abs(np.fft.ifft(np.concatenate([M * g * 2, np.zeros(size - len(M))]))[: len(m)])[::hop])
    E = np.array(rows)
    E /= E.max()
    rise = np.maximum(E[:, 6:] - E[:, :-6], 0)
    lap = n / SR
    found = []
    for i, t in enumerate(tones):
        peaks, how = sg.find_peaks(rise[i], height=0.07, distance=int(0.16 * SR / hop))
        found += [((p + 3) * hop / SR, int(t), float(h)) for p, h in zip(peaks, how["peak_heights"])]
    found = sorted((t % lap, tone, h) for t, tone, h in found if lap * 0.5 <= t < lap * 1.5)
    notes = []
    for t, tone, h in sorted(found, key=lambda x: -x[2]):
        # An octave of one that is already there is the same note.
        if any(abs(t - u) < 0.07 and (tone - v) % 12 == 0 for u, v, _ in notes):
            continue
        # Few enough to follow with the eye: two at a time, and three in half a second.
        if sum(abs(t - u) < 0.12 for u, _, _ in notes) > 1 or sum(abs(t - u) < 0.28 for u, _, _ in notes) > 2:
            continue
        notes.append((t, tone, h))
    top = np.quantile([h for *_, h in notes], 0.9)
    # From the lowest to the highest they go over the whole tree, as many at each height.
    order = sorted({tone for _, tone, _ in notes})
    below = {tone: sum(v < tone for _, v, _ in notes) + sum(v == tone for _, v, _ in notes) / 2 for tone in order}
    place = lambda tone: 0.06 + 0.86 * (0.6 * below[tone] / len(notes) + 0.4 * (tone - order[0]) / (order[-1] - order[0]))
    notes = [[round(t, 3), round(place(tone), 3), round(min(1, 0.35 + 0.65 * h / top), 2)] for t, tone, h in sorted(notes)]
    low = np.abs(sg.filtfilt(*sg.butter(3, 130 / (SR / 2)), y.mean(1)))
    snare = np.abs(sg.filtfilt(*sg.butter(3, [1800 / (SR / 2), 8000 / (SR / 2)], "band"), y.mean(1)))
    beats = []
    for i in range(bars * 4):
        a = int(i * beat * SR)
        beats.append([round(i * beat, 3), low[a : a + 5000].max(), snare[a : a + 5000].max()])
    kl, ks = max(b[1] for b in beats), max(b[2] for b in beats)
    return notes, [[t, round(min(1, 0.25 + 0.6 * l / kl + 0.3 * s / ks), 2)] for t, l, s in beats]


def main():
    song, at, bars, tempo, out, notes_out = sys.argv[1], float(sys.argv[2]), int(sys.argv[3]), float(sys.argv[4]), sys.argv[5], sys.argv[6]
    x = read(song)
    beat = 60 / tempo
    a = int(round(at * SR))
    b = a + int(round(bars * 4 * beat * SR))
    b += lag(x, a, b)
    n = b - a
    y = x[a:b].copy()
    # The last half beat turns, little by little, into what leads to the first bar.
    k = int(beat / 2 * SR)
    ease = np.linspace(0, np.pi / 2, k)[:, None]
    p, q = x[b - k : b], x[a - k : a]
    # What both have in common would swell where they meet.
    alike = np.clip((p * q).sum() / np.sqrt((p * p).sum() * (q * q).sum()), 0, 1)
    y[-k:] = (p * np.cos(ease) + q * np.sin(ease)) / np.sqrt(1 + alike * np.sin(2 * ease))
    spare = int(SPARE * SR)
    whole = np.concatenate([y[-spare:], y, y[:spare]])
    peak = np.abs(whole).max()
    whole *= min(1.0, 0.84 / peak)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "-", "-c:a", "aac_at" if sys.platform == "darwin" else "aac", "-b:a", "128k", "-movflags", "+faststart", "-map_metadata", "-1", out], input=whole.astype(np.float32).tobytes(), check=True)
    notes, beats = score(y, n / SR / (bars * 4), bars)
    json.dump({"dur": round(n / SR, 6), "from": SPARE, "notes": notes, "beats": beats}, open(notes_out, "w"), separators=(",", ":"))
    print(f"{n / SR:.4f} s, {len(notes)} notes, {len(beats)} beats, ends {(b / SR) // 60:.0f}:{(b / SR) % 60:05.2f}")


main()
