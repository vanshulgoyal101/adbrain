#!/usr/bin/env bash
# Convert HDR phone footage (HLG or PQ, for example iPhone .MOV) to normal SDR colour.
# Without this step HDR clips look grey and washed out, or far too bright, in an SDR edit.
#
# The chain is the one that gave correct colour on iPhone HDR footage:
#   linearise, map to BT.709 primaries, Hable tone map, back to BT.709 transfer,
#   then a small gamma lift and a small saturation cut.
#
# Usage: hdr_to_sdr.sh IN OUT.mp4 [WIDTH:HEIGHT]
#   WIDTH:HEIGHT is optional, for example 1080:1920. Lanczos scaling is used.
set -euo pipefail
if [ "$#" -lt 2 ]; then echo "usage: hdr_to_sdr.sh IN OUT.mp4 [WIDTH:HEIGHT]" >&2; exit 2; fi
in="$1"; out="$2"; size="${3:-}"
trc=$(ffprobe -v error -select_streams v:0 -show_entries stream=color_transfer -of csv=p=0 "$in" | head -1)
TM="zscale=t=linear:npl=100,format=gbrpf32le,zscale=p=bt709,tonemap=tonemap=hable:desat=0,zscale=t=bt709:m=bt709:r=tv,eq=gamma=1.10:saturation=0.90"
case "$trc" in
  arib-std-b67|smpte2084) vf="$TM" ;;
  *) echo "note: $in is not tagged HDR (color_transfer=$trc). Applying only a light saturation trim." >&2
     vf="eq=saturation=0.95" ;;
esac
if [ -n "$size" ]; then vf="$vf,scale=$size:flags=lanczos"; fi
ffmpeg -hide_banner -loglevel error -y -i "$in" -vf "$vf,format=yuv420p" \
  -c:v libx264 -crf 14 -preset medium \
  -color_primaries bt709 -color_trc bt709 -colorspace bt709 \
  -c:a aac -b:a 256k -movflags +faststart "$out"
echo "written $out"
