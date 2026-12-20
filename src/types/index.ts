export type TabId = 'media' | 'director' | 'studio' | 'captions' | 'export';

export type MomentType = 'comeback' | 'six' | 'wicket' | 'clutch' | 'boundary' | 'revenge';

export type CaptionStyle = 'tension' | 'impact' | 'comeback' | 'hook' | 'stat';

export type CaptionPosition = 'top' | 'upper_mid' | 'center' | 'lower_mid';

export type CaptionAnimation = 'pop' | 'slam' | 'slide_up' | 'glow_fade' | 'typewriter';

export type FxType =
  | 'flash'
  | 'rgb_split'
  | 'shake'
  | 'slowmo_dip'
  | 'punch_zoom'
  | 'dark_grade'
  | 'gold_pop'
  | 'freeze_hit'
  | 'beat_mute';

export type FxPresetId = 'comeback_gold' | 'phonk_shake' | 'clean_velocity' | 'revenge_hook';

export type DirectorConnectionMode = 'local' | 'proxy' | 'demo';

export type DirectorLanguage = 'English' | 'Hinglish' | 'Hindi';

export type SensitivityLevel = 'low' | 'balanced' | 'high';

export type WatermarkCorner = 'top_left' | 'top_right' | 'bottom_left' | 'bottom_right';

export interface BatCrackPeak {
  id: string;
  timeSec: number;
  strength: number;
  label: string;
}

export interface CaptionCue {
  id: string;
  start: number;
  end: number;
  text: string;
  style: CaptionStyle;
  position: CaptionPosition;
  animation: CaptionAnimation;
  safeZoneConflict?: boolean;
}

export interface FxCue {
  id: string;
  type: FxType;
  start: number;
  end: number;
  intensity: number;
}

export interface HighlightSegment {
  id: string;
  start: number;
  end: number;
  hitSec: number;
  score: number;
  label: string;
  speed: number;
  included: boolean;
}

export interface SpeedRamp {
  start: number;
  end: number;
  speed: number;
}

export interface KeyframeItem {
  id: string;
  timeSec: number;
  label: string;
  dataUrl: string;
}

export interface AudioMasterConfig {
  bassGainDb: number;
  bassFreqHz: number;
  bassWidth: number;
  crackBoostDb: number;
  compressorThresholdDb: number;
  compressorRatio: number;
  limiterLimit: number;
  limiterLevelDisabled: boolean;
  tensionLowpassSweep: boolean;
  preHitMuteSec: number;
  ffmpegFilterString: string;
}

export interface WatermarkConfig {
  enabled: boolean;
  type: 'logo' | 'text';
  text: string;
  opacity: number;
  sizePct: number;
  corner: WatermarkCorner;
  floatDrift: boolean;
}

export interface DirectorResponse {
  moment_type: MomentType;
  comeback_mode: boolean;
  hook_text: string;
  title_suggestion: string;
  tension_start_sec: number;
  main_hit_sec: number;
  captions: CaptionCue[];
  effects: FxCue[];
  editor_notes: string;
}

export interface EditPlanV1 {
  schemaVersion: '1.0';
  createdAt: string;
  appName: 'CrickCut AI';
  sources: {
    videoFilename: string;
    musicFilename: string;
    logoFilename?: string;
    driveFolder: string;
    videoDurationSec: number;
    musicDurationSec: number;
    musicBpm: number | null;
  };
  trim: {
    inSec: number;
    outSec: number;
  };
  crop9x16: {
    centerX: number;
    centerY: number;
    outputWidth: number;
    outputHeight: number;
    fps: number;
  };
  sync: {
    mainHitSec: number;
    musicDropSec: number;
    musicOffsetSec: number;
    beatTimesSec: number[];
    batCrackPeaks: BatCrackPeak[];
    clipAudioGain: number;
    musicAudioGain: number;
  };
  directorMeta: {
    momentType: MomentType;
    comebackMode: boolean;
    hookText: string;
    titleSuggestion: string;
    editorNotes: string;
    routedVia?: string;
    language: DirectorLanguage;
  };
  audioMaster: AudioMasterConfig;
  speedRamps: SpeedRamp[];
  segments?: HighlightSegment[];
  sfxEnabled?: boolean;
  fxPreset: FxPresetId;
  fxCues: FxCue[];
  captions: CaptionCue[];
  watermark: WatermarkConfig;
}

export interface AppSettings {
  id: 'default';
  directorMode: DirectorConnectionMode;
  baseUrl: string;
  modelOverride: string;
  defaultSensitivity: SensitivityLevel;
  defaultWatermarkText: string;
  showSafeZone: boolean;
  defaultLanguage: DirectorLanguage;
  driveFolder: string;
  appPasscode?: string;
}

export interface SavedProject {
  id: string;
  name: string;
  updatedAt: string;
  plan: EditPlanV1;
}

export interface AudioAnalysisResult {
  waveform: number[];
  peaks: BatCrackPeak[];
  durationSec: number;
  silent: boolean;
}

export interface MusicAnalysisResult {
  waveform: number[];
  beatTimesSec: number[];
  bpm: number;
  musicDropSec: number;
  durationSec: number;
}

export type DemoBeatId = 'phonk_132' | 'drill_142' | 'trap_118';

export interface ToastMessage {
  id: string;
  text: string;
  type: 'info' | 'success' | 'warning' | 'error';
}
