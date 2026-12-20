import { Trash2, Camera } from 'lucide-react';
import type { KeyframeItem } from '../types';

interface KeyframeStripProps {
  keyframes: KeyframeItem[];
  onDelete: (id: string) => void;
  onGrabCurrent?: () => void;
  disabled?: boolean;
}

export function KeyframeStrip({ keyframes, onDelete, onGrabCurrent, disabled }: KeyframeStripProps) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-slate-200">
          Vision Keyframes ({keyframes.length}/6)
        </span>
        {onGrabCurrent && (
          <button
            type="button"
            disabled={disabled}
            onClick={onGrabCurrent}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 px-2.5 py-1 text-[11px] font-medium text-slate-100 transition"
          >
            <Camera className="w-3.5 h-3.5 text-amber-400" />
            Grab Current Frame
          </button>
        )}
      </div>

      {keyframes.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-800 py-5 text-center text-xs text-slate-500">
          Extract keyframes from your match clip before calling FreeLLMAPI Vision Director.
        </div>
      ) : (
        <div className="flex gap-2.5 overflow-x-auto pb-1">
          {keyframes.map((kf) => (
            <div
              key={kf.id}
              className="relative shrink-0 w-24 rounded-xl overflow-hidden bg-slate-900 border border-slate-800"
            >
              <img src={kf.dataUrl} alt={kf.label} className="w-full h-32 object-cover" />
              <button
                type="button"
                onClick={() => onDelete(kf.id)}
                className="absolute top-1 right-1 rounded-md bg-black/70 hover:bg-rose-600 p-1 text-slate-200 transition"
                title="Remove keyframe"
              >
                <Trash2 className="w-3 h-3" />
              </button>
              <div className="px-1.5 py-1 bg-[#111622]">
                <div className="text-[10px] font-semibold text-slate-200 truncate">{kf.label}</div>
                <div className="text-[9px] font-mono tabular-nums text-amber-400">{kf.timeSec.toFixed(2)}s</div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
