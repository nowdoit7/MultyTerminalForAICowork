import { contextBridge, ipcRenderer } from 'electron';

type TerminalDataPayload = {
  id: string;
  data: string;
};

const terminalApi = {
  create: () => ipcRenderer.invoke('terminal:create') as Promise<{ id: string }>,
  write: (id: string, data: string) => ipcRenderer.send('terminal:input', { id, data }),
  resize: (id: string, cols: number, rows: number) => ipcRenderer.send('terminal:resize', { id, cols, rows }),
  dispose: (id: string) => ipcRenderer.send('terminal:dispose', id),
  onData: (callback: (payload: TerminalDataPayload) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, payload: TerminalDataPayload) => callback(payload);
    ipcRenderer.on('terminal:data', listener);

    return () => ipcRenderer.removeListener('terminal:data', listener);
  },
};

contextBridge.exposeInMainWorld('terminalApi', terminalApi);
