#!/bin/bash
# Makes the three files each example ad needs, from a list of source videos.
#   <id>.webp        poster, 540x960, one frame chosen by hand
#   <id>-loop.mp4    5 second silent loop for the moving row, 360x640, 24 fps (about 100 to 300 KB)
#   <id>-full.mp4    the whole ad with sound for the player, 540x960 (about 3 to 6 MB per 30 to 60 s)
#
# Usage: ./encode_ads.sh picks.txt <folder with the source videos> <output folder>
# picks.txt has one line per ad:   id|source file|loop start (s)|loop length (s)|poster time (s)
#   pupwise|lv_0_20260927195039.mp4|16.5|5.0|16.9
# Choose the loop start and the poster time by looking at a contact sheet of each ad first:
# a clear face or product, readable caption, no black frame, no cut in the middle of the 5 seconds.
set -e
LIST="$1"; SRC="$2"; OUT="$3"; mkdir -p "$OUT"
while IFS='|' read -r id file start len poster; do
  [ -z "$id" ] && continue
  in="$SRC/$file"
  # poster: seek before -i (fast), one frame, WebP
  ffmpeg -v error -y -ss "$poster" -i "$in" -frames:v 1 -vf "scale=540:960:force_original_aspect_ratio=increase:flags=lanczos,crop=540:960" -c:v libwebp -quality 78 "$OUT/$id.webp"
  # loop: small, silent, every frame starts fast. Written to a tmp name and renamed only when ffmpeg succeeds.
  ffmpeg -v error -y -ss "$start" -t "$len" -i "$in" -an -vf "scale=360:640:force_original_aspect_ratio=increase:flags=lanczos,crop=360:640,fps=24" -c:v libx264 -crf 30 -preset slow -pix_fmt yuv420p -movflags +faststart "$OUT/tmp-$id-loop.mp4" && mv "$OUT/tmp-$id-loop.mp4" "$OUT/$id-loop.mp4"
  # full ad with sound
  ffmpeg -v error -y -i "$in" -vf "scale=540:960:force_original_aspect_ratio=increase:flags=lanczos,crop=540:960" -c:v libx264 -crf 27 -preset medium -pix_fmt yuv420p -c:a aac -b:a 96k -movflags +faststart "$OUT/tmp-$id-full.mp4" && mv "$OUT/tmp-$id-full.mp4" "$OUT/$id-full.mp4"
  echo "done $id"
done < "$LIST"
