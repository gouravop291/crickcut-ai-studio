import { useEffect, useRef } from 'react';
import { Volume2, Copy } from 'lucide-react';
import type { AudioMasterConfig } from '../types';
import { buildFfmpegFilterString } from '../utils/fxPresets';
import type { AudioPreviewChain } from '../utils/audioPreviewChain';

interface AudioMasterPanelProps {
  audioMaster: AudioMasterConfig;
  clipAudioGain: number;
  musicAudioGain: number;
  isPlaying: boolean;
  audioChain: AudioPreviewChain;
  onUpdateAudioMaster: (next: AudioMasterConfig) => void;
  onUpdateGains: (clipGain: number, musicGain: number) => void;
  onCopyFilter: (text: string) => void;
}

export function AudioMasterPanel({
  audioMaster,
  clipAudioGain,
  musicAudioGain,
  isPlaying,
  audioChain,
  onUpdateAudioMaster,
  onUpdateGains,
  onCopyFilter,
}: AudioMasterPanelProps) {
  const meterRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let raf = 0;
    const render = () => {
      const c = meterRef.current;
      if (c) {
        const ctx = c.getContext('2d');
        if (ctx) {
          const { overall, bass } = isPlaying ? audioChain.sampleLevels() : { overall: 0.08, bass: 0.06 };
          ctx.clearRect(0, 0, c.width, c.height);
          ctx.fillStyle = '#090C12';
          ctx.fillRect(0, 0, c.width, c.height);

          ctx.fillStyle = '#22D3EE';
          ctx.fillRect(0, 4, c.width * bass, 8);
          ctx.fillStyle = overall > 0.88 ? '#F43F5E' : '#F59E0B';
          ctx.fillRect(0, 16, c.width * overall, 8);
        }
      }
      raf = requestAnimationFrame(render);
    };
    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, [audioChain, isPlaying]);

  const setBass = (gainDb: number) => {
    onUpdateAudioMaster({
      ...audioMaster,
      bassGainDb: gainDb,
      ffmpegFilterString: buildFfmpegFilterString(gainDb, audioMaster.bassFreqHz, audioMaster.bassWidth),
    });
  };

  return (
    <div className="rounded-2xl bg-[#111622] border border-slate-800 p-4 space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <Volume2 className="w-4 h-4 text-cyan-400" />
          Live Bass-Boost Master Bus
        </div>
        <span className="text-[10px] font-mono text-emerald-300">alimiter level=disabled</span>
      </div>

      <canvas ref={meterRef} width={320} height={28} className="w-full h-7 rounded-lg border border-slate-800" />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className="text-[11px] text-slate-300 space-y-1">
          <div className="flex justify-between">
            <span>Music Sub-Bass (75 Hz)</span>
            <span className="font-mono text-cyan-300">+{audioMaster.bassGainDb} dB</span>
          </div>
          <input
            type="range"
            min={0}
            max={12}
            step={0.5}
            value={audioMaster.bassGainDb}
            onChange={(e) => setBass(Number(e.target.value))}
            className="studio-slider w-full"
          />
        </label>

        <label className="text-[11px] text-slate-300 space-y-1">
          <div className="flex justify-between">
            <span>Bat-Crack Clip Gain</span>
            <span className="font-mono text-amber-300">{Math.round(clipAudioGain * 100)}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={2}
            step={0.05}
            value={clipAudioGain}
            onChange={(e) => onUpdateGains(Number(e.target.value), musicAudioGain)}
            className="studio-slider w-full"
          />
        </label>

        <label className="text-[11px] text-slate-300 space-y-1">
          <div className="flex justify-between">
            <span>Music Channel Volume</span>
            <span className="font-mono text-slate-200">{Math.round(musicAudioGain * 100)}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={1.4}
            step={0.05}
            value={musicAudioGain}
            onChange={(e) => onUpdateGains(clipAudioGain, Number(e.target.value))}
            className="studio-slider w-full"
          />
        </label>

        <label className="text-[11px] text-slate-300 space-y-1">
          <div className="flex justify-between">
            <span>Crack EQ Boost (~3.2 kHz)</span>
            <span className="font-mono text-emerald-300">+{audioMaster.crackBoostDb} dB</span>
          </div>
          <input
            type="range"
            min={0}
            max={8}
            step={0.5}
            value={audioMaster.crackBoostDb}
            onChange={(e) => onUpdateAudioMaster({ ...audioMaster, crackBoostDb: Number(e.target.value) })}
            className="studio-slider w-full"
          />
        </label>
      </div>

      <div className="flex flex-wrap gap-3 text-xs text-slate-300">
        <label className="inline-flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={audioMaster.tensionLowpassSweep}
            onChange={(e) =>
              onUpdateAudioMaster({ ...audioMaster, tensionLowpassSweep: e.target.checked })
            }
            className="accent-amber-500"
          />
          Tension low-pass sweep
        </label>
        <label className="inline-flex items-center gap-2">
          <span className="text-[11px] text-slate-400">Pre-hit mute</span>
          <input
            type="number"
            min={0}
            max={0.5}
            step={0.04}
            value={audioMaster.preHitMuteSec}
            onChange={(e) =>
              onUpdateAudioMaster({
                ...audioMaster,
                preHitMuteSec: Math.max(0, Math.min(0.5, Number(e.target.value) || 0)),
              })
            }
            className="w-16 rounded-lg bg-[#090C12] border border-slate-800 px-2 py-1 text-xs font-mono text-slate-100"
          />
          <span className="text-[10px] text-slate-500">s</span>
        </label>
      </div>

      <div className="rounded-xl bg-[#090C12] border border-slate-800 p-2.5 flex items-center gap-2">
        <code className="flex-1 text-[10px] font-mono text-cyan-200 break-all">
          {audioMaster.ffmpegFilterString}
        </code>
        <button
          type="button"
          onClick={() => onCopyFilter(audioMaster.ffmpegFilterString)}
          className="shrink-0 rounded-lg bg-slate-800 hover:bg-slate-700 p-1.5 text-slate-200 transition"
          title="Copy FFmpeg audio filter string"
        >
          <Copy className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
