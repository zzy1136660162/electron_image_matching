import fs from 'fs';
import path from 'path';
import XLSX from 'xlsx';
import sharp from 'sharp';

type Region = { top: number; left: number; width: number; height: number };

function isImageFile(fileName: string): boolean {
  const ext = path.extname(fileName).toLowerCase();
  return ['.png', '.jpg', '.jpeg', '.webp', '.tiff', '.gif', '.bmp'].includes(ext);
}

function readConfig(configPath?: string): { region: Region } {
  const file = configPath || path.resolve(process.cwd(), 'crop.config.json');
  if (!fs.existsSync(file)) {
    throw new Error(`未找到配置文件: ${file}`);
  }
  const cfg = JSON.parse(fs.readFileSync(file, 'utf-8'));
  const r = cfg.region;
  if (!r || typeof r !== 'object') throw new Error('配置缺少 region');
  ['top', 'left', 'width', 'height'].forEach((k) => {
    if (typeof r[k as keyof Region] !== 'number') throw new Error(`配置错误 region.${k}`);
  });
  if (r.width <= 0 || r.height <= 0) throw new Error('配置错误: width/height 必须 > 0');
  return { region: r };
}

async function compositeRegion(fromAPath: string, toBPath: string, region: Region, outputPath: string): Promise<void> {
  const { left, top, width, height } = region;
  const aImage = sharp(fromAPath);
  const bImage = sharp(toBPath);
  const aMeta = await aImage.metadata();
  const bMeta = await bImage.metadata();

  const cropLeft = Math.max(0, Math.min(left, aMeta.width || 0));
  const cropTop = Math.max(0, Math.min(top, aMeta.height || 0));
  const cropWidth = Math.max(0, Math.min(width, (aMeta.width || 0) - cropLeft));
  const cropHeight = Math.max(0, Math.min(height, (aMeta.height || 0) - cropTop));
  if (cropWidth === 0 || cropHeight === 0) {
    throw new Error(`裁剪区域超出 A 图片范围: ${path.basename(fromAPath)}`);
  }

  const aCroppedBuffer = await aImage.extract({ left: cropLeft, top: cropTop, width: cropWidth, height: cropHeight }).toBuffer();
  const compositeLeft = Math.max(0, Math.min(left, (bMeta.width || 0) - cropWidth));
  const compositeTop = Math.max(0, Math.min(top, (bMeta.height || 0) - cropHeight));
  const out = await sharp(toBPath).composite([{ input: aCroppedBuffer, left: compositeLeft, top: compositeTop }]).toBuffer();
  await sharp(out).toFile(outputPath);
}

export async function runBatch(params: {
  xlsx: string; aDir: string; bDir: string; outDir: string; config?: string; sheet?: string; limit?: number;
}): Promise<{ processed: number; skipped: number } & { details?: Array<{ a: string; b: string; out: string; ok: boolean; err?: string }>}> {
  const { xlsx, aDir, bDir, outDir, config, sheet } = params;
  if (!fs.existsSync(xlsx)) throw new Error(`xlsx 不存在: ${xlsx}`);
  if (!fs.existsSync(aDir) || !fs.statSync(aDir).isDirectory()) throw new Error(`A 目录无效: ${aDir}`);
  if (!fs.existsSync(bDir) || !fs.statSync(bDir).isDirectory()) throw new Error(`B 目录无效: ${bDir}`);
  fs.mkdirSync(outDir, { recursive: true });

  const { region } = readConfig(config);
  const workbook = XLSX.readFile(xlsx);
  const sheetName = sheet && workbook.SheetNames.includes(sheet) ? sheet : workbook.SheetNames[0];
  if (!sheetName) throw new Error('工作表不存在');
  const worksheet = workbook.Sheets[sheetName];
  if (!worksheet) throw new Error('工作表不存在');
  const rows: any[][] = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: '' });
  if (!rows || rows.length === 0) throw new Error('xlsx 内容为空');

  let startIndex = 0;
  const firstRow = rows[0];
  if (!firstRow) throw new Error('xlsx 内容为空');
  const header = firstRow.map((h) => String(h).trim().toLowerCase());
  const hasHeader = header.includes('a_filename') && header.includes('b_filename');
  if (hasHeader) startIndex = 1;
  const aCol = hasHeader ? header.indexOf('a_filename') : 0;
  const bCol = hasHeader ? header.indexOf('b_filename') : 1;

  let processed = 0;
  let skipped = 0;
  const details: Array<{ a: string; b: string; out: string; ok: boolean; err?: string }> = [];

  for (let i = startIndex; i < rows.length; i += 1) {
    if (typeof params.limit === 'number' && processed >= params.limit) {
      break;
    }
    const row = rows[i];
    if (!row) continue;
    const aName = String(row[aCol] || '').trim();
    const bName = String(row[bCol] || '').trim();
    if (!aName || !bName) {
      skipped += 1;
      details.push({ a: aName, b: bName, out: '', ok: false, err: '缺少文件名' });
      continue;
    }
    const aPath = path.join(aDir, aName);
    const bPath = path.join(bDir, bName);

    if (!fs.existsSync(aPath) || !isImageFile(aPath)) {
      skipped += 1;
      details.push({ a: aName, b: bName, out: '', ok: false, err: 'A 文件无效' });
      continue;
    }
    if (!fs.existsSync(bPath) || !isImageFile(bPath)) {
      skipped += 1;
      details.push({ a: aName, b: bName, out: '', ok: false, err: 'B 文件无效' });
      continue;
    }

    const outputName = path.basename(aName);
    const outputPath = path.join(outDir, outputName);
    try {
      await compositeRegion(aPath, bPath, region, outputPath);
      processed += 1;
      details.push({ a: aName, b: bName, out: outputName, ok: true });
    } catch (err: any) {
      skipped += 1;
      details.push({ a: aName, b: bName, out: outputName, ok: false, err: err?.message || String(err) });
    }
  }

  return { processed, skipped, details };
}

