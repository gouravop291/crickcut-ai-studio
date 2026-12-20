import { useState } from 'react';
import { X, Wifi, CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';
import type { AppSettings, DirectorConnectionMode } from '../types';
import { testDirectorConnection } from '../services/directorService';

interface SettingsModalProps {
  open: boolean;
  settings: AppSettings;
  apiKey: string;
  onClose: () => void;
  onSave: (next: AppSettings, nextApiKey: string) => void;
}

export function SettingsModal({ open, settings, apiKey, onClose, onSave }: SettingsModalProps) {
  const [draft, setDraft] = useState<AppSettings>(settings);
  const [keyDraft, setKeyDraft] = useState(apiKey);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; text: string } | null>(null);

  if (!open) return null;

  const handleTest = async () => {
    setTesting(true);
    setTestResult(null);
    const res = await testDirectorConnection(draft, keyDraft);
    setTestResult({
      ok: res.ok,
      text: res.routedVia ? `${res.statusText} (x-routed-via: ${res.routedVia})` : res.statusText,
    });
    setTesting(false);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full sm:max-w-lg max-h-[88vh] overflow-hidden rounded-t-3xl sm:rounded-2xl bg-[#111622] border border-slate-700 flex flex-col">
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800">
          <h3 className="text-sm font-bold">Studio &amp; FreeLLMAPI Settings</h3>
          <button type="button" onClick={onClose} className="p-1 rounded-lg hover:bg-slate-800 text-slate-400">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-4 overflow-y-auto flex-1 text-xs">
          <div className="space-y-1.5">
            <div className="font-semibold text-slate-200">AI Director Mode</div>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  ['local', 'Local / Custom'],
                  ['proxy', 'Vercel Proxy'],
                  ['demo', 'Demo Offline'],
                ] as Array<[DirectorConnectionMode, string]>
              ).map(([mode, label]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setDraft({ ...draft, directorMode: mode })}
                  className={`rounded-xl py-2 px-2 font-semibold border transition ${
                    draft.directorMode === mode
                      ? 'bg-amber-500 border-amber-400 text-slate-950'
                      : 'bg-slate-900 border-slate-800 text-slate-300'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {draft.directorMode === 'local' && (
            <div className="space-y-3 rounded-xl bg-[#090C12] border border-slate-800 p-3">
              <label className="block space-y-1">
                <span className="text-slate-300">FreeLLMAPI Base URL</span>
                <input
                  type="url"
                  value={draft.baseUrl}
                  onChange={(e) => setDraft({ ...draft, baseUrl: e.target.value })}
                  placeholder="http://localhost:3001/v1"
                  className="w-full rounded-lg bg-slate-900 border border-slate-800 px-3 py-2 font-mono text-[11px] text-slate-100"
                />
              </label>

              <div className="flex flex-wrap gap-1.5">
                {['http://localhost:3001/v1', 'http://127.0.0.1:31415/v1'].map((url) => (
                  <button
                    key={url}
                    type="button"
                    onClick={() => setDraft({ ...draft, baseUrl: url })}
                    className="rounded-lg bg-slate-800 hover:bg-slate-700 px-2 py-1 text-[10px] font-mono text-cyan-300"
                  >
                    {url}
                  </button>
                ))}
              </div>

              <label className="block space-y-1">
                <span className="text-slate-300">API Key</span>
                <input
                  type="password"
                  value={keyDraft}
                  onChange={(e) => setKeyDraft(e.target.value)}
                  placeholder="sk-..."
                  className="w-full rounded-lg bg-slate-900 border border-slate-800 px-3 py-2 font-mono text-[11px] text-slate-100"
                />
                <span className="block text-[10px] text-amber-300/80">
                  Stored locally on this device — avoid shared devices.
                </span>
              </label>
            </div>
          )}

          {draft.directorMode === 'proxy' && (
            <label className="block space-y-1 rounded-xl bg-[#090C12] border border-slate-800 p-3">
              <span className="text-slate-300">Optional App Passcode (if APP_PASSCODE is set on Vercel)</span>
              <input
                type="password"
                value={draft.appPasscode || ''}
                onChange={(e) => setDraft({ ...draft, appPasscode: e.target.value })}
                className="w-full rounded-lg bg-slate-900 border border-slate-800 px-3 py-2 font-mono text-[11px] text-slate-100"
              />
            </label>
          )}

          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="text-slate-300">Model Override</span>
              <input
                type="text"
                value={draft.modelOverride}
                onChange={(e) => setDraft({ ...draft, modelOverride: e.target.value })}
                placeholder="auto"
                className="w-full rounded-lg bg-[#090C12] border border-slate-800 px-3 py-2 font-mono text-[11px] text-slate-100"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-300">Default Watermark</span>
              <input
                type="text"
                value={draft.defaultWatermarkText}
                onChange={(e) => setDraft({ ...draft, defaultWatermarkText: e.target.value })}
                className="w-full rounded-lg bg-[#090C12] border border-slate-800 px-3 py-2 text-[11px] text-slate-100"
              />
            </label>
          </div>

          <button
            type="button"
            disabled={testing}
            onClick={() => void handleTest()}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-slate-800 hover:bg-slate-700 py-2.5 px-4 font-semibold text-slate-100 transition"
          >
            {testing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wifi className="w-4 h-4 text-cyan-400" />}
            Test Connection (GET /models)
          </button>

          {testResult && (
            <div
              className={`flex items-start gap-2 rounded-xl border p-3 leading-relaxed ${
                testResult.ok
                  ? 'bg-emerald-950/50 border-emerald-500/40 text-emerald-200'
                  : 'bg-rose-950/50 border-rose-500/40 text-rose-200'
              }`}
            >
              {testResult.ok ? (
                <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              )}
              <span>{testResult.text}</span>
            </div>
          )}
        </div>

        <div className="px-4 py-3 border-t border-slate-800 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-slate-800 hover:bg-slate-700 px-4 py-2 text-xs font-semibold text-slate-200"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              onSave(draft, keyDraft);
              onClose();
            }}
            className="rounded-xl bg-amber-500 hover:bg-amber-400 px-4 py-2 text-xs font-bold text-slate-950"
          >
            Save Settings
          </button>
        </div>
      </div>
    </div>
  );
}
