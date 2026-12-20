import type { BatCrackPeak, HighlightSegment } from '../types';

export interface MotionSample {
  timeSec: number;
  energy: number;
}

function seekSafely(video: HTMLVideoElement, targetSec: number): Promise<void> {
  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      video.removeEventListener('seeked', onSeek);
      clearTimeout(timer);
      resolve();
    };
    const onSeek = () => finish();
    const timer = window.setTimeout(finish, 1800);
    video.addEventListener('seeked', onSeek);
    try {
      video.currentTime = Math.max(0, Math.min(targetSec, Math.max(0, (video.duration || 1) - 0.05)));
    } catch {
      finish();
    }
  });
}

/**
 * Lightweight 160x90 motion-energy scanner for mobile browsers.
 * Measures mean absolute luminance difference between sampled timestamps.
 */
export async function scanVideoMotion(
  videoUrl: string,
  durationSec: number,
  maxSamples = 20
): Promise<MotionSample[]> {
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  video.src = videoUrl;

  await new Promise<void>((resolve) => {
    const timer = window.setTimeout(resolve, 4000);
    video.onloadedmetadata = () => {
      clearTimeout(timer);
      resolve();
    };
    video.onerror = () => {
      clearTimeout(timer);
      resolve();
    };
  });

  const safeDur = Math.max(1, video.duration || durationSec || 8);
  const count = Math.min(maxSamples, Math.max(6, Math.floor(safeDur)));
  const step = safeDur / count;

  const canvas = document.createElement('canvas');
  canvas.width = 160;
  canvas.height = 90;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return [];

  let prevData: Uint8ClampedArray | null = null;
  const raw: MotionSample[] = [];

  for (let i = 0; i < count; i++) {
    const t = Number((i * step + step * 0.2).toFixed(2));
    await seekSafely(video, t);
    try {
      ctx.drawImage(video, 0, 0, 160, 90);
      const img = ctx.getImageData(0, 0, 160, 90).data;
      if (prevData) {
        let diff = 0;
        // Sample every 16th byte (4th pixel) for speed
        for (let p = 0; p < img.length; p += 16) {
          diff += Math.abs(img[p] - prevData[p]);
        }
        raw.push({ timeSec: t, energy: diff / (img.length / 16) });
      }
      prevData = new Uint8ClampedArray(img);
    } catch {
      // Skip frame safely
    }
  }

  video.removeAttribute('src');
  video.load();

  const maxE = Math.max(1, ...raw.map((r) => r.energy));
  return raw.map((r) => ({ timeSec: r.timeSec, energy: Number((r.energy / maxE).toFixed(3)) }));
}

function crowdRoarScore(waveform: number[], hitSec: number, durationSec: number): number {
  if (waveform.length === 0 || durationSec <= 0) return 0.4;
  const startIdx = Math.floor((Math.max(0, hitSec + 0.25) / durationSec) * waveform.length);
  const endIdx = Math.min(waveform.length, Math.floor((Math.min(durationSec, hitSec + 2.0) / durationSec) * waveform.length));
  if (endIdx <= startIdx) return 0.3;
  let sum = 0;
  for (let i = startIdx; i < endIdx; i++) sum += waveform[i];
  return Math.max(0, Math.min(1, sum / (endIdx - startIdx)));
}

function nearestMotionScore(motion: MotionSample[], t: number): number {
  if (motion.length === 0) return 0.5;
  let best = 0;
  for (const m of motion) {
    if (Math.abs(m.timeSec - t) <= 1.8) {
      best = Math.max(best, m.energy);
    }
  }
  return best;
}

/**
 * Combines bat-crack peaks, post-hit crowd roar surge, and motion spikes
 * into ranked, non-overlapping auto-cut HighlightSegments (zero dead air).
 */
export function buildAutoHighlightSegments(
  peaks: BatCrackPeak[],
  waveform: number[],
  durationSec: number,
  motion: MotionSample[] = [],
  maxSegments = 4
): HighlightSegment[] {
  const safeDur = Math.max(2, durationSec);
  const candidates: Array<{ hitSec: number; score: number; label: string }> = [];

  for (const p of peaks) {
    const roar = crowdRoarScore(waveform, p.timeSec, safeDur);
    const mot = nearestMotionScore(motion, p.timeSec);
    const hype = Math.round(Math.min(100, (p.strength * 0.5 + roar * 0.25 + mot * 0.25) * 100));
    candidates.push({
      hitSec: p.timeSec,
      score: hype,
      label: hype >= 82 ? 'Main Highlight' : hype >= 60 ? 'Big Moment' : 'Action Cut',
    });
  }

  // Fallback if no peaks detected: pick top motion spike or midpoint
  if (candidates.length === 0) {
    const topMotion = [...motion].sort((a, b) => b.energy - a.energy)[0];
    const hitSec = topMotion ? topMotion.timeSec : Number((safeDur * 0.5).toFixed(2));
    candidates.push({
      hitSec,
      score: topMotion ? Math.round(topMotion.energy * 90) : 70,
      label: 'Auto Best Scene',
    });
  }

  candidates.sort((a, b) => b.score - a.score);

  const selected: HighlightSegment[] = [];
  for (let i = 0; i < candidates.length && selected.length < maxSegments; i++) {
    const c = candidates[i];
    const start = Number(Math.max(0, c.hitSec - 2.3).toFixed(2));
    const end = Number(Math.min(safeDur, c.hitSec + 2.7).toFixed(2));
    const overlaps = selected.some((s) => !(end <= s.start + 0.3 || start >= s.end - 0.3));
    if (!overlaps && end - start >= 1.2) {
      selected.push({
        id: `seg_${selected.length + 1}_${Math.round(c.hitSec * 10)}`,
        start,
        end,
        hitSec: Number(c.hitSec.toFixed(2)),
        score: c.score,
        label: selected.length === 0 ? 'Main Highlight' : c.label,
        speed: selected.length === 0 ? 1.0 : 1.08,
        included: true,
      });
    }
  }

  return selected.sort((a, b) => a.start - b.start);
}
