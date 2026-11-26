# Playbook — Tools, Decision Table, Pipeline, Craft & QA

## Tools
- Node 22 + Playwright 1.63 (chromium_headless_shell) + ffmpeg-static 5.3 + Vite 8
- Python 3.13 + numpy/librosa/soundfile/pyloudnorm

## Pipeline
1. `node grid.mjs --bpm 120 --bars 16 > beats.json` (or `python beats.py track.wav`)
2. Generate cues for SFX or visual hitpoints → `out/cues.json`
3. Author film in canvas using `templates/film.html` (`window.seek(t)`)
4. `node render.mjs --html film.html --w 1920 --h 1080 --fps 60 --sub 2 --dur 30 --out out/video.mp4`
5. `node sfx.mjs out/cues.json out/score.wav 30`
6. `python mix.py out/video.mp4 out/final.mp4 out/score.wav` (or skip for silent final)
7. `./qa.sh out/final.mp4`

## QA
- Contact sheet, strip, phone-size, loop, poster.

## Considered, not installed
- Remotion / HyperFrames — alternative route, not needed.
