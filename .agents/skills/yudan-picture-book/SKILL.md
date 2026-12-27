---
name: yudan-picture-book
description: >-
  End-to-end workflow for creating, illustrating, typesetting, compressing, and
  publishing Chinese children's picture books for 鱼蛋绘本馆 (yudan-picture-books).
  Use when the user asks to create a new picture book, write a baby/toddler
  storybook, design book pages and illustrations, render a 20×20 cm print PDF
  and WebP reader assets, or publish a new book to catalog.json, GitHub, and
  Cloudflare R2/Workers.
---

# 鱼蛋绘本生成与发布 Skill

本 Skill 封装了「鱼蛋绘本馆」从故事策划、插画生成、排版渲染、体积压缩到本地预览和上线的完整流程。

## 适用产出

每本绘本默认输出 20 × 20 厘米方形 12 页绘本，目录结构如下（以 `<id>` 为唯一小写英文连字符标识）：

```text
output/books/<id>/
├── art/                 # 原始插画（01-cover.jpg .. 12-back.jpg、banner.jpg、可选 paper-band.jpg）
├── pages/
│   └── 1.webp .. 12.webp # 1024×1024 逐页阅读图（单页 ~40–95 KB）
├── cover.webp           # 800×800 书架封面（~50–70 KB）
├── banner.webp          # 1440×480 详情页横图（3:1，左留白右主体，~30–60 KB）
└── story.pdf            # 200×200 mm 打印版 PDF（~1.5–2.5 MB）
```

## 工作流程

### 1. 确定主题与分镜脚本

先与用户确认（若未指定则按低月龄默认方案推进）：
- 适读月龄（如 `5` 月龄低月龄共读，或 1–2 岁认知绘本）
- 主角与核心互动动作（拟声词、躲猫猫、推拉滚、认识颜色/动物/日常场景等，按主题决定氛围，不限于睡前晚安类）
- 书名、`titleAccent`（书名末尾标红的高亮词）、`readingTip`（给家长的亲子共读动作提示）

按 [references/catalog-and-prompts.md](./references/catalog-and-prompts.md) 中的分镜规范编写 12 页文案与 `pageDescriptions`，并新建一本规格文件（参考 [examples/little-whale.book.json](./examples/little-whale.book.json)），保存到 `scripts/books/<id>.book.json`。

### 2. 生成全套插画

将插画保存到 `output/books/<id>/art/`：
- **一致性铁律**：先生成封面 `01-cover.jpg` 锁定画风、笔触、色调与主角特征，后续 11 页和横图均以封面为视觉基准。
- **画面构图**：
  - `01-cover.jpg`（1:1）：顶部留出约 24% 浅色天空/留白放标题，主体居中偏下。
  - `02`–`11` 内页（1:1 或 4:3）：构图集中在画面中上部（渲染时显示在上方 76% 区域，底部通过渐变衔接文字带）。如遇深色场景（如夜晚、深海、星空、洞穴等），可选用 `dark`（或 `night`）版式，底部渐变融入深色文字区配浅色字。
  - `12-back.jpg`（1:1）：简洁收尾元素，底部留出放置「鱼蛋绘本馆」落款的空间。
  - `banner.jpg`（3:1）：**左半幅浅色留白，主体放在右半幅**，适配手机与桌面详情页。
  - 可选 `paper-band.jpg`：暖米色水彩纸纹底图，用于标准页底部 24% 文字区。

### 3. 排版渲染与体积优化

使用本 Skill 内置的通用渲染脚本 [scripts/render-book.mjs](./scripts/render-book.mjs)：

```bash
node .agents/skills/yudan-picture-book/scripts/render-book.mjs scripts/books/<id>.book.json
```

脚本会自动完成：
1. 生成每页 SVG + HTML 并调用本机 headless Chrome 渲染 `1408×1408` 无损 PNG。
2. 调用 Python Pillow 输出优化后的轻量资源：
   - `cover.webp`：`800×800`，WebP quality 78
   - `banner.webp`：`1440×480`，WebP quality 78
   - `pages/1..N.webp`：`1024×1024`，WebP quality 76–78
   - `story.pdf`：`1200×1200` @ 152.4 DPI（精确 `200×200 mm`），JPEG quality 80
3. 打印每项文件体积。若单页超过 120 KB 或 PDF 超过 3 MB，可适当调低 `quality` 参数重试。

> 依赖要求：Node.js >= 22、Google Chrome（可用 `CHROME_PATH` 覆盖）、Python 3 + Pillow（可用 `PYTHON` 覆盖）。

### 4. 视觉抽检与本地预览

1. 用图片查看工具抽检 `cover.webp`、`banner.webp` 以及至少 2–3 张内页（含标题字号最大页与文字最长页），确认：
   - 无文字截断、重叠或贴边
   - 渐变过渡自然，文字与背景对比度清晰
   - 主角形象与画风前后一致
2. 将新书条目加入仓库根目录 `catalog.json` 的 `books` 数组（第一条会展示在首页推荐区，字段规范见 [references/catalog-and-prompts.md](./references/catalog-and-prompts.md)）。
3. 运行构建校验并本地预览：
   ```bash
   npm run build
   npm run dev
   ```

### 5. 发布到 GitHub 与 Cloudflare

用户确认后执行发布：
1. **GitHub**：提交 `catalog.json` 与 `scripts/books/<id>.book.json`（注意不要提交 `output/` 和 `.build/`，已在 `.gitignore` 忽略）。
2. **Cloudflare R2**：将 `output/books/<id>/` 下的 `story.pdf`、`cover.webp`、`banner.webp` 和 `pages/*.webp` 上传到 R2 桶 `yudan-picture-books` 对应的 `books/<id>/` 路径（不上传 `art/` 原图）。
3. **Cloudflare Workers**：运行 `npm run build` 并部署 `dist/worker.mjs` 到 `yudan-picture-books` Worker。
4. **线上验收**：检查 `https://books.ykn.cm/catalog.json`、封面、横图、第 1 页和 PDF 的 HTTP 状态与体积。
