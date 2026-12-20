import { Download, Copy, FileCode2, FolderArchive, Settings2, TerminalSquare } from 'lucide-react';
import type { EditPlanV1 } from '../types';
import { generateColabPythonScript } from '../utils/colabScriptTemplate';

interface ExportViewProps {
  plan: EditPlanV1;
  onUpdateSources: (driveFolder: string, videoFilename: string, musicFilename: string) => void;
  onDownloadJson: () => void;
  onDownloadColabScript: () => void;
  onDownloadNotebook: () => void;
  onCopyText: (text: string, label: string) => void;
  onOpenVault: () => void;
  onOpenSettings: () => void;
}

export function ExportView({
  plan,
  onUpdateSources,
  onDownloadJson,
  onDownloadColabScript,
  onDownloadNotebook,
  onCopyText,
  onOpenVault,
  onOpenSettings,
}: ExportViewProps) {
  const jsonText = JSON.stringify(plan, null, 2);
  const pyPreview = generateColabPythonScript(plan);

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-[#111622] border border-slate-800 p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold">Google Drive &amp; Colab Render Pack</h2>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={onOpenVault}
              className="inline-flex items-center gap-1 rounded-lg bg-slate-800 hover:bg-slate-700 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 transition"
            >
              <FolderArchive className="w-3.5 h-3.5 text-amber-400" />
              Vault
            </button>
            <button
              type="button"
              onClick={onOpenSettings}
              className="inline-flex items-center gap-1 rounded-lg bg-slate-800 hover:bg-slate-700 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 transition"
            >
              <Settings2 className="w-3.5 h-3.5" />
              Settings
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
          <label className="text-slate-300 space-y-1">
            <span>Drive Folder Path</span>
            <input
              type="text"
              value={plan.sources.driveFolder}
              onChange={(e) => onUpdateSources(e.target.value, plan.sources.videoFilename, plan.sources.musicFilename)}
              className="w-full rounded-xl bg-[#090C12] border border-slate-800 px-3 py-2 font-mono text-[11px] text-slate-100"
            />
          </label>
          <label className="text-slate-300 space-y-1">
            <span>Video Filename</span>
            <input
              type="text"
              value={plan.sources.videoFilename}
              onChange={(e) => onUpdateSources(plan.sources.driveFolder, e.target.value, plan.sources.musicFilename)}
              className="w-full rounded-xl bg-[#090C12] border border-slate-800 px-3 py-2 font-mono text-[11px] text-slate-100"
            />
          </label>
          <label className="text-slate-300 space-y-1">
            <span>Music Filename</span>
            <input
              type="text"
              value={plan.sources.musicFilename}
              onChange={(e) => onUpdateSources(plan.sources.driveFolder, plan.sources.videoFilename, e.target.value)}
              className="w-full rounded-xl bg-[#090C12] border border-slate-800 px-3 py-2 font-mono text-[11px] text-slate-100"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 pt-1">
          <button
            type="button"
            onClick={onDownloadJson}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs py-2.5 px-3 transition"
          >
            <Download className="w-4 h-4" />
            Download edit_plan.json
          </button>
          <button
            type="button"
            onClick={() => onCopyText(jsonText, 'edit_plan.json')}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 font-semibold text-xs py-2.5 px-3 transition"
          >
            <Copy className="w-4 h-4 text-cyan-400" />
            Copy JSON
          </button>
          <button
            type="button"
            onClick={onDownloadColabScript}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-200 font-bold text-xs py-2.5 px-3 transition"
          >
            <FileCode2 className="w-4 h-4" />
            Download render_cricket_edit.py
          </button>
          <button
            type="button"
            onClick={onDownloadNotebook}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-500/40 text-cyan-200 font-bold text-xs py-2.5 px-3 transition"
          >
            <TerminalSquare className="w-4 h-4" />
            Colab .ipynb
          </button>
        </div>
      </div>

      <div className="rounded-2xl bg-[#111622] border border-slate-800 p-4 space-y-2.5">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <TerminalSquare className="w-4 h-4 text-emerald-400" />
          4-Step Colab 1080p60 Render Checklist
        </div>
        <ol className="list-decimal list-inside text-xs text-slate-300 space-y-1.5 leading-relaxed">
          <li>
            Upload <code className="text-amber-300">{plan.sources.videoFilename}</code>,{' '}
            <code className="text-cyan-300">{plan.sources.musicFilename}</code>,{' '}
            <code className="text-emerald-300">edit_plan.json</code>, and{' '}
            <code className="text-emerald-300">render_cricket_edit.py</code> into{' '}
            <code className="text-slate-100">{plan.sources.driveFolder}</code>.
          </li>
          <li>
            Open Google Colab and mount Drive:{' '}
            <code className="text-cyan-200">from google.colab import drive; drive.mount(&apos;/content/drive&apos;)</code>
          </li>
          <li>
            Install dependencies once:{' '}
            <code className="text-cyan-200">!pip install -q opencv-python-headless pillow librosa soundfile</code>
          </li>
          <li>
            Run renderer directly from your folder:{' '}
            <code className="text-amber-300">!python {plan.sources.driveFolder.replace(/\/+$/, '')}/render_cricket_edit.py</code>
          </li>
        </ol>
      </div>

      <div className="rounded-2xl bg-[#111622] border border-slate-800 p-4 space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-200">edit_plan.json Preview (v{plan.schemaVersion})</span>
          <button
            type="button"
            onClick={() => onCopyText(pyPreview, 'Colab Python script')}
            className="text-[11px] text-emerald-300 hover:underline"
          >
            Copy Python Script
          </button>
        </div>
        <pre className="max-h-72 overflow-auto rounded-xl bg-[#090C12] border border-slate-800 p-3 text-[10px] font-mono text-slate-300 leading-relaxed">
          {jsonText}
        </pre>
      </div>
    </div>
  );
}
