# Motion Studio — Studio Rules

## Render contract
- Films are HTML canvases driven by `window.seek(t)` where `t` is seconds. A headless browser captures each frame and ffmpeg encodes MP4.
- `window.seek` must be synchronous and deterministic. No `Date.now()` in draw path.

## Look
- Nunito variable for headings/UI; Espion Rounded Regular for "ONUM" in Donum logo; Inter/Noto fallbacks for Figma screens.
- Keep grain subtle; prefer yuv420p + CRF 16.

## Sound
- Score via `score.mjs` + `sfx.mjs` → 48kHz WAV; loudness-normalize to -14 LUFS via `mix.py`.

## Critique loop
- Contact sheet per beat (`contact.mjs`), strip, phone check, loop check, poster via `qa.sh`.
