import Dexie, { type Table } from 'dexie';
import type { AppSettings, EditPlanV1, SavedProject } from '../types';

class CrickCutDatabase extends Dexie {
  projects!: Table<SavedProject, string>;
  settings!: Table<AppSettings, string>;

  constructor() {
    super('CrickCutAI_DB');
    this.version(1).stores({
      projects: 'id, name, updatedAt',
      settings: 'id',
    });
  }
}

export const db = new CrickCutDatabase();

const API_KEY_STORAGE_KEY = 'crickcut_freellmapi_key_v1';

export const DEFAULT_SETTINGS: AppSettings = {
  id: 'default',
  directorMode: 'demo',
  baseUrl: 'http://localhost:3001/v1',
  modelOverride: 'auto',
  defaultSensitivity: 'balanced',
  defaultWatermarkText: 'CRICKRUSH',
  showSafeZone: false,
  defaultLanguage: 'Hinglish',
  driveFolder: '/content/drive/MyDrive/CrickCut/',
  appPasscode: '',
};

export function loadLocalApiKey(): string {
  try {
    return window.localStorage.getItem(API_KEY_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export function saveLocalApiKey(key: string): void {
  try {
    if (!key.trim()) {
      window.localStorage.removeItem(API_KEY_STORAGE_KEY);
    } else {
      window.localStorage.setItem(API_KEY_STORAGE_KEY, key.trim());
    }
  } catch {
    // Ignore storage quota/privacy restrictions
  }
}

export async function getSettings(): Promise<AppSettings> {
  try {
    const existing = await db.settings.get('default');
    if (existing) return { ...DEFAULT_SETTINGS, ...existing };
    await db.settings.put(DEFAULT_SETTINGS);
    return DEFAULT_SETTINGS;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export async function saveSettings(next: AppSettings): Promise<void> {
  try {
    await db.settings.put({ ...next, id: 'default' });
  } catch (err) {
    throw new Error(err instanceof Error ? err.message : 'Failed to save settings');
  }
}

export async function listProjects(): Promise<SavedProject[]> {
  try {
    return await db.projects.orderBy('updatedAt').reverse().toArray();
  } catch {
    return [];
  }
}

export async function saveProject(name: string, plan: EditPlanV1, existingId?: string): Promise<SavedProject> {
  const record: SavedProject = {
    id: existingId || `proj_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    name: name.trim() || 'Untitled Match Edit',
    updatedAt: new Date().toISOString(),
    plan,
  };
  await db.projects.put(record);
  return record;
}

export async function deleteProject(id: string): Promise<void> {
  await db.projects.delete(id);
}

export async function duplicateProject(project: SavedProject): Promise<SavedProject> {
  return saveProject(`${project.name} (Copy)`, JSON.parse(JSON.stringify(project.plan)) as EditPlanV1);
}

export async function exportVaultBackupJson(): Promise<string> {
  const projects = await listProjects();
  const settings = await getSettings();
  const safeSettings: Omit<AppSettings, 'appPasscode'> = {
    id: settings.id,
    directorMode: settings.directorMode,
    baseUrl: settings.baseUrl,
    modelOverride: settings.modelOverride,
    defaultSensitivity: settings.defaultSensitivity,
    defaultWatermarkText: settings.defaultWatermarkText,
    showSafeZone: settings.showSafeZone,
    defaultLanguage: settings.defaultLanguage,
    driveFolder: settings.driveFolder,
  };
  return JSON.stringify(
    {
      backupType: 'CrickCutAI_Vault',
      version: '1.0',
      exportedAt: new Date().toISOString(),
      settings: safeSettings,
      projects,
    },
    null,
    2
  );
}

export async function importVaultBackupJson(rawJson: string): Promise<number> {
  const parsed = JSON.parse(rawJson) as {
    projects?: SavedProject[];
    settings?: Partial<AppSettings>;
  };
  let imported = 0;
  if (Array.isArray(parsed.projects)) {
    for (const p of parsed.projects) {
      if (p && p.plan && p.plan.schemaVersion === '1.0') {
        await db.projects.put({
          id: p.id || `proj_${Date.now()}_${imported}`,
          name: typeof p.name === 'string' ? p.name : 'Imported Project',
          updatedAt: p.updatedAt || new Date().toISOString(),
          plan: p.plan,
        });
        imported += 1;
      }
    }
  }
  if (parsed.settings) {
    const current = await getSettings();
    await saveSettings({
      ...current,
      ...parsed.settings,
      id: 'default',
      appPasscode: current.appPasscode,
    });
  }
  return imported;
}
