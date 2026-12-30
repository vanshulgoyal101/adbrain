#!/usr/bin/env python3
"""Check a finished file against a placement in 05-platform-specs/specs.json.

usage:
  validate_export.py FILE --placement meta_reels_video [--specs path/to/specs.json]

Works for video, image and audio placements. Prints one line per check and
exits with status 1 if any check fails, so a pipeline can stop before upload.
"""
import argparse
import json
import os
import pathlib
import re
import subprocess
import sys

HERE = pathlib.Path(__file__).resolve().parent
DEFAULT_SPECS = HERE.parent / "05-platform-specs" / "specs.json"
fails = 0


def check(name, ok, detail):
    global fails
    if not ok:
        fails += 1
    print(f"{'PASS' if ok else 'FAIL'}  {name}: {detail}")


def probe(path):
    out = subprocess.run(["ffprobe", "-v", "error", "-show_format", "-show_streams", "-of", "json", path],
                         capture_output=True, text=True).stdout
    return json.loads(out or "{}")


def ratio(txt):
    a, b = txt.split(":")
    return float(a) / float(b)


def lufs(path):
    err = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", path, "-vn", "-af", "ebur128=peak=true",
                          "-f", "null", "-"], capture_output=True, text=True).stderr
    tail = err[err.rfind("Summary:"):] if "Summary:" in err else err
    i = re.search(r"I:\s+(-?[\d.]+) LUFS", tail)
    pk = re.search(r"Peak:\s+(-?[\d.]+) dBFS", tail)
    return (float(i.group(1)) if i else None, float(pk.group(1)) if pk else None)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("file")
    ap.add_argument("--placement", required=True)
    ap.add_argument("--specs", default=str(DEFAULT_SPECS))
    a = ap.parse_args()
    doc = json.load(open(a.specs))
    if a.placement not in doc["placements"]:
        raise SystemExit(f"unknown placement. Known: {', '.join(sorted(doc['placements']))}")
    s = doc["placements"][a.placement]
    print(f"# {a.file} against {a.placement} (specs checked on {doc.get('checked_on')}, confidence {s.get('confidence')})")

    size_mb = os.path.getsize(a.file) / 1e6
    ext = pathlib.Path(a.file).suffix.lower().lstrip(".")
    if s.get("formats"):
        check("file type", ext in s["formats"], f".{ext} (allowed: {', '.join(s['formats'])})")
    if s.get("max_file_mb"):
        check("file size", size_mb <= s["max_file_mb"], f"{size_mb:.1f} MB (max {s['max_file_mb']} MB)")

    kind = s.get("kind")
    if kind == "image":
        from PIL import Image
        w, h = Image.open(a.file).size
    else:
        p = probe(a.file)
        v = next((x for x in p.get("streams", []) if x.get("codec_type") == "video"), None)
        au = next((x for x in p.get("streams", []) if x.get("codec_type") == "audio"), None)
        dur = float(p.get("format", {}).get("duration", 0) or 0)
        w, h = (int(v["width"]), int(v["height"])) if v else (0, 0)

    if kind in ("image", "video"):
        if s.get("aspect"):
            want = ratio(s["aspect"])
            tol = s.get("aspect_tolerance_pct", 1) / 100
            got = w / h if h else 0
            check("aspect ratio", abs(got - want) <= want * tol, f"{w}x{h} = {got:.4f} (want {s['aspect']} within {tol * 100:.0f} percent)")
        if s.get("min_px"):
            check("minimum size", w >= s["min_px"][0] and h >= s["min_px"][1], f"{w}x{h} (min {s['min_px'][0]}x{s['min_px'][1]})")
        if s.get("recommended_px"):
            rw, rh = s["recommended_px"]
            print(f"INFO  recommended size {rw}x{rh}: {'met' if w >= rw and h >= rh else 'smaller, still accepted'}")

    if kind == "video":
        d = s.get("duration_s", {})
        if d:
            check("duration", d.get("min", 0) <= dur <= d.get("max", 1e9), f"{dur:.2f} s (allowed {d.get('min', 0)} to {d.get('max', 'no stated limit')})")
            if d.get("recommended"):
                lo, hi = d["recommended"]
                print(f"INFO  recommended duration {lo} to {hi} s: {'inside' if lo <= dur <= hi else 'outside'}")
        check("video codec", v and v.get("codec_name") == "h264", f"{v.get('codec_name') if v else 'none'} (house standard h264)")
        check("pixel format", v and v.get("pix_fmt") == "yuv420p", f"{v.get('pix_fmt') if v else 'none'} (house standard yuv420p)")
        if v:
            check("constant frame rate", v.get("r_frame_rate") == v.get("avg_frame_rate"),
                  f"r={v.get('r_frame_rate')} avg={v.get('avg_frame_rate')}")
            br = float(p["format"].get("bit_rate", 0)) / 1000
            if s.get("min_bitrate_kbps"):
                check("bitrate", br >= s["min_bitrate_kbps"], f"{br:.0f} kbps (min {s['min_bitrate_kbps']})")
        check("audio", au is not None and au.get("codec_name") == "aac", f"{au.get('codec_name') if au else 'no audio stream'} (house standard aac)")

    if kind == "audio":
        d = s.get("duration_s", {})
        if d:
            check("duration", d.get("min", 0) <= dur <= d.get("max", 1e9), f"{dur:.2f} s (max {d.get('max')})")
        if au:
            if s.get("sample_rate"):
                check("sample rate", int(au.get("sample_rate", 0)) == s["sample_rate"], f"{au.get('sample_rate')} Hz (want {s['sample_rate']})")
            if s.get("channels"):
                check("channels", int(au.get("channels", 0)) == s["channels"], f"{au.get('channels')} (want {s['channels']})")
        if s.get("loudness_lufs"):
            i, pk = lufs(a.file)
            t, tol = s["loudness_lufs"]["target"], s["loudness_lufs"]["tolerance"]
            check("loudness", i is not None and abs(i - t) <= tol, f"{i} LUFS (want {t} plus or minus {tol})")
            if s.get("true_peak_max_dbtp") is not None:
                check("true peak", pk is not None and pk <= s["true_peak_max_dbtp"] + 0.05, f"{pk} dBFS (max {s['true_peak_max_dbtp']})")

    print("RESULT", "PASS" if fails == 0 else f"FAIL ({fails} checks failed)")
    sys.exit(1 if fails else 0)


if __name__ == "__main__":
    main()
