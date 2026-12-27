const covers = {
  webp: 'image/webp',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  avif: 'image/avif',
};
const mediaRoute = /^\/(downloads|covers)\/([a-z0-9]+(?:-[a-z0-9]+)*)$/;
const notFound = () => new Response('未找到文件', { status: 404 });

export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname;
    if (!['GET', 'HEAD'].includes(request.method)) {
      return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } });
    }
    if (Object.hasOwn(pages, path)) {
      const [contentType, body] = pages[path];
      return new Response(request.method === 'HEAD' ? null : body, {
        headers: { 'Content-Type': contentType, 'X-Content-Type-Options': 'nosniff' },
      });
    }

    const route = path.match(mediaRoute);
    if (!route) return notFound();
    const [, kind, id] = route;
    const book = booksById.get(id);
    const isPdf = kind === 'downloads';
    const key = isPdf ? book?.pdfKey : book?.coverKey;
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
      headers.set('Content-Disposition', `attachment; filename="${id}.pdf"; filename*=UTF-8''${title}`);
    }
    return new Response(request.method === 'HEAD' ? null : object.body, { headers });
  },
};
