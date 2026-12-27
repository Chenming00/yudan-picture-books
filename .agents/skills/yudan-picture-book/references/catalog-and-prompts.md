# 目录元数据与创作参考

## 1. `catalog.json` 条目规范

`catalog.json` 由 `scripts/build.mjs` 严格校验：

```json
{
  "id": "little-whale-and-the-splash",
  "title": "小鲸鱼，噗！",
  "description": "小鲸鱼吸足一口气，噗——水花飞起来啦！",
  "titleAccent": "噗！",
  "readingTip": "读到「噗——」时，轻轻向宝宝的手心吹一口气；读「滴答，滴答」时，用手指在宝宝眼前慢慢点两下。",
  "category": "低月龄共读",
  "ageMonths": 5,
  "printSize": "20 × 20 厘米",
  "published": "2026-12-27",
  "pdfKey": "books/little-whale-and-the-splash/story.pdf",
  "coverKey": "books/little-whale-and-the-splash/cover.webp",
  "bannerKey": "books/little-whale-and-the-splash/banner.webp",
  "pageDescriptions": [
    "封面。小鲸鱼在喷水，标题《小鲸鱼，噗！》。",
    "小鲸鱼，游呀游。"
  ]
}
```

校验规则：
- `id`：必填，唯一，仅允许小写字母、数字和连字符（`/^[a-z0-9]+(?:-[a-z0-9]+)*$/`）。
- `title`：必填，非空字符串。
- `pdfKey`：必填，R2 对象路径，必须以 `.pdf` 结尾。
- `coverKey` / `bannerKey`：可选，支持 `.webp` / `.png` / `.jpg` / `.jpeg` / `.avif`（推荐 `.webp`）。
- `ageMonths`：可选，非负整数。
- `pageDescriptions`：可选，非空字符串数组；存在时启用网页逐页阅读器，顺序与 `pages/1.webp`..`N.webp` 一一对应。
- 排序规则：`books` 数组第 1 条展示在首页推荐横幅区。

## 2. 不同月龄的 12 页故事节奏建议

### 0–6 月龄（低月龄共读）
- **字数**：每页 3–10 个汉字，朗朗上口，多叠词与拟声词（噗、咕噜、滴答、哗啦）。
- **结构**：
  - 第 1 页：封面（主角 + 核心动作）
  - 第 2–3 页：出场与铺垫动作
  - 第 4–6 页：核心拟声词爆发 + 视觉变化
  - 第 7–9 页：小悬念（躲猫猫/发现新朋友）+ 开心互动
  - 第 10 页：高潮呼应或邀请互动（「再来一次，好不好？」「你也试一试！」）
  - 第 11 页：温暖收尾（按主题自然收束，如抱一抱、挥手拜拜、开饭啦、晒太阳、玩累了休息或晚安等，不限于睡前场景）
  - 第 12 页：封底（主角小元素 + 鱼蛋绘本馆落款）
- **配色**：温暖奶油底 + 高对比但不刺眼的主色与珊瑚红点缀，视觉焦点清晰。

### 6–18 月龄（认知与动作模仿）
- **字数**：每页 6–16 个汉字，可加入简单问答（「谁藏在后面？」）和日常动作模仿（拍拍手、抱一抱、摇一摇）。
- **结构**：3 组重复递进小循环 + 温暖收尾（拥抱、挥手、欢呼或休息，视主题而定）。

## 3. 插画提示词一致性清单

生成 12 张插画 + 1 张横图时，在每条 prompt 中固定以下锚点：
1. **画风锚点**：例如 `warm hand-painted gouache and colored pencil children's picture book illustration, soft cream watercolor paper texture, gentle rounded shapes, no text, no watermark`。
2. **主角锚点**：固定外观细节（颜色、圆脸颊、眼睛大小、体型比例、标志性配饰），避免跨页变形。
3. **构图留白**：
   - 封面留出顶部 25% 干净浅色背景给书名；
   - 内页主体居中偏上，底部避免关键细节（下方 24% 为文字带）；
   - 横图 `banner.jpg` 明确要求 `3:1 panoramic composition, soft clean light cream whitespace on the left half for typography, main character placed on the right half`。
4. **禁止画面内生成文字**：所有中文标题与正文均由 `render-book.mjs` 通过 SVG + 宋体精确排版，避免 AI 乱码字。
