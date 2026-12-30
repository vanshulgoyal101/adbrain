#!/usr/bin/env python3
"""Find pauses in speech and build a cut list that shortens them.

Long pauses are shortened to --keep seconds (taken from the middle of the pause,
so the breath before and after a word survives). Pauses shorter than --keep are
left alone. The result is a list of segments to keep, plus the time removed.

usage:
  find_pauses.py IN [--noise -45] [--min 0.18] [--keep 0.5] [--lead 0.10] [--tail 0.30]
                    [--json cuts.json] [--write out.wav]

  IN        any audio or video file with the voice in it
  --noise   silence threshold in dB (default -45)
  --min     shortest silence to count as a pause, seconds (default 0.18)
  --keep    pause length to leave in place, seconds
            0.4 to 0.6 sounds natural, 0.2 is a tight ad cut
  --lead    silence kept before the first word
  --tail    silence kept after the last word
  --json    write the cut list as JSON (keep segments in source time)
  --write   also render the trimmed audio, with 8 ms fades at every join

Always transcribe the result again and compare with the original transcript.
A cut that clips a word is worse than a pause.
"""
import argparse
import json
import re
import subprocess
import sys


def duration(path):
    out = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path],
        capture_output=True, text=True, check=True).stdout.strip()
    return float(out)


def silences(path, noise, dmin):
    err = subprocess.run(
        ["ffmpeg", "-hide_banner", "-nostats", "-i", path, "-vn",
         "-af", f"silencedetect=n={noise}dB:d={dmin}", "-f", "null", "-"],
        capture_output=True, text=True).stderr
    starts = [float(x) for x in re.findall(r"silence_start: (-?[\d.]+)", err)]
    ends = [float(x) for x in re.findall(r"silence_end: (-?[\d.]+)", err)]
    return starts, ends


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("src")
    ap.add_argument("--noise", type=float, default=-45.0)
    ap.add_argument("--min", dest="dmin", type=float, default=0.18)
    ap.add_argument("--keep", type=float, default=0.5)
    ap.add_argument("--lead", type=float, default=0.10)
    ap.add_argument("--tail", type=float, default=0.30)
    ap.add_argument("--json")
    ap.add_argument("--write")
    a = ap.parse_args()

    total = duration(a.src)
    starts, ends = silences(a.src, a.noise, a.dmin)
    if len(ends) < len(starts):
        ends.append(total)
    pauses = [(max(0.0, s), min(total, e)) for s, e in zip(starts, ends) if e > s]

    cuts = []  # (cut_from, cut_to) in source time
    for s, e in pauses:
        d = e - s
        if s <= 0.01:                       # silence before the first word
            if d > a.lead:
                cuts.append((0.0, e - a.lead))
        elif e >= total - 0.01:             # silence after the last word
            if d > a.tail:
                cuts.append((s + a.tail, total))
        elif d > a.keep:
            mid = (s + e) / 2
            half = (d - a.keep) / 2
            cuts.append((mid - half, mid + half))

    keep, t = [], 0.0
    for c0, c1 in cuts:
        if c0 > t:
            keep.append((round(t, 4), round(c0, 4)))
        t = c1
    if t < total:
        keep.append((round(t, 4), round(total, 4)))
    removed = sum(c1 - c0 for c0, c1 in cuts)

    print(f"# {a.src}: {total:.2f} s, {len(pauses)} pauses found, {len(cuts)} shortened, {removed:.2f} s removed, new length {total - removed:.2f} s")
    print("pause_start pause_end length  action")
    cutmap = {round((c0 + c1) / 2, 3): (c0, c1) for c0, c1 in cuts}
    for s, e in pauses:
        hit = [c for c in cuts if c[0] >= s - 1e-6 and c[1] <= e + 1e-6]
        act = f"cut {hit[0][0]:.2f} to {hit[0][1]:.2f}" if hit else "left"
        print(f"{s:10.2f} {e:9.2f} {e - s:6.2f}  {act}")

    result = {
        "source": a.src, "duration_in": round(total, 4), "duration_out": round(total - removed, 4),
        "removed": round(removed, 4), "settings": {"noise_db": a.noise, "min": a.dmin, "keep": a.keep},
        "pauses": [[round(s, 4), round(e, 4)] for s, e in pauses],
        "cuts": [[round(c0, 4), round(c1, 4)] for c0, c1 in cuts],
        "keep": [list(k) for k in keep],
    }
    if a.json:
        json.dump(result, open(a.json, "w"), indent=1)
        print("cut list written to", a.json)

    if a.write:
        parts, labels = [], []
        for i, (k0, k1) in enumerate(keep):
            d = k1 - k0
            f = min(0.008, d / 4)
            parts.append(
                f"[0:a]atrim={k0}:{k1},asetpts=PTS-STARTPTS,"
                f"afade=t=in:st=0:d={f},afade=t=out:st={max(0.0, d - f):.4f}:d={f}[s{i}]")
            labels.append(f"[s{i}]")
        fc = ";".join(parts) + ";" + "".join(labels) + f"concat=n={len(keep)}:v=0:a=1[out]"
        subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", a.src,
                        "-filter_complex", fc, "-map", "[out]", a.write], check=True)
        print("trimmed audio written to", a.write, f"({duration(a.write):.2f} s)")


if __name__ == "__main__":
    sys.exit(main())
