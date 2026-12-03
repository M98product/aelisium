import { put, get } from '@vercel/blob';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';

const ACCESS = process.env.BLOB_ACCESS === 'public' ? 'public' : 'private';
export const ID_RE = /^[a-z0-9]{8,16}$/;
export const newId = () => {
  const a = 'abcdefghijkmnpqrstuvwxyz23456789'; const b = randomBytes(10);
  return [...b].map(x => a[x % a.length]).join('');
};
export const newKey = () => randomBytes(24).toString('base64url');
export const hashKey = k => createHash('sha256').update(String(k)).digest('hex');
export const sameHash = (a, b) => { try { return a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b)); } catch { return false; } };

// Local development without a Blob store: keep pages in ./.data (never used on Vercel).
const LOCAL = !process.env.BLOB_READ_WRITE_TOKEN && !process.env.BLOB_STORE_ID && !process.env.VERCEL;
export const storeReady = () => LOCAL || !!(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);
async function localFs() { const fs = await import('node:fs/promises'); const path = await import('node:path'); const dir = path.join(process.cwd(), '.data'); await fs.mkdir(path.join(dir, 'pages'), { recursive: true }); return { fs, path, dir }; }

async function readText(pathname, fresh) {
  if (LOCAL) { const { fs, path, dir } = await localFs(); try { return await fs.readFile(path.join(dir, pathname), 'utf8'); } catch { return null; } }
  const r = await get(pathname, { access: ACCESS, useCache: !fresh });
  if (!r || r.statusCode !== 200 || !r.stream) return null;
  return await new Response(r.stream).text();
}
export async function readMeta(id) { const t = await readText(`pages/${id}.json`, true); return t ? JSON.parse(t) : null; }
export async function readPage(id) { return readText(`pages/${id}.html`, false); }
export async function writePage(id, html, meta) {
  if (LOCAL) { const { fs, path, dir } = await localFs(); await fs.writeFile(path.join(dir, `pages/${id}.html`), html); await fs.writeFile(path.join(dir, `pages/${id}.json`), JSON.stringify(meta)); return; }
  const o = { access: ACCESS, addRandomSuffix: false, allowOverwrite: true };
  await put(`pages/${id}.html`, html, { ...o, contentType: 'text/html; charset=utf-8', cacheControlMaxAge: 60 });
  await put(`pages/${id}.json`, JSON.stringify(meta), { ...o, contentType: 'application/json', cacheControlMaxAge: 60 });
}
