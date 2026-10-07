#!/usr/bin/env bash
# qa.sh — Contact sheet, strip, phone-size check, loop check, poster
# Usage: ./qa.sh out/final.mp4
set -e
VIDEO="${1:-out/video.mp4}"
HTML="${2:-donum.html}"
echo "== QA for $VIDEO =="
echo "-- contact sheet --"
node contact.mjs --html "$HTML" || true
echo "-- strip (every 2s) --"
node render.mjs --html "$HTML" --w 1920 --h 1080 --fps 1 --dur 30 --out out/strip.mp4 2>&1 | head -n 50 || true
echo "-- phone size check (1080x1920 crop) --"
node render.mjs --html "$HTML" --w 1080 --h 1920 --frame 15 --png out/qa-phone.png || true
echo "-- loop check (first vs last frame) --"
node render.mjs --html "$HTML" --frame 0 --png out/qa-first.png || true
node render.mjs --html "$HTML" --frame 29.9 --png out/qa-last.png || true
echo "-- poster (t=15s) --"
node render.mjs --html "$HTML" --frame 15 --png out/poster.png || true
if command -v ffmpeg >/dev/null 2>&1; then
  echo "-- video probe --"
  ffprobe -v error -select_streams v:0 -show_entries stream=width,height,r_frame_rate,codec_name,pix_fmt -of default=noprint_wrappers=1 "$VIDEO" || true
fi
echo "QA done → out/"
