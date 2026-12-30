#!/usr/bin/env python3
"""Measure voice, music, SFX and the final mix, and say what gain hits the house levels.

An AI editor cannot hear. Every level decision is made by measurement, then a person listens.

usage:
  loudness_check.py --voice vo.wav [--music music.wav] [--sfx sfx.wav] [--mix final.mp4]
                    [--music-pct 14] [--sfx-pct 13] [--target-lufs -15] [--peak-max -1]

House levels (see 01-craft/music-and-sfx):
  voice   about -16 LUFS integrated, left untouched once set
  music   14 percent of the voice (about 17 LU below the voice)   --music-pct 14
  sfx     peaks at about 13 percent of the voice peak              --sfx-pct 13
  mix     -14 to -16 LUFS integrated, true peak at or below -1 dBTP
  audio-only ads for Spotify: -16 LUFS (plus or minus 1.5), true peak at or below -2 dBTP

"Percent of the voice" is an amplitude ratio: dB = 20 * log10(percent / 100).
  25 percent = -12.0 dB, 23 = -12.8, 20 = -14.0, 14 = -17.1, 13 = -17.7, 10 = -20.0
"""
import argparse
import math
import re
import subprocess


def measure(path):
    err = subprocess.run(
        ["ffmpeg", "-hide_banner", "-nostats", "-i", path, "-vn", "-af", "ebur128=peak=true", "-f", "null", "-"],
        capture_output=True, text=True).stderr
    tail = err[err.rfind("Summary:"):] if "Summary:" in err else err
    i = re.search(r"I:\s+(-?[\d.]+) LUFS", tail)
    lra = re.search(r"LRA:\s+(-?[\d.]+) LU", tail)
    pk = re.search(r"Peak:\s+(-?[\d.]+|-inf) dBFS", tail)
    return (float(i.group(1)) if i else float("nan"),
            float(lra.group(1)) if lra else float("nan"),
            float(pk.group(1)) if pk and pk.group(1) != "-inf" else float("-inf"))


def pct(db):
    return 100 * 10 ** (db / 20)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--voice")
    ap.add_argument("--music")
    ap.add_argument("--sfx")
    ap.add_argument("--mix")
    ap.add_argument("--music-pct", type=float, default=14.0)
    ap.add_argument("--sfx-pct", type=float, default=13.0)
    ap.add_argument("--target-lufs", type=float, default=-15.0)
    ap.add_argument("--peak-max", type=float, default=-1.0)
    a = ap.parse_args()

    v = None
    if a.voice:
        v = measure(a.voice)
        print(f"voice  I {v[0]:6.1f} LUFS   LRA {v[1]:4.1f}   true peak {v[2]:6.1f} dBFS")
        if not -17.5 <= v[0] <= -14.5:
            print(f"       voice is off the -16 LUFS target: apply {(-16 - v[0]):+.1f} dB (or loudnorm) first")
    if a.music:
        m = measure(a.music)
        print(f"music  I {m[0]:6.1f} LUFS   LRA {m[1]:4.1f}   true peak {m[2]:6.1f} dBFS")
        if v:
            d = m[0] - v[0]
            want = 20 * math.log10(a.music_pct / 100)
            print(f"       music sits {d:+.1f} LU from the voice = {pct(d):.0f} percent of the voice")
            print(f"       target {a.music_pct:.0f} percent = {want:+.1f} LU: change music gain by {want - d:+.1f} dB")
    if a.sfx:
        s = measure(a.sfx)
        print(f"sfx    I {s[0]:6.1f} LUFS   true peak {s[2]:6.1f} dBFS  (SFX are sparse, so judge by peak)")
        if v:
            d = s[2] - v[2]
            want = 20 * math.log10(a.sfx_pct / 100)
            print(f"       sfx peak sits {d:+.1f} dB from the voice peak = {pct(d):.0f} percent")
            print(f"       target {a.sfx_pct:.0f} percent = {want:+.1f} dB: change sfx gain by {want - d:+.1f} dB")
    if a.mix:
        x = measure(a.mix)
        ok_l = abs(x[0] - a.target_lufs) <= 1.5
        ok_p = x[2] <= a.peak_max + 0.05
        print(f"mix    I {x[0]:6.1f} LUFS   LRA {x[1]:4.1f}   true peak {x[2]:6.1f} dBFS")
        print(f"       loudness {'PASS' if ok_l else 'FAIL'} (target {a.target_lufs} plus or minus 1.5)   "
              f"peak {'PASS' if ok_p else 'FAIL'} (max {a.peak_max} dBTP)")
    if not any([a.voice, a.music, a.sfx, a.mix]):
        ap.print_help()


if __name__ == "__main__":
    main()
