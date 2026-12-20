import type { AudioMasterConfig, FxCue, FxPresetId, SpeedRamp } from '../types';

export interface PresetMeta {
  id: FxPresetId;
  name: string;
  tagline: string;
  accent: string;
}

export const FX_PRESETS: PresetMeta[] = [
  {
    id: 'comeback_gold',
    name: 'Comeback Dark-to-Gold',
    tagline: 'Cold tension build, 0.45x slow-mo dip, flash + gold pop on hit',
    accent: '#F59E0B',
  },
  {
    id: 'phonk_shake',
    name: 'Phonk Shake Clutch',
    tagline: 'Hard RGB split, beat-synced shake, heavy sub-bass slam',
    accent: '#F43F5E',
  },
  {
    id: 'clean_velocity',
    name: 'Clean Cricket Velocity',
    tagline: 'Smooth zoom pulses, crisp hit flash, minimal glitching',
    accent: '#22D3EE',
  },
  {
    id: 'revenge_hook',
    name: 'Revenge / Shock Hook',
    tagline: 'Tight tension open, pre-drop silence, explosive bass return',
    accent: '#10B981',
  },
];

export function buildFfmpegFilterString(
  bassGainDb: number,
  bassFreqHz = 75,
  bassWidth = 0.6,
  compThresholdDb = -14,
  compRatio = 4,
  limiterLimit = 0.92
): string {
  const g = Math.round(bassGainDb * 10) / 10;
  return `bass=g=${g}:f=${bassFreqHz}:w=${bassWidth},acompressor=threshold=${compThresholdDb}dB:ratio=${compRatio}:attack=5:release=60,alimiter=limit=${limiterLimit}:attack=5:release=80:level=disabled`;
}

export function createDefaultAudioMaster(): AudioMasterConfig {
  const bassGainDb = 8;
  return {
    bassGainDb,
    bassFreqHz: 75,
    bassWidth: 0.6,
    crackBoostDb: 4,
    compressorThresholdDb: -14,
    compressorRatio: 4,
    limiterLimit: 0.92,
    limiterLevelDisabled: true,
    tensionLowpassSweep: true,
    preHitMuteSec: 0.28,
    ffmpegFilterString: buildFfmpegFilterString(bassGainDb),
  };
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function generatePresetTimeline(
  presetId: FxPresetId,
  mainHitSec: number,
  durationSec: number,
  beatTimesSec: number[] = []
): { fxCues: FxCue[]; speedRamps: SpeedRamp[] } {
  const hit = clamp(mainHitSec, 0.5, Math.max(1, durationSec - 0.5));
  const fxCues: FxCue[] = [];
  const speedRamps: SpeedRamp[] = [];
  const postBeats = beatTimesSec.filter((t) => t > hit + 0.3 && t < durationSec - 0.2).slice(0, 6);

  if (presetId === 'comeback_gold') {
    const tStart = clamp(hit - 3.0, 0, hit - 0.6);
    fxCues.push(
      { id: 'fx_dark', type: 'dark_grade', start: tStart, end: hit, intensity: 0.85 },
      { id: 'fx_slow', type: 'slowmo_dip', start: clamp(hit - 0.5, 0, hit), end: hit, intensity: 0.9 },
      { id: 'fx_mute', type: 'beat_mute', start: clamp(hit - 0.28, 0, hit), end: hit, intensity: 0.9 },
      { id: 'fx_flash', type: 'flash', start: hit, end: clamp(hit + 0.22, 0, durationSec), intensity: 0.9 },
      { id: 'fx_rgb', type: 'rgb_split', start: hit, end: clamp(hit + 0.28, 0, durationSec), intensity: 0.8 },
      { id: 'fx_shake', type: 'shake', start: hit, end: clamp(hit + 0.55, 0, durationSec), intensity: 0.85 },
      { id: 'fx_gold', type: 'gold_pop', start: hit, end: durationSec, intensity: 0.8 },
      { id: 'fx_punch0', type: 'punch_zoom', start: hit, end: clamp(hit + 0.45, 0, durationSec), intensity: 0.85 }
    );
    postBeats.slice(0, 3).forEach((bt, idx) => {
      fxCues.push({
        id: `fx_bp_${idx}`,
        type: 'punch_zoom',
        start: bt,
        end: clamp(bt + 0.22, 0, durationSec),
        intensity: 0.45,
      });
    });
    speedRamps.push(
      { start: clamp(hit - 0.5, 0, hit), end: hit, speed: 0.45 },
      { start: hit, end: clamp(hit + 0.85, 0, durationSec), speed: 1.35 }
    );
  } else if (presetId === 'phonk_shake') {
    fxCues.push(
      { id: 'fx_dark', type: 'dark_grade', start: clamp(hit - 2.4, 0, hit), end: hit, intensity: 0.95 },
      { id: 'fx_slow', type: 'slowmo_dip', start: clamp(hit - 0.42, 0, hit), end: hit, intensity: 0.85 },
      { id: 'fx_mute', type: 'beat_mute', start: clamp(hit - 0.22, 0, hit), end: hit, intensity: 1.0 },
      { id: 'fx_flash', type: 'flash', start: hit, end: clamp(hit + 0.18, 0, durationSec), intensity: 1.0 },
      { id: 'fx_rgb', type: 'rgb_split', start: hit, end: clamp(hit + 0.42, 0, durationSec), intensity: 1.0 },
      { id: 'fx_shake', type: 'shake', start: hit, end: clamp(hit + 0.75, 0, durationSec), intensity: 1.0 },
      { id: 'fx_gold', type: 'gold_pop', start: hit, end: durationSec, intensity: 0.55 }
    );
    postBeats.slice(0, 4).forEach((bt, idx) => {
      fxCues.push(
        {
          id: `fx_ps_${idx}`,
          type: 'shake',
          start: bt,
          end: clamp(bt + 0.2, 0, durationSec),
          intensity: 0.65,
        },
        {
          id: `fx_pr_${idx}`,
          type: 'rgb_split',
          start: bt,
          end: clamp(bt + 0.14, 0, durationSec),
          intensity: 0.6,
        }
      );
    });
    speedRamps.push(
      { start: clamp(hit - 0.42, 0, hit), end: hit, speed: 0.5 },
      { start: hit, end: clamp(hit + 0.6, 0, durationSec), speed: 1.4 }
    );
  } else if (presetId === 'clean_velocity') {
    fxCues.push(
      { id: 'fx_slow', type: 'slowmo_dip', start: clamp(hit - 0.45, 0, hit), end: hit, intensity: 0.65 },
      { id: 'fx_flash', type: 'flash', start: hit, end: clamp(hit + 0.15, 0, durationSec), intensity: 0.55 },
      { id: 'fx_gold', type: 'gold_pop', start: hit, end: durationSec, intensity: 0.6 },
      { id: 'fx_punch0', type: 'punch_zoom', start: hit, end: clamp(hit + 0.35, 0, durationSec), intensity: 0.55 }
    );
    postBeats.slice(0, 3).forEach((bt, idx) => {
      fxCues.push({
        id: `fx_cv_${idx}`,
        type: 'punch_zoom',
        start: bt,
        end: clamp(bt + 0.24, 0, durationSec),
        intensity: 0.35,
      });
    });
    speedRamps.push(
      { start: clamp(hit - 0.45, 0, hit), end: hit, speed: 0.55 },
      { start: hit, end: clamp(hit + 0.9, 0, durationSec), speed: 1.2 }
    );
  } else {
    fxCues.push(
      { id: 'fx_dark', type: 'dark_grade', start: 0, end: hit, intensity: 0.95 },
      { id: 'fx_pzoom_open', type: 'punch_zoom', start: 0, end: clamp(0.8, 0, hit), intensity: 0.7 },
      { id: 'fx_mute', type: 'beat_mute', start: clamp(hit - 0.38, 0, hit), end: hit, intensity: 1.0 },
      { id: 'fx_freeze', type: 'freeze_hit', start: clamp(hit - 0.08, 0, hit), end: hit, intensity: 0.8 },
      { id: 'fx_flash', type: 'flash', start: hit, end: clamp(hit + 0.24, 0, durationSec), intensity: 0.95 },
      { id: 'fx_rgb', type: 'rgb_split', start: hit, end: clamp(hit + 0.3, 0, durationSec), intensity: 0.85 },
      { id: 'fx_shake', type: 'shake', start: hit, end: clamp(hit + 0.55, 0, durationSec), intensity: 0.9 },
      { id: 'fx_gold', type: 'gold_pop', start: hit, end: durationSec, intensity: 0.85 }
    );
    speedRamps.push(
      { start: clamp(hit - 0.4, 0, hit), end: hit, speed: 0.45 },
      { start: hit, end: clamp(hit + 0.75, 0, durationSec), speed: 1.35 }
    );
  }

  return { fxCues, speedRamps };
}
