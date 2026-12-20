import { useEffect, useRef, useState } from 'react';
import { Play, Pause, Crosshair, Shield, Maximize2, Gauge } from 'lucide-react';
import type { CaptionCue, EditPlanV1, FxCue } from '../types';
import { drawDemoMatchFrame } from '../data/demoScenario';
import { SafeZoneOverlay } from './SafeZoneOverlay';
import { WaveformTimeline } from './WaveformTimeline';

interface PreviewPlayerProps {
  plan: EditPlanV1;
  videoUrl: string | null;
  logoUrl: string | null;
  isDemoMode: boolean;
  isPlaying: boolean;
  currentTime: number;
  videoWaveform: number[];
  showSafeZone: boolean;
  videoRef: React.RefObject<HTMLVideoElement>;
  onTogglePlay: () => void;
  onSeek: (timeSec: number) => void;
  onToggleSafeZone: () => void;
  onUpdateCrop: (centerX: number, centerY: number) => void;
  onJumpToHit: () => void;
}

function getActiveFx(cues: FxCue[], t: number): Record<string, number> {
  const map: Record<string, number> = {};
  for (const fx of cues) {
    if (t >= fx.start && t <= fx.end) {
      map[fx.type] = Math.max(map[fx.type] || 0, fx.intensity);
    }
  }
  return map;
}

function captionClass(cap: CaptionCue): string {
  if (cap.style === 'hook') return 'bg-amber-500/95 text-slate-950 px-2.5 py-1 rounded-md shadow-lg text-sm font-black';
  if (cap.style === 'tension') return 'text-slate-100 italic font-black tracking-wide text-base drop-shadow-[0_3px_10px_rgba(0,0,0,0.95)]';
  if (cap.style === 'impact') return 'text-amber-300 font-black tracking-tight text-2xl drop-shadow-[0_4px_14px_rgba(0,0,0,0.98)]';
  if (cap.style === 'comeback')
    return 'bg-gradient-to-r from-amber-300 via-yellow-200 to-amber-500 bg-clip-text text-transparent font-black text-lg drop-shadow-[0_3px_10px_rgba(0,0,0,0.95)]';
  return 'bg-slate-950/85 border border-cyan-400/50 text-cyan-200 font-mono text-xs px-2.5 py-1 rounded-md';
}

function captionPosClass(pos: CaptionCue['position']): string {
  if (pos === 'top') return 'top-[13%]';
  if (pos === 'upper_mid') return 'top-[28%]';
  if (pos === 'lower_mid') return 'bottom-[24%]';
  return 'top-1/2 -translate-y-1/2';
}

export function PreviewPlayer({
  plan,
  videoUrl,
  logoUrl,
  isDemoMode,
  isPlaying,
  currentTime,
  videoWaveform,
  showSafeZone,
  videoRef,
  onTogglePlay,
  onSeek,
  onToggleSafeZone,
  onUpdateCrop,
  onJumpToHit,
}: PreviewPlayerProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const demoCanvasRef = useRef<HTMLCanvasElement>(null);
  const [speedPreview, setSpeedPreview] = useState<0.5 | 1 | 1.25>(1);

  const activeFx = getActiveFx(plan.fxCues, currentTime);
  const activeCaps = plan.captions.filter((c) => currentTime >= c.start && currentTime <= c.end);

  const darkAmt = activeFx.dark_grade || 0;
  const goldAmt = activeFx.gold_pop || 0;
  const shakeAmt = activeFx.shake || 0;
  const rgbAmt = activeFx.rgb_split || 0;
  const flashAmt = activeFx.flash || 0;
  const punchAmt = activeFx.punch_zoom || 0;
  const slowAmt = activeFx.slowmo_dip || 0;

  const shakeX = shakeAmt > 0 ? Math.sin(currentTime * 68) * 10 * shakeAmt : 0;
  const shakeY = shakeAmt > 0 ? Math.cos(currentTime * 59) * 8 * shakeAmt : 0;
  const zoom = 1 + punchAmt * 0.09 + darkAmt * 0.045 + slowAmt * 0.03;

  const filterParts: string[] = [];
  if (darkAmt > 0.05) {
    filterParts.push(`saturate(${Math.max(0.25, 1 - darkAmt * 0.65).toFixed(2)})`);
    filterParts.push(`brightness(${(1 - darkAmt * 0.24).toFixed(2)})`);
    filterParts.push(`contrast(${(1 + darkAmt * 0.14).toFixed(2)})`);
  }
  if (goldAmt > 0.05) {
    filterParts.push(`sepia(${(goldAmt * 0.26).toFixed(2)})`);
    filterParts.push(`saturate(${(1 + goldAmt * 0.32).toFixed(2)})`);
    filterParts.push(`contrast(${(1 + goldAmt * 0.12).toFixed(2)})`);
  }
  const filterCss = filterParts.join(' ');

  useEffect(() => {
    if (!isDemoMode || !demoCanvasRef.current) return;
    const canvas = demoCanvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    drawDemoMatchFrame(ctx, canvas.width, canvas.height, currentTime, plan.sync.mainHitSec);
  }, [isDemoMode, currentTime, plan.sync.mainHitSec]);

  useEffect(() => {
    const vid = videoRef.current;
    if (!vid || isDemoMode) return;
    const ramp = plan.speedRamps.find((r) => currentTime >= r.start && currentTime <= r.end);
    const targetRate = (ramp ? ramp.speed : 1) * speedPreview;
    try {
      const clamped = Math.max(0.25, Math.min(2, targetRate));
      if (Math.abs(vid.playbackRate - clamped) > 0.02) {
        vid.playbackRate = clamped;
      }
    } catch {
      // Ignore unsupported playbackRate clamping on older mobile browsers
    }
  }, [currentTime, plan.speedRamps, speedPreview, isDemoMode, videoRef]);

  const cornerClass =
    plan.watermark.corner === 'top_left'
      ? 'top-3 left-3'
      : plan.watermark.corner === 'bottom_left'
        ? 'bottom-[21%] left-3'
        : plan.watermark.corner === 'bottom_right'
          ? 'bottom-[21%] right-3'
          : 'top-3 right-3';

  const handleFullscreen = () => {
    try {
      if (document.fullscreenElement) {
        void document.exitFullscreen();
      } else {
        void stageRef.current?.requestFullscreen();
      }
    } catch {
      // Ignore unsupported fullscreen
    }
  };

  return (
    <div className="space-y-3">
      <div
        ref={stageRef}
        className="relative mx-auto w-full max-w-[320px] aspect-[9/16] rounded-3xl overflow-hidden bg-black border border-slate-700/80 shadow-2xl"
      >
        <div
          className="absolute inset-0 will-change-transform"
          style={{
            transform: `translate3d(${shakeX.toFixed(2)}px, ${shakeY.toFixed(2)}px, 0) scale(${zoom.toFixed(3)})`,
            filter: filterCss || undefined,
          }}
        >
          {isDemoMode || !videoUrl ? (
            <canvas ref={demoCanvasRef} width={360} height={640} className="w-full h-full object-cover" />
          ) : (
            <video
              ref={videoRef}
              src={videoUrl}
              playsInline
              className="w-full h-full object-cover"
              style={{
                objectPosition: `${Math.round(plan.crop9x16.centerX * 100)}% ${Math.round(
                  plan.crop9x16.centerY * 100
                )}%`,
              }}
            />
          )}
        </div>

        {rgbAmt > 0.08 && (
          <>
            <div
              className="pointer-events-none absolute inset-0 mix-blend-screen bg-rose-500/20"
              style={{ transform: `translateX(${(rgbAmt * 7).toFixed(1)}px)` }}
            />
            <div
              className="pointer-events-none absolute inset-0 mix-blend-screen bg-cyan-400/20"
              style={{ transform: `translateX(${(-rgbAmt * 7).toFixed(1)}px)` }}
            />
          </>
        )}

        {flashAmt > 0.05 && (
          <div
            className="pointer-events-none absolute inset-0 bg-white"
            style={{ opacity: Math.min(0.85, flashAmt * 0.72) }}
          />
        )}

        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background: 'radial-gradient(circle, rgba(0,0,0,0) 54%, rgba(0,0,0,0.68) 100%)',
          }}
        />

        {plan.watermark.enabled && (
          <div
            className={`pointer-events-none absolute z-20 ${cornerClass} ${
              plan.watermark.floatDrift ? 'anim-float' : ''
            }`}
            style={{ opacity: plan.watermark.opacity }}
          >
            {plan.watermark.type === 'logo' && logoUrl ? (
              <img
                src={logoUrl}
                alt="Watermark logo"
                style={{ width: `${Math.round(52 * (plan.watermark.sizePct / 100))}px` }}
                className="object-contain drop-shadow-lg"
              />
            ) : (
              <span className="rounded-md bg-black/50 border border-amber-400/40 px-2 py-0.5 text-[10px] font-black tracking-widest text-amber-300 uppercase">
                {plan.watermark.text || 'CRICKRUSH'}
              </span>
            )}
          </div>
        )}

        {activeCaps.map((cap) => (
          <div
            key={cap.id}
            className={`pointer-events-none absolute left-4 right-4 z-20 text-center flex flex-col items-center ${captionPosClass(
              cap.position
            )} anim-${cap.animation}`}
          >
            <span className={captionClass(cap)}>{cap.text}</span>
            {showSafeZone && cap.safeZoneConflict && (
              <span className="mt-1 rounded bg-rose-600 px-1.5 py-0.5 text-[9px] font-bold text-white">
                SAFE-ZONE WARNING
              </span>
            )}
          </div>
        ))}

        {showSafeZone && <SafeZoneOverlay />}

        <div className="pointer-events-none absolute top-2.5 left-1/2 -translate-x-1/2 z-20 rounded-full bg-black/60 border border-white/15 px-2.5 py-0.5 text-[10px] font-mono tabular-nums text-white">
          {currentTime.toFixed(2)}s / {plan.trim.outSec.toFixed(2)}s
        </div>
      </div>

      <div className="flex items-center justify-center gap-2">
        <button
          type="button"
          onClick={onTogglePlay}
          className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs px-4 py-2 transition"
        >
          {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
          {isPlaying ? 'Pause' : 'Play'}
        </button>
        <button
          type="button"
          onClick={onJumpToHit}
          className="inline-flex items-center gap-1 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-300 font-semibold text-xs px-3 py-2 transition"
        >
          <Crosshair className="w-3.5 h-3.5" />
          T_hit
        </button>
        <button
          type="button"
          onClick={() => setSpeedPreview((s) => (s === 1 ? 0.5 : s === 0.5 ? 1.25 : 1))}
          className="inline-flex items-center gap-1 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-mono text-xs px-2.5 py-2 transition"
          title="Preview speed multiplier"
        >
          <Gauge className="w-3.5 h-3.5 text-cyan-400" />
          {speedPreview}x
        </button>
        <button
          type="button"
          onClick={onToggleSafeZone}
          className={`inline-flex items-center gap-1 rounded-xl border text-xs px-2.5 py-2 transition ${
            showSafeZone
              ? 'bg-rose-500/20 border-rose-400 text-rose-200'
              : 'bg-slate-800 border-slate-700 text-slate-300'
          }`}
          title="Toggle Shorts / Reels Safe Zone"
        >
          <Shield className="w-3.5 h-3.5" />
          Safe
        </button>
        <button
          type="button"
          onClick={handleFullscreen}
          className="rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 p-2 transition"
          title="Fullscreen preview"
        >
          <Maximize2 className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="rounded-2xl bg-[#111622] border border-slate-800 p-3">
        <WaveformTimeline
          waveform={videoWaveform}
          durationSec={plan.sources.videoDurationSec}
          currentTime={currentTime}
          mainHitSec={plan.sync.mainHitSec}
          musicDropSec={plan.sync.musicDropSec}
          batCrackPeaks={plan.sync.batCrackPeaks}
          beatTimesSec={plan.sync.beatTimesSec}
          fxCues={plan.fxCues}
          captions={plan.captions}
          compact
          onSeek={onSeek}
        />
      </div>

      <div className="rounded-2xl bg-[#111622] border border-slate-800 p-3 grid grid-cols-2 gap-3">
        <label className="text-[11px] text-slate-400 space-y-1">
          <div className="flex justify-between">
            <span>Reframe X</span>
            <span className="font-mono text-slate-200">{Math.round(plan.crop9x16.centerX * 100)}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={plan.crop9x16.centerX}
            onChange={(e) => onUpdateCrop(Number(e.target.value), plan.crop9x16.centerY)}
            className="studio-slider w-full"
          />
        </label>
        <label className="text-[11px] text-slate-400 space-y-1">
          <div className="flex justify-between">
            <span>Reframe Y</span>
            <span className="font-mono text-slate-200">{Math.round(plan.crop9x16.centerY * 100)}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={plan.crop9x16.centerY}
            onChange={(e) => onUpdateCrop(plan.crop9x16.centerX, Number(e.target.value))}
            className="studio-slider w-full"
          />
        </label>
      </div>
    </div>
  );
}
