import { app, BrowserWindow, Menu, dialog, ipcMain, type OpenDialogOptions } from 'electron';
import { existsSync, statSync } from 'node:fs';
import { isAbsolute, resolve, join } from 'node:path';
import { createTerminalSession, disposeAllTerminalSessions, getTerminalSession } from './ptyManager';
import { appSettings } from '../shared/settings';

const isDev = Boolean(process.env.VITE_DEV_SERVER_URL);
const zoomStep = 0.1;
const minZoomFactor = 0.7;
const maxZoomFactor = 1.8;
let currentWorkspace = resolveWorkspacePath(appSettings.workspace.defaultPath);

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

function isValidDirectory(path: string): boolean {
  try {
    return existsSync(path) && statSync(path).isDirectory();
  } catch {
    return false;
  }
}

function resolveWorkspacePath(path: string): string {
  const resolvedPath = isAbsolute(path) ? path : resolve(process.cwd(), path);
  return isValidDirectory(resolvedPath) ? resolvedPath : process.cwd();
}

function sendTerminalFontCommand(command: 'increase' | 'decrease' | 'reset'): void {
  BrowserWindow.getFocusedWindow()?.webContents.send('terminal-font:command', command);
}

function setAppZoom(window: BrowserWindow, zoomFactor: number): void {
  const nextZoom = clamp(Number(zoomFactor.toFixed(2)), minZoomFactor, maxZoomFactor);
  window.webContents.setZoomFactor(nextZoom);
  window.webContents.send('app-zoom:changed', nextZoom);
}

function adjustAppZoom(delta: number): void {
  const focusedWindow = BrowserWindow.getFocusedWindow();
  if (!focusedWindow) {
    return;
  }

  setAppZoom(focusedWindow, focusedWindow.webContents.getZoomFactor() + delta);
}

function resetAppZoom(): void {
  const focusedWindow = BrowserWindow.getFocusedWindow();
  if (!focusedWindow) {
    return;
  }

  setAppZoom(focusedWindow, 1);
}

function createAppMenu(): void {
  const menu = Menu.buildFromTemplate([
    {
      label: 'File',
      submenu: [{ role: 'quit' }],
    },
    {
      label: 'View',
      submenu: [
        {
          label: 'Zoom In',
          accelerator: 'CommandOrControl+=',
          click: () => adjustAppZoom(zoomStep),
        },
        {
          label: 'Zoom Out',
          accelerator: 'CommandOrControl+-',
          click: () => adjustAppZoom(-zoomStep),
        },
        {
          label: 'Reset Zoom',
          accelerator: 'CommandOrControl+0',
          click: resetAppZoom,
        },
      ],
    },
    {
      label: 'Terminal',
      submenu: [
        {
          label: 'Increase Font Size',
          accelerator: 'CommandOrControl+Shift+=',
          click: () => sendTerminalFontCommand('increase'),
        },
        {
          label: 'Decrease Font Size',
          accelerator: 'CommandOrControl+Shift+-',
          click: () => sendTerminalFontCommand('decrease'),
        },
        {
          label: 'Reset Font Size',
          accelerator: 'CommandOrControl+Shift+0',
          click: () => sendTerminalFontCommand('reset'),
        },
      ],
    },
  ]);

  Menu.setApplicationMenu(menu);
}

function createMainWindow(): void {
  const mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 960,
    minHeight: 640,
    title: 'MultyTerminalForAICowork',
    backgroundColor: '#111827',
    webPreferences: {
      preload: join(__dirname, '../preload/index.mjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });
  setAppZoom(mainWindow, appSettings.zoom.appZoomFactor);

  if (isDev && process.env.VITE_DEV_SERVER_URL) {
    void mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL);
    mainWindow.webContents.openDevTools({ mode: 'detach' });
    return;
  }

  void mainWindow.loadFile(join(__dirname, '../renderer/index.html'));
}

app.whenReady().then(() => {
  createAppMenu();
  createMainWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow();
    }
  });
});

app.on('window-all-closed', () => {
  disposeAllTerminalSessions();

  if (process.platform !== 'darwin') {
    app.quit();
  }
});

ipcMain.handle('terminal:create', (event) => {
  const session = createTerminalSession(
    (data) => {
      event.sender.send('terminal:data', { id: session.id, data });
    },
    { cwd: currentWorkspace },
  );

  return { id: session.id };
});

ipcMain.handle('workspace:get-current', () => ({ path: currentWorkspace }));

ipcMain.handle('workspace:select', async () => {
  const focusedWindow = BrowserWindow.getFocusedWindow();
  const dialogOptions: OpenDialogOptions = {
    title: 'Select Workspace',
    properties: ['openDirectory'],
    defaultPath: currentWorkspace,
  };
  const result = focusedWindow
    ? await dialog.showOpenDialog(focusedWindow, dialogOptions)
    : await dialog.showOpenDialog(dialogOptions);

  if (result.canceled || result.filePaths.length === 0) {
    return null;
  }

  currentWorkspace = resolveWorkspacePath(result.filePaths[0]);
  return { path: currentWorkspace };
});

ipcMain.on('terminal:input', (_event, payload: { id: string; data: string }) => {
  getTerminalSession(payload.id)?.write(payload.data);
});

ipcMain.on('terminal:resize', (_event, payload: { id: string; cols: number; rows: number }) => {
  getTerminalSession(payload.id)?.resize(payload.cols, payload.rows);
});

ipcMain.on('terminal:dispose', (_event, id: string) => {
  getTerminalSession(id)?.dispose();
});
