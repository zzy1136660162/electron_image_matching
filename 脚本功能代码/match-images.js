#!/usr/bin/env node

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { program } = require('commander');
const chalk = require('chalk');
const XLSX = require('xlsx');

const DEFAULT_REPORT_NAME = 'match-report.xlsx';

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

function isImageFile(fileName) {
  const ext = path.extname(fileName).toLowerCase();
  return ['.png', '.jpg', '.jpeg', '.webp', '.tiff', '.gif', '.bmp'].includes(ext);
}

function ensureDir(dirPath) {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}

function normalizePath(p) {
  if (!p) return p;
  return path.isAbsolute(p) ? p : path.resolve(process.cwd(), p);
}

function computeFileHash(filePath) {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('md5');
    const stream = fs.createReadStream(filePath);
    stream.on('error', reject);
    stream.on('data', (chunk) => hash.update(chunk));
    stream.on('end', () => resolve(hash.digest('hex')));
    stream.on('error', reject);
  });
}

async function scanDirectory(dir) {
  const files = [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isFile() && isImageFile(entry.name)) {
      files.push({ name: entry.name, path: fullPath });
    }
  }

  return files;
}

async function buildHashIndex(dir, onProgress) {
  const files = await scanDirectory(dir);
  const index = new Map();
  const errors = [];

  logInfo(`正在扫描原始图片库: ${dir}`);
  logInfo(`共发现 ${files.length} 张图片，开始计算 MD5...`);

  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    try {
      const hash = await computeFileHash(file.path);
      if (index.has(hash)) {
        errors.push(`警告: MD5 重复 "${file.name}" 与 "${index.get(hash).name}"`);
      }
      index.set(hash, { name: file.name, path: file.path });
    } catch (err) {
      errors.push(`计算哈希失败: ${file.name} -> ${err.message}`);
    }

    if (onProgress && (i + 1) % 50 === 0) {
      onProgress(i + 1, files.length);
    }
  }

  if (onProgress) {
    onProgress(files.length, files.length);
  }

  logSuccess(`索引构建完成: ${index.size} 张唯一图片`);

  if (errors.length > 0) {
    errors.forEach((e) => logWarn(e));
  }

  return index;
}

async function matchImages(hashIndex, targetDir, onProgress) {
  const targetFiles = await scanDirectory(targetDir);
  const results = [];

  logInfo(`正在扫描待匹配图片: ${targetDir}`);
  logInfo(`共 ${targetFiles.length} 张待匹配图片，开始匹配...`);

  let matchCount = 0;
  let unmatchCount = 0;

  for (let i = 0; i < targetFiles.length; i++) {
    const file = targetFiles[i];
    try {
      const hash = await computeFileHash(file.path);
      const matched = hashIndex.get(hash);

      if (matched) {
        matchCount++;
        results.push({
          targetName: file.name,
          targetPath: file.path,
          originalName: matched.name,
          originalPath: matched.path,
          hash: hash,
          matched: true,
          error: null,
        });
      } else {
        unmatchCount++;
        results.push({
          targetName: file.name,
          targetPath: file.path,
          originalName: null,
          originalPath: null,
          hash: hash,
          matched: false,
          error: '未在原始库中找到匹配',
        });
      }
    } catch (err) {
      unmatchCount++;
      results.push({
        targetName: file.name,
        targetPath: file.path,
        originalName: null,
        originalPath: null,
        hash: null,
        matched: false,
        error: `处理失败: ${err.message}`,
      });
    }

    if (onProgress && (i + 1) % 10 === 0) {
      onProgress(i + 1, targetFiles.length);
    }
  }

  if (onProgress) {
    onProgress(targetFiles.length, targetFiles.length);
  }

  logSuccess(`匹配完成: 成功 ${matchCount}, 失败 ${unmatchCount}`);

  return results;
}

function generateXlsx(results, outputPath) {
  const rows = [
    ['待匹配文件名', '原始文件名', 'MD5哈希', '原始路径', '匹配状态', '备注'],
  ];

  for (const r of results) {
    rows.push([
      r.targetName,
      r.originalName || '',
      r.hash || '',
      r.originalPath || '',
      r.matched ? '成功' : '失败',
      r.error || '',
    ]);
  }

  const worksheet = XLSX.utils.aoa_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, '匹配报告');

  const colWidths = [
    { wch: 40 },
    { wch: 40 },
    { wch: 32 },
    { wch: 60 },
    { wch: 10 },
    { wch: 30 },
  ];
  worksheet['!cols'] = colWidths;

  XLSX.writeFile(workbook, outputPath);
  logSuccess(`报告已生成: ${outputPath}`);
}

function copyMatchedFiles(results, outputDir) {
  ensureDir(outputDir);
  let copiedCount = 0;
  let skippedCount = 0;

  for (const r of results) {
    if (!r.matched) {
      skippedCount++;
      continue;
    }

    const ext = path.extname(r.originalName);
    const outputName = r.originalName;
    const outputPath = path.join(outputDir, outputName);

    let finalPath = outputPath;
    let counter = 1;
    while (fs.existsSync(finalPath)) {
      const nameWithoutExt = path.basename(r.originalName, ext);
      finalPath = path.join(outputDir, `${nameWithoutExt}_${counter}${ext}`);
      counter++;
    }

    try {
      fs.copyFileSync(r.targetPath, finalPath);
      copiedCount++;
    } catch (err) {
      logWarn(`复制失败: ${r.targetName} -> ${err.message}`);
      skippedCount++;
    }
  }

  logSuccess(`文件复制完成: 成功 ${copiedCount}, 跳过 ${skippedCount}`);
}

function printSummary(results) {
  const matched = results.filter((r) => r.matched).length;
  const unmatched = results.filter((r) => !r.matched).length;

  console.log('\n' + chalk.bold('='.repeat(50)));
  console.log(chalk.bold('                    匹配结果汇总'));
  console.log(chalk.bold('='.repeat(50)));
  console.log(`  总计待匹配: ${results.length}`);
  console.log(chalk.green(`  匹配成功: ${matched}`));
  console.log(chalk.red(`  匹配失败: ${unmatched}`));
  console.log(chalk.bold('='.repeat(50)) + '\n');
}

program
  .name('match-images')
  .description('通过 MD5 哈希匹配原始图片库和待匹配图片，生成报告并复制匹配文件')
  .version('1.0.0');

program
  .command('match')
  .description('执行图片匹配')
  .requiredOption('-o, --original <dir>', '原始图片库目录')
  .requiredOption('-t, --target <dir>', '待匹配图片目录')
  .requiredOption('-out, --output <dir>', '输出目录')
  .option('-r, --report <file>', '报告文件名', DEFAULT_REPORT_NAME)
  .option('-s, --skip-copy', '跳过文件复制，仅生成报告')
  .action(async (options) => {
    try {
      const originalDir = normalizePath(options.original);
      const targetDir = normalizePath(options.target);
      const outputDir = normalizePath(options.output);
      const reportFile = normalizePath(options.report);

      if (!fs.existsSync(originalDir)) {
        throw new Error(`原始图片库目录不存在: ${originalDir}`);
      }
      if (!fs.existsSync(targetDir)) {
        throw new Error(`待匹配图片目录不存在: ${targetDir}`);
      }

      ensureDir(outputDir);

      const reportPath = path.join(outputDir, path.basename(reportFile));
      let lastProgress = 0;

      const progressCallback = (current, total) => {
        const percent = Math.round((current / total) * 100);
        if (percent - lastProgress >= 10 || current === total) {
          process.stdout.write(`\r进度: ${current}/${total} (${percent}%)`);
          lastProgress = percent;
          if (current === total) {
            console.log();
          }
        }
      };

      logInfo('\n' + '='.repeat(50));
      logInfo('              图片匹配工具 v1.0.0');
      logInfo('='.repeat(50) + '\n');

      const hashIndex = await buildHashIndex(originalDir, progressCallback);

      console.log();

      const results = await matchImages(hashIndex, targetDir, progressCallback);

      console.log();

      generateXlsx(results, reportPath);

      if (!options.skipCopy) {
        copyMatchedFiles(results, outputDir);
      }

      printSummary(results);

      logSuccess('处理完成!');
    } catch (e) {
      logError(`错误: ${e.message}`);
      process.exitCode = 1;
    }
  });

program
  .command('init-hash')
  .description('生成原始图片库的哈希索引文件（用于加速重复匹配）')
  .requiredOption('-o, --original <dir>', '原始图片库目录')
  .option('-out, --output <file>', '索引文件路径', 'image-hash-index.json')
  .action(async (options) => {
    try {
      const originalDir = normalizePath(options.original);
      const outputFile = normalizePath(options.output);

      if (!fs.existsSync(originalDir)) {
        throw new Error(`目录不存在: ${originalDir}`);
      }

      logInfo('正在生成哈希索引...');

      const hashIndex = await buildHashIndex(originalDir);

      const indexData = {};
      for (const [hash, info] of hashIndex) {
        indexData[hash] = info;
      }

      fs.writeFileSync(outputFile, JSON.stringify(indexData, null, 2), 'utf-8');

      logSuccess(`索引已保存: ${outputFile}`);
      logInfo(`共 ${hashIndex.size} 条记录`);
    } catch (e) {
      logError(`错误: ${e.message}`);
      process.exitCode = 1;
    }
  });

program.parseAsync(process.argv);
