#!/usr/bin/env node
// 《小鲸鱼，噗！》绘本排版脚本：AI 手绘插画 + 宋体短句，成品 20 × 20 厘米、12 页。
// 运行：PYTHON=/path/to/python3 node scripts/books/little-whale.mjs
// PYTHON 指向的 Python 需安装 Pillow 与 pypdf；Chrome 路径可用 CHROME_PATH 覆盖。
// 插画源文件位于 output/books/little-whale-and-the-splash/art/。
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const BUILD = resolve(ROOT, '.build/whale-ai/render');
const OUT = resolve(ROOT, 'output/books/little-whale-and-the-splash');
const ART = resolve(OUT, 'art');
const CHROME = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const PYTHON = process.env.PYTHON || 'python3';
const FONT = "'Songti SC', 'STSong', 'Songti TC', serif";

const INK = '#1D2C44';
const CORAL = '#DE6048';
const BAND = '#FDF2E5';
const NIGHT = '#071B30';
const IVORY = '#FFF4DD';

const file = name => pathToFileURL(resolve(ART, name)).href;
const esc = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

function text(value, { x = 500, y = 902, size = 76, fill = INK, weight = 700, spacing = 2 } = {}) {
  return `<text x="${x}" y="${y}" text-anchor="middle" font-family="${FONT}" font-size="${size}" font-weight="${weight}" letter-spacing="${spacing}" fill="${fill}">${value}</text>`;
}

function standardPage(number, value, { size = 76, fill = INK, weight = 700, y = 902 } = {}) {
  const art = file(`${String(number).padStart(2, '0')}-${[
    '', '', 'swim', 'breath', 'puff', 'high', 'drops', 'peek', 'turtle', 'laugh', 'again',
  ][number]}.jpg`);
  const fade = `cream-fade-${number}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000" role="img" aria-label="${esc(value)}">
    <rect width="1000" height="1000" fill="${BAND}"/>
    <image href="${art}" x="0" y="0" width="1000" height="760" preserveAspectRatio="xMidYMid slice"/>
    <defs>
      <linearGradient id="${fade}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="${BAND}" stop-opacity="0"/>
        <stop offset="0.32" stop-color="${BAND}" stop-opacity="0.28"/>
        <stop offset="0.64" stop-color="${BAND}" stop-opacity="0.82"/>
        <stop offset="0.88" stop-color="${BAND}" stop-opacity="1"/>
        <stop offset="1" stop-color="${BAND}" stop-opacity="1"/>
      </linearGradient>
    </defs>
    <rect x="0" y="668" width="1000" height="92" fill="url(#${fade})"/>
    <image href="${file('paper-band.jpg')}" x="0" y="760" width="1000" height="240" preserveAspectRatio="xMidYMid slice"/>
    ${text(esc(value), { size, fill, weight, y })}
  </svg>`;
}

const svgs = [];

// 01 · 封面
svgs.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000" role="img" aria-label="小鲸鱼，噗！封面">
  <image href="${file('01-cover.jpg')}" x="0" y="0" width="1000" height="1000" preserveAspectRatio="xMidYMid slice"/>
  ${text('鱼蛋绘本馆', { y: 61, size: 25, fill: CORAL, weight: 700, spacing: 6 })}
  <text x="500" y="196" text-anchor="middle" font-family="${FONT}" font-size="115" font-weight="900" letter-spacing="2" fill="${INK}">小鲸鱼，<tspan fill="${CORAL}">噗！</tspan></text>
</svg>`);

// 02–10 · 内页
svgs.push(standardPage(2, '小鲸鱼，游呀游。', { size: 78 }));
svgs.push(standardPage(3, '吸一口气——', { size: 82 }));
svgs.push(standardPage(4, '噗——！', { size: 112, fill: CORAL, weight: 900, y: 903 }));
svgs.push(standardPage(5, '水花，飞得高。', { size: 78 }));
svgs.push(standardPage(6, '滴答，滴答，落下来。', { size: 65 }));
svgs.push(standardPage(7, '咦，谁在下面？', { size: 78 }));
svgs.push(standardPage(8, '原来是小海龟！', { size: 81 }));
svgs.push(standardPage(9, '小海龟，笑哈哈。', { size: 78 }));
svgs.push(standardPage(10, '再来一次，好不好？', { size: 68 }));

// 11 · 晚安（夜色整页）
svgs.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000" role="img" aria-label="小鲸鱼，晚安。">
  <rect width="1000" height="1000" fill="${NIGHT}"/>
  <image href="${file('11-goodnight.jpg')}" x="0" y="0" width="1000" height="760" preserveAspectRatio="xMidYMid slice"/>
  <defs>
    <linearGradient id="night-fade" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${NIGHT}" stop-opacity="0"/>
      <stop offset="0.32" stop-color="${NIGHT}" stop-opacity="0.3"/>
      <stop offset="0.66" stop-color="${NIGHT}" stop-opacity="0.84"/>
      <stop offset="0.9" stop-color="${NIGHT}" stop-opacity="1"/>
      <stop offset="1" stop-color="${NIGHT}" stop-opacity="1"/>
    </linearGradient>
  </defs>
  <rect x="0" y="644" width="1000" height="116" fill="url(#night-fade)"/>
  ${text('小鲸鱼，晚安。', { y: 908, size: 82, fill: IVORY })}
</svg>`);

// 12 · 封底
svgs.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000" role="img" aria-label="小鲸鱼，噗！封底">
  <image href="${file('12-back.jpg')}" x="0" y="0" width="1000" height="1000" preserveAspectRatio="xMidYMid slice"/>
  ${text('鱼蛋绘本馆', { y: 904, size: 31, fill: CORAL, weight: 700, spacing: 7 })}
</svg>`);

function htmlDocument(bodies, { print = false } = {}) {
  if (print) {
    return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title>小鲸鱼，噗！</title><style>
      @page { size: 200mm 200mm; margin: 0; }
      html, body { margin: 0; padding: 0; background: #fff; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      .page { width: 200mm; height: 200mm; overflow: hidden; break-after: page; page-break-after: always; }
      .page:last-child { break-after: auto; page-break-after: auto; }
      .page svg { display: block; width: 200mm; height: 200mm; }
    </style></head><body>${bodies.map(svg => `<section class="page">${svg}</section>`).join('')}</body></html>`;
  }
  return bodies.map((svg, i) => `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title>第 ${i + 1} 页</title><style>html,body{margin:0;padding:0;width:100%;height:100%;overflow:hidden;background:#fff}svg{display:block;width:100vw;height:100vh}</style></head><body>${svg}</body></html>`);
}

mkdirSync(BUILD, { recursive: true });
mkdirSync(resolve(OUT, 'pages'), { recursive: true });

const chromeBase = [
  '--headless=new', '--disable-gpu', '--no-sandbox', '--hide-scrollbars', '--no-first-run',
  '--disable-crash-reporter', '--disable-breakpad', '--disable-dev-shm-usage',
  '--no-default-browser-check', '--disable-extensions', '--disable-background-networking',
  '--allow-file-access-from-files', '--force-device-scale-factor=1',
  `--user-data-dir=${resolve(BUILD, 'chrome-profile')}`,
];

// 12 张 1408 × 1408 的逐页图
htmlDocument(svgs).forEach((html, i) => {
  const filePath = resolve(BUILD, `page-${i + 1}.html`);
  writeFileSync(filePath, html);
  execFileSync(CHROME, [
    ...chromeBase, '--window-size=1408,1408',
    `--screenshot=${resolve(BUILD, `page-${i + 1}.png`)}`, `file://${filePath}`,
  ], { stdio: 'ignore' });
});

// 12 页打印 PDF（Chrome 输出后由 pypdf 校准为精确的 200 × 200 毫米）
const printFile = resolve(BUILD, 'little-whale-print.html');
writeFileSync(printFile, htmlDocument(svgs, { print: true }));
execFileSync(CHROME, [
  ...chromeBase, '--no-pdf-header-footer', `--print-to-pdf=${resolve(OUT, 'story.pdf')}`, `file://${printFile}`,
], { stdio: 'ignore' });

// 逐页 WebP、封面、横图，以及精确尺寸的打印 PDF
const py = `
from pathlib import Path
from PIL import Image
import numpy as np
build = Path(${JSON.stringify(BUILD)})
out = Path(${JSON.stringify(OUT)})
for i in range(1, 13):
    im = Image.open(build / f'page-{i}.png').convert('RGB')
    if im.size != (1408, 1408):
        im = im.resize((1408, 1408), Image.Resampling.LANCZOS)
    im.save(out / 'pages' / f'{i}.webp', 'WEBP', quality=90 if i == 1 else 87, method=6)
    if i == 1:
        im.save(out / 'cover.webp', 'WEBP', quality=92, method=6)
banner = Image.open(out / 'art' / 'banner.jpg').convert('RGB')
if banner.size != (2172, 724):
    banner = banner.resize((2172, 724), Image.Resampling.LANCZOS)
banner.save(out / 'banner.webp', 'WEBP', quality=92, method=6)

from pypdf import PdfReader, PdfWriter
pdf = out / 'story.pdf'
reader = PdfReader(pdf)
writer = PdfWriter()
side = 200 / 25.4 * 72
for page in reader.pages:
    page.scale_to(side, side)
    writer.add_page(page)
writer.add_metadata({
    '/Title': '小鲸鱼，噗！',
    '/Author': '鱼蛋绘本馆',
    '/Subject': '5 月龄低月龄共读绘本，20 × 20 厘米，12 页',
    '/Creator': '鱼蛋绘本馆 · AI 手绘插画排版脚本',
})
with pdf.open('wb') as handle:
    writer.write(handle)
`;
execFileSync(PYTHON, ['-c', py], { stdio: 'inherit' });

console.log(`Built ${svgs.length} illustrated pages → ${OUT}`);
