#!/usr/bin/env python3
"""Compare ad variants and flag the ones that look like the same creative.

Why: ad platforms now reward a set of clearly different creatives, and practitioners report
that look-alike ads get treated as one. A pipeline that makes variants by changing a caption
or a colour is producing one ad many times. This script catches that before upload.

It is a proxy built from three simple picture measures. It is NOT any platform's own metric.

usage:
  variant_similarity.py A.mp4 B.mp4 C.mp4 [...]        (videos or images, two or more)
  variant_similarity.py out/*.mp4 --json sim.json

For each file it samples frames from the opening (0.2, 1.0, 2.0, 3.0 s) and from the whole
length, then compares every pair on:
  structure   perceptual hash of the layout (64 bit DCT hash)
  colour      hue and saturation histogram
  edges       where the lines and shapes sit in the frame
Scores run 0 (nothing in common) to 1 (identical).

Reading the result (house bands)
  0.80 or more   SAME: will read as one creative. Change the concept, the setting or the format
  0.60 to 0.80   CLOSE: same family. Fine for a hook test, not as a new concept
  under 0.60     DISTINCT
The opening score matters most: the first seconds are what a viewer and a ranking system see.
"""
import argparse
import itertools
import json
import sys

import cv2
import numpy as np

IMG_EXT = (".jpg", ".jpeg", ".png", ".webp")


def frames(path):
    if path.lower().endswith(IMG_EXT):
        im = cv2.imread(path)
        return [im], [im]
    cap = cv2.VideoCapture(path)
    fps = cap.get(cv2.CAP_PROP_FPS) or 30.0
    n = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    dur = n / fps if fps else 0

    def grab(t):
        cap.set(cv2.CAP_PROP_POS_FRAMES, max(0, min(n - 1, int(t * fps))))
        ok, fr = cap.read()
        return fr if ok else None

    opening = [f for f in (grab(t) for t in (0.2, 1.0, 2.0, 3.0) if t < dur) if f is not None]
    whole = [f for f in (grab(dur * k) for k in (0.1, 0.3, 0.5, 0.7, 0.9)) if f is not None]
    cap.release()
    return opening or whole, whole or opening


def phash(im):
    g = cv2.resize(cv2.cvtColor(im, cv2.COLOR_BGR2GRAY), (32, 32), interpolation=cv2.INTER_AREA).astype(np.float32)
    d = cv2.dct(g)[:8, :8]
    return (d > np.median(d[1:, 1:])).flatten()


def hist(im):
    hsv = cv2.cvtColor(cv2.resize(im, (160, 160)), cv2.COLOR_BGR2HSV)
    h = cv2.calcHist([hsv], [0, 1], None, [12, 6], [0, 180, 0, 256])
    return cv2.normalize(h, None).flatten()


def edges(im):
    g = cv2.resize(cv2.cvtColor(im, cv2.COLOR_BGR2GRAY), (48, 48), interpolation=cv2.INTER_AREA)
    e = cv2.magnitude(cv2.Sobel(g, cv2.CV_32F, 1, 0), cv2.Sobel(g, cv2.CV_32F, 0, 1))
    e = cv2.GaussianBlur(e, (0, 0), 2).flatten()
    return (e - e.mean()) / (e.std() + 1e-6)


def feats(fs):
    return [(phash(f), hist(f), edges(f)) for f in fs]


def sim(fa, fb):
    scores = []
    for (pa, ha, ea), (pb, hb, eb) in zip(fa, fb):
        s_struct = 1.0 - float(np.count_nonzero(pa != pb)) / 64.0
        s_col = max(0.0, float(cv2.compareHist(ha, hb, cv2.HISTCMP_CORREL)))
        s_edge = max(0.0, float(np.dot(ea, eb) / len(ea)))
        scores.append(0.4 * s_struct + 0.3 * s_col + 0.3 * s_edge)
    return float(np.mean(scores)) if scores else 0.0


def band(s):
    return "SAME" if s >= 0.80 else "CLOSE" if s >= 0.60 else "DISTINCT"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("files", nargs="+")
    ap.add_argument("--json")
    a = ap.parse_args()
    if len(a.files) < 2:
        ap.error("give two or more files")
    F = {}
    for p in a.files:
        o, w = frames(p)
        if not o:
            print("could not read", p, file=sys.stderr)
            continue
        F[p] = (feats(o), feats(w))
    rows = []
    print("opening  whole   verdict   pair")
    for x, y in itertools.combinations(F, 2):
        so, sw = sim(F[x][0], F[y][0]), sim(F[x][1], F[y][1])
        verdict = band(max(so, 0.5 * so + 0.5 * sw))
        rows.append({"a": x, "b": y, "opening": round(so, 3), "whole": round(sw, 3), "verdict": verdict})
        print(f"{so:7.2f} {sw:6.2f}   {verdict:8s}  {x}  vs  {y}")
    same = [r for r in rows if r["verdict"] == "SAME"]
    print(f"RESULT {len(F)} files, {len(same)} pair(s) read as the same creative."
          + (" Treat those as one ad when counting concepts." if same else " The set is visually diverse."))
    if a.json:
        json.dump(rows, open(a.json, "w"), indent=1)


if __name__ == "__main__":
    main()
