#!/usr/bin/env python3
"""Score a clip (or segments of it) for sharpness, brightness, motion and shake.

Use it to decide which B-roll is usable before planning an edit.

usage:
  shot_quality.py VIDEO              score the whole clip
  shot_quality.py VIDEO SEGS.txt     score segments, one "start end" pair (seconds) per line

Columns:
  sharp   median Laplacian variance at 640x360. Below 60 reads as soft.
  bright  mean luma, 0 to 255.
  motion  mean frame to frame shift in pixels at 640x360 (pans count as motion).
  shake   high frequency part of the motion (shift minus its 9 frame average).
          Above 1.2 is shaky. Between 0.7 and 1.2 needs stabilising. Below 0.7 is fine.
"""
import sys
import cv2
import numpy as np


def score(cap, fps, a, b):
    cap.set(cv2.CAP_PROP_POS_FRAMES, int(a * fps) + 2)
    prev = None
    sharp, bright, path = [], [], []
    f = int(a * fps) + 2
    endf = int(b * fps) - 2
    while f < endf:
        ok, fr = cap.read()
        if not ok:
            break
        g = cv2.cvtColor(cv2.resize(fr, (640, 360)), cv2.COLOR_BGR2GRAY)
        if f % 3 == 0:
            sharp.append(cv2.Laplacian(g, cv2.CV_64F).var())
            bright.append(float(g.mean()))
        gf = np.float32(g)
        if prev is not None:
            (dx, dy), _ = cv2.phaseCorrelate(prev, gf)
            path.append((dx, dy))
        prev = gf
        f += 1
    p = np.array(path) if path else np.zeros((1, 2))
    motion = float(np.hypot(p[:, 0], p[:, 1]).mean())
    if len(p) > 9:
        k = np.ones(9) / 9
        sm = np.stack([np.convolve(p[:, 0], k, "same"), np.convolve(p[:, 1], k, "same")], 1)
        shake = float(np.hypot(*(p - sm).T)[4:-4].mean())
    else:
        shake = float("nan")
    s = float(np.median(sharp)) if sharp else 0.0
    verdict = []
    if s < 60:
        verdict.append("SOFT")
    if shake > 1.2:
        verdict.append("SHAKY")
    elif shake > 0.7:
        verdict.append("needs-stab")
    if not verdict:
        verdict.append("ok")
    return s, (float(np.mean(bright)) if bright else 0.0), motion, shake, " ".join(verdict)


def main():
    if len(sys.argv) < 2:
        print(__doc__)
        sys.exit(2)
    vid = sys.argv[1]
    cap = cv2.VideoCapture(vid)
    fps = cap.get(cv2.CAP_PROP_FPS) or 30.0
    n = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    dur = n / fps if fps else 0.0
    if len(sys.argv) > 2:
        segs = [tuple(map(float, line.split()[:2])) for line in open(sys.argv[2]) if line.strip()]
    else:
        segs = [(0.0, dur)]
    print(f"# {vid} fps={fps:.2f} dur={dur:.2f}")
    print("idx  start    end    len  sharp bright  motion  shake  verdict")
    for i, (a, b) in enumerate(segs):
        s, br, mo, sh, v = score(cap, fps, a, b)
        print(f"{i:02d} {a:7.2f} {b:7.2f} {b - a:5.1f} {s:6.0f} {br:6.0f} {mo:7.2f} {sh:6.2f}  {v}")


if __name__ == "__main__":
    main()
