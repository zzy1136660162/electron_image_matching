import { app, BrowserWindow, ipcMain, dialog } from 'electron';
import path from 'path';
import os from 'os';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { runMatch } from './img-match-service';

const platform = process.platform || os.platform();

const currentDir = fileURLToPath(new URL('.', import.meta.url));

let mainWindow: BrowserWindow | undefined;

function getConfigPath(): string {
  return path.join(app.getPath('userData'), 'config.json');
}

interface AppConfig {
  originalDir?: string;
  targetDir?: string;
  outputDir?: string;
}

function readConfig(): AppConfig {
  try {
    const configPath = getConfigPath();
    if (fs.existsSync(configPath)) {
      return JSON.parse(fs.readFileSync(configPath, 'utf-8'));
    }
  } catch {
    // ignore
  }
  return {};
}

function writeConfig(config: AppConfig): void {
  try {
    const configPath = getConfigPath();
    const dir = path.dirname(configPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(configPath, JSON.stringify(config, null, 2), 'utf-8');
  } catch {
    // ignore
  }
}

async function createWindow() {
  mainWindow = new BrowserWindow({
    icon: path.resolve(currentDir, 'icons/icon.png'),
    width: 900,
    height: 700,
    useContentSize: true,
    frame: false,
    webPreferences: {
      contextIsolation: true,
      webSecurity: false,
      preload: path.resolve(
        currentDir,
        path.join(process.env.QUASAR_ELECTRON_PRELOAD_FOLDER, 'electron-preload' + process.env.QUASAR_ELECTRON_PRELOAD_EXTENSION)
      ),
    },
  });

  if (process.env.DEV) {
    await mainWindow.loadURL(process.env.APP_URL);
  } else {
    await mainWindow.loadFile('index.html');
  }

  if (process.env.DEBUGGING) {
    mainWindow.webContents.openDevTools();
  } else {
    mainWindow.webContents.on('devtools-opened', () => {
      mainWindow?.webContents.closeDevTools();
    });
  }

  mainWindow.on('closed', () => {
    mainWindow = undefined;
  });
}

void app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (mainWindow === undefined) {
    void createWindow();
  }
});

ipcMain.handle('config:get', () => {
  const config = readConfig();
  if (!config.targetDir) {
    config.targetDir = path.join(app.getPath('home'), 'Desktop', '航片考核');
  }
  return config;
});

ipcMain.handle('getDefaultTargetDir', () => {
  return path.join(app.getPath('home'), 'Desktop', '航片考核');
});

ipcMain.handle('config:set', (_event, config: AppConfig) => {
  writeConfig(config);
  return { ok: true };
});

ipcMain.handle('dialog:selectFolder', async (_event, defaultPath?: string) => {
  if (!mainWindow) return { ok: false, error: '窗口未初始化' };

  const dialogOptions: Electron.OpenDialogOptions = {
    properties: ['openDirectory'],
    title: '选择文件夹',
  };
  if (defaultPath) {
    dialogOptions.defaultPath = defaultPath;
  }

  const result = await dialog.showOpenDialog(mainWindow, dialogOptions);

  if (result.canceled || result.filePaths.length === 0) {
    return { ok: false, canceled: true };
  }

  return { ok: true, path: result.filePaths[0] };
});

ipcMain.on('window:minimize', () => {
  mainWindow?.minimize();
});

ipcMain.on('window:maximize', () => {
  if (mainWindow?.isMaximized()) {
    mainWindow.unmaximize();
  } else {
    mainWindow?.maximize();
  }
});

ipcMain.on('window:close', () => {
  mainWindow?.close();
});

ipcMain.handle(
  'match:run',
  async (event, options: { originalDir: string; targetDir: string; outputDir: string }) => {
    if (!mainWindow) {
      return { ok: false, error: '窗口未初始化' };
    }

    try {
      const result = await runMatch(options, (phase, current, total) => {
        mainWindow?.webContents.send('match:progress', { phase, current, total });
      });

      return {
        ok: true,
        processed: result.processed,
        matched: result.matched,
        unmatched: result.unmatched,
        reportPath: result.reportPath,
        matchedFiles: result.matchedFiles,
      };
    } catch (e: any) {
      return { ok: false, error: e?.message || String(e) };
    }
  }
);
