import { ID_RE, readPage } from '@/lib/store';

export const runtime = 'nodejs';

const notFound = () => new Response(`<!DOCTYPE html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Not found · Aelysium</title><body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#0a0a0b;color:#f2f2f0;font:16px system-ui;text-align:center"><div><h1 style="font-weight:300;font-size:40px;margin:0 0 8px">This link is not live.</h1><p style="color:#9d9da4">It may have been removed, or the address is wrong.</p><a href="/run" style="color:#5ef2c8">Build one with Aelysium</a></div></body></html>`, { status: 404, headers: { 'Content-Type': 'text/html; charset=utf-8' } });

export async function GET(_req, { params }) {
  const { id } = await params;
  if (!ID_RE.test(id)) return notFound();
  let html;
  try { html = await readPage(id); } catch { html = null; }
  if (!html) return notFound();
  const headers = {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'public, max-age=0, s-maxage=30, stale-while-revalidate=60',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
  };
  // Generated pages share the app's domain, so by default they run in a sandbox with an opaque origin:
  // they cannot read the app's storage (where the wallet lives) or its cookies.
  if (process.env.PAGES_SANDBOX !== 'off') headers['Content-Security-Policy'] = 'sandbox allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox allow-modals allow-downloads';
  return new Response(html, { headers });
}
