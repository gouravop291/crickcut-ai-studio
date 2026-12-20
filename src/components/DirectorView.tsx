import { useState } from 'react';
import { Sparkles, Copy, ClipboardPaste, Loader2, Settings2, Wand2 } from 'lucide-react';
import type {
  AppSettings,
  DirectorLanguage,
  EditPlanV1,
  FxPresetId,
  KeyframeItem,
  MomentType,
} from '../types';
import { buildDirectorPromptText } from '../services/directorService';
import { FX_PRESETS } from '../utils/fxPresets';

interface DirectorViewProps {
  plan: EditPlanV1;
  settings: AppSettings;
  keyframes: KeyframeItem[];
  isLoading: boolean;
  errorText: string | null;
  lastRoutedVia: string;
  onRunVisionDirector: (momentType: MomentType, hint: string, language: DirectorLanguage, rewrite?: string) => void;
  onApplyRuleDirector: (momentType: MomentType, hint: string, language: DirectorLanguage) => void;
  onPasteManualJson: (rawJson: string) => void;
  onSelectPreset: (presetId: FxPresetId) => void;
  onOpenSettings: () => void;
  onCopyText: (text: string, label: string) => void;
}

const MOMENT_OPTIONS: Array<{ id: MomentType; label: string }> = [
  { id: 'comeback', label: 'Comeback' },
  { id: 'six', label: 'Clutch Six' },
  { id: 'wicket', label: 'Wicket' },
  { id: 'revenge', label: 'Revenge' },
  { id: 'clutch', label: 'Clutch' },
  { id: 'boundary', label: 'Boundary' },
];

export function DirectorView({
  plan,
  settings,
  keyframes,
  isLoading,
  errorText,
  lastRoutedVia,
  onRunVisionDirector,
  onApplyRuleDirector,
  onPasteManualJson,
  onSelectPreset,
  onOpenSettings,
  onCopyText,
}: DirectorViewProps) {
  const [momentType, setMomentType] = useState<MomentType>(plan.directorMeta.momentType);
  const [userHint, setUserHint] = useState('Final over comeback chase under stadium lights');
  const [language, setLanguage] = useState<DirectorLanguage>(plan.directorMeta.language || settings.defaultLanguage);
  const [manualJson, setManualJson] = useState('');
  const [showManual, setShowManual] = useState(false);

  const manualPrompt = buildDirectorPromptText({
    momentType,
    userHint,
    language,
    durationSec: plan.sources.videoDurationSec,
    mainHitSec: plan.sync.mainHitSec,
    batCrackPeaks: plan.sync.batCrackPeaks,
    musicBpm: plan.sources.musicBpm,
    musicDropSec: plan.sync.musicDropSec,
    keyframes,
  });

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-[#111622] border border-slate-800 p-4 space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-100 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-400" />
              FreeLLMAPI Auto Vision Director
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Mode:{' '}
              <span className="font-mono text-amber-300">
                {settings.directorMode === 'local'
                  ? 'FREELLMAPI LOCAL'
                  : settings.directorMode === 'proxy'
                    ? 'SERVER PROXY'
                    : 'DEMO DIRECTOR'}
              </span>{' '}
              · Last route: <span className="font-mono text-cyan-300">{lastRoutedVia || 'none'}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenSettings}
            className="inline-flex items-center gap-1 rounded-lg bg-slate-800 hover:bg-slate-700 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 transition"
          >
            <Settings2 className="w-3.5 h-3.5" />
            Endpoint
          </button>
        </div>

        <div className="space-y-1.5">
          <div className="text-[11px] font-semibold text-slate-300">Moment Type</div>
          <div className="flex flex-wrap gap-1.5">
            {MOMENT_OPTIONS.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMomentType(m.id)}
                className={`rounded-xl px-3 py-1.5 text-xs font-medium border transition ${
                  momentType === m.id
                    ? 'bg-amber-500 border-amber-400 text-slate-950 font-semibold'
                    : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-600'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <label className="sm:col-span-2 text-xs text-slate-300 space-y-1">
            <span>Match Context Hint (optional)</span>
            <input
              type="text"
              value={userHint}
              onChange={(e) => setUserHint(e.target.value)}
              placeholder="e.g. Final over chase, crowd silent before 6"
              className="w-full rounded-xl bg-[#090C12] border border-slate-800 px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-amber-500"
            />
          </label>
          <label className="text-xs text-slate-300 space-y-1">
            <span>Caption Language</span>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value as DirectorLanguage)}
              className="w-full rounded-xl bg-[#090C12] border border-slate-800 px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-amber-500"
            >
              <option value="English">English</option>
              <option value="Hinglish">Hinglish</option>
              <option value="Hindi">Hindi</option>
            </select>
          </label>
        </div>

        {errorText && (
          <div className="rounded-xl bg-rose-500/10 border border-rose-500/40 p-3 text-xs text-rose-200 leading-relaxed">
            {errorText}
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-2">
          <button
            type="button"
            disabled={isLoading}
            onClick={() => onRunVisionDirector(momentType, userHint, language)}
            className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-bold text-xs py-3 px-4 transition"
          >
            {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            Generate Comeback Edit Plan ({keyframes.length} frames)
          </button>
          <button
            type="button"
            onClick={() => onApplyRuleDirector(momentType, userHint, language)}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 font-semibold text-xs py-3 px-4 transition"
          >
            <Wand2 className="w-4 h-4 text-emerald-400" />
            Smart Rule (Offline)
          </button>
        </div>

        {plan.directorMeta.editorNotes && (
          <div className="rounded-xl bg-[#090C12] border border-slate-800 p-3 space-y-1">
            <div className="text-[10px] font-mono uppercase tracking-wider text-amber-400">Director Rationale</div>
            <div className="text-xs text-slate-300">{plan.directorMeta.editorNotes}</div>
          </div>
        )}
      </div>

      <div className="rounded-2xl bg-[#111622] border border-slate-800 p-4 space-y-3">
        <div className="text-sm font-semibold">1-Tap Comeback FX Presets</div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {FX_PRESETS.map((preset) => {
            const active = plan.fxPreset === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onSelectPreset(preset.id)}
                className={`text-left rounded-xl border p-3 transition ${
                  active
                    ? 'bg-amber-500/10 border-amber-400'
                    : 'bg-slate-900/70 border-slate-800 hover:border-slate-600'
                }`}
              >
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: preset.accent }} />
                  <span className="text-xs font-bold text-slate-100">{preset.name}</span>
                </div>
                <p className="text-[11px] text-slate-400 mt-1">{preset.tagline}</p>
              </button>
            );
          })}
        </div>
      </div>

      <div className="rounded-2xl bg-[#111622] border border-slate-800 p-4 space-y-3">
        <button
          type="button"
          onClick={() => setShowManual((v) => !v)}
          className="w-full flex items-center justify-between text-xs font-semibold text-slate-200"
        >
          <span>Manual Copy Director Prompt / Paste JSON</span>
          <span className="text-amber-400">{showManual ? 'Hide' : 'Expand'}</span>
        </button>

        {showManual && (
          <div className="space-y-3 pt-1">
            <button
              type="button"
              onClick={() => onCopyText(manualPrompt, 'Director prompt')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 px-3 py-2 text-xs font-medium text-slate-100 transition"
            >
              <Copy className="w-3.5 h-3.5 text-cyan-400" />
              Copy Structured Prompt
            </button>

            <textarea
              value={manualJson}
              onChange={(e) => setManualJson(e.target.value)}
              rows={5}
              placeholder='Paste returned JSON here ({"moment_type": "comeback", ...})'
              className="w-full rounded-xl bg-[#090C12] border border-slate-800 p-3 text-xs font-mono text-slate-200 focus:outline-none focus:border-amber-500"
            />

            <button
              type="button"
              onClick={() => {
                onPasteManualJson(manualJson);
                setManualJson('');
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 px-3 py-2 text-xs font-semibold text-emerald-200 transition"
            >
              <ClipboardPaste className="w-3.5 h-3.5" />
              Apply Pasted JSON
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
