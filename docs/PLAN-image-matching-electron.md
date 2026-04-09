# 图片匹配 Electron 应用改造计划

## 任务概述
基于现有的 `match-images.js` 逻辑，将原 Electron 项目改造成图片匹配应用。

## 需求确认
- **匹配方式**：精确匹配（MD5哈希）
- **输出格式**：生成xlsx对照表 + 复制匹配文件到新目录（原始文件名命名）

---

## 改造步骤

### 阶段1：主进程开发

#### 1.1 创建图片匹配服务
**文件**: `src-electron/img-match-service.ts`

核心功能：
- `scanDirectory(dir)` - 扫描目录获取图片列表
- `computeFileHash(filePath)` - 计算文件 MD5 哈希
- `buildHashIndex(dir, onProgress?)` - 构建哈希索引
- `matchImages(hashIndex, targetDir, onProgress?)` - 执行匹配
- `generateXlsx(results, outputPath)` - 生成 Excel 报告
- `copyMatchedFiles(results, outputDir)` - 复制匹配文件

#### 1.2 修改主进程入口
**文件**: `src-electron/electron-main.ts`

修改内容：
- 移除原有的 license.ts 和 img-service.ts 引用
- 导入新的 img-match-service.ts
- 添加新的 IPC handlers:
  - `dialog:selectFolder` - 打开文件夹选择对话框
  - `match:run` - 执行图片匹配
  - `match:getProgress` - 获取进度（可选）

#### 1.3 修改预加载脚本
**文件**: `src-electron/electron-preload.ts`

修改内容：
- 移除原有的 licenseAPI 和 imgAPI
- 添加新的 dialogAPI 和 matchAPI

---

### 阶段2：渲染进程开发

#### 2.1 重写主页面
**文件**: `src/pages/IndexPage.vue`

UI 布局：
```
┌────────────────────────────────────────────┐
│  图片匹配工具                               │
├────────────────────────────────────────────┤
│                                            │
│  ┌──────────────────────────────────────┐  │
│  │ 原始图片库目录                         │  │
│  │ [________________________] [选择文件夹] │  │
│  └──────────────────────────────────────┘  │
│                                            │
│  ┌──────────────────────────────────────┐  │
│  │ 待匹配图片目录                         │  │
│  │ [________________________] [选择文件夹] │  │
│  └──────────────────────────────────────┘  │
│                                            │
│  ┌──────────────────────────────────────┐  │
│  │ 输出目录                              │  │
│  │ [________________________] [选择文件夹] │  │
│  └──────────────────────────────────────┘  │
│                                            │
│  [开始匹配]                                │
│                                            │
│  进度条: ████████░░░░░░░░ 50%             │
│                                            │
│  ┌──────────────────────────────────────┐  │
│  │ 匹配结果                               │  │
│  │ 成功: 50  |  失败: 3                  │  │
│  └──────────────────────────────────────┘  │
│                                            │
└────────────────────────────────────────────┘
```

#### 2.2 简化布局
**文件**: `src/layouts/MainLayout.vue`

- 移除侧边栏
- 简化标题为"图片匹配工具"

---

### 阶段3：配置更新

#### 3.1 更新 package.json
- 应用名称：`electron_image_matching`
- 产品名称：`图片匹配工具`

#### 3.2 更新 quasar.config.ts
- 修改 appId 为 `electron_image_matching`
- 可选：更新窗口标题

---

## 文件清单

| 操作 | 文件路径 | 说明 |
|------|----------|------|
| 创建 | `src-electron/img-match-service.ts` | 图片匹配核心服务 |
| 修改 | `src-electron/electron-main.ts` | 添加 IPC handlers |
| 修改 | `src-electron/electron-preload.ts` | 暴露新 API |
| 重写 | `src/pages/IndexPage.vue` | 新 UI 界面 |
| 修改 | `src/layouts/MainLayout.vue` | 简化布局 |
| 修改 | `package.json` | 更新应用名称 |

---

## 关键技术点

### 1. Electron 对话框 API
```typescript
import { dialog } from 'electron';

const result = await dialog.showOpenDialog(mainWindow, {
  properties: ['openDirectory'],
  title: '选择文件夹'
});
```

### 2. IPC 通信
```typescript
// Main Process
ipcMain.handle('match:run', async (event, params) => {
  // 处理匹配逻辑
});

// Preload
contextBridge.exposeInMainWorld('matchAPI', {
  run: (params) => ipcRenderer.invoke('match:run', params)
});

// Renderer
const result = await window.matchAPI.run({ originalDir, targetDir, outputDir });
```

### 3. 进度报告
通过 IPC 向渲染进程发送进度更新：
```typescript
// Main Process
mainWindow.webContents.send('match:progress', { current, total });

// Renderer
ipcRenderer.on('match:progress', (event, data) => {
  updateProgress(data.current, data.total);
});
```

---

## 可能遇到的问题及解决方案

### 问题1：大文件哈希计算阻塞主线程
**解决**：使用流式读取，异步计算，不阻塞 UI

### 问题2：大量文件时的内存占用
**解决**：分批处理，使用流式哈希计算

### 问题3：路径编码问题（中文路径）
**解决**：Node.js 原生支持，确保使用正确的字符串编码

### 问题4：Electron 打包后路径问题
**解决**：使用 `app.getAppPath()` 获取应用路径

---

## 开发顺序

1. 创建 `img-match-service.ts` - 核心服务
2. 修改 `electron-main.ts` - IPC handlers
3. 修改 `electron-preload.ts` - API 暴露
4. 重写 `IndexPage.vue` - UI 界面
5. 简化 `MainLayout.vue` - 布局
6. 更新 `package.json` - 应用名称
7. 测试运行 - 开发模式验证
8. 打包构建 - 生产版本

---

## 预估工作量
- 核心服务开发：约 150 行
- 主进程改造：约 50 行
- 预加载脚本：约 30 行
- 前端界面：约 200 行
- 测试验证：约 20 分钟
