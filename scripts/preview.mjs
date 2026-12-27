import './build.mjs';
import { createServer } from 'node:http';
import { Readable } from 'node:stream';
import { open, stat } from 'node:fs/promises';
import { resolve } from 'node:path';

const { default: worker } = await import('../dist/worker.mjs');
const dir = process.env.BOOKS_DIR;
const storage = {
  async head(key) {
    if (!dir) return null;
    try {
      const info = await stat(resolve(dir, key));
      return info.isFile() ? info : null;
    }
    catch (error) {
      if (error.code === 'ENOENT') return null;
      throw error;
    }
  },
  async get(key) {
    const object = await this.head(key);
    if (!object) return null;
    const file = await open(resolve(dir, key));
    return { size: object.size, body: Readable.toWeb(file.createReadStream()) };
  },
};
const port = Number(process.env.PORT ?? 4173);
createServer(async (req, res) => {
  try {
    const response = await worker.fetch(new Request('http://127.0.0.1:' + port + req.url, {
      method: req.method,
    }), { BOOKS: storage });
    res.writeHead(response.status, Object.fromEntries(response.headers));
    if (response.body) Readable.fromWeb(response.body).pipe(res);
    else res.end();
  } catch (error) {
    console.error(error);
    res.writeHead(500).end();
  }
}).listen(port, '127.0.0.1', () => console.log('http://127.0.0.1:' + port));
