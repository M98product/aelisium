import { ID_RE, newId, newKey, hashKey, sameHash, readMeta, writePage, storeReady } from '@/lib/store';
import { limited } from '@/lib/rate';

export const runtime = 'nodejs';
const MAX = 1_000_000;
const bad = (msg, status = 400) => Response.json({ error: msg }, { status });

export async function POST(req) {
  if (!storeReady()) return bad('No Blob store is connected to this project. In Vercel: Storage → Create → Blob, then connect it and redeploy.', 500);
  if (limited(req, 'pub', 40, 10 * 60 * 1000)) return bad('Too many publishes. Try again in a few minutes.', 429);
  let b;
  try { b = await req.json(); } catch { return bad('Invalid JSON.'); }
  const html = String(b.html || '');
  if (!/<html[\s>]/i.test(html)) return bad('That is not an HTML page.');
  if (html.length > MAX) return bad('The page is larger than 1 MB.');
  const title = String(b.title || 'Untitled').slice(0, 120);
  const prompt = String(b.prompt || '').slice(0, 4000);
  const now = new Date().toISOString();

  try {
    if (b.id) {
      const id = String(b.id);
      if (!ID_RE.test(id)) return bad('Bad page id.');
      const meta = await readMeta(id);
      if (!meta) return bad('Page not found.', 404);
      if (!sameHash(meta.keyHash, hashKey(b.key || ''))) return bad('You can only update pages you created.', 403);
      const versions = (meta.versions || 1) + 1;
      await writePage(id, html, { ...meta, title, prompt, updated: now, versions });
      return Response.json({ id, url: `/p/${id}`, versions });
    }
    const id = newId(), key = newKey();
    await writePage(id, html, { keyHash: hashKey(key), title, prompt, created: now, updated: now, versions: 1 });
    return Response.json({ id, key, url: `/p/${id}`, versions: 1 });
  } catch (e) {
    return bad('Could not save the page: ' + (e.message || e), 500);
  }
}
