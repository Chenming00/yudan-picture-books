# 鱼蛋绘本馆

家长可以在首页切换推荐绘本，按月龄或主题筛选书架，也可以切换到列表查看简介、页数和印刷尺寸。收藏和书架布局保存在当前浏览器中。

按 `/` 搜索书名、主题或年龄（例如「48 个月」或「4 岁」），按 `Esc` 关闭搜索。点击内页预览中的任意一页即可从该页开始阅读。阅读时支持左右滑动、方向键翻页、拖动进度条跳页和下载 PDF。

- [访问绘本馆](https://books.ykn.cm)
- 网站运行在 Cloudflare Workers。绘本 PDF 与封面保存在私有 Cloudflare R2 桶中，由 Worker 公开提供书架上已登记的文件。
- GitHub 保存网站源码和书架目录。PDF 和封面直接上传到 R2。

## 本地预览

使用 Node.js 22 或更新版本。将绘本素材按 R2 中的路径放在 `output/` 下，例如 `output/books/book-slug/story.pdf`。运行 `npm run dev` 后，打开 [本地预览](http://127.0.0.1:4173)。修改代码后重启预览服务。若素材保存在其他目录，可使用 `BOOKS_DIR=/path/to/books npm run dev` 指定根目录。

## 收录一本绘本

1. 在 Cloudflare 控制台的 R2 桶 `yudan-picture-books` 上传 PDF 和可选封面。对象路径示例为 `books/book-slug/story.pdf` 和 `books/book-slug/cover.webp`。
2. 在 `catalog.json` 的 `books` 数组加入一条记录并运行 `npm run build` 检查目录。每本书使用唯一的小写英文 `id`，可包含数字和连字符。第一条记录会展示在首页推荐区。
3. 提交目录改动并重新部署网站。

如需网页逐页阅读，将 PDF 从封面到封底依次导出为 WebP。在 PDF 所在目录下的 `pages/` 依次上传为 `1.webp`、`2.webp` 等，并在该绘本的 `pageDescriptions` 中按相同顺序填写每页说明。没有逐页图片的绘本会在浏览器打开原 PDF。

以下是元数据模板。

```json
{
  "id": "book-slug",
  "title": "填写绘本标题",
  "description": "填写绘本简介",
  "category": "填写主题",
  "ageMonths": 5,
  "printSize": "20 × 20 厘米",
  "published": "2026-12-27",
  "pdfKey": "books/book-slug/story.pdf",
  "coverKey": "books/book-slug/cover.webp"
}
```

除 `id`、`title`、`pdfKey` 外，其余字段均可按需填写。`ageMonths` 是适读月龄的整数值。可用 `readingTip` 提供一句共读提示，用 `titleAccent` 指定书名末尾要标红的文字。

绘本详情默认使用封面。如果配有横版插画，将图片上传到同一本书的 R2 目录并填写 `bannerKey`。建议用 3:1 的 WebP 图片，左半幅浅色留白，主体放在右半幅，手机会优先展示右侧画面。

## 部署到 Cloudflare

在 Cloudflare 中创建对应的私有 R2 桶，并为 Workers 启用 `workers.dev` 子域名。用具有账户 **Workers Scripts: Edit** 权限的 Cloudflare API 令牌运行以下命令。将令牌存放在环境变量或部署平台的密钥设置中。

```sh
CLOUDFLARE_ACCOUNT_ID=你的账户ID npm run deploy
```

`CLOUDFLARE_API_TOKEN` 由命令读取。默认 Worker 名和 R2 桶名都是 `yudan-picture-books`，可用 `WORKER_NAME` 和 `R2_BUCKET` 覆盖。脚本使用 [Cloudflare Workers API](https://developers.cloudflare.com/api/resources/workers/subresources/scripts/methods/update/) 更新 Worker，并启用公开的 `workers.dev` 地址。只运行 `npm run build` 时会在 `dist/worker.mjs` 生成部署文件。

## 用 AI Agent 生成绘本

仓库内置了绘本制作与发布 Skill：[`.agents/skills/yudan-picture-book/SKILL.md`](.agents/skills/yudan-picture-book/SKILL.md)，支持从故事分镜、插画构图、SVG 排版、轻量 WebP/PDF 压缩到 `catalog.json` 登记与 Cloudflare 发布的完整流程，也可通过 `npx skills add Chenming00/yudan-picture-books` 安装到其他 Agent 环境。

## 许可

网站源码使用 MIT 许可证。绘本的使用许可由对应作品的说明决定。
