#!/usr/bin/env python3
"""Measure whether an ad has life: cuts, shot lengths, motion energy, dead stretches, first change.

An AI editor cannot feel pace. This turns pace into numbers a pipeline can gate on.

usage:
  pacing_report.py VIDEO [--profile ad|smooth|tour|film] [--scene 0.30] [--json out.json]

What it reports
  cuts            hard cuts found by ffmpeg scene detection (dissolves and pushes may not count)
  shot lengths    average, median, longest
  first change    time until the picture differs clearly from frame 1 (the hook rule: 1.0 s or less)
  cuts in 0-3 s   visual events in the hook window
  energy curve    motion per second, 0 to 9, as a strip. Flat strips mean a dead video
  dead stretches  runs of 1.5 s or more with almost no motion
  flags           PASS or WARN against the chosen profile

Profiles (house targets, not platform rules)
  ad      short-form ad: first change <= 1.0 s, average shot 1.2 to 3.5 s, no dead stretch over 2.5 s
  smooth  calm brand ad: first change <= 1.0 s, average shot 2.5 to 5 s, no dead stretch over 3.5 s
  tour    music-led montage: average shot 2 to 4 s, no dead stretch over 3 s
  film    motion graphics film: first change <= 1.0 s, a visual event at least every 3.5 s
"""
import argparse
import json
import re
import subprocess
import sys

import cv2
import numpy as np

PROFILES = {
    "ad":     dict(first=1.0, asl=(1.2, 3.5), dead=2.5),
    "smooth": dict(first=1.0, asl=(2.5, 5.0), dead=3.5),
    "tour":   dict(first=1.5, asl=(2.0, 4.0), dead=3.0),
    "film":   dict(first=1.0, asl=(1.5, 3.5), dead=3.5),
}


def scene_cuts(path, thr):
    err = subprocess.run(
        ["ffmpeg", "-hide_banner", "-nostats", "-i", path, "-an",
         "-vf", f"select='gt(scene,{thr})',showinfo", "-f", "null", "-"],
        capture_output=True, text=True).stderr
    return [float(x) for x in re.findall(r"pts_time:([\d.]+)", err)]


def motion(path):
    cap = cv2.VideoCapture(path)
    fps = cap.get(cv2.CAP_PROP_FPS) or 30.0
    n = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    prev, first, diffs, first_change = None, None, [], None
    i = 0
    while True:
        ok, fr = cap.read()
        if not ok:
            break
        g = cv2.cvtColor(cv2.resize(fr, (160, 284 if fr.shape[0] > fr.shape[1] else 90)), cv2.COLOR_BGR2GRAY)
        if first is None:
            first = g
        elif first_change is None and float(cv2.absdiff(g, first).mean()) > 12.0:
            first_change = i / fps
        if prev is not None:
            diffs.append(float(cv2.absdiff(g, prev).mean()))
        prev = g
        i += 1
    cap.release()
    return fps, (i / fps if fps else 0.0), np.array(diffs or [0.0]), first_change


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("video")
    ap.add_argument("--profile", default="ad", choices=sorted(PROFILES))
    ap.add_argument("--scene", type=float, default=0.30)
    ap.add_argument("--json")
    a = ap.parse_args()
    P = PROFILES[a.profile]

    fps, dur, diffs, first_change = motion(a.video)
    cuts = [c for c in scene_cuts(a.video, a.scene) if 0.05 < c < dur - 0.05]
    bounds = [0.0] + cuts + [dur]
    shots = [b - x for x, b in zip(bounds, bounds[1:]) if b - x > 0.04]
    asl = float(np.mean(shots)) if shots else dur

    per_s = int(round(fps))
    secs = [float(diffs[k:k + per_s].mean()) for k in range(0, len(diffs), per_s)]
    top = max(max(secs), 1e-6)
    strip = "".join(str(min(9, int(round(9 * s / top)))) for s in secs)

    quiet = diffs < 0.35                       # almost no change between frames
    dead, run = [], 0
    for k, q in enumerate(list(quiet) + [False]):
        if q:
            run += 1
        else:
            if run / fps >= 1.5:
                dead.append((round((k - run) / fps, 2), round(k / fps, 2)))
            run = 0
    longest_dead = max((b - x for x, b in dead), default=0.0)
    hook_cuts = len([c for c in cuts if c <= 3.0])

    flags = []
    def flag(ok, text):
        flags.append(("PASS" if ok else "WARN", text))
    if first_change is None:
        flag(False, "the picture never clearly changes from frame 1")
    else:
        flag(first_change <= P["first"], f"first clear change at {first_change:.2f} s (target {P['first']} s or less)")
    flag(P["asl"][0] <= asl <= P["asl"][1], f"average shot {asl:.2f} s (target {P['asl'][0]} to {P['asl'][1]} s for '{a.profile}')")
    flag(longest_dead <= P["dead"], f"longest dead stretch {longest_dead:.2f} s (target {P['dead']} s or less)")
    if a.profile in ("ad", "film"):
        flag(hook_cuts >= 1 or (first_change is not None and first_change <= 1.0),
             f"{hook_cuts} cut(s) in the first 3 s (need a cut or strong motion in the hook)")

    print(f"# {a.video}: {dur:.2f} s at {fps:.2f} fps, profile '{a.profile}'")
    print(f"cuts {len(cuts)} | shots {len(shots)} | average {asl:.2f} s | median {float(np.median(shots)) if shots else dur:.2f} s | longest {max(shots) if shots else dur:.2f} s")
    print("cut times:", " ".join(f"{c:.2f}" for c in cuts) or "none found")
    print("energy per second (0 quiet to 9 busy):", strip)
    print("dead stretches (1.5 s or more with almost no motion):", ", ".join(f"{x} to {b}" for x, b in dead) or "none")
    for lvl, text in flags:
        print(lvl, " ", text)
    warn = sum(1 for lvl, _ in flags if lvl == "WARN")
    print("RESULT", "PASS" if warn == 0 else f"REVIEW ({warn} warning(s)). Numbers guide a person. They do not replace watching.")

    if a.json:
        json.dump({"video": a.video, "duration": round(dur, 3), "fps": fps, "profile": a.profile,
                   "cuts": cuts, "shots": [round(s, 3) for s in shots], "average_shot": round(asl, 3),
                   "first_change": first_change, "hook_cuts": hook_cuts, "energy_per_second": [round(s, 3) for s in secs],
                   "dead_stretches": dead, "flags": flags}, open(a.json, "w"), indent=1)
    sys.exit(0)


if __name__ == "__main__":
    main()
