#!/usr/bin/env bash
# Give over-clean generated or rendered footage a photographed texture:
# slight soften -> colour trim -> optional vignette -> optional camera weave -> grain (last).
#
# usage: finish_film_look.sh IN OUT [--soft 0.6] [--grain 8] [--sat 0.94] [--contrast 1.03]
#                                   [--vignette] [--weave 3] [--fps 24] [--crf 17]
#   --soft      Gaussian sigma. 0 turns it off. Start 0.4 to 0.8 at 1080 wide.
#   --grain     luma noise strength, temporal. 0 turns it off. Start 6 to 10.
#   --sat       saturation multiplier. Generated colour is usually too rich.
#   --contrast  contrast multiplier.
#   --vignette  add a very light vignette.
#   --weave N   slow camera drift of up to N pixels (for locked-off generated shots).
#   --fps N     output frame rate. Leave out to keep the source rate.
# Works on video and on single images (png, jpg). Audio is copied.
# Judge the result by eye on a phone. If the effect is noticeable, lower it.
set -euo pipefail
[ $# -ge 2 ] || { sed -n '2,16p' "$0"; exit 1; }
IN="$1"; OUT="$2"; shift 2
SOFT=0.6; GRAIN=8; SAT=0.94; CON=1.03; VIG=0; WEAVE=0; FPS=""; CRF=17
while [ $# -gt 0 ]; do
  case "$1" in
    --soft) SOFT="$2"; shift 2;;
    --grain) GRAIN="$2"; shift 2;;
    --sat) SAT="$2"; shift 2;;
    --contrast) CON="$2"; shift 2;;
    --vignette) VIG=1; shift;;
    --weave) WEAVE="$2"; shift 2;;
    --fps) FPS="$2"; shift 2;;
    --crf) CRF="$2"; shift 2;;
    *) echo "unknown option $1" >&2; exit 1;;
  esac
done

VF=""
add() { VF="${VF:+$VF,}$1"; }
[ "$SOFT" != "0" ] && add "gblur=sigma=${SOFT}"
add "eq=contrast=${CON}:saturation=${SAT}"
[ "$VIG" = "1" ] && add "vignette=angle=PI/7"
if [ "$WEAVE" != "0" ]; then
  # crop a moving window, then scale back to the source size
  M=$((WEAVE * 2))
  add "crop=w=iw-${M}*2:h=ih-${M}*2:x='${M}+${WEAVE}*sin(t*1.3)+${WEAVE}*0.5*sin(t*3.1)':y='${M}+${WEAVE}*sin(t*1.7+1)+${WEAVE}*0.5*sin(t*2.3)',scale=iw+${M}*2:ih+${M}*2:flags=lanczos"
fi
[ -n "$FPS" ] && add "fps=${FPS}"
[ "$GRAIN" != "0" ] && add "noise=c0s=${GRAIN}:c0f=t+u"
add "format=yuv420p"

case "${OUT,,}" in
  *.png|*.jpg|*.jpeg|*.webp)
    ffmpeg -hide_banner -loglevel error -y -i "$IN" -vf "${VF%,format=yuv420p}" -frames:v 1 "$OUT";;
  *)
    ffmpeg -hide_banner -loglevel error -y -i "$IN" -vf "$VF" \
      -c:v libx264 -preset medium -crf "$CRF" -pix_fmt yuv420p -c:a copy -movflags +faststart "$OUT";;
esac
echo "wrote $OUT  (soft $SOFT, grain $GRAIN, sat $SAT, contrast $CON, vignette $VIG, weave $WEAVE${FPS:+, fps $FPS})"
