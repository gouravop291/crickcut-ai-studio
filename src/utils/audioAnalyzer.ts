import type { AudioAnalysisResult, BatCrackPeak, DemoBeatId, MusicAnalysisResult, SensitivityLevel } from '../types';

function computeWaveform(samples: Float32Array, bars = 280): number[] {
  const step = Math.max(1, Math.floor(samples.length / bars));
  const out: number[] = [];
  let maxPeak = 0.0001;
  for (let i = 0; i < bars; i++) {
    const start = i * step;
    const end = Math.min(samples.length, start + step);
    let peak = 0;
    for (let j = start; j < end; j++) {
      const v = Math.abs(samples[j]);
      if (v > peak) peak = v;
    }
    out.push(peak);
    if (peak > maxPeak) maxPeak = peak;
  }
  return out.map((v) => Number((v / maxPeak).toFixed(3)));
}

function getSensitivityMultiplier(sensitivity: SensitivityLevel): number {
  if (sensitivity === 'low') return 2.8;
  if (sensitivity === 'high') return 1.55;
  return 2.1;
}

async function decodeBlobToAudioBuffer(file: File): Promise<AudioBuffer> {
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) throw new Error('Web Audio API is not supported in this browser.');
  const ctx = new AudioCtx();
  try {
    const arrayBuffer = await file.arrayBuffer();
    const decoded = await ctx.decodeAudioData(arrayBuffer.slice(0));
    return decoded;
  } finally {
    await ctx.close().catch(() => {});
  }
}

export async function analyzeClipBatCracks(
  file: File,
  sensitivity: SensitivityLevel = 'balanced'
): Promise<AudioAnalysisResult> {
  try {
    const decoded = await decodeBlobToAudioBuffer(file);
    const durationSec = decoded.duration;
    const rawMono = decoded.getChannelData(0);
    const waveform = computeWaveform(rawMono, 280);

    let maxRaw = 0;
    for (let i = 0; i < rawMono.length; i += 64) {
      const a = Math.abs(rawMono[i]);
      if (a > maxRaw) maxRaw = a;
    }
    if (maxRaw < 0.002) {
      return { waveform, peaks: [], durationSec, silent: true };
    }

    const targetRate = 22050;
    const frameCount = Math.max(1, Math.floor(durationSec * targetRate));
    const offline = new OfflineAudioContext(1, frameCount, targetRate);

    const src = offline.createBufferSource();
    src.buffer = decoded;

    const hp = offline.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 800;
    hp.Q.value = 0.707;

    const lp = offline.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 6000;
    lp.Q.value = 0.707;

    src.connect(hp);
    hp.connect(lp);
    lp.connect(offline.destination);
    src.start(0);

    const filteredBuffer = await offline.startRendering();
    const data = filteredBuffer.getChannelData(0);

    const winSize = Math.floor(targetRate * 0.012);
    const hopSize = Math.floor(targetRate * 0.005);
    const numFrames = Math.max(1, Math.floor((data.length - winSize) / hopSize));
    const rms = new Float32Array(numFrames);
    const flux = new Float32Array(numFrames);

    for (let f = 0; f < numFrames; f++) {
      const start = f * hopSize;
      let sum = 0;
      for (let j = 0; j < winSize; j++) {
        const s = data[start + j];
        sum += s * s;
      }
      rms[f] = Math.sqrt(sum / winSize);
    }

    let meanFlux = 0;
    for (let f = 3; f < numFrames; f++) {
      const prevAvg = (rms[f - 1] + rms[f - 2] + rms[f - 3]) / 3;
      const diff = rms[f] - prevAvg;
      flux[f] = diff > 0 ? diff * (1 + rms[f] * 2) : 0;
      meanFlux += flux[f];
    }
    meanFlux /= Math.max(1, numFrames - 3);

    let variance = 0;
    for (let f = 3; f < numFrames; f++) {
      const d = flux[f] - meanFlux;
      variance += d * d;
    }
    const stdFlux = Math.sqrt(variance / Math.max(1, numFrames - 3));
    const threshold = meanFlux + getSensitivityMultiplier(sensitivity) * stdFlux;

    const minSpacingFrames = Math.floor(0.35 / 0.005);
    const candidates: Array<{ frame: number; score: number }> = [];

    for (let f = 4; f < numFrames - 2; f++) {
      const val = flux[f];
      if (val <= threshold) continue;
      if (val >= flux[f - 1] && val >= flux[f + 1]) {
        candidates.push({ frame: f, score: val });
      }
    }

    candidates.sort((a, b) => b.score - a.score);

    const picked: Array<{ frame: number; score: number }> = [];
    for (const c of candidates) {
      if (picked.every((p) => Math.abs(p.frame - c.frame) >= minSpacingFrames)) {
        picked.push(c);
        if (picked.length >= 6) break;
      }
    }

    const maxScore = picked[0]?.score || 1;
    const peaks: BatCrackPeak[] = picked.map((p, idx) => {
      const timeSec = Number(((p.frame * hopSize) / targetRate).toFixed(2));
      const strength = Number(Math.max(0.2, Math.min(1, p.score / maxScore)).toFixed(2));
      return {
        id: `crack_${idx + 1}_${Math.round(timeSec * 100)}`,
        timeSec,
        strength,
        label: idx === 0 ? 'Sharpest Crack' : `Peak #${idx + 1}`,
      };
    });

    return { waveform, peaks, durationSec, silent: false };
  } catch (err) {
    throw new Error(
      err instanceof Error ? `Audio decode failed: ${err.message}` : 'Unable to analyze clip audio.'
    );
  }
}

export async function analyzeMusicBassDrop(file: File): Promise<MusicAnalysisResult> {
  const decoded = await decodeBlobToAudioBuffer(file);
  const durationSec = decoded.duration;
  const waveform = computeWaveform(decoded.getChannelData(0), 280);

  const targetRate = 11025;
  const frameCount = Math.max(1, Math.floor(durationSec * targetRate));
  const offline = new OfflineAudioContext(1, frameCount, targetRate);

  const src = offline.createBufferSource();
  src.buffer = decoded;

  const lp = offline.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 130;
  lp.Q.value = 0.707;

  src.connect(lp);
  lp.connect(offline.destination);
  src.start(0);

  const subBuf = await offline.startRendering();
  const data = subBuf.getChannelData(0);

  const win = Math.floor(targetRate * 0.025);
  const hop = Math.floor(targetRate * 0.015);
  const numFrames = Math.max(1, Math.floor((data.length - win) / hop));
  const env = new Float32Array(numFrames);
  let meanEnv = 0;

  for (let i = 0; i < numFrames; i++) {
    let sum = 0;
    const s = i * hop;
    for (let j = 0; j < win; j++) {
      sum += data[s + j] * data[s + j];
    }
    env[i] = Math.sqrt(sum / win);
    meanEnv += env[i];
  }
  meanEnv /= Math.max(1, numFrames);

  const beatTimesSec: number[] = [];
  const minBeatSpacing = Math.floor(0.32 / 0.015);
  let lastBeat = -minBeatSpacing;
  for (let i = 2; i < numFrames - 2; i++) {
    if (
      env[i] > meanEnv * 1.35 &&
      env[i] >= env[i - 1] &&
      env[i] >= env[i + 1] &&
      i - lastBeat >= minBeatSpacing
    ) {
      beatTimesSec.push(Number(((i * hop) / targetRate).toFixed(2)));
      lastBeat = i;
    }
  }

  let bpm = 128;
  if (beatTimesSec.length >= 4) {
    const intervals: number[] = [];
    for (let i = 1; i < beatTimesSec.length; i++) {
      const dt = beatTimesSec[i] - beatTimesSec[i - 1];
      if (dt >= 0.3 && dt <= 1.0) intervals.push(dt);
    }
    if (intervals.length > 0) {
      intervals.sort((a, b) => a - b);
      const med = intervals[Math.floor(intervals.length / 2)];
      let est = 60 / med;
      while (est < 75) est *= 2;
      while (est > 180) est /= 2;
      bpm = Math.round(est);
    }
  }

  const preFrames = Math.floor(1.5 / 0.015);
  const postFrames = Math.floor(1.2 / 0.015);
  let bestFrame = Math.floor(numFrames * 0.3);
  let bestContrast = -1;

  for (let i = preFrames; i < numFrames - postFrames; i++) {
    let pre = 0;
    for (let j = i - preFrames; j < i; j++) pre += env[j];
    pre /= preFrames;
    let post = 0;
    for (let j = i; j < i + postFrames; j++) post += env[j];
    post /= postFrames;
    const contrast = post - pre * 0.85;
    if (contrast > bestContrast) {
      bestContrast = contrast;
      bestFrame = i;
    }
  }

  const musicDropSec = Number(((bestFrame * hop) / targetRate).toFixed(2));
  return {
    waveform,
    beatTimesSec,
    bpm,
    musicDropSec,
    durationSec,
  };
}

export function getDemoBeatPreset(id: DemoBeatId): {
  name: string;
  bpm: number;
  dropSec: number;
  durationSec: number;
  beatTimesSec: number[];
  waveform: number[];
} {
  const configs: Record<DemoBeatId, { name: string; bpm: number; dropSec: number; durationSec: number }> = {
    phonk_132: { name: 'Synth Phonk Loop (132 BPM)', bpm: 132, dropSec: 4.2, durationSec: 12 },
    drill_142: { name: 'Synth Drill Bounce (142 BPM)', bpm: 142, dropSec: 4.2, durationSec: 12 },
    trap_118: { name: 'Synth Comeback 808 (118 BPM)', bpm: 118, dropSec: 4.2, durationSec: 12 },
  };
  const cfg = configs[id];
  const step = 60 / cfg.bpm;
  const beatTimesSec: number[] = [];
  for (let t = cfg.dropSec; t < cfg.durationSec - 0.1; t += step) {
    beatTimesSec.push(Number(t.toFixed(2)));
  }
  const bars = 240;
  const waveform = Array.from({ length: bars }, (_, idx) => {
    const t = (idx / bars) * cfg.durationSec;
    if (t < cfg.dropSec - 0.3) return Number((0.18 + 0.12 * Math.sin(t * 4) + (t / cfg.dropSec) * 0.16).toFixed(3));
    if (t < cfg.dropSec) return 0.06;
    const dist = Math.min(...beatTimesSec.map((bt) => Math.abs(t - bt)));
    return Number(Math.max(0.35, 0.98 - dist * 2.2).toFixed(3));
  });
  return { ...cfg, beatTimesSec, waveform };
}
