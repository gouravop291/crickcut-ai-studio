import type { EditPlanV1 } from '../types';

export function generateColabPythonScript(plan: EditPlanV1): string {
  const driveDir = (plan.sources.driveFolder || '/content/drive/MyDrive/CrickCut/').replace(/\/+$/, '');
  const ffmpegChain = plan.audioMaster.ffmpegFilterString;

  return `#!/usr/bin/env python3
"""
CrickCut AI — Companion Google Colab 1080p60 Renderer
Generated for: ${plan.sources.videoFilename}
Schema Version: ${plan.schemaVersion}

Colab Quick Setup:
  !pip install -q opencv-python-headless pillow librosa soundfile numpy
  from google.colab import drive
  drive.mount('/content/drive')
  !python render_cricket_edit.py
"""

import json
import math
import os
import subprocess
import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

DRIVE_DIR = "${driveDir}"
PLAN_PATH = os.path.join(DRIVE_DIR, "edit_plan.json")
VIDEO_PATH = os.path.join(DRIVE_DIR, "${plan.sources.videoFilename}")
MUSIC_PATH = os.path.join(DRIVE_DIR, "${plan.sources.musicFilename}")
OUTPUT_PATH = os.path.join(DRIVE_DIR, "crickcut_final_1080p60.mp4")

def load_font(size: int) -> ImageFont.FreeTypeFont:
    candidates = [
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
        "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf",
    ]
    for path in candidates:
        if os.path.exists(path):
            return ImageFont.truetype(path, size)
    return ImageFont.load_default()

def active_cues(cues, t: float):
    return [c for c in cues if c["start"] <= t <= c["end"]]

def apply_float_warp(frame: np.ndarray, zoom: float, dx: float, dy: float) -> np.ndarray:
    """Float-precision affine transform avoiding integer zoompan jitter."""
    h, w = frame.shape[:2]
    cx, cy = w * 0.5, h * 0.5
    mat = np.array([
        [zoom, 0.0, (1.0 - zoom) * cx + dx],
        [0.0, zoom, (1.0 - zoom) * cy + dy],
    ], dtype=np.float32)
    return cv2.warpAffine(frame, mat, (w, h), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT_101)

def apply_rgb_split(frame: np.ndarray, shift_px: int) -> np.ndarray:
    if shift_px <= 0:
        return frame
    b, g, r = cv2.split(frame)
    r_shifted = np.roll(r, shift_px, axis=1)
    b_shifted = np.roll(b, -shift_px, axis=1)
    return cv2.merge((b_shifted, g, r_shifted))

def apply_color_grade(frame: np.ndarray, dark_amt: float, gold_amt: float) -> np.ndarray:
    out = frame.astype(np.float32)
    if dark_amt > 0.01:
        gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY).astype(np.float32)
        gray3 = np.stack([gray, gray, gray], axis=-1)
        out = out * (1.0 - 0.55 * dark_amt) + gray3 * (0.55 * dark_amt)
        out[:, :, 0] += 14.0 * dark_amt
        out *= (1.0 - 0.22 * dark_amt)
    if gold_amt > 0.01:
        out[:, :, 2] += 18.0 * gold_amt
        out[:, :, 1] += 8.0 * gold_amt
        out = (out - 128.0) * (1.0 + 0.14 * gold_amt) + 128.0
    return np.clip(out, 0, 255).astype(np.uint8)

def draw_caption(frame: np.ndarray, cap: dict) -> np.ndarray:
    img = Image.fromarray(cv2.cvtColor(frame, cv2.COLOR_BGR2RGB))
    draw = ImageDraw.Draw(img)
    w, h = img.size
    style = cap.get("style", "impact")
    pos = cap.get("position", "center")
    text = str(cap.get("text", "")).upper()

    font_size = 78 if style == "impact" else (62 if style == "hook" else 56)
    font = load_font(font_size)

    y_map = {"top": int(h * 0.14), "upper_mid": int(h * 0.30), "center": int(h * 0.48), "lower_mid": int(h * 0.68)}
    y = y_map.get(pos, int(h * 0.48))

    color_map = {
        "hook": (251, 191, 36),
        "tension": (203, 213, 225),
        "impact": (255, 255, 255),
        "comeback": (245, 158, 11),
        "stat": (34, 211, 238),
    }
    fill = color_map.get(style, (255, 255, 255))

    bbox = draw.textbbox((0, 0), text, font=font)
    tw = bbox[2] - bbox[0]
    x = max(48, (w - tw) // 2)

    draw.text((x, y), text, font=font, fill=fill, stroke_width=8, stroke_fill=(9, 12, 18))
    return cv2.cvtColor(np.array(img), cv2.COLOR_RGB2BGR)

def main():
    with open(PLAN_PATH, "r", encoding="utf-8") as f:
        plan = json.load(f)

    out_w = int(plan["crop9x16"].get("outputWidth", 1080))
    out_h = int(plan["crop9x16"].get("outputHeight", 1920))
    out_fps = int(plan["crop9x16"].get("fps", 60))
    cx_norm = float(plan["crop9x16"].get("centerX", 0.5))
    cy_norm = float(plan["crop9x16"].get("centerY", 0.5))
    in_sec = float(plan["trim"]["inSec"])
    out_sec = float(plan["trim"]["outSec"])
    fx_cues = plan.get("fxCues", [])
    captions = plan.get("captions", [])

    temp_video = os.path.join(DRIVE_DIR, "_tmp_video_only.mp4")
    cap = cv2.VideoCapture(VIDEO_PATH)
    src_fps = cap.get(cv2.CAP_PROP_FPS) or 30.0
    src_w = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
    src_h = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))

    target_aspect = out_w / out_h
    if src_w / max(1, src_h) > target_aspect:
        crop_h = src_h
        crop_w = int(src_h * target_aspect)
    else:
        crop_w = src_w
        crop_h = int(src_w / target_aspect)
    x0 = int(np.clip(src_w * cx_norm - crop_w / 2, 0, max(0, src_w - crop_w)))
    y0 = int(np.clip(src_h * cy_norm - crop_h / 2, 0, max(0, src_h - crop_h)))

    fourcc = cv2.VideoWriter_fourcc(*"mp4v")
    writer = cv2.VideoWriter(temp_video, fourcc, out_fps, (out_w, out_h))

    duration = max(0.5, out_sec - in_sec)
    total_frames = int(duration * out_fps)

    for i in range(total_frames):
        t = in_sec + i / out_fps
        cap.set(cv2.CAP_PROP_POS_FRAMES, int(t * src_fps))
        ok, frame = cap.read()
        if not ok:
            break

        cropped = frame[y0:y0 + crop_h, x0:x0 + crop_w]
        resized = cv2.resize(cropped, (out_w, out_h), interpolation=cv2.INTER_CUBIC)

        active = active_cues(fx_cues, t)
        dark_amt = max([c["intensity"] for c in active if c["type"] == "dark_grade"], default=0.0)
        gold_amt = max([c["intensity"] for c in active if c["type"] == "gold_pop"], default=0.0)
        punch = max([c["intensity"] for c in active if c["type"] == "punch_zoom"], default=0.0)
        shake = max([c["intensity"] for c in active if c["type"] == "shake"], default=0.0)
        rgb = max([c["intensity"] for c in active if c["type"] == "rgb_split"], default=0.0)
        flash = max([c["intensity"] for c in active if c["type"] == "flash"], default=0.0)

        zoom = 1.0 + (0.08 * punch) + (0.04 * dark_amt)
        dx = math.sin(t * 72.0) * 18.0 * shake if shake > 0 else 0.0
        dy = math.cos(t * 64.0) * 14.0 * shake if shake > 0 else 0.0

        out_frame = apply_float_warp(resized, zoom, dx, dy)
        out_frame = apply_color_grade(out_frame, dark_amt, gold_amt)
        if rgb > 0.05:
            out_frame = apply_rgb_split(out_frame, int(10 * rgb))
        if flash > 0.05:
            out_frame = np.clip(out_frame.astype(np.float32) + 210.0 * flash * 0.45, 0, 255).astype(np.uint8)

        for c in active_cues(captions, t):
            out_frame = draw_caption(out_frame, c)

        writer.write(out_frame)

    cap.release()
    writer.release()

    master_filter = plan.get("audioMaster", {}).get("ffmpegFilterString", "${ffmpegChain}")
    clip_gain = float(plan["sync"].get("clipAudioGain", 1.35))
    music_gain = float(plan["sync"].get("musicAudioGain", 0.9))
    music_offset = float(plan["sync"].get("musicOffsetSec", 0.0))

    if os.path.exists(MUSIC_PATH):
        delay_ms = max(0, int(-music_offset * 1000))
        trim_start = max(0.0, music_offset)
        cmd = [
            "ffmpeg", "-y",
            "-i", temp_video,
            "-ss", str(in_sec), "-t", str(duration), "-i", VIDEO_PATH,
            "-ss", str(trim_start), "-t", str(duration), "-i", MUSIC_PATH,
            "-filter_complex",
            f"[1:a]volume={clip_gain},equalizer=f=3200:t=q:w=1.2:g={plan['audioMaster'].get('crackBoostDb', 4)}[clip];"
            f"[2:a]adelay={delay_ms}|{delay_ms},volume={music_gain},{master_filter}[mus];"
            f"[clip][mus]amix=inputs=2:duration=first:dropout_transition=0[aout]",
            "-map", "0:v:0", "-map", "[aout]",
            "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p",
            "-c:a", "aac", "-b:a", "192k", "-shortest", OUTPUT_PATH
        ]
    else:
        cmd = [
            "ffmpeg", "-y",
            "-i", temp_video,
            "-ss", str(in_sec), "-t", str(duration), "-i", VIDEO_PATH,
            "-filter_complex", f"[1:a]volume={clip_gain},{master_filter}[aout]",
            "-map", "0:v:0", "-map", "[aout]",
            "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p",
            "-c:a", "aac", "-b:a", "192k", "-shortest", OUTPUT_PATH
        ]

    print("Running FFmpeg master mux...")
    subprocess.run(cmd, check=True)
    print(f"Done! Exported to: {OUTPUT_PATH}")

if __name__ == "__main__":
    main()
`;
}
