const covers = {
  webp: 'image/webp',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  avif: 'image/avif',
};
const bookRoute = /^\/(read|downloads|covers|pages)\/([a-z0-9]+(?:-[a-z0-9]+)*)(?:\/([1-9][0-9]*))?$/;
const notFound = () => new Response('未找到文件', { status: 404 });
const escapeHtml = text => text.replace(/[&<>"']/g,
  character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);

function reader(book, page, method) {
  const title = escapeHtml(book.title);
  const total = book.pageDescriptions.length;
  const readingUrl = '/read/' + book.id + '?page=';
  const previous = page > 1
    ? `<a class="page-button" href="${readingUrl}${page - 1}" rel="prev">← 上一页</a>`
    : '<span class="page-button" aria-disabled="true">← 上一页</span>';
  const next = page < total
    ? `<a class="page-button" href="${readingUrl}${page + 1}" rel="next">下一页 →</a>`
    : '<span class="page-button" aria-disabled="true">下一页 →</span>';
  const html = `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${title} · 第 ${page} 页 · 鱼蛋绘本馆</title>
  <link rel="stylesheet" href="/styles.css">
</head>
<body class="reader">
  <header class="topbar">
    <div class="shell topbar-inner">
      <a class="brand" href="/#library" aria-label="返回绘本书架"><span class="brand-mark" aria-hidden="true">✦</span>绘本书架</a>
      <a href="/downloads/${book.id}">下载 PDF ↓</a>
    </div>
  </header>
  <main class="reader-main">
    <h1>${title}</h1>
    <nav class="page-controls" aria-label="翻页">
      ${previous}
      <span>第 ${page} / ${total} 页</span>
      ${next}
    </nav>
    <img class="reader-page" src="/pages/${book.id}/${page}" alt="${escapeHtml(book.pageDescriptions[page - 1])}">
  </main>
</body>
</html>`;
  return new Response(method === 'HEAD' ? null : html, {
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'X-Content-Type-Options': 'nosniff' },
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;
    if (!['GET', 'HEAD'].includes(request.method)) {
      return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } });
    }
    if (Object.hasOwn(pages, path)) {
      const [contentType, body] = pages[path];
      return new Response(request.method === 'HEAD' ? null : body, {
        headers: { 'Content-Type': contentType, 'X-Content-Type-Options': 'nosniff' },
      });
    }

    const route = path.match(bookRoute);
    if (!route) return notFound();
    const [, kind, id, number] = route;
    if ((kind === 'pages') !== Boolean(number)) return notFound();
    const book = booksById.get(id);
    if (!book) return notFound();
    const pageCount = book.pageDescriptions?.length ?? 0;
    if (kind === 'read' && pageCount) {
      const page = url.searchParams.get('page') ?? '1';
      if (!/^[1-9][0-9]*$/.test(page) || Number(page) > pageCount) return notFound();
      return reader(book, Number(page), request.method);
    }

    const isPdf = kind === 'downloads' || kind === 'read';
    let key = isPdf ? book.pdfKey : book.coverKey;
    if (kind === 'pages') {
      if (Number(number) > pageCount) return notFound();
      const folder = book.pdfKey.slice(0, book.pdfKey.lastIndexOf('/') + 1);
      key = `${folder}pages/${number}.webp`;
    }
    if (!key) return notFound();

    const object = request.method === 'HEAD' ? await env.BOOKS.head(key) : await env.BOOKS.get(key);
    if (!object) return notFound();

    const headers = new Headers({
      'Content-Length': String(object.size),
      'Content-Type': isPdf ? 'application/pdf' : covers[key.split('.').at(-1).toLowerCase()],
      'Cache-Control': 'public, max-age=300',
      'X-Content-Type-Options': 'nosniff',
    });
    if (isPdf) {
      const title = encodeURIComponent(book.title + '.pdf').replace(/['()*]/g,
        character => '%' + character.charCodeAt(0).toString(16).toUpperCase());
      const disposition = kind === 'downloads' ? 'attachment' : 'inline';
      headers.set('Content-Disposition', `${disposition}; filename="${id}.pdf"; filename*=UTF-8''${title}`);
    }
    return new Response(request.method === 'HEAD' ? null : object.body, { headers });
  },
};
