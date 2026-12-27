# 鱼蛋绘本馆

收藏鱼蛋用 AI 创作的绘本，按标题或主题查找，并下载 PDF。

- [访问绘本馆](https://books.ykn.cm)
- 网站运行在 Cloudflare Workers。绘本 PDF 与封面保存在私有 Cloudflare R2 桶中，由 Worker 公开提供书架上已登记的文件。
- GitHub 保存网站源码和书架目录。PDF 和封面直接上传到 R2。

## 本地预览

使用 Node.js 22 或更新版本。运行 `npm run dev` 后，打开 [本地预览](http://127.0.0.1:4173)。修改文件后重启预览服务。若要在本地下载绘本，将本地文件按目录中的对象路径摆放，再用 `BOOKS_DIR=/path/to/books npm run dev` 启动。

## 收录一本绘本

1. 在 Cloudflare 控制台的 R2 桶 `yudan-picture-books` 上传 PDF 和可选封面。对象路径示例为 `books/book-slug/story.pdf` 和 `books/book-slug/cover.webp`。
2. 在 `catalog.json` 的 `books` 数组加入一条记录并运行 `npm run build` 检查目录。每本书使用唯一的小写英文 `id`，可包含数字和连字符。可选字段包括 `description`、`category`、`published` 和 `coverKey`。
3. 提交目录改动并重新部署网站。

如需网页逐页阅读，将 PDF 从封面到封底依次导出为 WebP。在 PDF 所在目录下的 `pages/` 依次上传为 `1.webp`、`2.webp` 等，并在该绘本的 `pageDescriptions` 中按相同顺序填写每页说明。没有逐页图片的绘本会在浏览器打开原 PDF。

以下是元数据模板。

```json
{
  "id": "book-slug",
  "title": "填写绘本标题",
  "description": "填写绘本简介",
  "category": "填写主题",
  "published": "2026-12-27",
  "pdfKey": "books/book-slug/story.pdf",
  "coverKey": "books/book-slug/cover.webp"
}
```

## 部署到 Cloudflare

在 Cloudflare 中创建对应的私有 R2 桶，并为 Workers 启用 `workers.dev` 子域名。用具有账户 **Workers Scripts: Edit** 权限的 Cloudflare API 令牌运行以下命令。将令牌存放在环境变量或部署平台的密钥设置中。

```sh
CLOUDFLARE_ACCOUNT_ID=你的账户ID npm run deploy
```

`CLOUDFLARE_API_TOKEN` 由命令读取。默认 Worker 名和 R2 桶名都是 `yudan-picture-books`，可用 `WORKER_NAME` 和 `R2_BUCKET` 覆盖。脚本使用 [Cloudflare Workers API](https://developers.cloudflare.com/api/resources/workers/subresources/scripts/methods/update/) 更新 Worker，并启用公开的 `workers.dev` 地址。只运行 `npm run build` 时会在 `dist/worker.mjs` 生成部署文件。

## 许可

网站源码使用 MIT 许可证。绘本的使用许可由对应作品的说明决定。
