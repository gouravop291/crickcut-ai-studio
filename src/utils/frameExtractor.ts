import type { KeyframeItem } from '../types';

const MAX_EDGE = 768;
const JPEG_QUALITY = 0.72;
const SEEK_TIMEOUT_MS = 3000;

function drawVideoToDataUrl(video: HTMLVideoElement): string {
  const vw = video.videoWidth || 1280;
  const vh = video.videoHeight || 720;
  const scale = Math.min(1, MAX_EDGE / Math.max(vw, vh));
  const w = Math.max(2, Math.round(vw * scale));
  const h = Math.max(2, Math.round(vh * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');
  ctx.drawImage(video, 0, 0, w, h);
  return canvas.toDataURL('image/jpeg', JPEG_QUALITY);
}

function seekVideoSafely(video: HTMLVideoElement, targetSec: number): Promise<void> {
  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      video.removeEventListener('seeked', onSeeked);
      clearTimeout(timer);
      resolve();
    };
    const onSeeked = () => finish();
    const timer = window.setTimeout(finish, SEEK_TIMEOUT_MS);
    video.addEventListener('seeked', onSeeked);
    try {
      video.currentTime = Math.max(0, Math.min(targetSec, Math.max(0, (video.duration || 1) - 0.05)));
    } catch {
      finish();
    }
  });
}

export async function extractSmartKeyframes(
  videoUrl: string,
  durationSec: number,
  mainHitSec: number
): Promise<KeyframeItem[]> {
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  video.src = videoUrl;

  await new Promise<void>((resolve, reject) => {
    const timer = window.setTimeout(() => resolve(), 5000);
    video.onloadedmetadata = () => {
      clearTimeout(timer);
      resolve();
    };
    video.onerror = () => {
      clearTimeout(timer);
      reject(new Error('Could not load video metadata for keyframe capture.'));
    };
  });

  const safeDur = Math.max(1, video.duration || durationSec || 8);
  const clamp = (t: number) => Number(Math.max(0, Math.min(safeDur - 0.05, t)).toFixed(2));

  const targets: Array<{ timeSec: number; label: string }> = [
    { timeSec: clamp(Math.max(0.4, mainHitSec - 3.5)), label: 'Opening' },
    { timeSec: clamp(mainHitSec - 1.5), label: 'Tension Build' },
    { timeSec: clamp(mainHitSec - 0.35), label: 'Pre-Impact' },
    { timeSec: clamp(mainHitSec), label: 'Bat Crack' },
    { timeSec: clamp(mainHitSec + 1.0), label: 'Ball Flight' },
    { timeSec: clamp(mainHitSec + 2.5), label: 'Payoff' },
  ];

  const unique: Array<{ timeSec: number; label: string }> = [];
  for (const t of targets) {
    if (unique.every((u) => Math.abs(u.timeSec - t.timeSec) > 0.25)) {
      unique.push(t);
    }
  }

  const frames: KeyframeItem[] = [];
  for (let i = 0; i < unique.length; i++) {
    await seekVideoSafely(video, unique[i].timeSec);
    try {
      const dataUrl = drawVideoToDataUrl(video);
      frames.push({
        id: `kf_${i + 1}_${Math.round(unique[i].timeSec * 100)}`,
        timeSec: unique[i].timeSec,
        label: unique[i].label,
        dataUrl,
      });
    } catch {
      // Skip unreadable frame gracefully
    }
  }

  video.removeAttribute('src');
  video.load();
  return frames;
}

export function grabCurrentVideoFrame(video: HTMLVideoElement, label = 'Custom Shot'): KeyframeItem {
  return {
    id: `kf_custom_${Date.now()}`,
    timeSec: Number(video.currentTime.toFixed(2)),
    label,
    dataUrl: drawVideoToDataUrl(video),
  };
}

export function generateDemoKeyframes(mainHitSec: number): KeyframeItem[] {
  const labels = ['Opening', 'Tension Build', 'Pre-Impact', 'Bat Crack', 'Ball Flight', 'Payoff'];
  const times = [0.6, Math.max(1, mainHitSec - 1.5), mainHitSec - 0.35, mainHitSec, mainHitSec + 1.0, mainHitSec + 2.5];

  return labels.map((label, idx) => {
    const c = document.createElement('canvas');
    c.width = 432;
    c.height = 768;
    const ctx = c.getContext('2d');
    if (ctx) {
      const grad = ctx.createLinearGradient(0, 0, 0, 768);
      if (idx < 3) {
        grad.addColorStop(0, '#0b1220');
        grad.addColorStop(1, '#1e293b');
      } else {
        grad.addColorStop(0, '#1e1b0f');
        grad.addColorStop(1, '#452b06');
      }
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 432, 768);

      ctx.fillStyle = 'rgba(226, 194, 144, 0.25)';
      ctx.beginPath();
      ctx.moveTo(150, 768);
      ctx.lineTo(282, 768);
      ctx.lineTo(235, 380);
      ctx.lineTo(197, 380);
      ctx.closePath();
      ctx.fill();

      const bx = 216 + idx * 18;
      const by = 520 - idx * 62;
      ctx.fillStyle = idx >= 3 ? '#F59E0B' : '#F43F5E';
      ctx.beginPath();
      ctx.arc(bx, by, idx === 3 ? 20 : 12, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 28px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(label.toUpperCase(), 216, 120);
      ctx.font = 'bold 20px monospace';
      ctx.fillStyle = '#F59E0B';
      ctx.fillText(`t = ${times[idx].toFixed(2)}s`, 216, 158);
    }
    return {
      id: `demo_kf_${idx + 1}`,
      timeSec: Number(times[idx].toFixed(2)),
      label,
      dataUrl: c.toDataURL('image/jpeg', 0.72),
    };
  });
}
