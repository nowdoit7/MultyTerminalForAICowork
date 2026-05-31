export {};

import type { AppSettings, AppSettingsPatch } from '../../shared/settings';

declare global {
  interface Window {
    terminalApi: {
      create: (payload: { profile: string; title: string; autoCommand?: string }) => Promise<{ id: string }>;
      write: (id: string, data: string) => void;
      resize: (id: string, cols: number, rows: number) => void;
      dispose: (id: string) => void;
      onData: (callback: (payload: { id: string; data: string }) => void) => () => void;
    };
    appControls: {
      onAppZoomChanged: (callback: (zoomFactor: number) => void) => () => void;
      onTerminalFontCommand: (callback: (command: 'increase' | 'decrease' | 'reset') => void) => () => void;
    };
    workspaceApi: {
      getCurrent: () => Promise<{ path: string }>;
      select: () => Promise<{ path: string } | null>;
    };
    settingsApi: {
      get: () => Promise<AppSettings>;
      update: (patch: AppSettingsPatch) => Promise<AppSettings>;
      getPath: () => Promise<{ path: string }>;
      openFile: () => Promise<{ path: string; error?: string }>;
      openFolder: () => Promise<{ path: string; error?: string }>;
    };
    logsApi: {
      getPath: () => Promise<{ path: string }>;
      openFolder: () => Promise<{ path: string; error?: string }>;
    };
    clipboardApi: {
      writeText: (text: string) => void;
    };
  }
}
