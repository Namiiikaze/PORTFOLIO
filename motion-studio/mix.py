#!/usr/bin/env python3
"""mix.py — loudness-normalize to -14 LUFS and mux AAC 256k"""
import sys, subprocess, shutil, json, pathlib
if len(sys.argv) < 4:
    print(f"Usage: {sys.argv[0]} video.mp4 final.mp4 score.wav", file=sys.stderr)
    sys.exit(2)
video, final, wav = sys.argv[1], sys.argv[2], sys.argv[3]
try:
    import pyloudnorm, soundfile as sf, numpy as np
    data, sr = sf.read(wav)
    meter = pyloudnorm.Meter(sr)
    loud = meter.integrated_loudness(data)
    target = -14.0
    gain_db = target - loud
    # apply gain
    factor = 10 ** (gain_db / 20)
    data2 = (data * factor).clip(-1, 1)
    # write temp normalized wav
    tmp_wav = str(pathlib.Path(final).with_suffix('')) + '.norm.wav'
    sf.write(tmp_wav, data2, sr)
    print(f"Loudness {loud:.1f} LUFS -> {target} LUFS (gain {gain_db:+.1f} dB)")
except Exception as e:
    print(f"pyloudnorm normalize skipped ({e}), using original wav", file=sys.stderr)
    tmp_wav = wav

ffmpeg = shutil.which('ffmpeg') or 'ffmpeg'
# try to use ffmpeg-static if available via node
try:
    import json as _j
    res = subprocess.run(['node', '-e', "try{console.log(require('ffmpeg-static'))}catch(e){}"] , capture_output=True, text=True, cwd='motion-studio')
    if res.stdout.strip():
        ffmpeg = res.stdout.strip()
except: pass

cmd = [ffmpeg, '-y', '-i', video, '-i', tmp_wav, '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k', '-shortest', final]
print(' '.join(cmd))
r = subprocess.run(cmd)
sys.exit(r.returncode)
