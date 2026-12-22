import json
import math
import re
import struct
import subprocess
import wave

# 1. Extract 20.0s mono 22050Hz PCM wav via ffmpeg to compute 600 per-frame RMS energy values (30fps)
subprocess.run(
    [
        "ffmpeg", "-y", "-i",
        "brag-output/composition/assets/music/happy-beats-business-moves-vol-12-by-ende-dot-app.mp3",
        "-t", "20.0", "-ac", "1", "-ar", "22050", "-f", "wav",
        "brag-output/work/music20.wav",
    ],
    check=True,
    stdout=subprocess.DEVNULL,
    stderr=subprocess.DEVNULL,
)

with wave.open("brag-output/work/music20.wav", "rb") as wf:
    sr = wf.getframerate()
    nframes = wf.getnframes()
    raw = wf.readframes(nframes)
    samples = struct.unpack(f"<{nframes}h", raw)

fps = 30
total_frames = 600
spf = sr / fps
rms_list = []
for f in range(total_frames):
    s0 = int(f * spf)
    s1 = min(nframes, int((f + 1) * spf))
    if s1 <= s0:
        rms_list.append(0.0)
        continue
    acc = 0.0
    for v in samples[s0:s1]:
        nv = v / 32768.0
        acc += nv * nv
    rms_list.append(math.sqrt(acc / (s1 - s0)))

mx = max(rms_list) or 1.0
norm = [round(v / mx, 3) for v in rms_list]
# Gentle EMA smoothing so halo breathes organically, never strobes
smooth = []
prev = 0.0
for v in norm:
    prev = 0.72 * prev + 0.28 * v
    smooth.append(round(prev, 3))

with open("brag-output/composition/assets/audio-energy.js", "w", encoding="utf-8") as out:
    out.write("window.AUDIO_ENERGY = " + json.dumps(smooth) + ";\n")

# 2. Extract KALIMANTAN_HOLES directly from frontend/src/data/kalimantanGeo.js
with open("frontend/src/data/kalimantanGeo.js", "r", encoding="utf-8") as f:
    geo_src = f.read()

m = re.search(r"export\s+const\s+KALIMANTAN_HOLES\s*=\s*(\[[\s\S]*?\n\])", geo_src)
if not m:
    raise RuntimeError("Could not find KALIMANTAN_HOLES in kalimantanGeo.js")

with open("brag-output/composition/assets/kalimantan-path.js", "w", encoding="utf-8") as out:
    out.write("window.KALIMANTAN_HOLES = " + m.group(1) + ";\n")

print(f"audio-energy.js ({len(smooth)} frames, max={max(smooth)}) & kalimantan-path.js OK")
