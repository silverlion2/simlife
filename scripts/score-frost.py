"""Render the four original, loopable scores shipped with Ember Oath.

Only needed to regenerate the masters. Requires NumPy, SciPy and FFmpeg
with libmp3lame. No soundfont, sample library or external recording is used.
"""

import math
import subprocess
import sys
from functools import lru_cache
from pathlib import Path

import numpy as np
from scipy import signal

OUT = Path(__file__).resolve().parents[1] / "assets" / "frost"
SR = 44100
TAU = math.tau


def filt(values, cutoff, kind="lowpass"):
    return signal.sosfilt(
        signal.butter(2, cutoff, btype=kind, fs=SR, output="sos"), values
    )


def sine(frequency, t):
    return np.sin(TAU * frequency * t)


@lru_cache(maxsize=120)
def voice(instrument, key, ms):
    """A note with detuned partials, finger noise or bow attack."""
    seed = sum((i + 1) * ord(c) for i, c in enumerate(instrument)) + key * 577
    random = np.random.default_rng(seed)
    length = ms / 1000
    t = np.arange(round(length * SR), dtype=np.float64) / SR
    f = 440 * 2 ** ((key - 69) / 12)
    noise = random.standard_normal(len(t))
    a = np.zeros(len(t))
    if instrument in ("lute", "dulcimer", "bell"):
        bell = instrument == "bell"
        metal = instrument == "dulcimer"
        partials = [1, 2.008, 2.727, 3.858, 5.431, 7.04, 8.91] if bell else range(1, 16)
        place = 0.133 if metal else 0.205
        decay = 1.04 if bell else 1.58 if metal else 2.38
        for j, ratio in enumerate(partials, 1):
            if f * ratio > 15700:
                break
            gain = (
                [1, 0.41, 0.29, 0.16, 0.15, 0.12, 0.06][j - 1]
                if bell
                else (math.sin(math.pi * j * place) / (j ** (0.96 if metal else 1.26)))
            )
            wave = f * ratio * (1 + 0.000041 * j**2)
            sound = sine(wave, t) + 0.49 * sine(
                wave * (1.00236 if metal else 1.0009), t
            )
            a += gain * sound * np.exp(-t * decay * (0.7 + 0.32 * j))
        if not bell:
            a += filt(noise, 4000) * 0.175 * np.exp(-t * 70)
        attack, release = 0.0023, 0.21
    elif instrument in ("drum", "rim", "brush"):
        if instrument == "drum":
            a = np.sin(TAU * (f * t + 2.96 * (1 - np.exp(-32 * t)))) * np.exp(-5.4 * t)
            a += 0.46 * sine(f * 1.49, t) * np.exp(-7.8 * t)
            a += 0.27 * sine(f * 2.08, t) * np.exp(-11 * t)
            a += 0.92 * filt(noise, [130, 1380], "bandpass") * np.exp(-23 * t)
        elif instrument == "rim":
            a = (sine(f, t) + 0.5 * sine(f * 1.437, t)) * np.exp(-16 * t)
            a += filt(noise, [760, 4700], "bandpass") * np.exp(-17 * t)
        else:
            a = filt(noise, [4200, 12700], "bandpass") * np.exp(-22 * t)
        attack, release = 0.0017, 0.045
    else:
        profiles = {
            "flute": ([1, 0.31, 0.126, 0.059, 0.021, 0.02], 0.065, 0.195, 1),
            "bow": (
                [
                    1,
                    0.66,
                    0.59,
                    0.245,
                    0.223,
                    0.154,
                    0.131,
                    0.099,
                    0.061,
                    0.042,
                    0.054,
                    0.031,
                ],
                0.185,
                0.37,
                3,
            ),
            "horn": ([0.94, 0.823, 0.48, 0.254, 0.141, 0.082, 0.035], 0.131, 0.26, 2),
            "choir": (
                [1, 0.58, 0.22, 0.11, 0.14, 0.217, 0.071, 0.058, 0.048, 0.031],
                0.532,
                0.64,
                3,
            ),
            "pulse": (
                [1, 0.71, 0.54, 0.23, 0.26, 0.19, 0.117, 0.12, 0.14, 0.04],
                0.016,
                0.12,
                2,
            ),
        }
        weights, attack, release, voices = profiles[instrument]
        for _ in range(voices):
            freq = f * (1 + random.uniform(-0.0038, 0.0038))
            wobble = (
                sine(random.uniform(4.1, 5.4), t) * 0.000116 * np.minimum(t * 3.1, 1.0)
            )
            wobble += sine(random.uniform(0.5, 1.53), t) * 0.00023
            clock = (
                t + wobble - 0.0043 * np.exp(-t * 14)
                if instrument == "flute"
                else t + wobble
            )
            for j, amp in enumerate(weights, 1):
                phase = random.uniform(0, TAU)
                a += np.sin(TAU * j * freq * clock + phase) * amp / math.sqrt(voices)
        if instrument == "flute":
            a += filt(noise, [f * 0.69, f * 3.6], "bandpass") * (
                0.129 + 0.39 * np.exp(-t * 19)
            )
        else:
            a += 0.068 * filt(noise, [f * 0.93, min(5500, f * 11)], "bandpass")
        if instrument == "pulse":
            a *= np.exp(-2.66 * t)
        a *= 0.94 + 0.043 * sine(1.9, t) + 0.034 * sine(4.91, t)
    env = np.minimum(1.0, t / attack) * np.minimum(1.0, (length - t) / release)
    a *= env * (0.52 + 0.48 * env)
    return (a / (np.max(np.abs(a)) + 0.00001)).astype("f")


class Score:
    def __init__(self, name, title, bpm, beats, bars):
        self.name, self.title = name, title
        self.random = np.random.default_rng(1221 + bpm)
        self.pulse = 60 / bpm
        self.bar = self.pulse * beats
        self.size = round(self.bar * bars * SR)
        self.stereo = np.zeros((self.size, 2), dtype="f")

    def put(self, at, data, pan, level):
        start = round(at * SR) % self.size
        n = min(len(data), self.size - start)
        gains = (math.sqrt(0.5 - 0.5 * pan), math.sqrt(0.5 + 0.5 * pan))
        for channel, gain in enumerate(gains):
            self.stereo[start : start + n, channel] += data[:n] * level * gain
            if n < len(data):
                self.stereo[: len(data) - n, channel] += data[n:] * level * gain

    def play(self, bar, beat, part, key, length, level, pan=0):
        at = self.bar * bar + self.pulse * beat + self.random.uniform(-0.008, 0.008)
        tone = voice(part, key, round(self.pulse * length * 1000))
        self.put(at, tone, pan, level * self.random.uniform(0.91, 1.05))

    def finish(self, room):
        # Circular reflections let resonance from the last bar ring into bar 1.
        t = np.arange(round(SR * 3.4)) / SR
        dry = self.stereo.copy()
        for ch in (0, 1):
            tail = self.random.normal(size=len(t))
            tail *= (1 - np.exp(-t * 19)) * np.exp(-t * 2.37)
            tail = filt(tail, [132, 4450], "bandpass")
            tail *= room / math.sqrt(np.sum(tail * tail))
            wet = signal.fftconvolve(tail, dry[:, ch] * 0.72 + dry[:, 1 - ch] * 0.39)
            self.stereo[:, ch] += wet[: self.size]
            self.stereo[: len(wet) - self.size, ch] += wet[self.size :]
            for k, gain in ((0.079, 0.128), (0.141, 0.09), (0.227, 0.069)):
                self.stereo[:, ch] += np.roll(dry[:, 1 - ch], round(SR * k)) * gain
        a = self.stereo
        a = 0.904 * np.tanh(a * (0.135 / np.mean(a * a) ** 0.5))
        print(
            self.title,
            round(self.size / SR, 2),
            "s",
            round(np.max(abs(a)), 3),
            "peak",
            flush=True,
        )
        subprocess.run(
            [
                "ffmpeg",
                "-hide_banner",
                "-loglevel",
                "error",
                "-y",
                "-f",
                "f32le",
                "-ar",
                str(SR),
                "-ac",
                "2",
                "-i",
                "-",
                "-c:a",
                "libmp3lame",
                "-q:a",
                "4",
                "-metadata",
                "title=" + self.title,
                "-metadata",
                "album=烬誓 · 霜港",
                "-metadata",
                "artist=Ember Oath",
                str(OUT / (self.name + ".mp3")),
            ],
            input=a.astype("<f4").tobytes(),
            check=True,
        )
        voice.cache_clear()


# The harbour tune is a five-note arch over changing D minor harmony.
# The same descending fourth returns in the travelling party's second strain.
def harbor():
    song = Score("harbor", "霜港长明", 80, 4, 24)
    line = [
        [(0, 69, 1.35), (1.5, 72, 0.49), (2, 74, 2.1)],
        [(0, 76, 0.78), (0.84, 74, 0.46), (1.5, 72, 0.81), (2.5, 69, 1.3)],
        [(0, 67, 1.4), (1.5, 69, 0.46), (2, 72, 1.72)],
        [(0, 69, 2.51), (3, 64, 0.79)],
        [(0, 65, 1.04), (1, 67, 0.5), (1.5, 69, 1.84), (3.5, 72, 0.47)],
        [(0, 70, 1.9), (2, 69, 0.73), (3, 65, 1.1)],
        [(0, 67, 1.44), (1.5, 64, 0.47), (2, 65, 0.93), (3, 64, 0.88)],
        [(0, 62, 3.07)],
    ]
    for b in range(24):
        n = b % 8
        chord = [
            (38, 45, 53, 60),
            (36, 43, 52, 55),
            (33, 40, 48, 55),
            (38, 45, 53, 57),
            (41, 48, 53, 57),
            (34, 41, 50, 53),
            (36, 43, 52, 55),
            (38, 45, 50, 53),
        ][n]
        for k, note in enumerate(chord):
            song.play(
                b,
                0,
                "bow" if k < 2 else "choir",
                note,
                4.54,
                [0.31, 0.145, 0.113, 0.084][k],
                [-0.12, 0.22, -0.51, 0.63][k],
            )
        for j, k in enumerate((0, 2, 1, 3, 2, 1, 3, 2)):
            song.play(
                b,
                j * 0.5,
                "lute",
                chord[k] + (12 if k < 2 else 0),
                2.37,
                0.31 if j in (0, 4) else 0.17,
                -0.38,
            )
        if n in (0, 4) or b > 7:
            song.play(b, 2.53, "dulcimer", chord[2] + 12, 2.34, 0.124, 0.59)
        if b not in (6, 7, 22, 23):
            for beat, key, length in line[n]:
                if b < 6:
                    song.play(b, beat, "dulcimer", key, 2.73, 0.239, 0.28)
                else:
                    song.play(
                        b,
                        beat,
                        "flute" if b < 16 else "bow",
                        key - (12 if b >= 16 else 0),
                        length + 0.094,
                        0.217,
                        0.17,
                    )
                    if b >= 16:
                        song.play(b, beat, "lute", key, 1.89, 0.132, 0.41)
        if n in (0, 7):
            song.play(b, 0, "bell", chord[0] + 24, 4.52, 0.108, -0.52)
    song.finish(0.32)


def coast():
    song = Score("expedition", "星帆与桨", 146, 6, 24)
    walk = [
        (62, 69, 72, 69, 67),
        (65, 69, 72, 74, 72),
        (60, 67, 69, 67, 64),
        (62, 65, 69, 65, 64),
        (58, 65, 67, 69, 70),
        (65, 69, 72, 69, 65),
        (64, 67, 69, 67, 64),
        (62, 69, 65, 64, 62),
    ]
    for b in range(24):
        n = b % 8
        root = [38, 41, 36, 38, 34, 41, 36, 38][n]
        song.play(b, 0, "bow", root, 6.5, 0.299, -0.116)
        song.play(b, 2.78, "bow", root + 7, 3.51, 0.116, 0.561)
        for j in (0, 3):
            song.play(b, j, "drum", 40 if j else 34, 2.29, 0.281 if j else 0.39, 0.07)
            song.play(b, j + 2, "rim", 55, 1.25, 0.138, 0.333)
            song.play(b, j, "lute", root + 12, 2.77, 0.331, -0.34)
            song.play(b, j + 0.99, "lute", root + 19, 2.19, 0.216, -0.43)
            if b > 6:
                song.play(b, j + 1.54, "brush", 60, 0.77, 0.068, 0.418)
        for j, nt in enumerate(walk[n]):
            offset = [0, 1, 2, 3, 5][j]
            song.play(b, offset, "dulcimer", nt, 3.51, 0.191, 0.34)
            if 6 <= b < 22:
                song.play(
                    b,
                    offset,
                    "flute",
                    nt + (12 if 13 <= b <= 17 else 0),
                    2 if j == 3 else 1.03,
                    0.16,
                    -0.14,
                )
    song.finish(0.216)


def duel(dragon):
    meter = 6 if dragon else 4
    song = Score(
        "storm" if dragon else "ruins",
        "覆潮" if dragon else "穿越永夜",
        128 if dragon else 108,
        meter,
        24,
    )
    bass = (
        [31, 31, 27, 29, 31, 34, 27, 26] if dragon else [33, 33, 29, 28, 33, 36, 31, 28]
    )
    calls = [
        (12, 19),
        (22, 19),
        (19, 16),
        (17, 14),
        (12, 19),
        (19, 24),
        (19, 16),
        (13, 12),
    ]
    for b in range(24):
        n = b % 8
        root = bass[n]
        minor = n in (0, 1, 4, 7)
        third = 3 if minor else 4
        song.play(b, 0, "bow", root, meter + 0.56, 0.277, -0.132)
        song.play(b, -0.14, "choir", root + 19, meter + 0.96, 0.136, 0.42)
        song.play(b, 0.18, "choir", root + 12 + third, meter + 0.51, 0.136, -0.58)
        for j in range(meter * 2):
            key = root + [12, 12, 19, 12, 12 + third, 12, 19, 12][j % 8]
            if j in (3, 7) and b < 8:
                continue
            song.play(
                b, j * 0.5, "pulse", key, 0.59, 0.257 if j % 2 == 0 else 0.114, -0.31
            )
            if j % 2 == 0 and (b > 5 or dragon):
                song.play(b, j * 0.5 + 0.01, "pulse", key + 12, 0.59, 0.134, 0.53)
        for hit in [0, 1.5, 3, 4, 5.5] if dragon else [0, 1.5, 2, 3.5]:
            gain = 0.491 if hit == 0 else 0.334 if int(hit) == hit else 0.196
            song.play(
                b, hit, "drum", root + 5 if int(hit) != hit else root, 1.88, gain, 0.08
            )
        if b > 6:
            for time in range(meter):
                song.play(b, time + 0.5, "brush", 45, 0.66, 0.047, 0.41)
            song.play(b, meter - 1, "rim", 51, 0.67, 0.115, -0.46)
        if b < 6 or 8 <= b < 14 or b > 15:
            for j, interval in enumerate(calls[n]):
                song.play(
                    b,
                    j * meter / 2,
                    "horn",
                    root + interval,
                    meter / 2 + 0.28,
                    0.217,
                    0.22,
                )
                if b >= 8:
                    song.play(
                        b,
                        j * meter / 2,
                        "bow",
                        root + interval + 12,
                        meter / 2 + 0.18,
                        0.142,
                        -0.29,
                    )
        if b in (0, 8, 15, 20):
            song.play(b, 0, "bell", root + 24, 5.44, 0.136, 0.568)
    song.finish(0.283 if dragon else 0.243)


if __name__ == "__main__":
    tasks = {
        "harbor": harbor,
        "expedition": coast,
        "ruins": lambda: duel(False),
        "storm": lambda: duel(True),
    }
    for name in sys.argv[1:] or tasks:
        tasks[name]()
