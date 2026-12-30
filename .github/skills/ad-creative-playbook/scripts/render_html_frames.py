#!/usr/bin/env python3
"""Film a seekable HTML page frame by frame into an MP4, or pull stills from it.

The page should expose window.seek(t) that draws the exact frame for time t (seconds).
If it does not, this script pauses every CSS / Web Animation and sets its clock to t,
which works when all motion is CSS animation with an absolute start delay.

usage:
  stills first (always):
    render_html_frames.py page.html --stills 1.0,3.5,7.2 --outdir stills
  full film:
    render_html_frames.py page.html out.mp4 --w 1080 --h 1920 --fps 30 --dur 12
  one chunk only (re-render just the part that changed):
    render_html_frames.py page.html chunk3.mp4 --start 9.0 --end 12.0
  real motion blur (4 to 8 sub-frame samples per frame, slower):
    render_html_frames.py page.html out.mp4 --dur 12 --samples 6 --shutter 0.5

Chunks rendered with the same size, fps and encoder settings can be joined
without a second encode:
    printf "file 'c0.mp4'\nfile 'c1.mp4'\n" > list.txt
    ffmpeg -f concat -safe 0 -i list.txt -c copy -movflags +faststart film.mp4
"""
import argparse
import os
import pathlib
import subprocess
import sys

from playwright.sync_api import sync_playwright

SEEK_JS = """(t) => {
  if (typeof window.seek === 'function') { return window.seek(t); }
  document.getAnimations().forEach(a => { a.pause(); a.currentTime = t * 1000; });
}"""
READY_JS = """() => document.fonts.ready.then(() =>
  Promise.all([...document.images].map(i => i.decode ? i.decode().catch(() => {}) : null)))"""


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("page")
    ap.add_argument("out", nargs="?")
    ap.add_argument("--w", type=int, default=1080)
    ap.add_argument("--h", type=int, default=1920)
    ap.add_argument("--scale", type=float, default=1.0, help="device scale factor, 2 renders at double size")
    ap.add_argument("--fps", type=float, default=30)
    ap.add_argument("--dur", type=float, help="film length in seconds")
    ap.add_argument("--start", type=float, default=0.0)
    ap.add_argument("--end", type=float)
    ap.add_argument("--quality", type=int, default=92, help="JPEG screenshot quality")
    ap.add_argument("--crf", type=int, default=17)
    ap.add_argument("--samples", type=int, default=1, help="sub-frame samples for motion blur")
    ap.add_argument("--shutter", type=float, default=0.5, help="fraction of the frame time the shutter is open")
    ap.add_argument("--stills", help="comma separated times; writes JPEG stills and exits")
    ap.add_argument("--outdir", default="stills")
    a = ap.parse_args()

    url = a.page if "://" in a.page else pathlib.Path(a.page).resolve().as_uri()
    chrome = "/usr/bin/google-chrome"
    launch = dict(args=["--no-sandbox", "--allow-file-access-from-files", "--font-render-hinting=none"])
    if os.path.exists(chrome):
        launch["executable_path"] = chrome

    with sync_playwright() as p:
        browser = p.chromium.launch(**launch)
        page = browser.new_page(viewport={"width": a.w, "height": a.h}, device_scale_factor=a.scale)
        page.goto(url)
        page.evaluate(READY_JS)
        page.wait_for_timeout(300)

        if a.stills:
            os.makedirs(a.outdir, exist_ok=True)
            for t in [float(x) for x in a.stills.split(",") if x.strip()]:
                page.evaluate(SEEK_JS, t)
                path = os.path.join(a.outdir, f"still-{t:07.3f}.jpg")
                page.screenshot(path=path, type="jpeg", quality=a.quality)
                print("still", path)
            browser.close()
            return 0

        if not a.out:
            ap.error("give an output file, or use --stills")
        end = a.end if a.end is not None else a.dur
        if end is None:
            ap.error("give --dur or --end")
        f0, f1 = int(round(a.start * a.fps)), int(round(end * a.fps))
        W, H = int(a.w * a.scale), int(a.h * a.scale)
        tmp = a.out + ".part.mp4"
        enc_out = ["-c:v", "libx264", "-crf", str(a.crf), "-preset", "medium", "-pix_fmt", "yuv420p",
                   "-r", str(a.fps), "-movflags", "+faststart", tmp]
        if a.samples > 1:
            import cv2
            import numpy as np
            cmd = ["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24",
                   "-s", f"{W}x{H}", "-framerate", str(a.fps), "-i", "-"] + enc_out
        else:
            cmd = ["ffmpeg", "-y", "-loglevel", "error", "-f", "image2pipe", "-c:v", "mjpeg",
                   "-framerate", str(a.fps), "-i", "-"] + enc_out
        ff = subprocess.Popen(cmd, stdin=subprocess.PIPE)
        for i in range(f0, f1):
            t = i / a.fps
            if a.samples > 1:
                acc = np.zeros((H, W, 3), np.uint16)
                for k in range(a.samples):
                    ts = t + (k / a.samples) * a.shutter / a.fps
                    page.evaluate(SEEK_JS, ts)
                    buf = np.frombuffer(page.screenshot(type="jpeg", quality=a.quality), np.uint8)
                    acc += cv2.cvtColor(cv2.imdecode(buf, cv2.IMREAD_COLOR), cv2.COLOR_BGR2RGB)
                ff.stdin.write((acc // a.samples).astype(np.uint8).tobytes())
            else:
                page.evaluate(SEEK_JS, t)
                ff.stdin.write(page.screenshot(type="jpeg", quality=a.quality))
            if (i - f0) % 30 == 0:
                print(f"frame {i - f0 + 1}/{f1 - f0}", flush=True)
        ff.stdin.close()
        rc = ff.wait()
        browser.close()
        if rc != 0:
            print("ffmpeg failed", file=sys.stderr)
            return 1
        os.replace(tmp, a.out)   # only a clean encode gets the final name
        print("written", a.out, f"({f1 - f0} frames, {W}x{H}, {a.fps} fps)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
