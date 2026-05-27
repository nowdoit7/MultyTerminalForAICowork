import rawSettings from '../../settings.json';

export type AppThemeId = 'dark' | 'hercules' | 'vga';
export type TerminalProfileId = 'shell' | 'manager' | 'claude' | 'codex' | 'gemini';

export type TerminalPaneSetting = {
  title: string;
  profile: TerminalProfileId;
  command?: string;
};

export type RawSettings = {
  appearance?: {
    theme?: string;
    crtEnabled?: boolean;
  };
  zoom?: {
    appZoomFactor?: number;
  };
  terminal?: {
    fontFamily?: string;
    fontSize?: number;
    minFontSize?: number;
    maxFontSize?: number;
  };
  terminals?: {
    defaultPanes?: Array<{
      title?: string;
      profile?: string;
      command?: string;
    }>;
  };
  workspace?: {
    defaultPath?: string;
    recentPaths?: string[];
  };
};

export type AppSettings = {
  appearance: {
    theme: AppThemeId;
    crtEnabled: boolean;
  };
  zoom: {
    appZoomFactor: number;
  };
  terminal: {
    fontFamily: string;
    fontSize: number;
    minFontSize: number;
    maxFontSize: number;
  };
  terminals: {
    defaultPanes: TerminalPaneSetting[];
  };
  workspace: {
    defaultPath: string;
    recentPaths: string[];
  };
};

export type AppSettingsPatch = {
  appearance?: Partial<AppSettings['appearance']>;
  zoom?: Partial<AppSettings['zoom']>;
  terminal?: Pick<Partial<AppSettings['terminal']>, 'fontSize'>;
  workspace?: Pick<Partial<AppSettings['workspace']>, 'defaultPath'>;
};

const supportedThemes = new Set<AppThemeId>(['dark', 'hercules', 'vga']);
const supportedProfiles = new Set<TerminalProfileId>(['shell', 'manager', 'claude', 'codex', 'gemini']);
const fallbackTerminalPanes: TerminalPaneSetting[] = [
  { title: 'MANAGER', profile: 'manager' },
  { title: 'SHELL', profile: 'shell' },
];

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

function numberOrDefault(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function themeOrDefault(value: unknown): AppThemeId {
  return typeof value === 'string' && supportedThemes.has(value as AppThemeId) ? (value as AppThemeId) : 'dark';
}

function profileOrDefault(value: unknown): TerminalProfileId {
  return typeof value === 'string' && supportedProfiles.has(value as TerminalProfileId)
    ? (value as TerminalProfileId)
    : 'shell';
}

function normalizeTerminalPanes(value: RawSettings['terminals']): TerminalPaneSetting[] {
  const panes = value?.defaultPanes;
  if (!Array.isArray(panes) || panes.length === 0) {
    return fallbackTerminalPanes;
  }

  const normalizedPanes = panes
    .map((pane): TerminalPaneSetting => {
      const profile = profileOrDefault(pane.profile);
      const title = pane.title?.trim() || profile.toUpperCase();
      const command = pane.command?.trim();

      return {
        title,
        profile,
        ...(command ? { command } : {}),
      };
    })
    .slice(0, 8);

  return normalizedPanes.length > 0 ? normalizedPanes : fallbackTerminalPanes;
}

function normalizePath(value: unknown, fallback = '.'): string {
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : fallback;
}

function normalizeRecentPaths(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.filter((item): item is string => typeof item === 'string' && item.trim().length > 0).slice(0, 10);
}

function mergeRawSettings(base: RawSettings, override?: RawSettings): RawSettings {
  return {
    appearance: {
      ...base.appearance,
      ...override?.appearance,
    },
    zoom: {
      ...base.zoom,
      ...override?.zoom,
    },
    terminal: {
      ...base.terminal,
      ...override?.terminal,
    },
    terminals: {
      ...base.terminals,
      ...override?.terminals,
    },
    workspace: {
      ...base.workspace,
      ...override?.workspace,
    },
  };
}

export function normalizeSettings(base: RawSettings, override?: RawSettings): AppSettings {
  const settings = mergeRawSettings(base, override);
  const minFontSize = clamp(numberOrDefault(settings.terminal?.minFontSize, 10), 8, 32);
  const maxFontSize = clamp(numberOrDefault(settings.terminal?.maxFontSize, 24), minFontSize, 48);

  return {
    appearance: {
      theme: themeOrDefault(settings.appearance?.theme),
      crtEnabled: settings.appearance?.crtEnabled ?? false,
    },
    zoom: {
      appZoomFactor: clamp(numberOrDefault(settings.zoom?.appZoomFactor, 1), 0.7, 1.8),
    },
    terminal: {
      fontFamily: settings.terminal?.fontFamily?.trim() || 'Cascadia Mono, Consolas, monospace',
      fontSize: clamp(numberOrDefault(settings.terminal?.fontSize, 13), minFontSize, maxFontSize),
      minFontSize,
      maxFontSize,
    },
    terminals: {
      defaultPanes: normalizeTerminalPanes(settings.terminals),
    },
    workspace: {
      defaultPath: normalizePath(settings.workspace?.defaultPath),
      recentPaths: normalizeRecentPaths(settings.workspace?.recentPaths),
    },
  };
}

export const appSettings = normalizeSettings(rawSettings as RawSettings);
