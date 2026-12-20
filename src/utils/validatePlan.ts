import type {
  CaptionAnimation,
  CaptionCue,
  CaptionPosition,
  CaptionStyle,
  DirectorResponse,
  FxCue,
  FxType,
  MomentType,
} from '../types';

const VALID_MOMENTS = new Set<MomentType>(['comeback', 'six', 'wicket', 'clutch', 'boundary', 'revenge']);
const VALID_STYLES = new Set<CaptionStyle>(['tension', 'impact', 'comeback', 'hook', 'stat']);
const VALID_POSITIONS = new Set<CaptionPosition>(['top', 'upper_mid', 'center', 'lower_mid']);
const VALID_ANIMS = new Set<CaptionAnimation>(['pop', 'slam', 'slide_up', 'glow_fade', 'typewriter']);
const VALID_FX = new Set<FxType>([
  'flash',
  'rgb_split',
  'shake',
  'slowmo_dip',
  'punch_zoom',
  'dark_grade',
  'gold_pop',
  'freeze_hit',
  'beat_mute',
]);

export function clampNum(value: unknown, min: number, max: number, fallback: number): number {
  const n = typeof value === 'number' && Number.isFinite(value) ? value : fallback;
  return Math.max(min, Math.min(max, n));
}

export function isSafeZoneConflict(position: CaptionPosition, text: string): boolean {
  if (position === 'top') return text.length > 26;
  if (position === 'lower_mid') return text.length > 30;
  return false;
}

export function extractJsonObject(raw: string): string {
  let cleaned = raw.trim();
  cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();

  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
    return cleaned.slice(firstBrace, lastBrace + 1);
  }
  return cleaned;
}

export function parseAndValidateDirectorJson(
  rawText: string,
  durationSec: number,
  fallbackHitSec: number
): DirectorResponse {
  const jsonStr = extractJsonObject(rawText);
  const parsed = JSON.parse(jsonStr) as Record<string, unknown>;
  const safeDuration = Math.max(1, durationSec);

  const momentTypeRaw = typeof parsed.moment_type === 'string' ? parsed.moment_type.toLowerCase() : 'comeback';
  const moment_type: MomentType = VALID_MOMENTS.has(momentTypeRaw as MomentType)
    ? (momentTypeRaw as MomentType)
    : 'comeback';

  const main_hit_sec = clampNum(
    parsed.main_hit_sec,
    0.2,
    safeDuration - 0.2,
    clampNum(fallbackHitSec, 0.2, safeDuration - 0.2, safeDuration * 0.5)
  );
  const tension_start_sec = clampNum(parsed.tension_start_sec, 0, main_hit_sec, Math.max(0, main_hit_sec - 3));

  const hook_text =
    typeof parsed.hook_text === 'string' && parsed.hook_text.trim()
      ? parsed.hook_text.trim().slice(0, 64)
      : 'FINAL OVER... IMPOSSIBLE?';

  const title_suggestion =
    typeof parsed.title_suggestion === 'string' && parsed.title_suggestion.trim()
      ? parsed.title_suggestion.trim().slice(0, 100)
      : 'Unbelievable Comeback Six | Cricket Edit';

  const editor_notes =
    typeof parsed.editor_notes === 'string' && parsed.editor_notes.trim()
      ? parsed.editor_notes.trim().slice(0, 260)
      : 'Cold tension build leading into a slow-mo dip and beat-synced gold pop on impact.';

  const rawCaptions = Array.isArray(parsed.captions) ? parsed.captions : [];
  const captions: CaptionCue[] = rawCaptions
    .slice(0, 12)
    .map((item, idx) => {
      const c = (item || {}) as Record<string, unknown>;
      const start = clampNum(c.start, 0, safeDuration - 0.1, Math.min(idx * 1.5, safeDuration - 0.5));
      const end = clampNum(c.end, start + 0.2, safeDuration, Math.min(start + 1.8, safeDuration));
      const text = typeof c.text === 'string' && c.text.trim() ? c.text.trim().slice(0, 80) : 'CRICKET MOMENT';
      const styleRaw = typeof c.style === 'string' ? c.style : 'impact';
      const posRaw = typeof c.position === 'string' ? c.position : 'center';
      const animRaw = typeof c.animation === 'string' ? c.animation : 'pop';
      const position: CaptionPosition = VALID_POSITIONS.has(posRaw as CaptionPosition)
        ? (posRaw as CaptionPosition)
        : 'center';

      return {
        id: typeof c.id === 'string' && c.id.trim() ? c.id : `cap_${idx + 1}_${Date.now()}`,
        start: Number(start.toFixed(2)),
        end: Number(end.toFixed(2)),
        text,
        style: VALID_STYLES.has(styleRaw as CaptionStyle) ? (styleRaw as CaptionStyle) : 'impact',
        position,
        animation: VALID_ANIMS.has(animRaw as CaptionAnimation) ? (animRaw as CaptionAnimation) : 'pop',
        safeZoneConflict: isSafeZoneConflict(position, text),
      };
    })
    .sort((a, b) => a.start - b.start);

  const rawEffects = Array.isArray(parsed.effects) ? parsed.effects : [];
  const effects: FxCue[] = rawEffects
    .slice(0, 24)
    .map((item, idx) => {
      const fx = (item || {}) as Record<string, unknown>;
      const typeRaw = typeof fx.type === 'string' ? fx.type : 'punch_zoom';
      const start = clampNum(fx.start, 0, safeDuration, main_hit_sec);
      const end = clampNum(fx.end, start + 0.08, safeDuration, Math.min(start + 0.4, safeDuration));
      return {
        id: typeof fx.id === 'string' && fx.id.trim() ? fx.id : `fx_${idx + 1}_${Date.now()}`,
        type: VALID_FX.has(typeRaw as FxType) ? (typeRaw as FxType) : 'punch_zoom',
        start: Number(start.toFixed(2)),
        end: Number(end.toFixed(2)),
        intensity: Number(clampNum(fx.intensity, 0, 1, 0.75).toFixed(2)),
      };
    })
    .sort((a, b) => a.start - b.start);

  return {
    moment_type,
    comeback_mode: typeof parsed.comeback_mode === 'boolean' ? parsed.comeback_mode : true,
    hook_text,
    title_suggestion,
    tension_start_sec: Number(tension_start_sec.toFixed(2)),
    main_hit_sec: Number(main_hit_sec.toFixed(2)),
    captions,
    effects,
    editor_notes,
  };
}
