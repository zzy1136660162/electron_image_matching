export interface MatchedFileInfo {
  targetName: string;
  targetPath: string;
  originalName: string;
  originalPath: string;
  hash: string;
}

export interface AppConfig {
  originalDir?: string;
  targetDir?: string;
  outputDir?: string;
}

declare global {
  interface Window {
    electronAPI: {
      selectFolder: (defaultPath?: string) => Promise<{ ok: boolean; path?: string; canceled?: boolean; error?: string }>;
      runMatch: (options: {
        originalDir: string;
        targetDir: string;
        outputDir: string;
      }) => Promise<{
        ok: boolean;
        processed?: number;
        matched?: number;
        unmatched?: number;
        reportPath?: string;
        matchedFiles?: MatchedFileInfo[];
        error?: string;
      }>;
      onProgress: (callback: (data: { phase: string; current: number; total: number }) => void) => void;
      removeProgressListener: () => void;
      getConfig: () => Promise<AppConfig>;
      setConfig: (config: AppConfig) => Promise<{ ok: boolean }>;
      getDefaultTargetDir: () => Promise<string>;
      minimizeWindow: () => void;
      maximizeWindow: () => void;
      closeWindow: () => void;
    };
  }
}

export {};
