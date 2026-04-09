#!/usr/bin/env node

const fs = require('fs');
const path = require('path');
const { program } = require('commander');
const chalk = require('chalk');
const XLSX = require('xlsx');
const sharp = require('sharp');
const readline = require('readline/promises');
const { stdin: input, stdout: output } = require('node:process');

const DEFAULT_CONFIG_FILE = 'crop.config.json';

function logInfo(msg) {
  console.log(chalk.cyan(msg));
}
function logSuccess(msg) {
  console.log(chalk.green(msg));
}
function logWarn(msg) {
  console.log(chalk.yellow(msg));
}
function logError(msg) {
  console.error(chalk.red(msg));
}

function ensureDir(dirPath) {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}

function isImageFile(fileName) {
  const ext = path.extname(fileName).toLowerCase();
  return ['.png', '.jpg', '.jpeg', '.webp', '.tiff', '.gif', '.bmp'].includes(ext);
}

function readConfig(configPath) {
  const file = resolveConfigPath(configPath);
  if (!file) {
    throw new Error(`Config file not found: ${configPath || DEFAULT_CONFIG_FILE}`);
  }
  const raw = fs.readFileSync(file, 'utf-8');
  const cfg = JSON.parse(raw);
  if (!cfg.region || typeof cfg.region !== 'object') {
    throw new Error('Invalid config: missing region');
  }
  const { top, left, width, height } = cfg.region;
  ['top', 'left', 'width', 'height'].forEach((k) => {
    if (typeof cfg.region[k] !== 'number' || Number.isNaN(cfg.region[k])) {
      throw new Error(`Invalid region.${k}`);
    }
  });
  if (width <= 0 || height <= 0) {
    throw new Error('Invalid region: width/height must be > 0');
  }
  return cfg;
}

function writeXlsx(filePath, rows) {
  const worksheet = XLSX.utils.aoa_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Sheet1');
  XLSX.writeFile(workbook, filePath);
}

function readXlsx(filePath, sheetName) {
  const workbook = XLSX.readFile(filePath);
  const selectedSheet = sheetName && workbook.SheetNames.includes(sheetName)
    ? sheetName
    : workbook.SheetNames[0];
  const sheet = workbook.Sheets[selectedSheet];
  const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' });
  return rows;
}

async function compositeRegion(fromAPath, toBPath, region, outputPath) {
  const { left, top, width, height } = region;

  const aImage = sharp(fromAPath);
  const bImage = sharp(toBPath);

  const aMeta = await aImage.metadata();
  const bMeta = await bImage.metadata();

  const cropLeft = Math.max(0, Math.min(left, aMeta.width));
  const cropTop = Math.max(0, Math.min(top, aMeta.height));
  const cropWidth = Math.max(0, Math.min(width, aMeta.width - cropLeft));
  const cropHeight = Math.max(0, Math.min(height, aMeta.height - cropTop));

  if (cropWidth === 0 || cropHeight === 0) {
    throw new Error(`Crop region out of A image bounds for ${path.basename(fromAPath)}`);
  }

  const aCroppedBuffer = await aImage.extract({ left: cropLeft, top: cropTop, width: cropWidth, height: cropHeight }).toBuffer();

  const compositeLeft = Math.max(0, Math.min(left, bMeta.width - cropWidth));
  const compositeTop = Math.max(0, Math.min(top, bMeta.height - cropHeight));

  const out = await sharp(toBPath)
    .composite([{ input: aCroppedBuffer, left: compositeLeft, top: compositeTop }])
    .toBuffer();

  await sharp(out).toFile(outputPath);
}

function normalizePath(p) {
  if (!p) return p;
  return path.isAbsolute(p) ? p : path.resolve(process.cwd(), p);
}

function resolveConfigPath(preferredPath) {
  const candidates = [];
  if (preferredPath) {
    candidates.push(preferredPath);
    if (!path.isAbsolute(preferredPath)) {
      candidates.push(path.resolve(process.cwd(), preferredPath));
    }
  }
  // Default in CWD
  candidates.push(DEFAULT_CONFIG_FILE, path.resolve(process.cwd(), DEFAULT_CONFIG_FILE));
  // Fallback to package install directory (global/local) next to src/
  candidates.push(path.resolve(__dirname, '..', DEFAULT_CONFIG_FILE));
  // Also try same directory as index.js just in case
  candidates.push(path.resolve(__dirname, DEFAULT_CONFIG_FILE));

  for (const candidate of candidates) {
    try {
      if (candidate && fs.existsSync(candidate)) return candidate;
    } catch (_) { /* ignore */ }
  }
  return null;
}

async function promptForValue(rl, question, defaultValue) {
  const suffix = typeof defaultValue !== 'undefined' && defaultValue !== null && String(defaultValue).length > 0
    ? ` [${defaultValue}]`
    : '';
  const answer = (await rl.question(`${question}${suffix}: `)).trim();
  if (!answer && (typeof defaultValue !== 'undefined' && defaultValue !== null)) {
    return String(defaultValue);
  }
  return answer;
}

async function promptYesNo(rl, question, defaultYes = true) {
  const hint = defaultYes ? 'Y/n' : 'y/N';
  const answer = (await rl.question(`${question} (${hint}): `)).trim().toLowerCase();
  if (!answer) return defaultYes;
  return ['y', 'yes'].includes(answer);
}

async function promptBatchParams(initials = {}) {
  const rl = readline.createInterface({ input, output });
  try {
    logInfo('进入交互模式：请按提示输入参数，可直接回车采用方括号中的默认值');

    // XLSX
    let xlsx = await promptForValue(rl, '请输入 xlsx 文件路径 (包含 a_filename、b_filename 两列)', initials.xlsx || 'pairs.xlsx');
    while (!xlsx) {
      xlsx = await promptForValue(rl, 'xlsx 路径不能为空，请重新输入', initials.xlsx || 'pairs.xlsx');
    }

    // A 目录
    let aDir = await promptForValue(rl, '请输入 A 图片文件夹路径', initials.aDir || 'A');
    while (!aDir) {
      aDir = await promptForValue(rl, 'A 目录不能为空，请重新输入', initials.aDir || 'A');
    }

    // B 目录
    let bDir = await promptForValue(rl, '请输入 B 图片文件夹路径', initials.bDir || 'B');
    while (!bDir) {
      bDir = await promptForValue(rl, 'B 目录不能为空，请重新输入', initials.bDir || 'B');
    }

    // 输出目录
    let outDir = await promptForValue(rl, '请输入 输出文件夹路径', initials.outDir || 'out');
    while (!outDir) {
      outDir = await promptForValue(rl, '输出目录不能为空，请重新输入', initials.outDir || 'out');
    }

    // 配置文件
    let config = await promptForValue(rl, `请输入裁剪配置文件路径`, initials.config || DEFAULT_CONFIG_FILE);
    if (!fs.existsSync(config)) {
      const create = await promptYesNo(rl, `未找到 ${config}，是否创建默认配置?`, true);
      if (create) {
        const sample = { region: { top: 0, left: 0, width: 100, height: 100 } };
        fs.writeFileSync(config, JSON.stringify(sample, null, 2));
        logSuccess(`已创建配置: ${config}`);
      }
    }

    // 工作表
    const sheet = await promptForValue(rl, '请输入工作表名 (可留空，默认首个工作表)', initials.sheet || '');

    return { xlsx, aDir, bDir, outDir, config, sheet: sheet || undefined };
  } finally {
    rl.close();
  }
}

program
  .name('imgsplice')
  .description('批量将A图的指定区域裁剪并覆盖到B图对应位置；支持生成文件名xlsx。')
  .version('1.0.0');

program
  .command('gen-xlsx')
  .description('功能1：生成当前文件夹(或指定目录)下所有文件名的xlsx')
  .argument('[dir]', '目录，默认当前目录')
  .option('-o, --output <file>', '输出xlsx文件路径', 'filenames.xlsx')
  .action((dirArg, options) => {
    const dir = normalizePath(dirArg || '.');
    if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) {
      logError(`目录不存在或不是目录: ${dir}`);
      process.exitCode = 1;
      return;
    }
    const files = fs.readdirSync(dir).filter((f) => fs.statSync(path.join(dir, f)).isFile());
    const rows = [['filename']];
    files.forEach((f) => rows.push([f]));

    const output = normalizePath(options.output);
    writeXlsx(output, rows);
    logSuccess(`已生成: ${output} (共 ${files.length} 个条目)`);
  });

program
  .command('batch')
  .description('功能2：根据xlsx批量处理：参数1 xlsx, 参数2 A图目录, 参数3 B图目录, 参数4 输出目录')
  .argument('[xlsx]', '包含A、B文件名的xlsx，表头需为: a_filename, b_filename')
  .argument('[adir]', 'A图片文件夹路径')
  .argument('[bdir]', 'B图片文件夹路径')
  .argument('[outdir]', '输出文件夹路径')
  .option('-c, --config <file>', `裁剪配置文件，默认 ${DEFAULT_CONFIG_FILE}`)
  .option('--sheet <name>', '工作表名，默认首个工作表')
  .option('-i, --interactive', '交互式输入参数（缺少参数时将自动进入交互模式）')
  .action(async (xlsxArg, aDirArg, bDirArg, outDirArg, options) => {
    try {
      let xlsxFile = xlsxArg;
      let aDir = aDirArg;
      let bDir = bDirArg;
      let outDir = outDirArg;
      let confFromOpt = options.config;
      let sheetFromOpt = options.sheet;

      const needInteractive = options.interactive || !xlsxFile || !aDir || !bDir || !outDir;
      if (needInteractive) {
        const answers = await promptBatchParams({
          xlsx: xlsxFile,
          aDir,
          bDir,
          outDir,
          config: confFromOpt || DEFAULT_CONFIG_FILE,
          sheet: sheetFromOpt,
        });
        xlsxFile = answers.xlsx;
        aDir = answers.aDir;
        bDir = answers.bDir;
        outDir = answers.outDir;
        confFromOpt = answers.config;
        sheetFromOpt = answers.sheet;
      }

      const cfg = readConfig(confFromOpt);
      xlsxFile = normalizePath(xlsxFile);
      aDir = normalizePath(aDir);
      bDir = normalizePath(bDir);
      outDir = normalizePath(outDir);

      if (!fs.existsSync(xlsxFile)) throw new Error(`xlsx 不存在: ${xlsxFile}`);
      if (!fs.existsSync(aDir)) throw new Error(`A目录不存在: ${aDir}`);
      if (!fs.existsSync(bDir)) throw new Error(`B目录不存在: ${bDir}`);
      ensureDir(outDir);

      const rows = readXlsx(xlsxFile, sheetFromOpt);
      if (!rows || rows.length === 0) throw new Error('xlsx 内容为空');

      let startIndex = 0;
      const header = rows[0].map((h) => String(h).trim().toLowerCase());
      const hasHeader = header.includes('a_filename') && header.includes('b_filename');
      if (hasHeader) {
        startIndex = 1;
      }

      const aCol = hasHeader ? header.indexOf('a_filename') : 0;
      const bCol = hasHeader ? header.indexOf('b_filename') : 1;

      let processed = 0;
      let skipped = 0;

      for (let i = startIndex; i < rows.length; i += 1) {
        const row = rows[i];
        if (!row) continue;
        const aName = String(row[aCol] || '').trim();
        const bName = String(row[bCol] || '').trim();
        if (!aName || !bName) {
          skipped += 1;
          logWarn(`第${i + 1}行 缺少文件名，跳过`);
          continue;
        }
        const aPath = path.join(aDir, aName);
        const bPath = path.join(bDir, bName);

        if (!fs.existsSync(aPath) || !isImageFile(aPath)) {
          skipped += 1;
          logWarn(`A文件不存在或不是图片: ${aPath}`);
          continue;
        }
        if (!fs.existsSync(bPath) || !isImageFile(bPath)) {
          skipped += 1;
          logWarn(`B文件不存在或不是图片: ${bPath}`);
          continue;
        }

        const outputName = path.basename(aName);
        const outputPath = path.join(outDir, outputName);
        try {
          await compositeRegion(aPath, bPath, cfg.region, outputPath);
          processed += 1;
          logInfo(`完成: ${outputName}`);
        } catch (err) {
          skipped += 1;
          logWarn(`失败: ${outputName} -> ${err.message}`);
        }
      }

      logSuccess(`处理完成 - 成功: ${processed}, 跳过/失败: ${skipped}`);
    } catch (e) {
      logError(e.message);
      process.exitCode = 1;
    }
  });

// handle-all: 遍历根目录下所有子目录，定位 EL/新建文件夹，按文件名是否包含 '---' 进行 A/B 配对处理
program
  .command('handle-all')
  .description('遍历指定(或当前)目录，在每个子目录的 EL/新建文件夹 中，将包含"---"的图片作为A，所有不包含"---"的图片作为B进行合成；输出到对应 EL 目录，输出文件名为去掉"---"后的A文件名，已存在将覆盖')
  .argument('[root]', '根目录，默认当前目录')
  .option('-c, --config <file>', `裁剪配置文件，默认 ${DEFAULT_CONFIG_FILE}`)
  .option('-i, --interactive', '交互式选择根目录（缺省或提供该参数时进入交互）')
  .action(async (rootArg, options) => {
    try {
      let rootDir = rootArg;
      if (options.interactive || !rootDir) {
        const rl = readline.createInterface({ input, output });
        try {
          rootDir = await promptForValue(rl, '请输入要处理的根目录', rootDir || '.');
        } finally {
          rl.close();
        }
      }
      rootDir = normalizePath(rootDir || '.');
      if (!fs.existsSync(rootDir) || !fs.statSync(rootDir).isDirectory()) {
        throw new Error(`根目录不存在或不是目录: ${rootDir}`);
      }

      const cfg = readConfig(options.config);

      // 工具函数：递归查找所有包含 EL/新建文件夹 的目录
      /** @type {Array<{ newDir: string, elDir: string }>} */
      const targets = [];
      const stack = [rootDir];
      while (stack.length > 0) {
        const current = stack.pop();
        let dirents = [];
        try {
          dirents = fs.readdirSync(current, { withFileTypes: true });
        } catch (_) {
          continue;
        }

        // 检查是否存在 EL/新建文件夹
        const hasEL = dirents.some((d) => d.isDirectory() && d.name === 'EL');
        if (hasEL) {
          const elDir = path.join(current, 'EL');
          let elChildren = [];
          try {
            elChildren = fs.readdirSync(elDir, { withFileTypes: true });
          } catch (_) {
            // ignore
          }
          const hasXinJian = elChildren.some((d) => d.isDirectory() && d.name === '新建文件夹');
          if (hasXinJian) {
            const newDir = path.join(elDir, '新建文件夹');
            targets.push({ newDir, elDir });
          }
        }

        // 继续递归
        for (const d of dirents) {
          if (d.isDirectory()) {
            // 跳过 node_modules/.git 等常见目录
            if (d.name === 'node_modules' || d.name === '.git' || d.name === '.svn') continue;
            stack.push(path.join(current, d.name));
          }
        }
      }

      if (targets.length === 0) {
        logWarn('未在该目录下发现任何 EL/新建文件夹，已跳过');
        return;
      }

      let totalProcessed = 0;
      let totalSkipped = 0;

      for (const { newDir, elDir } of targets) {
        logInfo(`处理目录: ${newDir}`);
        let dirents = [];
        try {
          dirents = fs.readdirSync(newDir, { withFileTypes: true });
        } catch (e) {
          logWarn(`无法读取目录: ${newDir} -> ${e.message}`);
          continue;
        }

        const files = dirents
          .filter((d) => d.isFile())
          .map((d) => d.name)
          .filter((f) => isImageFile(f));

        const aFiles = files.filter((f) => f.includes('---'));
        const bFiles = files.filter((f) => !f.includes('---'));

        let processed = 0;
        let skipped = 0;

        ensureDir(elDir);

        // 一一配对（按文件名排序），A 与 B 数量不等时以较小值为准
        const sortByName = (arr) => arr.slice().sort((a, b) => a.localeCompare(b, 'zh-Hans-CN', { numeric: true, sensitivity: 'base' }));
        const aList = sortByName(aFiles);
        const bList = sortByName(bFiles);
        const pairCount = Math.min(aList.length, bList.length);

        if (pairCount === 0) {
          logWarn(`未找到可配对的图片 (A: ${aList.length}, B: ${bList.length})，目录: ${newDir}`);
        }
        if (aList.length !== bList.length && pairCount > 0) {
          logWarn(`A/B 数量不一致 (A: ${aList.length}, B: ${bList.length})，将以 ${pairCount} 进行配对`);
        }

        for (let i = 0; i < pairCount; i += 1) {
          const aName = aList[i];
          const bName = bList[i];
          const aPath = path.join(newDir, aName);
          const bPath = path.join(newDir, bName);
          const outputName = aName.replace(/---/g, '');
          const outPath = path.join(elDir, outputName);

          try {
            await compositeRegion(aPath, bPath, cfg.region, outPath);
            processed += 1;
            logInfo(`完成: ${path.relative(elDir, outPath)} (A: ${aName} ⇢ B: ${bName})`);
          } catch (err) {
            skipped += 1;
            logWarn(`失败: A=${aName}, B=${bName} -> ${err.message}`);
          }
        }

        logSuccess(`目录完成: ${newDir} - 成功: ${processed}, 跳过/失败: ${skipped}`);
        totalProcessed += processed;
        totalSkipped += skipped;
      }

      logSuccess(`全部完成 - 总成功: ${totalProcessed}, 总跳过/失败: ${totalSkipped}`);
    } catch (e) {
      logError(e.message);
      process.exitCode = 1;
    }
  });

program
  .command('init-config')
  .description('创建裁剪配置文件 crop.config.json')
  .option('-o, --output <file>', `输出文件，默认 ${DEFAULT_CONFIG_FILE}`)
  .action((options) => {
    const out = normalizePath(options.output || DEFAULT_CONFIG_FILE);
    if (fs.existsSync(out)) {
      logWarn(`文件已存在: ${out}`);
      return;
    }
    const sample = {
      region: { top: 0, left: 0, width: 100, height: 100 }
    };
    fs.writeFileSync(out, JSON.stringify(sample, null, 2));
    logSuccess(`已创建配置: ${out}`);
  });

program.parseAsync(process.argv); 