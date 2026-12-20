import type { EditPlanV1 } from '../types';
import { createDefaultAudioMaster, generatePresetTimeline } from '../utils/fxPresets';

export const DEMO_DURATION_SEC = 10.0;
export const DEMO_MAIN_HIT_SEC = 4.2;

export function createDemoEditPlan(): EditPlanV1 {
  const beats = [4.2, 4.65, 5.11, 5.56, 6.02, 6.47, 6.93, 7.38, 7.84, 8.29, 8.75, 9.2];
  const { fxCues, speedRamps } = generatePresetTimeline('comeback_gold', DEMO_MAIN_HIT_SEC, DEMO_DURATION_SEC, beats);

  return {
    schemaVersion: '1.0',
    createdAt: new Date().toISOString(),
    appName: 'CrickCut AI',
    sources: {
      videoFilename: 'demo_final_over_six.mp4',
      musicFilename: 'demo_phonk_132bpm.wav',
      driveFolder: '/content/drive/MyDrive/CrickCut/',
      videoDurationSec: DEMO_DURATION_SEC,
      musicDurationSec: 12.0,
      musicBpm: 132,
    },
    trim: {
      inSec: 0,
      outSec: DEMO_DURATION_SEC,
    },
    crop9x16: {
      centerX: 0.5,
      centerY: 0.5,
      outputWidth: 1080,
      outputHeight: 1920,
      fps: 60,
    },
    sync: {
      mainHitSec: DEMO_MAIN_HIT_SEC,
      musicDropSec: 4.2,
      musicOffsetSec: 0,
      beatTimesSec: beats,
      batCrackPeaks: [
        { id: 'demo_crack_1', timeSec: DEMO_MAIN_HIT_SEC, strength: 1.0, label: 'Sharpest Crack' },
        { id: 'demo_crack_2', timeSec: 1.85, strength: 0.42, label: 'Peak #2' },
        { id: 'demo_crack_3', timeSec: 7.38, strength: 0.36, label: 'Crowd Pop' },
      ],
      clipAudioGain: 1.35,
      musicAudioGain: 0.9,
    },
    directorMeta: {
      momentType: 'comeback',
      comebackMode: true,
      hookText: 'FINAL OVER... IMPOSSIBLE?',
      titleSuggestion: 'They Thought It Was Over | 102M Comeback Six',
      editorNotes:
        'Builds cold tension for 3s, dips to 0.45x slow-mo right before the crack, then slams white flash + RGB split + warm gold comeback grade.',
      routedVia: 'demo-director',
      language: 'Hinglish',
    },
    audioMaster: createDefaultAudioMaster(),
    speedRamps,
    fxPreset: 'comeback_gold',
    fxCues,
    captions: [
      {
        id: 'cap_demo_1',
        start: 0.2,
        end: 2.3,
        text: 'FINAL OVER... IMPOSSIBLE?',
        style: 'hook',
        position: 'top',
        animation: 'pop',
      },
      {
        id: 'cap_demo_2',
        start: 2.4,
        end: 4.1,
        text: '6 NEEDED OFF 1 BALL',
        style: 'tension',
        position: 'upper_mid',
        animation: 'slide_up',
      },
      {
        id: 'cap_demo_3',
        start: 4.2,
        end: 6.1,
        text: 'BOOM! 102M SIX',
        style: 'impact',
        position: 'center',
        animation: 'slam',
      },
      {
        id: 'cap_demo_4',
        start: 6.3,
        end: 9.4,
        text: 'COMEBACK COMPLETE',
        style: 'comeback',
        position: 'lower_mid',
        animation: 'glow_fade',
      },
    ],
    watermark: {
      enabled: true,
      type: 'text',
      text: 'CRICKRUSH',
      opacity: 0.72,
      sizePct: 100,
      corner: 'top_right',
      floatDrift: true,
    },
  };
}

export function drawDemoMatchFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  mainHitSec: number
): void {
  const postHit = t >= mainHitSec;
  const hitDelta = Math.max(0, t - mainHitSec);

  const sky = ctx.createLinearGradient(0, 0, 0, h);
  if (postHit) {
    sky.addColorStop(0, '#171107');
    sky.addColorStop(0.45, '#2b1e0a');
    sky.addColorStop(1, '#0c2319');
  } else {
    sky.addColorStop(0, '#070b14');
    sky.addColorStop(0.5, '#111c33');
    sky.addColorStop(1, '#091a16');
  }
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  for (const fx of [0.16, 0.84]) {
    const beam = ctx.createRadialGradient(w * fx, h * 0.14, 4, w * fx, h * 0.14, w * 0.7);
    beam.addColorStop(0, postHit ? 'rgba(251, 191, 36, 0.42)' : 'rgba(148, 163, 184, 0.25)');
    beam.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = beam;
    ctx.fillRect(0, 0, w, h * 0.7);
  }
  ctx.restore();

  const crowdPulse = postHit ? 0.5 + 0.5 * Math.sin(t * 14) : 0.15 + 0.1 * Math.sin(t * 3);
  ctx.fillStyle = postHit
    ? `rgba(245, 158, 11, ${0.08 + crowdPulse * 0.12})`
    : `rgba(56, 189, 248, ${0.04 + crowdPulse * 0.05})`;
  ctx.fillRect(0, h * 0.34, w, h * 0.16);

  for (let i = 0; i < 42; i++) {
    const cx = ((i * 37) % 100) * (w / 100);
    const cy = h * 0.38 + Math.sin(i * 1.7 + (postHit ? t * 12 : t * 1.5)) * (postHit ? 10 : 2);
    ctx.fillStyle = postHit && i % 3 === 0 ? 'rgba(251, 191, 36, 0.65)' : 'rgba(203, 213, 225, 0.22)';
    ctx.beginPath();
    ctx.arc(cx, cy, postHit ? 3 : 2, 0, Math.PI * 2);
    ctx.fill();
  }

  const grass = ctx.createLinearGradient(0, h * 0.48, 0, h);
  grass.addColorStop(0, postHit ? '#0f3d28' : '#0b2a1f');
  grass.addColorStop(1, '#051510');
  ctx.fillStyle = grass;
  ctx.fillRect(0, h * 0.48, w, h * 0.52);

  ctx.strokeStyle = postHit ? 'rgba(245, 158, 11, 0.7)' : 'rgba(226, 232, 240, 0.35)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(w * 0.5, h * 0.53, w * 0.62, h * 0.08, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = postHit ? '#c9a66b' : '#8c7e65';
  ctx.globalAlpha = 0.75;
  ctx.beginPath();
  ctx.moveTo(w * 0.31, h);
  ctx.lineTo(w * 0.69, h);
  ctx.lineTo(w * 0.56, h * 0.52);
  ctx.lineTo(w * 0.44, h * 0.52);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;

  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(w * 0.34, h * 0.78);
  ctx.lineTo(w * 0.66, h * 0.78);
  ctx.stroke();

  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 3;
  for (const sx of [-10, 0, 10]) {
    ctx.beginPath();
    ctx.moveTo(w * 0.5 + sx, h * 0.86);
    ctx.lineTo(w * 0.5 + sx, h * 0.78);
    ctx.stroke();
  }

  const swingProgress = Math.max(0, Math.min(1, (t - (mainHitSec - 0.35)) / 0.45));
  const batAngle = -2.2 + swingProgress * 3.1;
  ctx.save();
  ctx.translate(w * 0.43, h * 0.74);
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(0, -48, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(-11, -35, 22, 46);
  ctx.fillRect(-10, 11, 8, 30);
  ctx.fillRect(2, 11, 8, 30);

  ctx.translate(8, -12);
  ctx.rotate(batAngle);
  ctx.fillStyle = postHit ? '#fcd34d' : '#d6b481';
  ctx.fillRect(-4, -56, 8, 56);
  ctx.restore();

  let ballX = w * 0.52;
  let ballY = h * 0.56;
  let ballR = 6;
  if (!postHit) {
    const p = Math.max(0, Math.min(1, (t - Math.max(0, mainHitSec - 2.2)) / 2.2));
    ballX = w * 0.52 - p * (w * 0.05);
    ballY = h * 0.53 + p * (h * 0.2);
    ballR = 4 + p * 6;
  } else {
    const p = Math.min(1, hitDelta / 2.4);
    ballX = w * 0.47 + p * (w * 0.34);
    ballY = h * 0.72 - Math.sin(p * Math.PI * 0.78) * (h * 0.56);
    ballR = Math.max(3, 12 - p * 8);

    ctx.strokeStyle = 'rgba(245, 158, 11, 0.75)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(w * 0.47, h * 0.72);
    ctx.quadraticCurveTo(w * 0.56, h * 0.14, ballX, ballY);
    ctx.stroke();

    if (hitDelta < 0.7) {
      const rp = hitDelta / 0.7;
      ctx.strokeStyle = `rgba(253, 224, 71, ${1 - rp})`;
      ctx.lineWidth = 4 * (1 - rp);
      ctx.beginPath();
      ctx.arc(w * 0.47, h * 0.72, 14 + rp * 110, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  ctx.fillStyle = postHit ? '#fde047' : '#f43f5e';
  ctx.beginPath();
  ctx.arc(ballX, ballY, ballR, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(9, 12, 18, 0.55)';
  ctx.fillRect(12, 12, 118, 24);
  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 11px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('DEMO MATCH CLIP', 20, 28);
}
