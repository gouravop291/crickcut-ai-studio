import { useState } from 'react';
import { Plus, Trash2, Copy, AlertTriangle, Sparkles, Clock } from 'lucide-react';
import type {
  AudioMasterConfig,
  CaptionAnimation,
  CaptionCue,
  CaptionPosition,
  CaptionStyle,
  EditPlanV1,
  FxCue,
  FxType,
  WatermarkConfig,
  WatermarkCorner,
} from '../types';
import { isSafeZoneConflict } from '../utils/validatePlan';
import { AudioMasterPanel } from './AudioMasterPanel';
import type { AudioPreviewChain } from '../utils/audioPreviewChain';

interface CaptionsFxEditorProps {
  plan: EditPlanV1;
  currentTime: number;
  isPlaying: boolean;
  audioChain: AudioPreviewChain;
  onUpdateCaptions: (next: CaptionCue[]) => void;
  onUpdateFxCues: (next: FxCue[]) => void;
  onUpdateHookMeta: (hookText: string, titleSuggestion: string) => void;
  onUpdateAudioMaster: (next: AudioMasterConfig) => void;
  onUpdateGains: (clipGain: number, musicGain: number) => void;
  onUpdateWatermark: (next: WatermarkConfig) => void;
  onQuickRewrite: (instruction: string) => void;
  onCopyText: (text: string, label: string) => void;
}

const FX_TYPES: Array<{ type: FxType; label: string }> = [
  { type: 'flash', label: 'Flash' },
  { type: 'rgb_split', label: 'RGB Split' },
  { type: 'shake', label: 'Shake' },
  { type: 'slowmo_dip', label: 'Slow-Mo Dip' },
  { type: 'punch_zoom', label: 'Punch Zoom' },
  { type: 'dark_grade', label: 'Dark Grade' },
  { type: 'gold_pop', label: 'Gold Pop' },
  { type: 'beat_mute', label: 'Pre-Drop Mute' },
];

export function CaptionsFxEditor({
  plan,
  currentTime,
  isPlaying,
  audioChain,
  onUpdateCaptions,
  onUpdateFxCues,
  onUpdateHookMeta,
  onUpdateAudioMaster,
  onUpdateGains,
  onUpdateWatermark,
  onQuickRewrite,
  onCopyText,
}: CaptionsFxEditorProps) {
  const [rewritePrompt, setRewritePrompt] = useState('');
  const [newFxType, setNewFxType] = useState<FxType>('flash');

  const updateCap = (id: string, patch: Partial<CaptionCue>) => {
    const next = plan.captions
      .map((c) => {
        if (c.id !== id) return c;
        const merged = { ...c, ...patch };
        merged.safeZoneConflict = isSafeZoneConflict(merged.position, merged.text);
        return merged;
      })
      .sort((a, b) => a.start - b.start);
    onUpdateCaptions(next);
  };

  const addCaption = () => {
    const start = Number(Math.max(0, Math.min(plan.sources.videoDurationSec - 0.5, currentTime)).toFixed(2));
    const end = Number(Math.min(plan.sources.videoDurationSec, start + 1.6).toFixed(2));
    onUpdateCaptions([
      ...plan.captions,
      {
        id: `cap_${Date.now()}`,
        start,
        end,
        text: 'NEW CAPTION',
        style: 'impact',
        position: 'center',
        animation: 'pop',
      },
    ]);
  };

  const addFxAtPlayhead = () => {
    const start = Number(currentTime.toFixed(2));
    const end = Number(Math.min(plan.sources.videoDurationSec, start + 0.35).toFixed(2));
    onUpdateFxCues([
      ...plan.fxCues,
      {
        id: `fx_m_${Date.now()}`,
        type: newFxType,
        start,
        end,
        intensity: 0.85,
      },
    ]);
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-[#111622] border border-slate-800 p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="text-xs text-slate-300 space-y-1">
            <span>Opening Hook Text</span>
            <input
              type="text"
              value={plan.directorMeta.hookText}
              onChange={(e) => onUpdateHookMeta(e.target.value, plan.directorMeta.titleSuggestion)}
              className="w-full rounded-xl bg-[#090C12] border border-slate-800 px-3 py-2 text-xs font-bold text-amber-300 focus:outline-none focus:border-amber-500"
            />
          </label>
          <label className="text-xs text-slate-300 space-y-1">
            <span>Shorts / Reels Title</span>
            <div className="flex gap-1.5">
              <input
                type="text"
                value={plan.directorMeta.titleSuggestion}
                onChange={(e) => onUpdateHookMeta(plan.directorMeta.hookText, e.target.value)}
                className="flex-1 rounded-xl bg-[#090C12] border border-slate-800 px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-amber-500"
              />
              <button
                type="button"
                onClick={() => onCopyText(plan.directorMeta.titleSuggestion, 'Title')}
                className="rounded-xl bg-slate-800 hover:bg-slate-700 px-2.5 text-slate-200 transition"
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
            </div>
          </label>
        </div>

        <div className="flex gap-2">
          <input
            type="text"
            value={rewritePrompt}
            onChange={(e) => setRewritePrompt(e.target.value)}
            placeholder='Rewrite request (e.g. "More aggressive Hinglish, max 4 words")'
            className="flex-1 rounded-xl bg-[#090C12] border border-slate-800 px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-amber-500"
          />
          <button
            type="button"
            onClick={() => {
              onQuickRewrite(rewritePrompt || 'Make hooks punchier and shorter');
              setRewritePrompt('');
            }}
            className="inline-flex items-center gap-1 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 px-3 py-2 text-xs font-semibold text-amber-200 transition"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Rewrite
          </button>
        </div>
      </div>

      <div className="rounded-2xl bg-[#111622] border border-slate-800 p-4 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold">Comeback Captions ({plan.captions.length})</span>
          <button
            type="button"
            onClick={addCaption}
            className="inline-flex items-center gap-1 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs px-3 py-1.5 transition"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Caption
          </button>
        </div>

        <div className="space-y-2.5">
          {plan.captions.map((cap) => (
            <div
              key={cap.id}
              className={`rounded-xl border p-3 space-y-2.5 ${
                cap.safeZoneConflict ? 'bg-rose-950/20 border-rose-500/50' : 'bg-[#090C12] border-slate-800'
              }`}
            >
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={cap.text}
                  onChange={(e) => updateCap(cap.id, { text: e.target.value })}
                  className="flex-1 rounded-lg bg-slate-900 border border-slate-800 px-2.5 py-1.5 text-xs font-bold text-slate-100"
                />
                <button
                  type="button"
                  onClick={() =>
                    onUpdateCaptions([
                      ...plan.captions,
                      { ...cap, id: `cap_dup_${Date.now()}` },
                    ])
                  }
                  className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"
                  title="Duplicate caption"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateCaptions(plan.captions.filter((c) => c.id !== cap.id))}
                  className="p-1.5 rounded-lg bg-slate-800 hover:bg-rose-600 text-slate-300 hover:text-white"
                  title="Delete caption"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>

              {cap.safeZoneConflict && (
                <div className="flex items-center gap-1.5 text-[10px] text-rose-300">
                  <AlertTriangle className="w-3 h-3" />
                  Long text in {cap.position} may overlap Shorts/Reels UI bars.
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    step={0.1}
                    min={0}
                    max={plan.sources.videoDurationSec}
                    value={cap.start}
                    onChange={(e) => updateCap(cap.id, { start: Number(e.target.value) })}
                    className="w-full rounded-lg bg-slate-900 border border-slate-800 px-2 py-1 font-mono text-slate-100"
                  />
                  <button
                    type="button"
                    onClick={() => updateCap(cap.id, { start: Number(currentTime.toFixed(2)) })}
                    className="shrink-0 rounded-md bg-slate-800 px-1.5 py-1 text-[10px] text-amber-300"
                    title="Set Start to Playhead"
                  >
                    <Clock className="w-3 h-3" />
                  </button>
                </div>

                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    step={0.1}
                    min={cap.start + 0.1}
                    max={plan.sources.videoDurationSec}
                    value={cap.end}
                    onChange={(e) => updateCap(cap.id, { end: Number(e.target.value) })}
                    className="w-full rounded-lg bg-slate-900 border border-slate-800 px-2 py-1 font-mono text-slate-100"
                  />
                  <button
                    type="button"
                    onClick={() => updateCap(cap.id, { end: Number(currentTime.toFixed(2)) })}
                    className="shrink-0 rounded-md bg-slate-800 px-1.5 py-1 text-[10px] text-cyan-300"
                    title="Set End to Playhead"
                  >
                    <Clock className="w-3 h-3" />
                  </button>
                </div>

                <select
                  value={cap.style}
                  onChange={(e) => updateCap(cap.id, { style: e.target.value as CaptionStyle })}
                  className="rounded-lg bg-slate-900 border border-slate-800 px-2 py-1 text-slate-200"
                >
                  <option value="hook">Hook</option>
                  <option value="tension">Tension</option>
                  <option value="impact">Impact</option>
                  <option value="comeback">Comeback</option>
                  <option value="stat">Stat</option>
                </select>

                <select
                  value={cap.position}
                  onChange={(e) => updateCap(cap.id, { position: e.target.value as CaptionPosition })}
                  className="rounded-lg bg-slate-900 border border-slate-800 px-2 py-1 text-slate-200"
                >
                  <option value="top">Top</option>
                  <option value="upper_mid">Upper Mid</option>
                  <option value="center">Center</option>
                  <option value="lower_mid">Lower Mid</option>
                </select>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {(['pop', 'slam', 'slide_up', 'glow_fade', 'typewriter'] as CaptionAnimation[]).map((anim) => (
                  <button
                    key={anim}
                    type="button"
                    onClick={() => updateCap(cap.id, { animation: anim })}
                    className={`rounded-md px-2 py-0.5 text-[10px] border transition ${
                      cap.animation === anim
                        ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                        : 'bg-slate-900 border-slate-800 text-slate-400'
                    }`}
                  >
                    {anim.replace('_', ' ')}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-2xl bg-[#111622] border border-slate-800 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-semibold">FX Cues &amp; Intensity</span>
          <div className="flex gap-1.5">
            <select
              value={newFxType}
              onChange={(e) => setNewFxType(e.target.value as FxType)}
              className="rounded-lg bg-[#090C12] border border-slate-800 px-2 py-1 text-xs text-slate-200"
            >
              {FX_TYPES.map((f) => (
                <option key={f.type} value={f.type}>
                  {f.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={addFxAtPlayhead}
              className="inline-flex items-center gap-1 rounded-lg bg-slate-800 hover:bg-slate-700 px-2.5 py-1 text-xs text-amber-300 transition"
            >
              <Plus className="w-3.5 h-3.5" />
              Add @ {currentTime.toFixed(1)}s
            </button>
          </div>
        </div>

        <div className="space-y-2">
          {plan.fxCues.map((fx) => (
            <div key={fx.id} className="flex items-center gap-2.5 rounded-xl bg-[#090C12] border border-slate-800 px-3 py-2">
              <span className="text-[11px] font-mono uppercase text-amber-300 w-24 truncate">{fx.type}</span>
              <span className="text-[10px] font-mono tabular-nums text-slate-400 w-20 shrink-0">
                {fx.start.toFixed(2)}–{fx.end.toFixed(2)}s
              </span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={fx.intensity}
                onChange={(e) =>
                  onUpdateFxCues(
                    plan.fxCues.map((item) =>
                      item.id === fx.id ? { ...item, intensity: Number(e.target.value) } : item
                    )
                  )
                }
                className="studio-slider flex-1"
              />
              <span className="text-[10px] font-mono tabular-nums text-slate-200 w-8 text-right">
                {Math.round(fx.intensity * 100)}%
              </span>
              <button
                type="button"
                onClick={() => onUpdateFxCues(plan.fxCues.filter((item) => item.id !== fx.id))}
                className="text-slate-500 hover:text-rose-400"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>

      <AudioMasterPanel
        audioMaster={plan.audioMaster}
        clipAudioGain={plan.sync.clipAudioGain}
        musicAudioGain={plan.sync.musicAudioGain}
        isPlaying={isPlaying}
        audioChain={audioChain}
        onUpdateAudioMaster={onUpdateAudioMaster}
        onUpdateGains={onUpdateGains}
        onCopyFilter={(text) => onCopyText(text, 'FFmpeg filter')}
      />

      <div className="rounded-2xl bg-[#111622] border border-slate-800 p-4 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold">Floating Watermark</span>
          <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={plan.watermark.enabled}
              onChange={(e) => onUpdateWatermark({ ...plan.watermark, enabled: e.target.checked })}
              className="accent-amber-500"
            />
            Enabled
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <input
            type="text"
            value={plan.watermark.text}
            onChange={(e) => onUpdateWatermark({ ...plan.watermark, text: e.target.value })}
            placeholder="CRICKRUSH"
            className="rounded-xl bg-[#090C12] border border-slate-800 px-3 py-2 text-slate-100"
          />
          <select
            value={plan.watermark.corner}
            onChange={(e) => onUpdateWatermark({ ...plan.watermark, corner: e.target.value as WatermarkCorner })}
            className="rounded-xl bg-[#090C12] border border-slate-800 px-3 py-2 text-slate-100"
          >
            <option value="top_right">Top Right</option>
            <option value="top_left">Top Left</option>
            <option value="bottom_right">Bottom Right</option>
            <option value="bottom_left">Bottom Left</option>
          </select>
          <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={plan.watermark.floatDrift}
              onChange={(e) => onUpdateWatermark({ ...plan.watermark, floatDrift: e.target.checked })}
              className="accent-amber-500"
            />
            Gentle float drift
          </label>
        </div>

        <label className="block text-[11px] text-slate-400 space-y-1">
          <div className="flex justify-between">
            <span>Opacity</span>
            <span className="font-mono text-slate-200">{Math.round(plan.watermark.opacity * 100)}%</span>
          </div>
          <input
            type="range"
            min={0.1}
            max={1}
            step={0.05}
            value={plan.watermark.opacity}
            onChange={(e) => onUpdateWatermark({ ...plan.watermark, opacity: Number(e.target.value) })}
            className="studio-slider w-full"
          />
        </label>
      </div>
    </div>
  );
}
