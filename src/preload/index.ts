import { clipboard, contextBridge, ipcRenderer } from 'electron';
import type { AppSettings, AppSettingsPatch } from '../shared/settings';

type TerminalDataPayload = {
  id: string;
  data: string;
};

type TerminalFontCommand = 'increase' | 'decrease' | 'reset';

const terminalApi = {
  create: (payload: { profile: string; title: string; autoCommand?: string }) => ipcRenderer.invoke('terminal:create', payload) as Promise<{ id: string }>,
  write: (id: string, data: string) => ipcRenderer.send('terminal:input', { id, data }),
  resize: (id: string, cols: number, rows: number) => ipcRenderer.send('terminal:resize', { id, cols, rows }),
  dispose: (id: string) => ipcRenderer.send('terminal:dispose', id),
  onData: (callback: (payload: TerminalDataPayload) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, payload: TerminalDataPayload) => callback(payload);
    ipcRenderer.on('terminal:data', listener);

    return () => ipcRenderer.removeListener('terminal:data', listener);
  },
};

const appControls = {
  onAppZoomChanged: (callback: (zoomFactor: number) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, zoomFactor: number) => callback(zoomFactor);
    ipcRenderer.on('app-zoom:changed', listener);

    return () => ipcRenderer.removeListener('app-zoom:changed', listener);
  },
  onTerminalFontCommand: (callback: (command: TerminalFontCommand) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, command: TerminalFontCommand) => callback(command);
    ipcRenderer.on('terminal-font:command', listener);

    return () => ipcRenderer.removeListener('terminal-font:command', listener);
  },
};

const workspaceApi = {
  getCurrent: () => ipcRenderer.invoke('workspace:get-current') as Promise<{ path: string }>,
  select: () => ipcRenderer.invoke('workspace:select') as Promise<{ path: string } | null>,
};

const settingsApi = {
  get: () => ipcRenderer.invoke('settings:get') as Promise<AppSettings>,
  update: (patch: AppSettingsPatch) => ipcRenderer.invoke('settings:update', patch) as Promise<AppSettings>,
  getPath: () => ipcRenderer.invoke('settings:get-path') as Promise<{ path: string }>,
  openFile: () => ipcRenderer.invoke('settings:open-file') as Promise<{ path: string; error?: string }>,
  openFolder: () => ipcRenderer.invoke('settings:open-folder') as Promise<{ path: string; error?: string }>,
};

const logsApi = {
  getPath: () => ipcRenderer.invoke('logs:get-path') as Promise<{ path: string }>,
  openFolder: () => ipcRenderer.invoke('logs:open-folder') as Promise<{ path: string; error?: string }>,
};

const clipboardApi = {
  writeText: (text: string) => clipboard.writeText(text),
};

contextBridge.exposeInMainWorld('terminalApi', terminalApi);
contextBridge.exposeInMainWorld('appControls', appControls);
contextBridge.exposeInMainWorld('workspaceApi', workspaceApi);
contextBridge.exposeInMainWorld('settingsApi', settingsApi);
contextBridge.exposeInMainWorld('logsApi', logsApi);
contextBridge.exposeInMainWorld('clipboardApi', clipboardApi);
