#!/usr/bin/env bash
# Print the facts an editor needs before touching a file:
# container, duration, size, video codec, frame size, frame rate, pixel format,
# colour transfer (HDR or not), rotation, audio codec and sample rate.
#
# Usage: probe_media.sh FILE [FILE ...]
set -euo pipefail
if [ "$#" -lt 1 ]; then echo "usage: probe_media.sh FILE [FILE ...]" >&2; exit 2; fi
for f in "$@"; do
  echo "== $f"
  ffprobe -v error -show_entries format=format_name,duration,size,bit_rate -of default=nw=1 "$f"
  ffprobe -v error -select_streams v:0 \
    -show_entries stream=codec_name,profile,width,height,pix_fmt,r_frame_rate,avg_frame_rate,nb_frames,color_transfer,color_primaries,color_space:stream_side_data=rotation \
    -of default=nw=1 "$f" 2>/dev/null || true
  ffprobe -v error -select_streams a:0 -show_entries stream=codec_name,sample_rate,channels,bit_rate \
    -of default=nw=1 "$f" 2>/dev/null || true
  trc=$(ffprobe -v error -select_streams v:0 -show_entries stream=color_transfer -of csv=p=0 "$f" 2>/dev/null | head -1 || true)
  case "$trc" in
    arib-std-b67|smpte2084) echo "HDR=yes ($trc). Convert with hdr_to_sdr.sh before editing." ;;
    "") : ;;
    *) echo "HDR=no" ;;
  esac
  r=$(ffprobe -v error -select_streams v:0 -show_entries stream=r_frame_rate -of csv=p=0 "$f" 2>/dev/null | head -1 || true)
  a=$(ffprobe -v error -select_streams v:0 -show_entries stream=avg_frame_rate -of csv=p=0 "$f" 2>/dev/null | head -1 || true)
  if [ -n "$r" ] && [ -n "$a" ] && [ "$r" != "$a" ]; then
    echo "FRAME_RATE=variable or mismatched (r=$r avg=$a). Convert to a constant rate with -r or fps= before editing."
  fi
done
