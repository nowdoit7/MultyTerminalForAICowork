import { app, BrowserWindow, ipcMain } from 'electron';
import { join } from 'node:path';
import { createTerminalSession, disposeAllTerminalSessions, getTerminalSession } from './ptyManager';

const isDev = Boolean(process.env.VITE_DEV_SERVER_URL);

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

  if (isDev && process.env.VITE_DEV_SERVER_URL) {
    void mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL);
    mainWindow.webContents.openDevTools({ mode: 'detach' });
    return;
  }

  void mainWindow.loadFile(join(__dirname, '../renderer/index.html'));
}

app.whenReady().then(() => {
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
  const session = createTerminalSession((data) => {
    event.sender.send('terminal:data', { id: session.id, data });
  });

  return { id: session.id };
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
