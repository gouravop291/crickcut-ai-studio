import { useRef, useState } from 'react';
import {
  Film,
  Music,
  Sparkles,
  Crosshair,
  RotateCcw,
  Image as ImageIcon,
  Loader2,
  AlertTriangle,
} from 'lucide-react';
import type {
  DemoBeatId,
  EditPlanV1,
  KeyframeItem,
  SensitivityLevel,
} from '../types';
import { WaveformTimeline } from './WaveformTimeline';
import { KeyframeStrip } from './KeyframeStrip';

interface MediaUploadViewProps {
  plan: EditPlanV1;
  videoWaveform: number[];
  musicWaveform: number[];
  currentTime: number;
  sensitivity: SensitivityLevel;
  keyframes: KeyframeItem[];
  isDemoMode: boolean;
  isAnalyzingVideo: boolean;
  isAnalyzingMusic: boolean;
  isExtractingFrames: boolean;
  isScanningMotion: boolean;
  warningText: string | null;
  demoBeatId: DemoBeatId | null;
  onSelectVideo: (file: File) => void;
  onSelectMusic: (file: File) => void;
  onSelectLogo: (file: File) => void;
  onLoadDemo: () => void;
  onSelectDemoBeat: (id: DemoBeatId) => void;
  onChangeSensitivity: (level: SensitivityLevel) => void;
  onReanalyzeVideo: () => void;
  onSetMainHit: (timeSec: number) => void;
  onPinPlayheadHit: () => void;
  onNudgeOffset: (deltaSec: number) => void;
  onResetSync: () => void;
  onExtractKeyframes: () => void;
  onScanMotion: () => void;
  onToggleSegment: (id: string) => void;
  onDeleteKeyframe: (id: string) => void;
  onGrabCurrentFrame: () => void;
  onUpdateTrim: (inSec: number, outSec: number) => void;
  onSeek: (timeSec: number) => void;
}

function fmt(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${s < 10 ? '0' : ''}${s.toFixed(2)}`;
}

export function MediaUploadView({
  plan,
  videoWaveform,
  musicWaveform,
  currentTime,
  sensitivity,
  keyframes,
  isDemoMode,
  isAnalyzingVideo,
  isAnalyzingMusic,
  isExtractingFrames,
  isScanningMotion,
  warningText,
  demoBeatId,
  onSelectVideo,
  onSelectMusic,
  onSelectLogo,
  onLoadDemo,
  onSelectDemoBeat,
  onChangeSensitivity,
  onReanalyzeVideo,
  onSetMainHit,
  onPinPlayheadHit,
  onNudgeOffset,
  onResetSync,
  onExtractKeyframes,
  onScanMotion,
  onToggleSegment,
  onDeleteKeyframe,
  onGrabCurrentFrame,
  onUpdateTrim,
  onSeek,
}: MediaUploadViewProps) {
  const videoInputRef = useRef<HTMLInputElement>(null);
  const musicInputRef = useRef<HTMLInputElement>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);
  const [showMusicWave, setShowMusicWave] = useState(false);

  return (
    <div className="space-y-4">
      {warningText && (
        <div className="flex items-start gap-2.5 rounded-xl bg-amber-500/10 border border-amber-500/35 px-3.5 py-2.5 text-xs text-amber-200">
          <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0 text-amber-400" />
          <span>{warningText}</span>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="rounded-2xl bg-[#111622] border border-slate-800 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <Film className="w-4 h-4 text-amber-400" />
              Match Clip
            </div>
            <span className="text-[11px] font-mono tabular-nums text-slate-400">
              {plan.sources.videoDurationSec.toFixed(1)}s
            </span>
          </div>
          <div className="text-xs text-slate-400 truncate">
            {plan.sources.videoFilename}
          </div>
          <div className="flex gap-2">
            <label
              className="flex-1 text-center cursor-pointer rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs py-2.5 px-3 transition"
            >
              {isAnalyzingVideo ? 'Analyzing...' : 'Select Video'}
              <input
                ref={videoInputRef}
                type="file"
                accept="video/*,.mp4,.mov,.webm,.mkv,.m4v"
                className="sr-only"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) onSelectVideo(f);
                  e.target.value = '';
                }}
              />
            </label>
            <button
              type="button"
              onClick={onLoadDemo}
              className="inline-flex items-center gap-1 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 font-medium text-xs py-2.5 px-3 transition"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              Load Demo Comeback
            </button>
          </div>
        </div>

        <div className="rounded-2xl bg-[#111622] border border-slate-800 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <Music className="w-4 h-4 text-cyan-400" />
              Hype / Phonk Track
            </div>
            <span className="text-[11px] font-mono tabular-nums text-cyan-300">
              {plan.sources.musicBpm ? `${plan.sources.musicBpm} BPM` : 'Optional'}
            </span>
          </div>
          <div className="text-xs text-slate-400 truncate">
            {plan.sources.musicFilename}
          </div>
          <div className="flex gap-2">
            <label
              className="flex-1 text-center cursor-pointer rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-500/40 text-cyan-200 font-semibold text-xs py-2.5 px-3 transition"
            >
              {isAnalyzingMusic ? 'Finding Drop...' : 'Upload Audio'}
              <input
                ref={musicInputRef}
                type="file"
                accept="audio/*,.mp3,.wav,.m4a,.aac,.ogg"
                className="sr-only"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) onSelectMusic(f);
                  e.target.value = '';
                }}
              />
            </label>
            <input
              ref={logoInputRef}
              type="file"
              accept="image/png,image/webp,image/jpeg"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) onSelectLogo(f);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => logoInputRef.current?.click()}
              className="inline-flex items-center gap-1 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium text-xs py-2.5 px-3 transition"
              title="Upload transparent PNG logo watermark"
            >
              <ImageIcon className="w-3.5 h-3.5" />
              Logo PNG
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['phonk_132', 'Phonk 132'],
                ['drill_142', 'Drill 142'],
                ['trap_118', '808 118'],
              ] as Array<[DemoBeatId, string]>
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => onSelectDemoBeat(id)}
                className={`rounded-lg px-2 py-1 text-[10px] font-medium border transition ${
                  demoBeatId === id
                    ? 'bg-cyan-500/25 border-cyan-400 text-cyan-200'
                    : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="rounded-2xl bg-gradient-to-r from-amber-500/10 via-[#111622] to-cyan-500/10 border border-slate-800 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="font-semibold text-slate-100 tabular-nums">
            Bat Crack at <span className="text-amber-400 font-mono">{fmt(plan.sync.mainHitSec)}</span> snapped → Song
            Drop at <span className="text-cyan-400 font-mono">{fmt(plan.sync.musicDropSec)}</span> (Music Offset:{' '}
            <span className="font-mono text-emerald-300">
              {plan.sync.musicOffsetSec >= 0 ? '+' : ''}
              {plan.sync.musicOffsetSec.toFixed(2)}s
            </span>
            )
          </div>
          <button
            type="button"
            onClick={() => setShowMusicWave((v) => !v)}
            className="text-[11px] text-cyan-300 hover:underline"
          >
            {showMusicWave ? 'Show Clip Wave' : 'Show Music Wave'}
          </button>
        </div>

        <WaveformTimeline
          waveform={showMusicWave && musicWaveform.length > 0 ? musicWaveform : videoWaveform}
          durationSec={plan.sources.videoDurationSec}
          currentTime={currentTime}
          mainHitSec={plan.sync.mainHitSec}
          musicDropSec={plan.sync.musicDropSec}
          batCrackPeaks={plan.sync.batCrackPeaks}
          beatTimesSec={plan.sync.beatTimesSec}
          onSeek={onSeek}
        />

        <div className="flex flex-wrap items-center gap-1.5">
          {[-0.05, -0.01, 0.01, 0.05].map((delta) => (
            <button
              key={delta}
              type="button"
              onClick={() => onNudgeOffset(delta)}
              className="rounded-lg bg-slate-800 hover:bg-slate-700 px-2.5 py-1.5 text-[11px] font-mono tabular-nums text-slate-200 transition"
            >
              {delta > 0 ? '+' : ''}
              {Math.round(delta * 1000)}ms
            </button>
          ))}
          <button
            type="button"
            onClick={onResetSync}
            className="inline-flex items-center gap-1 rounded-lg bg-slate-900 border border-slate-700 px-2.5 py-1.5 text-[11px] text-slate-300 hover:text-white transition"
          >
            <RotateCcw className="w-3 h-3" />
            Reset Sync
          </button>
          <button
            type="button"
            onClick={onPinPlayheadHit}
            className="ml-auto inline-flex items-center gap-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-200 transition"
          >
            <Crosshair className="w-3.5 h-3.5" />
            Pin Playhead as Bat Hit
          </button>
        </div>
      </div>

      <div className="rounded-2xl bg-[#111622] border border-slate-800 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-semibold">Bat-Crack Peaks (800 Hz – 6 kHz)</span>
          <div className="flex items-center gap-1.5">
            {(['low', 'balanced', 'high'] as SensitivityLevel[]).map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => onChangeSensitivity(lvl)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-medium capitalize border transition ${
                  sensitivity === lvl
                    ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                    : 'bg-slate-900 border-slate-800 text-slate-400'
                }`}
              >
                {lvl}
              </button>
            ))}
            {!isDemoMode && (
              <button
                type="button"
                onClick={onReanalyzeVideo}
                disabled={isAnalyzingVideo}
                className="rounded-lg bg-slate-800 hover:bg-slate-700 px-2.5 py-1 text-[11px] text-slate-200 transition"
              >
                {isAnalyzingVideo ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Rescan'}
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {plan.sync.batCrackPeaks.length === 0 ? (
            <div className="col-span-full text-xs text-slate-500 py-3">
              No automatic spikes detected (silent or muffled mic). Scrub the preview and tap &ldquo;Pin Playhead as Bat
              Hit&rdquo;.
            </div>
          ) : (
            plan.sync.batCrackPeaks.map((peak) => {
              const isMain = Math.abs(peak.timeSec - plan.sync.mainHitSec) < 0.08;
              return (
                <div
                  key={peak.id}
                  className={`flex items-center justify-between rounded-xl border p-2.5 ${
                    isMain
                      ? 'bg-amber-500/10 border-amber-400/60'
                      : 'bg-slate-900/70 border-slate-800'
                  }`}
                >
                  <div>
                    <div className="text-xs font-semibold text-slate-100">{peak.label}</div>
                    <div className="text-[11px] font-mono tabular-nums text-emerald-400">
                      {peak.timeSec.toFixed(2)}s · {Math.round(peak.strength * 100)}%
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSetMainHit(peak.timeSec)}
                    className={`rounded-lg px-2.5 py-1 text-[10px] font-semibold transition ${
                      isMain
                        ? 'bg-amber-400 text-slate-950'
                        : 'bg-slate-800 hover:bg-amber-500 hover:text-slate-950 text-slate-200'
                    }`}
                  >
                    {isMain ? 'Main Hit' : 'Set as Main Hit'}
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* v3 Auto-Cut Highlight Segments (Motion + Crack + Crowd Surge) */}
      <div className="rounded-2xl bg-[#111622] border border-slate-800 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="text-sm font-semibold">Auto-Cut Highlight Scenes ({(plan.segments || []).filter((s) => s.included).length} active)</span>
            <p className="text-[10px] text-slate-400">Multi-signal score: Bat crack + crowd roar + motion energy (drops dead air)</p>
          </div>
          <button
            type="button"
            disabled={isScanningMotion || isDemoMode}
            onClick={onScanMotion}
            className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 disabled:opacity-40 border border-cyan-500/40 text-cyan-200 font-semibold text-xs px-3 py-1.5 transition"
          >
            {isScanningMotion && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            Scan Motion + Auto-Cut
          </button>
        </div>

        {(plan.segments || []).length === 0 ? (
          <div className="text-xs text-slate-500 py-2">
            Upload a match clip to automatically rank and cut the top highlight scenes.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {(plan.segments || []).map((seg) => (
              <div
                key={seg.id}
                className={`flex items-center justify-between gap-2 rounded-xl border p-2.5 transition ${
                  seg.included ? 'bg-cyan-500/10 border-cyan-500/40' : 'bg-slate-900/60 border-slate-800 opacity-60'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSeek(seg.start)}
                  className="text-left min-w-0 flex-1"
                >
                  <div className="text-xs font-semibold text-slate-100 truncate">
                    {seg.label}{' '}
                    <span className="font-mono text-[10px] text-amber-300">({seg.score}/100)</span>
                  </div>
                  <div className="text-[10px] font-mono tabular-nums text-cyan-300">
                    {seg.start.toFixed(1)}s → {seg.end.toFixed(1)}s · hit {seg.hitSec.toFixed(1)}s
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => onToggleSegment(seg.id)}
                  className={`rounded-lg px-2.5 py-1 text-[10px] font-semibold transition ${
                    seg.included ? 'bg-cyan-400 text-slate-950' : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  {seg.included ? 'Keep' : 'Skip'}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="rounded-2xl bg-[#111622] border border-slate-800 p-4 space-y-2.5">
        <div className="flex items-center justify-between text-xs font-semibold">
          <span>Edit Trim Range</span>
          <span className="font-mono tabular-nums text-amber-400">
            {plan.trim.inSec.toFixed(2)}s → {plan.trim.outSec.toFixed(2)}s (
            {Math.max(0.2, plan.trim.outSec - plan.trim.inSec).toFixed(2)}s)
          </span>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <label className="text-[11px] text-slate-400 space-y-1">
            <span>In Point ({plan.trim.inSec.toFixed(2)}s)</span>
            <input
              type="range"
              min={0}
              max={Math.max(0.5, plan.trim.outSec - 0.5)}
              step={0.05}
              value={plan.trim.inSec}
              onChange={(e) => onUpdateTrim(Number(e.target.value), plan.trim.outSec)}
              className="studio-slider w-full"
            />
          </label>
          <label className="text-[11px] text-slate-400 space-y-1">
            <span>Out Point ({plan.trim.outSec.toFixed(2)}s)</span>
            <input
              type="range"
              min={Math.min(plan.sources.videoDurationSec - 0.2, plan.trim.inSec + 0.5)}
              max={Math.max(1, plan.sources.videoDurationSec)}
              step={0.05}
              value={plan.trim.outSec}
              onChange={(e) => onUpdateTrim(plan.trim.inSec, Number(e.target.value))}
              className="studio-slider w-full"
            />
          </label>
        </div>
      </div>

      <div className="rounded-2xl bg-[#111622] border border-slate-800 p-4 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold">AI Vision Keyframes</span>
          <button
            type="button"
            onClick={onExtractKeyframes}
            disabled={isExtractingFrames}
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-semibold text-xs px-3 py-1.5 transition"
          >
            {isExtractingFrames && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            Extract 6 Keyframes
          </button>
        </div>
        <KeyframeStrip
          keyframes={keyframes}
          onDelete={onDeleteKeyframe}
          onGrabCurrent={onGrabCurrentFrame}
          disabled={isDemoMode}
        />
      </div>
    </div>
  );
}
