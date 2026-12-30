#!/usr/bin/env bash
# Pull frames from a video at given times and tile them into one picture.
# Use it to look at an edit before and after rendering: clipped text, overlaps,
# wrong scene on a timecode, captions inside the unsafe zone.
#
# Usage: contact_sheet.sh VIDEO "t1,t2,t3,..." OUT.jpg [TILE_WIDTH] [COLUMNS]
#   TILE_WIDTH  width of each tile in pixels (default 270)
#   COLUMNS     tiles per row (default 6)
# Example: contact_sheet.sh ad.mp4 "0.1,1.5,3.0,6.2,9.9,14.0" sheet.jpg
set -euo pipefail
if [ "$#" -lt 3 ]; then echo 'usage: contact_sheet.sh VIDEO "t1,t2,..." OUT.jpg [TILE_WIDTH] [COLUMNS]' >&2; exit 2; fi
vid="$1"; times="$2"; out="$3"; tw="${4:-270}"; cols="${5:-6}"
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
i=0
IFS=',' read -ra T <<< "$times"
for t in "${T[@]}"; do
  n=$(printf "%03d" "$i")
  # -ss before -i seeks fast and lands on the right frame for a still check
  ffmpeg -hide_banner -loglevel error -y -ss "$t" -i "$vid" -frames:v 1 -vf "scale=${tw}:-2" -q:v 3 "$tmp/f_$n.jpg"
  i=$((i+1))
done
rows=$(( (i + cols - 1) / cols ))
ffmpeg -hide_banner -loglevel error -y -framerate 1 -i "$tmp/f_%03d.jpg" -vf "tile=${cols}x${rows}:padding=4:color=white" -frames:v 1 -q:v 3 "$out"
echo "written $out ($i frames at: $times)"
