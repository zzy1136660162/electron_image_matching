import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('electronAPI', {
  selectFolder: (defaultPath?: string) => ipcRenderer.invoke('dialog:selectFolder', defaultPath),
  runMatch: (options: { originalDir: string; targetDir: string; outputDir: string }) =>
    ipcRenderer.invoke('match:run', options),
  onProgress: (callback: (data: { phase: string; current: number; total: number }) => void) => {
    ipcRenderer.on('match:progress', (_event, data) => callback(data));
  },
  removeProgressListener: () => {
    ipcRenderer.removeAllListeners('match:progress');
  },
  getConfig: () => ipcRenderer.invoke('config:get'),
  setConfig: (config: { originalDir?: string; targetDir?: string; outputDir?: string }) =>
    ipcRenderer.invoke('config:set', config),
  getDefaultTargetDir: () => ipcRenderer.invoke('getDefaultTargetDir'),
  minimizeWindow: () => ipcRenderer.send('window:minimize'),
  maximizeWindow: () => ipcRenderer.send('window:maximize'),
  closeWindow: () => ipcRenderer.send('window:close'),
});
