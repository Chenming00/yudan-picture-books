#!/usr/bin/env node
// 鱼蛋绘本馆通用排版与压缩脚本
// 用法：node .agents/skills/yudan-picture-book/scripts/render-book.mjs <book.json> [--dry-run]
// 环境变量：CHROME_PATH（默认 macOS Google Chrome）、PYTHON（默认 python3，需安装 Pillow）
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const specArg = args.find(a => !a.startsWith('--'));
if (!specArg) {
  console.error('用法: node render-book.mjs <book.json> [--dry-run]');
  process.exit(1);
}

const specPath = resolve(specArg);
const spec = JSON.parse(readFileSync(specPath, 'utf8'));
if (!spec.id || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(spec.id)) {
  throw new Error('book.json 缺少有效的小写英文连字符 id');
}
if (!Array.isArray(spec.pages) || !spec.pages.length) {
  throw new Error('book.json 的 pages 必须是非空数组');
}

const ROOT = process.cwd();
const OUT = resolve(ROOT, spec.outputDir || `output/books/${spec.id}`);
const ART = resolve(OUT, 'art');
const BUILD = resolve(ROOT, `.build/${spec.id}/render`);
const CHROME = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const PYTHON = process.env.PYTHON || 'python3';
const FONT = spec.font || "'Songti SC', 'STSong', 'Songti TC', serif";
const BRAND = spec.brand || '鱼蛋绘本馆';

const colors = {
  ink: '#1D2C44',
  accent: '#DE6048',
  band: '#FDF2E5',
  night: '#071B30',
  ivory: '#FFF4DD',
  ...spec.colors,
};

const resolveColor = (value, fallback) => {
  if (!value) return fallback;
  return colors[value] || value;
};
const esc = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const artHref = name => {
  const full = resolve(ART, name);
  if (!existsSync(full)) throw new Error(`找不到插画文件: ${full}`);
  return pathToFileURL(full).href;
};

function textEl(value, { x = 500, y = 902, size = 76, fill = colors.ink, weight = 700, spacing = 2 } = {}) {
  return `<text x="${x}" y="${y}" text-anchor="middle" font-family="${FONT}" font-size="${size}" font-weight="${weight}" letter-spacing="${spacing}" fill="${fill}">${value}</text>`;
}

const hasPaperBand = spec.paperBand && existsSync(resolve(ART, spec.paperBand));
const paperBandHref = hasPaperBand ? pathToFileURL(resolve(ART, spec.paperBand)).href : null;

const svgs = spec.pages.map((page, index) => {
  const num = index + 1;
  const href = artHref(page.art);
  const alt = esc(page.alt || page.text || `${spec.title} 第 ${num} 页`);

  if (page.layout === 'cover') {
    const titleSize = page.titleSize ?? 112;
    const titleY = page.titleY ?? 196;
    const brandY = page.brandY ?? 61;
    const titleHtml = page.titleAccent
      ? `${esc(page.titlePrefix ?? '')}<tspan fill="${resolveColor(page.accentFill, colors.accent)}">${esc(page.titleAccent)}</tspan>`
      : esc(page.title || spec.title);
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000" role="img" aria-label="${alt}">
  <image href="${href}" x="0" y="0" width="1000" height="1000" preserveAspectRatio="xMidYMid slice"/>
  ${textEl(esc(BRAND), { y: brandY, size: 25, fill: colors.accent, weight: 700, spacing: 6 })}
  <text x="500" y="${titleY}" text-anchor="middle" font-family="${FONT}" font-size="${titleSize}" font-weight="900" letter-spacing="2" fill="${resolveColor(page.fill, colors.ink)}">${titleHtml}</text>
</svg>`;
  }

  if (page.layout === 'night' || page.layout === 'dark') {
    const bg = resolveColor(page.bg, colors.night);
    const fill = resolveColor(page.fill, colors.ivory);
    const fade = `night-fade-${num}`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000" role="img" aria-label="${alt}">
  <rect width="1000" height="1000" fill="${bg}"/>
  <image href="${href}" x="0" y="0" width="1000" height="760" preserveAspectRatio="xMidYMid slice"/>
  <defs>
    <linearGradient id="${fade}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${bg}" stop-opacity="0"/>
      <stop offset="0.32" stop-color="${bg}" stop-opacity="0.3"/>
      <stop offset="0.66" stop-color="${bg}" stop-opacity="0.84"/>
      <stop offset="0.9" stop-color="${bg}" stop-opacity="1"/>
      <stop offset="1" stop-color="${bg}" stop-opacity="1"/>
    </linearGradient>
  </defs>
  <rect x="0" y="644" width="1000" height="116" fill="url(#${fade})"/>
  ${textEl(esc(page.text || ''), { y: page.y ?? 908, size: page.size ?? 82, fill, weight: page.weight ?? 700 })}
</svg>`;
  }

  if (page.layout === 'poem') {
    const isDark = Boolean(page.dark);
    const bg = resolveColor(page.bg, isDark ? colors.night : colors.band);
    const titleFill = resolveColor(page.titleFill, isDark ? colors.ivory : colors.accent);
    const poetFill = resolveColor(page.poetFill, isDark ? '#A9BED8' : '#7B6F63');
    const bodyFill = resolveColor(page.fill, isDark ? colors.ivory : colors.ink);
    const lines = Array.isArray(page.lines) ? page.lines : [];
    const imgHeight = page.imageHeight ?? 680;
    const fadeStart = imgHeight - 96;
    const fade = `poem-fade-${num}`;
    const lineSize = page.size ?? (lines.some(l => l.length > 14) ? 39 : 46);
    const lineGap = page.lineGap ?? (lines.length >= 3 ? 58 : 70);
    const titleY = page.titleY ?? (lines.length >= 3 ? 734 : 748);
    const firstLineY = page.firstLineY ?? (lines.length >= 3 ? 802 : 828);
    const bandEl = !isDark && paperBandHref
      ? `<image href="${paperBandHref}" x="0" y="${imgHeight}" width="1000" height="${1000 - imgHeight}" preserveAspectRatio="xMidYMid slice"/>`
      : `<rect x="0" y="${imgHeight}" width="1000" height="${1000 - imgHeight}" fill="${bg}"/>`;
    const headerHtml = page.poet
      ? `<tspan fill="${titleFill}" font-weight="800">${esc(page.poemTitle || '')}</tspan><tspan fill="${poetFill}" font-size="25" font-weight="500" dx="14">${esc(page.poet)}</tspan>`
      : `<tspan fill="${titleFill}" font-weight="800">${esc(page.poemTitle || '')}</tspan>`;
    const linesSvg = lines.map((line, i) =>
      textEl(esc(line), {
        y: firstLineY + i * lineGap,
        size: lineSize,
        fill: bodyFill,
        weight: page.weight ?? 700,
        spacing: page.spacing ?? 3,
      })
    ).join('\n  ');
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000" role="img" aria-label="${alt}">
  <rect width="1000" height="1000" fill="${bg}"/>
  <image href="${href}" x="0" y="0" width="1000" height="${imgHeight}" preserveAspectRatio="xMidYMid slice"/>
  <defs>
    <linearGradient id="${fade}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${bg}" stop-opacity="0"/>
      <stop offset="0.34" stop-color="${bg}" stop-opacity="0.32"/>
      <stop offset="0.68" stop-color="${bg}" stop-opacity="0.86"/>
      <stop offset="0.9" stop-color="${bg}" stop-opacity="1"/>
      <stop offset="1" stop-color="${bg}" stop-opacity="1"/>
    </linearGradient>
  </defs>
  <rect x="0" y="${fadeStart}" width="1000" height="96" fill="url(#${fade})"/>
  ${bandEl}
  <text x="500" y="${titleY}" text-anchor="middle" font-family="${FONT}" font-size="34" letter-spacing="3">${headerHtml}</text>
  ${linesSvg}
</svg>`;
  }

  if (page.layout === 'back') {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000" role="img" aria-label="${alt}">
  <image href="${href}" x="0" y="0" width="1000" height="1000" preserveAspectRatio="xMidYMid slice"/>
  ${textEl(esc(BRAND), { y: page.brandY ?? 904, size: 31, fill: colors.accent, weight: 700, spacing: 7 })}
</svg>`;
  }

  // standard layout
  const bg = resolveColor(page.bg, colors.band);
  const fill = resolveColor(page.fill, colors.ink);
  const fade = `cream-fade-${num}`;
  const bandEl = paperBandHref
    ? `<image href="${paperBandHref}" x="0" y="760" width="1000" height="240" preserveAspectRatio="xMidYMid slice"/>`
    : `<rect x="0" y="760" width="1000" height="240" fill="${bg}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000" role="img" aria-label="${alt}">
  <rect width="1000" height="1000" fill="${bg}"/>
  <image href="${href}" x="0" y="0" width="1000" height="760" preserveAspectRatio="xMidYMid slice"/>
  <defs>
    <linearGradient id="${fade}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${bg}" stop-opacity="0"/>
      <stop offset="0.32" stop-color="${bg}" stop-opacity="0.28"/>
      <stop offset="0.64" stop-color="${bg}" stop-opacity="0.82"/>
      <stop offset="0.88" stop-color="${bg}" stop-opacity="1"/>
      <stop offset="1" stop-color="${bg}" stop-opacity="1"/>
    </linearGradient>
  </defs>
  <rect x="0" y="668" width="1000" height="92" fill="url(#${fade})"/>
  ${bandEl}
  ${textEl(esc(page.text || ''), { y: page.y ?? 902, size: page.size ?? 76, fill, weight: page.weight ?? 700 })}
</svg>`;
});

const bannerPath = spec.banner && existsSync(resolve(ART, spec.banner)) ? resolve(ART, spec.banner) : null;

if (dryRun) {
  console.log(`Dry run OK: ${spec.id} (${svgs.length} pages, banner=${Boolean(bannerPath)}, out=${OUT})`);
  process.exit(0);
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

svgs.forEach((svg, i) => {
  const html = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title>第 ${i + 1} 页</title><style>html,body{margin:0;padding:0;width:1408px;height:1408px;overflow:hidden;background:#fff}svg{display:block;width:1408px;height:1408px}</style></head><body>${svg}</body></html>`;
  const filePath = resolve(BUILD, `page-${i + 1}.html`);
  writeFileSync(filePath, html);
  execFileSync(CHROME, [
    ...chromeBase, '--window-size=1408,1500',
    `--screenshot=${resolve(BUILD, `page-${i + 1}.png`)}`, `file://${filePath}`,
  ], { stdio: 'ignore' });
});

const py = `
from pathlib import Path
from PIL import Image

build = Path(${JSON.stringify(BUILD)})
out = Path(${JSON.stringify(OUT)})
banner_src = ${JSON.stringify(bannerPath)}
count = ${svgs.length}

pdf_pages = []
page_sizes = []
for i in range(1, count + 1):
    im = Image.open(build / f'page-{i}.png').convert('RGB')
    if im.size != (1408, 1408):
        im = im.crop((0, 0, 1408, 1408))
    page_im = im.resize((1024, 1024), Image.Resampling.LANCZOS)
    page_out = out / 'pages' / f'{i}.webp'
    page_im.save(page_out, 'WEBP', quality=78 if i == 1 else 76, method=6)
    page_sizes.append(round(page_out.stat().st_size / 1024, 1))
    if i == 1:
        cover_im = im.resize((800, 800), Image.Resampling.LANCZOS)
        cover_im.save(out / 'cover.webp', 'WEBP', quality=78, method=6)
    pdf_pages.append(im.resize((1200, 1200), Image.Resampling.LANCZOS))

if banner_src:
    banner = Image.open(banner_src).convert('RGB').resize((1440, 480), Image.Resampling.LANCZOS)
    banner.save(out / 'banner.webp', 'WEBP', quality=78, method=6)

dpi = 1200 / (200 / 25.4)
pdf_pages[0].save(
    out / 'story.pdf',
    'PDF',
    save_all=True,
    append_images=pdf_pages[1:],
    resolution=dpi,
    quality=80,
    title=${JSON.stringify(spec.title || spec.id)},
    author=${JSON.stringify(spec.author || BRAND)},
    subject=${JSON.stringify(spec.subject || '')},
)

print(f"cover.webp : {(out / 'cover.webp').stat().st_size / 1024:.1f} KB")
if banner_src:
    print(f"banner.webp: {(out / 'banner.webp').stat().st_size / 1024:.1f} KB")
print(f"pages (x{count}): {sum(page_sizes):.1f} KB {page_sizes}")
print(f"story.pdf  : {(out / 'story.pdf').stat().st_size / 1024:.1f} KB")
`;
execFileSync(PYTHON, ['-c', py], { stdio: 'inherit' });
console.log(`Built ${svgs.length} pages → ${OUT}`);
