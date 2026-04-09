# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

An Electron + Vue 3 desktop app that matches images via MD5 hashing. It scans an original image library, builds a hash index, then matches images in a target directory against that index and generates an Excel report.

## Commands

```bash
npm run dev:electron     # Start in development mode with hot reload
npm run build:electron   # Build production Electron app
npm run lint             # Run ESLint on src/ and src-electron/
npm run format           # Format all files with Prettier
```

## Architecture

### Two-process structure (Electron)

- **Renderer** (`src/`) — Vue 3 SPA via Quasar CLI. Communicates with main process exclusively through `window.electronAPI` exposed via `contextBridge` in `src-electron/electron-preload.ts`.
- **Main process** (`src-electron/`) — handles filesystem I/O, dialogs, window controls, and the matching engine.

### Core matching engine

`src-electron/img-match-service.ts` is a pure Node.js module with no Electron dependencies. It exports:
- `computeFileHash(filePath)` — MD5 hash via streaming `crypto`
- `scanDirectory(dir)` — lists image files (`.png/.jpg/.jpeg/.webp/.tiff/.gif/.bmp`)
- `buildHashIndex(dir, onProgress?)` — builds `Map<md5, fileInfo>` from original library
- `matchImages(hashIndex, targetDir, onProgress?)` — finds matches for target images
- `generateXlsx(results, outputPath)` — writes Excel report
- `copyMatchedFiles(results, outputDir)` — copies matched images to output dir
- `runMatch(options, onProgress?)` — orchestrates the full pipeline

### IPC channels (main ← renderer)

| Channel | Direction | Purpose |
|---------|-----------|---------|
| `config:get` / `config:set` | invoke | Persist/read app config to `app.getPath('userData')/config.json` |
| `dialog:selectFolder` | invoke | Open native folder picker |
| `match:run` | invoke | Trigger matching, returns `{ok, processed, matched, unmatched, reportPath, matchedFiles}` |
| `match:progress` | send (main→renderer) | Progress events `{phase, current, total}` emitted during indexing and matching |
| `window:minimize/maximize/close` | send | Title bar window controls |

### Config

Paths are stored in `app.getPath('userData')/config.json` as `{originalDir, targetDir, outputDir}`. Default `targetDir` falls back to `~/Desktop/航片考核`.

### CLI scripts

`脚本功能代码/match-images.js` is a standalone version of the matching engine:
```bash
node ./脚本功能代码/match-images.js match -o "D:\原始图片" -t "D:\匹配图片" -out "D:\输出图片"
```

## Quasar CLI Configuration

`quasar.config.ts` configures the full build pipeline. Key points:
- Electron bundler is set to `builder` (electron-builder), not `packager`
- Electron preload scripts are declared as `electron.preloadScripts: ['electron-preload']`
- Preload is built by Quasar into `process.env.QUASAR_ELECTRON_PRELOAD_FOLDER`
- `webSecurity: false` is set in development for local file access in the renderer
- Strict TypeScript is enabled (`typescript.strict: true`)
- ESLint uses flat config (`eslint.config.js`)
