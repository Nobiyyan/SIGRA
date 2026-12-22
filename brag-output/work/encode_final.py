import os
import subprocess

ROOT = os.path.abspath("brag-output")
FRAMES = os.path.join(ROOT, "work", "frames", "frame_%04d.png")
ASSETS = os.path.join(ROOT, "composition", "assets")

MUSIC = os.path.join(ASSETS, "music", "happy-beats-business-moves-vol-12-by-ende-dot-app.mp3")
SFX_SOFT = os.path.join(ASSETS, "sfx", "impact", "impactSoft_medium_001.ogg")
SFX_BELL = os.path.join(ASSETS, "sfx", "impact", "impactBell_heavy_000.ogg")
SFX_CLICK = os.path.join(ASSETS, "sfx", "interface", "click_003.ogg")
SFX_CARD = os.path.join(ASSETS, "sfx", "casino", "card-slide-1.ogg")

MIXED_WAV = os.path.join(ROOT, "work", "soundtrack.wav")
RAW_MP4 = os.path.join(ROOT, "work", "brag_raw.mp4")
POSTER_JPG = os.path.join(ROOT, "brag.jpg")
FINAL_MP4 = os.path.join(ROOT, "brag.mp4")

sfx_events = [
    (SFX_SOFT, 520, 0.50),
    (SFX_SOFT, 3270, 0.48),
    (SFX_CLICK, 4390, 0.42),
    (SFX_CLICK, 4910, 0.42),
    (SFX_CLICK, 5340, 0.42),
    (SFX_CLICK, 6000, 0.50),
    (SFX_SOFT, 8720, 0.55),
    (SFX_CARD, 9270, 0.42),
    (SFX_CARD, 9810, 0.42),
    (SFX_CARD, 10350, 0.42),
    (SFX_SOFT, 13090, 0.55),
    (SFX_CLICK, 14730, 0.55),
    (SFX_BELL, 17450, 0.68),
]

# 1. Build clean stereo 48kHz soundtrack (music bed + beat-locked SFX)
cmd_audio = ["ffmpeg", "-y", "-i", MUSIC]
for path, _, _ in sfx_events:
    cmd_audio += ["-i", path]

filters = [
    "[0:a]aformat=sample_rates=48000:channel_layouts=stereo,atrim=0:20.0,asetpts=PTS-STARTPTS,volume=0.32,afade=t=in:st=0:d=0.4,afade=t=out:st=18.5:d=1.5[m0]"
]
mix_inputs = ["[m0]"]
for idx, (_, delay_ms, vol) in enumerate(sfx_events, start=1):
    tag = f"s{idx}"
    filters.append(
        f"[{idx}:a]aformat=sample_rates=48000:channel_layouts=stereo,volume={vol},adelay={delay_ms}|{delay_ms}[{tag}]"
    )
    mix_inputs.append(f"[{tag}]")

filters.append(
    f"{''.join(mix_inputs)}amix=inputs={len(mix_inputs)}:duration=first:dropout_transition=0:normalize=0,alimiter=limit=0.92[aout]"
)

cmd_audio += [
    "-filter_complex", ";".join(filters),
    "-map", "[aout]",
    "-t", "20.0",
    "-c:a", "pcm_s16le",
    MIXED_WAV,
]
print("Mixing soundtrack...")
subprocess.run(cmd_audio, check=True)

# 2. Encode 600 PNG frames + soundtrack to raw MP4
cmd_enc = [
    "ffmpeg", "-y",
    "-framerate", "30",
    "-i", FRAMES,
    "-i", MIXED_WAV,
    "-c:v", "libx264",
    "-crf", "18",
    "-preset", "medium",
    "-pix_fmt", "yuv420p",
    "-c:a", "aac",
    "-b:a", "192k",
    "-shortest",
    RAW_MP4,
]
print("Encoding raw MP4...")
subprocess.run(cmd_enc, check=True)

# 3. Extract strongest settled poster frame (Scene 2 live Kalimantan map @ 6.60s)
subprocess.run(
    ["ffmpeg", "-y", "-ss", "6.60", "-i", RAW_MP4, "-frames:v", "1", "-q:v", "2", POSTER_JPG],
    check=True,
)
print("Extracted poster:", POSTER_JPG)

# 4. Bake poster into frame 0 of final brag.mp4 (preserves exact 600 frames & audio sync)
subprocess.run(
    [
        "ffmpeg", "-y",
        "-i", RAW_MP4,
        "-i", POSTER_JPG,
        "-filter_complex", "[0:v][1:v]overlay=0:0:enable='eq(n,0)'[v]",
        "-map", "[v]",
        "-map", "0:a?",
        "-c:v", "libx264",
        "-crf", "18",
        "-preset", "slow",
        "-pix_fmt", "yuv420p",
        "-c:a", "copy",
        "-movflags", "+faststart",
        FINAL_MP4,
    ],
    check=True,
)
print("Baked final video:", FINAL_MP4)

# 5. Verify final MP4 streams, duration, and frame count
probe = subprocess.run(
    [
        "ffprobe", "-v", "error",
        "-select_streams", "v:0",
        "-count_frames",
        "-show_entries", "stream=width,height,r_frame_rate,nb_read_frames,duration",
        "-of", "default=noprint_wrappers=1",
        FINAL_MP4,
    ],
    capture_output=True,
    text=True,
    check=True,
)
print("FFprobe video:\n" + probe.stdout.strip())
print("Final size (MB):", round(os.path.getsize(FINAL_MP4) / (1024 * 1024), 2))
