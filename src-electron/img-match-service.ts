import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import XLSX from 'xlsx';

export interface MatchResult {
  targetName: string;
  targetPath: string;
  originalName: string | null;
  originalPath: string | null;
  hash: string | null;
  matched: boolean;
  error: string | null;
}

export interface MatchedFileInfo {
  targetName: string;
  targetPath: string;
  originalName: string;
  originalPath: string;
  hash: string;
}

export interface MatchOptions {
  originalDir: string;
  targetDir: string;
  outputDir: string;
  reportName?: string;
}

export interface MatchOutput {
  processed: number;
  matched: number;
  unmatched: number;
  reportPath: string;
  results: MatchResult[];
  matchedFiles: MatchedFileInfo[];
}

type ProgressCallback = (phase: 'index' | 'match', current: number, total: number) => void;

function isImageFile(fileName: string): boolean {
  const ext = path.extname(fileName).toLowerCase();
  return ['.png', '.jpg', '.jpeg', '.webp', '.tiff', '.gif', '.bmp'].includes(ext);
}

function ensureDir(dirPath: string): void {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}

export function computeFileHash(filePath: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('md5');
    const stream = fs.createReadStream(filePath);
    stream.on('error', reject);
    stream.on('data', (chunk) => hash.update(chunk));
    stream.on('end', () => resolve(hash.digest('hex')));
    stream.on('error', reject);
  });
}

export async function scanDirectory(dir: string): Promise<Array<{ name: string; path: string }>> {
  const files: Array<{ name: string; path: string }> = [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isFile() && isImageFile(entry.name)) {
      files.push({ name: entry.name, path: fullPath });
    }
  }

  return files;
}

export async function buildHashIndex(
  dir: string,
  onProgress?: ProgressCallback
): Promise<Map<string, { name: string; path: string }>> {
  const files = await scanDirectory(dir);
  const index = new Map<string, { name: string; path: string }>();

  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    if (!file) continue;
    try {
      const hash = await computeFileHash(file.path);
      index.set(hash, { name: file.name, path: file.path });
    } catch {
      // skip files that cannot be read
    }

    if (onProgress) {
      onProgress('index', i + 1, files.length);
    }
  }

  return index;
}

export async function matchImages(
  hashIndex: Map<string, { name: string; path: string }>,
  targetDir: string,
  onProgress?: ProgressCallback
): Promise<MatchResult[]> {
  const targetFiles = await scanDirectory(targetDir);
  const results: MatchResult[] = [];

  for (let i = 0; i < targetFiles.length; i++) {
    const file = targetFiles[i];
    if (!file) continue;
    try {
      const hash = await computeFileHash(file.path);
      const matched = hashIndex.get(hash);

      if (matched) {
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
    } catch (err: any) {
      results.push({
        targetName: file.name,
        targetPath: file.path,
        originalName: null,
        originalPath: null,
        hash: null,
        matched: false,
        error: `处理失败: ${err?.message || String(err)}`,
      });
    }

    if (onProgress) {
      onProgress('match', i + 1, targetFiles.length);
    }
  }

  return results;
}

export function generateXlsx(results: MatchResult[], outputPath: string): void {
  const rows: (string | null)[][] = [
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
}

export function copyMatchedFiles(results: MatchResult[], outputDir: string): number {
  ensureDir(outputDir);
  let copiedCount = 0;

  for (const r of results) {
    if (!r.matched) continue;

    const ext = path.extname(r.originalName!);
    const outputName = r.originalName!;
    let finalPath = path.join(outputDir, outputName);

    let counter = 1;
    while (fs.existsSync(finalPath)) {
      const nameWithoutExt = path.basename(outputName, ext);
      finalPath = path.join(outputDir, `${nameWithoutExt}_${counter}${ext}`);
      counter++;
    }

    try {
      fs.copyFileSync(r.targetPath, finalPath);
      copiedCount++;
    } catch {
      // skip files that cannot be copied
    }
  }

  return copiedCount;
}

export async function runMatch(
  options: MatchOptions,
  onProgress?: ProgressCallback
): Promise<MatchOutput> {
  const { originalDir, targetDir, outputDir, reportName = 'match-report.xlsx' } = options;

  if (!fs.existsSync(originalDir)) {
    throw new Error(`原始图片库目录不存在: ${originalDir}`);
  }
  if (!fs.existsSync(targetDir)) {
    throw new Error(`待匹配图片目录不存在: ${targetDir}`);
  }

  ensureDir(outputDir);

  const hashIndex = await buildHashIndex(originalDir, onProgress);

  const results = await matchImages(hashIndex, targetDir, onProgress);

  const reportPath = path.join(outputDir, reportName);
  generateXlsx(results, reportPath);

  copyMatchedFiles(results, outputDir);

  const matchedResults = results.filter((r) => r.matched && r.originalName && r.originalPath && r.hash);
  const matchedFiles: MatchedFileInfo[] = matchedResults.map((r) => ({
    targetName: r.targetName,
    targetPath: r.targetPath,
    originalName: r.originalName!,
    originalPath: r.originalPath!,
    hash: r.hash!,
  }));

  return {
    processed: results.length,
    matched: matchedFiles.length,
    unmatched: results.length - matchedFiles.length,
    reportPath,
    results,
    matchedFiles,
  };
}
