# 图片匹配工具开发计划

## 任务概述
开发一个 Node.js 脚本，通过 MD5 哈希匹配原始图片库（3000张）和待匹配图片（100张），输出对照表并复制文件。

## 需求确认
- **匹配方式**：精确匹配（MD5哈希）
- **输出格式**：生成xlsx对照表 + 复制匹配文件到新目录（原始文件名命名）

## 实现步骤

### 1. 创建主脚本 `match-images.js`

#### 1.1 依赖检查
- 使用项目已有的 `sharp` 和 `xlsx` 依赖
- 使用 Node.js 内置 `crypto` 模块计算 MD5

#### 1.2 功能模块
1. **scanDirectory(dir)** - 扫描目录，返回文件列表
2. **computeFileHash(filePath)** - 计算单文件的 MD5 哈希
3. **buildHashIndex(dir)** - 扫描原始图片库，构建 Map<MD5, {filename, path}>
4. **matchImages(originalIndex, targetDir)** - 匹配待匹配图片
5. **generateXlsx(results, outputPath)** - 生成 xlsx 报告
6. **copyMatchedFiles(results, outputDir)** - 复制匹配文件

#### 1.3 命令行参数
```
--original, -o   原始图片库目录（必填）
--target, -t     待匹配图片目录（必填）
--output, -out   输出目录（必填）
--report, -r     报告文件名（默认 match-report.xlsx）
```

#### 1.4 输出内容
- **Xlsx 报告**：待匹配文件名 | 原始文件名 | MD5 | 原始路径 | 匹配状态
- **复制文件**：匹配成功的图片，复制到输出目录，文件名改为原始文件名

---

## 文件清单

| 文件 | 说明 |
|------|------|
| `match-images.js` | 主脚本入口 |
| `crop.config.json` | 已有配置文件（保持不变） |
| `index.js` | 已有脚本（保持不变） |

---

## 开发顺序

1. 创建 `match-images.js` 主脚本
2. 实现文件扫描和哈希计算功能
3. 实现匹配逻辑
4. 实现 xlsx 报告生成
5. 实现文件复制功能
6. 添加命令行参数解析
7. 测试验证

---

## 预估工作量
- 脚本开发：约 200-300 行代码
- 测试验证：约 10-20 分钟
