import rawSettings from '../../settings.json';

export type AppThemeId = 'dark' | 'hercules' | 'vga';

type RawSettings = {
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
};

const settings = rawSettings as RawSettings;
const supportedThemes = new Set<AppThemeId>(['dark', 'hercules', 'vga']);

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

function numberOrDefault(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function themeOrDefault(value: unknown): AppThemeId {
  return typeof value === 'string' && supportedThemes.has(value as AppThemeId) ? (value as AppThemeId) : 'dark';
}

const minFontSize = clamp(numberOrDefault(settings.terminal?.minFontSize, 10), 8, 32);
const maxFontSize = clamp(numberOrDefault(settings.terminal?.maxFontSize, 24), minFontSize, 48);

export const appSettings = {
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
} as const;
