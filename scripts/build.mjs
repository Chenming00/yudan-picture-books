import { mkdir, readFile, writeFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const read = path => readFile(new URL(path, root), 'utf8');
const catalog = JSON.parse(await read('catalog.json'));
const matchId = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const objectKey = /^(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_-]+\.[a-zA-Z0-9]+$/;
const ids = new Set();

if (!Array.isArray(catalog.books)) throw new Error('catalog.json 的 books 必须是列表');
if (catalog.repository != null && !/^https:\/\/github\.com\/[\w.-]+\/[\w.-]+$/.test(catalog.repository)) {
  throw new Error('repository 必须是 GitHub 仓库地址');
}

for (const book of catalog.books) {
  if (typeof book?.id !== 'string' || !matchId.test(book.id) || ids.has(book.id)) {
    throw new Error('每本绘本需要唯一的小写英文 id，可包含数字和连字符');
  }
  ids.add(book.id);
  if (typeof book.title !== 'string' || !book.title.trim() || !book.title.isWellFormed()) {
    throw new Error(book.id + ' 缺少有效标题');
  }
  if (typeof book.pdfKey !== 'string' || !objectKey.test(book.pdfKey) || !/\.pdf$/i.test(book.pdfKey)) {
    throw new Error(book.id + ' 缺少有效的 R2 PDF 路径');
  }
  for (const key of [book.coverKey, book.bannerKey]) {
    if (key != null && (typeof key !== 'string' || !objectKey.test(key)
      || !/\.(webp|png|jpe?g|avif)$/i.test(key))) {
      throw new Error(book.id + ' 封面或横图需要使用 WebP、PNG、JPEG 或 AVIF');
    }
  }
  if (book.pageDescriptions != null && (!Array.isArray(book.pageDescriptions) || !book.pageDescriptions.length
    || book.pageDescriptions.some(text => typeof text !== 'string' || !text.trim()))) {
    throw new Error(book.id + ' 的 pageDescriptions 必须是按页排列的非空文字说明');
  }
  if (book.ageMonths != null && (!Number.isSafeInteger(book.ageMonths) || book.ageMonths < 0)) {
    throw new Error(book.id + ' 的 ageMonths 必须是非负整数');
  }
  for (const field of ['category', 'description', 'published', 'printSize', 'titleAccent', 'readingTip']) {
    if (book[field] != null && typeof book[field] !== 'string') {
      throw new Error(book.id + ' 的 ' + field + ' 必须是字符串');
    }
  }
}

const publicCatalog = {
  repository: catalog.repository ?? null,
  books: catalog.books.map(book => ({
    id: book.id, title: book.title, description: book.description, category: book.category,
    published: book.published, ageMonths: book.ageMonths, printSize: book.printSize,
    titleAccent: book.titleAccent, readingTip: book.readingTip,
    coverKey: Boolean(book.coverKey), hasBanner: Boolean(book.bannerKey),
    pageCount: book.pageDescriptions?.length,
  })),
};
const catalogJson = JSON.stringify(publicCatalog);
const home = (await read('site/index.html')).replace('<!--catalog-->', () => catalogJson.replaceAll('<', '\\u003c'));
const skillRoot = '.agents/skills/yudan-picture-book/';
const pages = {
  '/': ['text/html; charset=utf-8', home],
  '/fish.svg': ['image/svg+xml', await read('site/fish.svg')],
  '/font.css': ['text/css; charset=utf-8', await read('site/font.css')],
  '/OFL.txt': ['text/plain; charset=utf-8', await read('site/OFL.txt')],
  '/base.css': ['text/css; charset=utf-8', await read('site/base.css')],
  '/styles.css': ['text/css; charset=utf-8', await read('site/styles.css')],
  '/app.js': ['text/javascript; charset=utf-8', await read('site/app.js')],
  '/reader.js': ['text/javascript; charset=utf-8', await read('site/reader.js')],
  '/reader.css': ['text/css; charset=utf-8', await read('site/reader.css')],
  '/catalog.json': ['application/json; charset=utf-8', catalogJson],
  '/skill/SKILL.md': ['text/markdown; charset=utf-8', await read(skillRoot + 'SKILL.md')],
  '/skill/render-book.mjs': ['text/javascript; charset=utf-8', await read(skillRoot + 'scripts/render-book.mjs')],
  '/skill/catalog-and-prompts.md': ['text/markdown; charset=utf-8', await read(skillRoot + 'references/catalog-and-prompts.md')],
  '/skill/little-whale.book.json': ['application/json; charset=utf-8', await read(skillRoot + 'examples/little-whale.book.json')],
};
const source = [
  'const pages = ' + JSON.stringify(pages) + ';',
  'const booksById = new Map(' + JSON.stringify(catalog.books.map(book => [book.id, book])) + ');',
  await read('site/worker.js'),
].join('\n');
await mkdir(new URL('dist/', root), { recursive: true });
await writeFile(new URL('dist/worker.mjs', root), source);
