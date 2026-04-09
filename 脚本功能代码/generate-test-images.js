#!/usr/bin/env node
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const originalDir = path.join(__dirname, 'original_images');
const targetDir = path.join(__dirname, 'target_images');

if (!fs.existsSync(originalDir)) {
  fs.mkdirSync(originalDir, { recursive: true });
}
if (!fs.existsSync(targetDir)) {
  fs.mkdirSync(targetDir, { recursive: true });
}

const colors = [
  { r: 255, g: 0, b: 0 },
  { r: 0, g: 255, b: 0 },
  { r: 0, g: 0, b: 255 },
  { r: 255, g: 255, b: 0 },
  { r: 255, g: 0, b: 255 },
  { r: 0, g: 255, b: 255 },
  { r: 128, g: 0, b: 128 },
  { r: 255, g: 165, b: 0 },
  { r: 0, g: 128, b: 0 },
  { r: 0, g: 0, b: 128 },
];

async function generateImage(width, height, color, text, outputPath) {
  const svgImage = `
    <svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
      <rect width="100%" height="100%" fill="rgb(${color.r},${color.g},${color.b})"/>
      <text x="50%" y="50%" font-family="Arial" font-size="48" fill="white" text-anchor="middle" dy=".3em">${text}</text>
    </svg>
  `;

  await sharp(Buffer.from(svgImage)).png().toFile(outputPath);
  console.log(`Generated: ${path.basename(outputPath)}`);
}

async function main() {
  console.log('Generating test images...\n');

  console.log('--- Generating original images (10 images) ---');
  for (let i = 1; i <= 10; i++) {
    const color = colors[(i - 1) % colors.length];
    const width = 200 + i * 20;
    const height = 200 + i * 20;
    const filename = `original_${String(i).padStart(3, '0')}.png`;
    await generateImage(width, height, color, `IMG-${i}`, path.join(originalDir, filename));
  }

  console.log('\n--- Generating target images (some original, some new) ---');

  const fsExtra = require('fs');

  for (let i = 1; i <= 5; i++) {
    const srcPath = path.join(originalDir, `original_${String(i).padStart(3, '0')}.png`);
    const destPath = path.join(targetDir, `unknown_${String(i).padStart(3, '0')}.png`);
    fsExtra.copyFileSync(srcPath, destPath);
    console.log(
      `Copied: unknown_${String(i).padStart(3, '0')}.png (matched with original_${String(i).padStart(3, '0')}.png)`,
    );
  }

  for (let i = 6; i <= 8; i++) {
    const color = colors[(i + 5) % colors.length];
    const filename = `unknown_${String(i).padStart(3, '0')}.png`;
    await generateImage(300, 300, color, `NEW-${i}`, path.join(targetDir, filename));
    console.log(`Generated NEW image: ${filename} (no match)`);
  }

  console.log('\n=== Test data generated ===');
  console.log(`Original images: ${fs.readdirSync(originalDir).length} files`);
  console.log(`Target images: ${fs.readdirSync(targetDir).length} files (5 matched + 3 unmatched)`);
  console.log('\nRun the following command to test:');
  console.log(`node match-images.js match -o "original_images" -t "target_images" -out "output"`);
}

main().catch(console.error);
