# 图片匹配工具 (Image Matching Tool)

基于 Electron + Vue 3 的桌面应用程序，通过 MD5 哈希匹配原始图片库和待匹配图片。

## 功能特性

### 核心功能
- **MD5 精确匹配** - 通过计算图片 MD5 哈希值进行精确匹配
- **自动排序** - 按文件名数字顺序排列（支持 `42.图中目标.png` 格式）
- **图片预览** - Windows 风格图片查看器界面
- **Excel 报告** - 自动生成匹配结果对照表

### 用户界面
- Windows 原生风格标题栏（可拖拽）
- 图片预览查看器
- 上一张/下一张导航
- 缩放控制（25% - 300%）
- 键盘快捷键支持

## 项目结构

```
electron_image_matching/
├── src/                          # Vue 前端代码
│   ├── pages/
│   │   └── IndexPage.vue        # 主页面（图片匹配 + 预览）
│   ├── layouts/
│   │   └── MainLayout.vue        # 布局组件
│   └── env.d.ts                  # 类型定义
├── src-electron/                  # Electron 主进程
│   ├── electron-main.ts          # 主进程入口
│   ├── electron-preload.ts       # 预加载脚本
│   ├── img-match-service.ts      # 图片匹配核心服务
│   └── icons/                    # 应用图标
├── 脚本功能代码/                  # 独立运行的 CLI 脚本
│   ├── match-images.js           # 图片匹配 CLI 工具
│   └── generate-test-images.js   # 测试数据生成脚本
└── docs/                        # 项目文档
```

## 安装与运行

### 安装依赖

```bash
npm install
```

### 开发模式

```bash
npm run dev:electron
```

### 构建生产版本

```bash
npm run build:electron
```

### 构建输出

打包后的文件位于 `dist/electron/` 目录：
- `Packaged/解压缩-1.0.0-setup.exe` - Windows 安装包
- `win-unpacked/` - 便携版

## 使用说明

### 图片路径配置

默认路径配置在 `src-electron/electron-main.ts`：

| 路径类型 | 默认路径 | 说明 |
|---------|---------|------|
| 原始图片 | `D:\原始图片` | 原始图片库 |
| 匹配图片 | `桌面\航片考核` | 待匹配图片目录 |
| 输出目录 | `D:\输出图片` | 匹配结果输出 |

### 界面说明

```
┌─────────────────────────────────────────────────────────────┐
│ [编辑] [撤销] [旋转] ...    42.图中目标.png    [照片] [文件夹] [最小化][最大化][关闭] │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│                      图片预览区域                            │
│                                                             │
├─────────────────────────────────────────────────────────────┤
│ [胶片] [收藏] [信息] [复制] 1/100   [<] [>] [100%] [缩小] [放大] [重置] │
└─────────────────────────────────────────────────────────────┘
```

### 快捷键

| 按键 | 功能 |
|------|------|
| `←` | 上一张图片 |
| `→` | 下一张图片 |
| `+` / `=` | 放大图片 |
| `-` | 缩小图片 |
| `0` | 重置缩放 |
| `Esc` | 关闭应用 |

## 开发指南

### 技术栈

| 技术 | 版本 | 用途 |
|------|------|------|
| Vue 3 | ^3.4.18 | 前端框架 |
| Quasar | ^2.16.0 | UI 组件库 |
| Electron | ^37.x | 桌面应用框架 |
| Sharp | ^0.33.4 | 图片处理 |
| XLSX | ^0.18.5 | Excel 文件生成 |
| TypeScript | ~5.5.3 | 类型支持 |

### API 接口

#### 主进程 IPC Handlers

```typescript
// 获取配置
getConfig(): Promise<AppConfig>

// 设置配置
setConfig(config: AppConfig): Promise<{ ok: boolean }>

// 获取默认目标目录
getDefaultTargetDir(): Promise<string>

// 执行图片匹配
runMatch(options: {
  originalDir: string;
  targetDir: string;
  outputDir: string;
}): Promise<MatchResult>

// 窗口控制
minimizeWindow(): void
maximizeWindow(): void
closeWindow(): void
```

### 图片匹配流程

```
1. 扫描原始图片库目录
   ↓
2. 计算每张图片的 MD5 哈希
   ↓
3. 构建哈希索引 Map<MD5, 文件信息>
   ↓
4. 扫描待匹配图片目录
   ↓
5. 计算待匹配图片的 MD5
   ↓
6. 在索引中查找匹配项
   ↓
7. 生成 Excel 报告
   ↓
8. 复制匹配成功的图片到输出目录
```

### CLI 工具

除了 GUI 应用，还提供独立的 CLI 工具：

```bash
# 图片匹配
node ./脚本功能代码/match-images.js match \
  -o "D:\原始图片" \
  -t "D:\匹配图片" \
  -out "D:\输出图片"

# 生成测试数据
node ./脚本功能代码/generate-test-images.js
```

## 配置说明

### builder 配置 (quasar.config.ts)

```typescript
builder: {
  appId: 'electron_image_matching',
  productName: '图片匹配工具',

  win: {
    target: [
      { target: 'nsis', arch: ['x64'] },
    ],
  },

  nsis: {
    oneClick: false,
    allowToChangeInstallationDirectory: true,
    createDesktopShortcut: true,
    createStartMenuShortcut: true,
    shortcutName: '图片匹配工具',
  },
}
```

### 应用图标

图标文件位于 `src-electron/icons/` 目录：
- `icon.png` - PNG 格式图标
- `icon.ico` - Windows ICO 格式图标（需要 256x256）

## 常见问题

### Q: 打包时报错 "icon.ico must be at least 256x256"
**A:** 需要生成 256x256 尺寸的 ICO 图标文件。

### Q: 图片预览无法显示
**A:** 确保 `webSecurity: false` 已启用（在开发环境中）。

### Q: 匹配文件名排序不正确
**A:** 检查文件名格式，确保数字在 `.` 前面，如 `42.图中目标.png`。

## 更新日志

### v1.0.0
- 初始版本发布
- 支持 MD5 精确匹配
- Windows 风格图片预览界面
- Excel 报告生成
- 自动排序功能

## License

MIT License
