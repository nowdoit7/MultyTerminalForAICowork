import { app } from 'electron';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import rawDefaultSettings from '../../settings.json';
import {
  type AppSettings,
  type AppSettingsPatch,
  type RawSettings,
  normalizeSettings,
} from '../shared/settings';

const defaultSettings = rawDefaultSettings as RawSettings;
let currentSettings: AppSettings | null = null;

function getUserSettingsPath(): string {
  return join(app.getPath('userData'), 'settings.json');
}

function readUserSettings(): RawSettings {
  const userSettingsPath = getUserSettingsPath();
  if (!existsSync(userSettingsPath)) {
    return {};
  }

  try {
    return JSON.parse(readFileSync(userSettingsPath, 'utf8')) as RawSettings;
  } catch {
    return {};
  }
}

function toPersistedSettings(settings: AppSettings): RawSettings {
  return {
    appearance: {
      theme: settings.appearance.theme,
      crtEnabled: settings.appearance.crtEnabled,
    },
    zoom: {
      appZoomFactor: settings.zoom.appZoomFactor,
    },
    terminal: {
      fontSize: settings.terminal.fontSize,
    },
    workspace: {
      defaultPath: settings.workspace.defaultPath,
    },
  };
}

function writeUserSettings(settings: AppSettings): void {
  const userSettingsPath = getUserSettingsPath();
  mkdirSync(dirname(userSettingsPath), { recursive: true });
  writeFileSync(userSettingsPath, `${JSON.stringify(toPersistedSettings(settings), null, 2)}\n`, 'utf8');
}

function mergePatch(settings: AppSettings, patch: AppSettingsPatch): RawSettings {
  return {
    appearance: {
      ...settings.appearance,
      ...patch.appearance,
    },
    zoom: {
      ...settings.zoom,
      ...patch.zoom,
    },
    terminal: {
      ...settings.terminal,
      ...patch.terminal,
    },
    terminals: settings.terminals,
    workspace: {
      ...settings.workspace,
      ...patch.workspace,
    },
  };
}

export function loadSettings(): AppSettings {
  currentSettings = normalizeSettings(defaultSettings, readUserSettings());
  return currentSettings;
}

export function getSettings(): AppSettings {
  currentSettings ??= loadSettings();
  return currentSettings;
}

export function updateSettings(patch: AppSettingsPatch): AppSettings {
  currentSettings = normalizeSettings(defaultSettings, mergePatch(getSettings(), patch));
  writeUserSettings(currentSettings);
  return currentSettings;
}

export function getUserSettingsFilePath(): string {
  return getUserSettingsPath();
}
