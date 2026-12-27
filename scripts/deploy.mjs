import { readFile } from 'node:fs/promises';

const account = process.env.CLOUDFLARE_ACCOUNT_ID;
const token = process.env.CLOUDFLARE_API_TOKEN;
const name = process.env.WORKER_NAME || 'yudan-picture-books';
const bucket = process.env.R2_BUCKET || 'yudan-picture-books';
if (!account || !token) throw new Error('请设置 CLOUDFLARE_ACCOUNT_ID 和 CLOUDFLARE_API_TOKEN');

const base = 'https://api.cloudflare.com/client/v4/accounts/' + encodeURIComponent(account) + '/workers';
async function request(path, method, body) {
  const headers = { Authorization: 'Bearer ' + token };
  if (typeof body === 'string') headers['Content-Type'] = 'application/json';
  const response = await fetch(base + path, { method, headers, body });
  const payload = await response.json();
  if (!response.ok || !payload.success) {
    throw new Error('Cloudflare API ' + response.status + ' ' + JSON.stringify(payload.errors));
  }
  return payload.result;
}

const form = new FormData();
form.append('metadata', new Blob([JSON.stringify({
  main_module: 'worker.mjs',
  compatibility_date: '2026-01-01',
  bindings: [{ type: 'r2_bucket', name: 'BOOKS', bucket_name: bucket }],
})], { type: 'application/json' }));
const source = await readFile(new URL('../dist/worker.mjs', import.meta.url));
form.append('worker.mjs', new Blob([source], { type: 'application/javascript+module' }), 'worker.mjs');
const script = '/scripts/' + encodeURIComponent(name);
await request(script, 'PUT', form);
await request(script + '/subdomain', 'POST', JSON.stringify({ enabled: true, previews_enabled: false }));
const { subdomain } = await request('/subdomain', 'GET');
console.log(`https://${name}.${subdomain}.workers.dev`);
