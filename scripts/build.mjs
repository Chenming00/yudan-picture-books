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
  if (book.coverKey != null && (typeof book.coverKey !== 'string' || !objectKey.test(book.coverKey)
    || !/\.(webp|png|jpe?g|avif)$/i.test(book.coverKey))) {
    throw new Error(book.id + ' 封面需要使用 WebP、PNG、JPEG 或 AVIF');
  }
  if (book.pageDescriptions != null && (!Array.isArray(book.pageDescriptions) || !book.pageDescriptions.length
    || book.pageDescriptions.some(text => typeof text !== 'string' || !text.trim()))) {
    throw new Error(book.id + ' 的 pageDescriptions 必须是按页排列的非空文字说明');
  }
  for (const field of ['category', 'description', 'published']) {
    if (book[field] != null && typeof book[field] !== 'string') {
      throw new Error(book.id + ' 的 ' + field + ' 必须是字符串');
    }
  }
}

const publicCatalog = {
  repository: catalog.repository ?? null,
  books: catalog.books.map(({ id, title, description, category, published, coverKey }) =>
    ({ id, title, description, category, published, coverKey: Boolean(coverKey) })),
};
const pages = {
  '/': ['text/html; charset=utf-8', await read('site/index.html')],
  '/styles.css': ['text/css; charset=utf-8', await read('site/styles.css')],
  '/app.js': ['text/javascript; charset=utf-8', await read('site/app.js')],
  '/catalog.json': ['application/json; charset=utf-8', JSON.stringify(publicCatalog)],
};
const source = [
  'const pages = ' + JSON.stringify(pages) + ';',
  'const booksById = new Map(' + JSON.stringify(catalog.books.map(book => [book.id, book])) + ');',
  await read('site/worker.js'),
].join('\n');
await mkdir(new URL('dist/', root), { recursive: true });
await writeFile(new URL('dist/worker.mjs', root), source);
