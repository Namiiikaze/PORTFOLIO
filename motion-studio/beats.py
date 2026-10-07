#!/usr/bin/env python3
"""beats.py — beat & downbeat detection from a real music track (librosa)."""
import sys
import json
try:
    import librosa
    import numpy as np
except ImportError:
    print("Missing deps. Install: pip install numpy librosa soundfile", file=sys.stderr)
    sys.exit(1)

if len(sys.argv) < 2:
    print(f"Usage: {sys.argv[0]} track.wav [--out beats.json]", file=sys.stderr)
    sys.exit(1)

path = sys.argv[1]
out = None
if "--out" in sys.argv:
    out = sys.argv[sys.argv.index("--out") + 1]

y, sr = librosa.load(path)
tempo, beats_frames = librosa.beat.beat_track(y=y, sr=sr, units="frames")
beat_times = librosa.frames_to_time(beats_frames, sr=sr)
# Estimate downbeats via simple bar grouping (4/4 assumption)
beats = []
for i, t in enumerate(beat_times):
    beats.append({"t": float(f"{float(t):.6f}"), "beat": i, "bar": i // 4, "downbeat": i % 4 == 0})

result = {"bpm": float(tempo) if hasattr(tempo, '__float__') else float(tempo.item() if hasattr(tempo, 'item') else tempo), "beats": beats, "duration": float(len(y) / sr), "source": path}
js = json.dumps(result, indent=2)
if out:
    open(out, "w").write(js)
    print(f"Wrote {out} ({len(beats)} beats, ~{result['bpm']:.1f} BPM)")
else:
    print(js)
