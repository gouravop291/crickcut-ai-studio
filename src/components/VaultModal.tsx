import { useEffect, useState } from 'react';
import { X, Save, Trash2, Copy, Download, Upload, Search } from 'lucide-react';
import type { EditPlanV1, SavedProject } from '../types';
import {
  deleteProject,
  duplicateProject,
  exportVaultBackupJson,
  importVaultBackupJson,
  listProjects,
  saveProject,
} from '../db/database';

interface VaultModalProps {
  open: boolean;
  currentPlan: EditPlanV1;
  onClose: () => void;
  onLoadProject: (plan: EditPlanV1, name: string) => void;
  onNotify: (text: string, type: 'success' | 'error' | 'info') => void;
}

export function VaultModal({ open, currentPlan, onClose, onLoadProject, onNotify }: VaultModalProps) {
  const [projects, setProjects] = useState<SavedProject[]>([]);
  const [newName, setNewName] = useState('');
  const [query, setQuery] = useState('');

  const refresh = async () => {
    setProjects(await listProjects());
  };

  useEffect(() => {
    if (open) void refresh();
  }, [open]);

  if (!open) return null;

  const filtered = projects.filter((p) => p.name.toLowerCase().includes(query.trim().toLowerCase()));

  const handleSave = async () => {
    try {
      await saveProject(newName || currentPlan.directorMeta.hookText || 'Match Edit', currentPlan);
      setNewName('');
      await refresh();
      onNotify('Project saved to local Vault.', 'success');
    } catch {
      onNotify('Failed to save project to IndexedDB.', 'error');
    }
  };

  const handleExportAll = async () => {
    try {
      const json = await exportVaultBackupJson();
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'crickcut_vault_backup.json';
      a.click();
      URL.revokeObjectURL(url);
      onNotify('Exported Vault backup (API keys excluded).', 'success');
    } catch {
      onNotify('Failed to export Vault backup.', 'error');
    }
  };

  const handleImportFile = async (file: File) => {
    try {
      const count = await importVaultBackupJson(await file.text());
      await refresh();
      onNotify(`Imported ${count} project(s) into Vault.`, 'success');
    } catch {
      onNotify('Invalid backup JSON file.', 'error');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full sm:max-w-lg max-h-[85vh] overflow-hidden rounded-t-3xl sm:rounded-2xl bg-[#111622] border border-slate-700 flex flex-col">
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800">
          <h3 className="text-sm font-bold">Local Project Vault (IndexedDB)</h3>
          <button type="button" onClick={onClose} className="p-1 rounded-lg hover:bg-slate-800 text-slate-400">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3 overflow-y-auto flex-1">
          <div className="flex gap-2">
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Save current edit as..."
              className="flex-1 rounded-xl bg-[#090C12] border border-slate-800 px-3 py-2 text-xs text-slate-100"
            />
            <button
              type="button"
              onClick={() => void handleSave()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs px-3 py-2"
            >
              <Save className="w-3.5 h-3.5" />
              Save
            </button>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-500" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search saved edits..."
              className="w-full rounded-xl bg-[#090C12] border border-slate-800 pl-8 pr-3 py-2 text-xs text-slate-100"
            />
          </div>

          <div className="space-y-2">
            {filtered.length === 0 ? (
              <div className="text-center text-xs text-slate-500 py-6">No saved projects yet.</div>
            ) : (
              filtered.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between gap-2 rounded-xl bg-[#090C12] border border-slate-800 p-3"
                >
                  <button
                    type="button"
                    onClick={() => {
                      onLoadProject(p.plan, p.name);
                      onClose();
                    }}
                    className="text-left flex-1 min-w-0"
                  >
                    <div className="text-xs font-semibold text-slate-100 truncate">{p.name}</div>
                    <div className="text-[10px] text-slate-400 font-mono truncate">
                      {p.plan.sources.videoFilename} · {new Date(p.updatedAt).toLocaleDateString()}
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await duplicateProject(p);
                      await refresh();
                    }}
                    className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"
                    title="Duplicate"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await deleteProject(p.id);
                      await refresh();
                    }}
                    className="p-1.5 rounded-lg bg-slate-800 hover:bg-rose-600 text-slate-300 hover:text-white"
                    title="Delete"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="px-4 py-3 border-t border-slate-800 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => void handleExportAll()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 px-3 py-2 text-xs text-slate-200"
          >
            <Download className="w-3.5 h-3.5 text-amber-400" />
            Export Backup
          </button>
          <label className="inline-flex items-center gap-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 px-3 py-2 text-xs text-slate-200 cursor-pointer">
            <Upload className="w-3.5 h-3.5 text-cyan-400" />
            Import Backup
            <input
              type="file"
              accept="application/json"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleImportFile(f);
                e.target.value = '';
              }}
            />
          </label>
        </div>
      </div>
    </div>
  );
}
