# 图片裁剪拼接 CLI (imgsplice)

基于 Node.js 的命令行工具：批量将 A 图片中指定矩形区域裁剪出来，覆盖到 B 图片的对应位置。并提供生成文件名 xlsx 的辅助功能。

## 功能概述
- 生成当前目录(或指定目录)下的文件名列表为 xlsx（功能1）
- 根据 xlsx 中的 A/B 文件名，批量将 A 的某区域裁剪后覆盖到 B，并输出到指定目录（功能2）
- 裁剪区域通过 `crop.config.json` 配置，便于后期修改

## 安装

- 本地使用（无需全局安装）：
  ```bash
  npm install
  node ./src/index.js --help
  ```
- 可选：全局安装（便于直接使用命令 `imgsplice`）
  ```bash
  npm install -g .
  imgsplice --help
  ```

> 需要 Node.js >= 18。Windows 用户建议使用 PowerShell 或 CMD。

## 配置文件

运行一次初始化即可生成配置文件：
```bash
node ./src/index.js init-config
```
生成 `crop.config.json`：
```json
{
  "region": { "top": 0, "left": 0, "width": 100, "height": 100 }
}
```
- `top/left/width/height` 单位为像素，以 A 图片左上角为原点。

## 用法

### 功能1：生成文件名 xlsx
```bash
# 在当前目录生成 filenames.xlsx
node ./src/index.js gen-xlsx

# 指定目录与输出
node ./src/index.js gen-xlsx "E:/images" -o list.xlsx
```

### 功能2：批量裁剪拼接

1) 准备一个 xlsx，第一行建议包含表头：`a_filename`, `b_filename`。
   - 例如：
     - `a_filename`: `a1.jpg`
     - `b_filename`: `b1.png`

2) 执行命令：
```bash
node ./src/index.js batch pairs.xlsx "E:/A_dir" "E:/B_dir" "E:/out_dir" -c crop.config.json
```
- 可选指定工作表名：`--sheet Sheet1`
- 输出图片文件名为 A 图片的原文件名（扩展名不变），例如 `a1.jpg`。

## 说明
- 仅当裁剪区域超出 A 图片边界时会自动截断到有效范围；当完全无效时该行会跳过。
- 覆盖到 B 的位置与配置中 `left/top` 对应；若超出 B 边界，同样会截断不显示的部分。
- 支持常见图片格式：`.png/.jpg/.jpeg/.webp/.tiff/.gif/.bmp`。

## 示例
```bash
# 初始化配置
node ./src/index.js init-config

# 生成当前文件夹文件名列表
node ./src/index.js gen-xlsx -o filenames.xlsx

# 批处理（pairs.xlsx 中包含 a_filename, b_filename 两列）
node ./src/index.js batch pairs.xlsx ./A ./B ./out -c crop.config.json
``` 

## 注册机 (keygen)

当应用显示“随机串”和“解锁次数”时，可使用注册机生成解锁密钥：

```bash
node keygen.js --password "你的密码" --nonce "<应用显示的随机串>" --count <应用显示的解锁次数>
```

将输出的 Base64 字符串粘贴到应用的“输入解锁密钥”对话框完成解锁（500 次配额）。