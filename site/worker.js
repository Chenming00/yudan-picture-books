const covers = {
  webp: 'image/webp',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  avif: 'image/avif',
};
const bookRoute = /^\/(read|downloads|covers|banners|pages)\/([a-z0-9]+(?:-[a-z0-9]+)*)(?:\/([1-9][0-9]*))?$/;
const notFound = () => new Response('未找到文件', { status: 404 });
const escapeHtml = text => text.replace(/[&<>"']/g,
  character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);

function reader(book, page, method) {
  const title = escapeHtml(book.title);
  const total = book.pageDescriptions.length;
  const icon = path => `<svg width="22" height="22" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"
    aria-hidden="true"><path d="${path}"/></svg>`;
  const pageLink = number => number >= 1 && number <= total
    ? `href="/read/${book.id}?page=${number}"`
    : 'aria-disabled="true"';
  const html = `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta name="theme-color" content="#f8f7f3">
  <title>${title} · 第 ${page} 页 · 鱼蛋绘本馆</title>
  <link rel="icon" type="image/svg+xml" href="/fish.svg">
  <link rel="stylesheet" href="/font.css">
  <link rel="stylesheet" href="/base.css">
  <link rel="stylesheet" href="/reader.css">
  <script src="/reader.js" defer></script>
</head>
<body>
  <header>
    <a class="text-link" id="back" href="/#library" aria-label="返回绘本书架">${icon('M20 12H4m7-7-7 7 7 7')}<span>书架</span></a>
    <h1>${title}</h1>
    <div class="tools">
      <a class="text-link" href="/downloads/${book.id}" aria-label="下载《${title}》PDF">
        ${icon('M12 3v12m-5-5 5 5 5-5M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4')}<span>下载 PDF</span>
      </a>
      <button type="button" class="icon-button" id="fullscreen" aria-label="全屏阅读" title="全屏阅读" hidden>
        ${icon('M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5')}
        ${icon('M4 9h5V4m11 5h-5V4M9 20v-5H4m16 0h-5v5')}
      </button>
    </div>
  </header>
  <main data-descriptions="${escapeHtml(JSON.stringify(book.pageDescriptions))}">
    <div class="stage">
      <img class="reader-page" src="/pages/${book.id}/${page}" draggable="false"
        alt="${escapeHtml(book.pageDescriptions[page - 1])}">
      <p class="load-error" role="alert" hidden>本页加载失败，<a href="">重新加载</a></p>
    </div>
    <nav class="page-controls" aria-label="翻页">
      <a rel="prev" ${pageLink(page - 1)} aria-label="上一页" title="上一页（←）">${icon('M15 5l-7 7 7 7')}</a>
      <output for="progress" aria-live="polite">${page} / ${total}</output>
      <input hidden type="range" id="progress" min="1" max="${total}" value="${page}" aria-label="跳到指定页">
      <a rel="next" ${pageLink(page + 1)} aria-label="下一页" title="下一页（→）">${icon('M9 5l7 7-7 7')}</a>
    </nav>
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
    if (kind === 'banners') key = book.bannerKey;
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
      'Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400',
      'X-Content-Type-Options': 'nosniff',
    });
    if (object.httpEtag) {
      headers.set('ETag', object.httpEtag);
      if (request.headers.get('If-None-Match') === object.httpEtag) {
        await object.body?.cancel?.();
        return new Response(null, { status: 304, headers });
      }
    }
    if (isPdf) {
      const title = encodeURIComponent(book.title + '.pdf').replace(/['()*]/g,
        character => '%' + character.charCodeAt(0).toString(16).toUpperCase());
      const disposition = kind === 'downloads' ? 'attachment' : 'inline';
      headers.set('Content-Disposition', `${disposition}; filename="${id}.pdf"; filename*=UTF-8''${title}`);
    }
    return new Response(request.method === 'HEAD' ? null : object.body, { headers });
  },
};
