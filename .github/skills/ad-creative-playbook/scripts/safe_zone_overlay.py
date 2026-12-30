#!/usr/bin/env python3
"""Draw the unsafe zones of a placement over a frame, so text placement can be checked by eye.

usage:
  safe_zone_overlay.py FRAME.png PLACEMENT OUT.png [--specs path/to/specs.json]

PLACEMENT is a key from 05-platform-specs/specs.json, for example meta_reels_video.
Red areas are covered by the app interface. Keep text, logos and faces out of them.
"""
import argparse
import json
import pathlib

from PIL import Image, ImageDraw

HERE = pathlib.Path(__file__).resolve().parent
DEFAULT_SPECS = HERE.parent / "05-platform-specs" / "specs.json"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("frame")
    ap.add_argument("placement")
    ap.add_argument("out")
    ap.add_argument("--specs", default=str(DEFAULT_SPECS))
    a = ap.parse_args()

    specs = json.load(open(a.specs))["placements"]
    if a.placement not in specs:
        raise SystemExit(f"unknown placement {a.placement}. Known: {', '.join(sorted(specs))}")
    z = specs[a.placement].get("safe_zone_pct")
    if not z:
        raise SystemExit(f"{a.placement} has no safe_zone_pct in specs.json")

    im = Image.open(a.frame).convert("RGBA")
    W, H = im.size
    ov = Image.new("RGBA", im.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(ov)
    red = (255, 40, 40, 90)
    top, bottom = int(H * z.get("top", 0) / 100), int(H * z.get("bottom", 0) / 100)
    left, right = int(W * z.get("left", 0) / 100), int(W * z.get("right", 0) / 100)
    if top:
        d.rectangle((0, 0, W, top), fill=red)
    if bottom:
        d.rectangle((0, H - bottom, W, H), fill=red)
    if left:
        d.rectangle((0, top, left, H - bottom), fill=red)
    if right:
        d.rectangle((W - right, top, W, H - bottom), fill=red)
    # optional extra column, for example the action buttons on the lower right
    rc = z.get("right_column")
    if rc:
        x0 = int(W * (1 - rc["width"] / 100))
        y0 = int(H * rc["from_top"] / 100)
        d.rectangle((x0, y0, W, H - bottom), fill=red)
    d.rectangle((left, top, W - right - 1, H - bottom - 1), outline=(60, 255, 120, 255), width=max(2, W // 360))
    Image.alpha_composite(im, ov).convert("RGB").save(a.out)
    print(f"written {a.out}: safe area x {left} to {W - right}, y {top} to {H - bottom} ({a.placement}, "
          f"confidence {specs[a.placement].get('confidence', 'unknown')})")


if __name__ == "__main__":
    main()
