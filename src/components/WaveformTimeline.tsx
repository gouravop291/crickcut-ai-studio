import type { MouseEvent } from 'react';
import type { BatCrackPeak, CaptionCue, FxCue } from '../types';

interface WaveformTimelineProps {
  waveform: number[];
  durationSec: number;
  currentTime: number;
  mainHitSec: number;
  musicDropSec: number;
  batCrackPeaks: BatCrackPeak[];
  beatTimesSec: number[];
  fxCues?: FxCue[];
  captions?: CaptionCue[];
  compact?: boolean;
  onSeek: (timeSec: number) => void;
}

const FX_COLORS: Record<string, string> = {
  dark_grade: 'bg-sky-500/50',
  slowmo_dip: 'bg-indigo-400/60',
  flash: 'bg-white/80',
  rgb_split: 'bg-rose-500/70',
  shake: 'bg-orange-500/70',
  gold_pop: 'bg-amber-400/55',
  punch_zoom: 'bg-cyan-400/60',
  freeze_hit: 'bg-fuchsia-400/70',
  beat_mute: 'bg-slate-400/60',
};

export function WaveformTimeline({
  waveform,
  durationSec,
  currentTime,
  mainHitSec,
  musicDropSec,
  batCrackPeaks,
  beatTimesSec,
  fxCues = [],
  captions = [],
  compact = false,
  onSeek,
}: WaveformTimelineProps) {
  const safeDur = Math.max(0.5, durationSec);
  const pct = (t: number) => `${Math.max(0, Math.min(100, (t / safeDur) * 100))}%`;

  const handleClick = (e: MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
    onSeek(Number((ratio * safeDur).toFixed(2)));
  };

  return (
    <div className="space-y-1.5 select-none">
      <div
        onClick={handleClick}
        className={`relative w-full rounded-xl bg-[#090C12] border border-slate-800 overflow-hidden cursor-pointer ${
          compact ? 'h-16' : 'h-24'
        }`}
      >
        <div className="absolute inset-0 flex items-center gap-[1px] px-1">
          {(waveform.length > 0 ? waveform : Array.from({ length: 100 }, () => 0.2)).map((amp, i) => (
            <div
              key={i}
              className="flex-1 rounded-full bg-slate-600/70"
              style={{ height: `${Math.max(8, Math.round(amp * 88))}%` }}
            />
          ))}
        </div>

        {beatTimesSec.slice(0, 40).map((bt, idx) => (
          <div
            key={`bt_${idx}`}
            className="absolute bottom-0 w-[1.5px] h-3 bg-cyan-400/70 pointer-events-none"
            style={{ left: pct(bt) }}
          />
        ))}

        <div
          className="absolute top-0 bottom-0 w-[2px] bg-cyan-400/90 pointer-events-none"
          style={{ left: pct(musicDropSec) }}
          title={`Music Drop ${musicDropSec.toFixed(2)}s`}
        />

        {batCrackPeaks.map((peak) => {
          const isMain = Math.abs(peak.timeSec - mainHitSec) < 0.08;
          return (
            <div
              key={peak.id}
              className="absolute top-0 bottom-0 pointer-events-none flex flex-col items-center"
              style={{ left: pct(peak.timeSec), transform: 'translateX(-50%)' }}
            >
              <div
                className={`w-2.5 h-2.5 rounded-full mt-0.5 shadow ${
                  isMain ? 'bg-amber-400 ring-2 ring-amber-400/40' : 'bg-emerald-400'
                }`}
              />
              <div className={`w-[2px] flex-1 ${isMain ? 'bg-amber-400' : 'bg-emerald-400/70'}`} />
            </div>
          );
        })}

        <div
          className="absolute top-0 bottom-0 w-[2px] bg-white shadow-[0_0_8px_rgba(255,255,255,0.85)] pointer-events-none"
          style={{ left: pct(currentTime) }}
        />
      </div>

      {(fxCues.length > 0 || captions.length > 0) && (
        <div onClick={handleClick} className="space-y-1 cursor-pointer">
          {fxCues.length > 0 && (
            <div className="relative h-4 rounded-md bg-slate-900/90 border border-slate-800/80 overflow-hidden">
              {fxCues.map((fx) => (
                <div
                  key={fx.id}
                  className={`absolute top-0.5 bottom-0.5 rounded-sm ${FX_COLORS[fx.type] || 'bg-amber-400/50'}`}
                  style={{
                    left: pct(fx.start),
                    width: `${Math.max(1.2, ((fx.end - fx.start) / safeDur) * 100)}%`,
                  }}
                  title={`${fx.type} (${fx.start.toFixed(2)}s - ${fx.end.toFixed(2)}s)`}
                />
              ))}
            </div>
          )}
          {captions.length > 0 && (
            <div className="relative h-5 rounded-md bg-slate-900/90 border border-slate-800/80 overflow-hidden">
              {captions.map((cap) => (
                <div
                  key={cap.id}
                  className="absolute top-0.5 bottom-0.5 rounded-sm bg-amber-500/25 border border-amber-400/50 px-1 flex items-center overflow-hidden"
                  style={{
                    left: pct(cap.start),
                    width: `${Math.max(3, ((cap.end - cap.start) / safeDur) * 100)}%`,
                  }}
                  title={cap.text}
                >
                  <span className="text-[9px] font-medium text-amber-200 truncate">{cap.text}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="flex items-center justify-between text-[10px] font-mono tabular-nums text-slate-400">
        <span>0:00.00</span>
        <span className="text-amber-300">HIT {mainHitSec.toFixed(2)}s</span>
        <span className="text-cyan-300">DROP {musicDropSec.toFixed(2)}s</span>
        <span>{safeDur.toFixed(2)}s</span>
      </div>
    </div>
  );
}
