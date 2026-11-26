---
name: motion-reel
description: Studio-grade motion graphics and product film creation using deterministic HTML Canvas (window.seek(t)), closed-form spring physics, procedural sound synthesis, beat grid synchronization, and headless frame-accurate Playwright/ffmpeg rendering. Use when building product reveal films, dynamic showreels, UI showcase animations, kinetic typography, or frame-accurate video exports.
---

# Motion Reel Studio

A deterministic, frame-accurate motion film pipeline combining HTML Canvas, closed-form physics, musical beat grids, and headless browser rendering.

## Core Render Contract

Every film is an HTML canvas application that exposes a deterministic seek function:
```javascript
window.seek = (t) => {
  // t is time in seconds (float)
  // Must be synchronous and purely deterministic
  // NO Date.now(), Math.random() (use seeded PRNG), or async operations in draw path
  draw(t);
};
```

## Tooling & Architecture

- **Renderer**: `node render.mjs --html <path> --w 1920 --h 1080 --fps 60 --dur <seconds> --out out/video.mp4`
- **Still Preview**: `node render.mjs --html <path> --frame <t_seconds> --png out/frame.png`
- **Physics & Easing**: `lib/motion.js`
  - `spring(t, { mass, stiffness, damping, from, to })`: Closed-form analytic harmonic oscillator (critically damped or underdamped).
  - `rng(seed)`: Seeded pseudo-random number generator.
  - `prog(t, start, end)`: Normalized progression `[0, 1]`.
  - `track(t, keyframes)`: Keyframe interpolation with easing curves.
  - `ease`: `out`, `inOut`, `in`, `outBack`.
- **Beat Grid Sync**:
  - Synthetic: `node grid.mjs --bpm 120 --bars 16 > beats.json`
  - Audio Analysis: `python beats.py track.wav` (uses librosa)
- **Sound Synthesis & Mixing**:
  - `node sfx.mjs cues.json out/score.wav <dur>`: Synthesizes clicks, ticks, piano tones, thumps, whooshes, and risers to 48kHz stereo WAV.
  - `python mix.py video.mp4 final.mp4 score.wav`: Normalizes audio to -14 LUFS and muxes AAC 256k with H.264 video.
- **QA & Critique**:
  - `node contact.mjs --html <path>`: Generates beat-synced contact stills for timeline critique.
  - `./qa.sh out/final.mp4`: Full verification (contact sheets, frame strips, aspect ratio and loop check).

## Standard Workflow

1. **Beat & Cue Alignment**: Set target BPM, generate beat grid (`beats.json`), and plan visual hitpoints.
2. **Canvas Scene Authoring**: Start from `templates/film.html`, importing helpers from `lib/motion.js`.
3. **Iterative Still Review**: Render key moments (`--frame <seconds>`) to verify composition, layout, and contrast.
4. **Motion Blur & Multi-pass Render**: Execute full render with subframe motion-blur (`--sub 2`) via Playwright and ffmpeg.
5. **Sound Design & Mix**: Generate cues, synthesize SFX, and mix to -14 LUFS.
6. **Final QA Check**: Review contact sheet and video loops.
