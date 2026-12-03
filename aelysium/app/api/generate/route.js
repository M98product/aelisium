import { SYSTEM, ENRICH, briefToText } from '@/lib/prompt';
import { limited } from '@/lib/rate';

export const runtime = 'nodejs';
export const maxDuration = 300;

const MODEL = process.env.GROQ_MODEL || 'openai/gpt-oss-120b';
const BASE = (process.env.GROQ_BASE_URL || 'https://api.groq.com/openai/v1').replace(/\/$/, '');
const MAX_PROMPT = 4000, MAX_HTML = 200000;

const bad = (msg, status = 400) => Response.json({ error: msg }, { status });

export async function POST(req) {
  if (!process.env.GROQ_API_KEY) return bad('GROQ_API_KEY is not set on the server.', 500);
  if (limited(req, 'gen', 20, 10 * 60 * 1000)) return bad('Too many runs from this address. Try again in a few minutes.', 429);
  let body;
  try { body = await req.json(); } catch { return bad('Invalid JSON.'); }
  const prompt = String(body.prompt || '').trim();
  const current = typeof body.html === 'string' ? body.html : '';
  const fix = Array.isArray(body.errors) ? body.errors.slice(0, 10).map(e => String(e).slice(0, 300)) : null;
  const enrich = body.enrich === true;
  const brief = body.brief && typeof body.brief === 'object' ? body.brief : null;
  if (!prompt && !fix && !enrich) return bad('Write a prompt first.');
  if (prompt.length > MAX_PROMPT) return bad(`Prompt is too long (max ${MAX_PROMPT} characters).`);
  if (current.length > MAX_HTML) return bad('The current page is too large to edit.');

  const messages = [{ role: 'system', content: SYSTEM }];
  if (current) {
    if (brief) messages.push({ role: 'user', content: briefToText(brief) });
    messages.push({ role: 'user', content: 'Here is the current page:\n\n' + current });
    messages.push({ role: 'user', content: fix
      ? `The page throws these errors in the browser:\n${fix.map(e => '- ' + e).join('\n')}\nFix them without removing features or design. Return the full corrected HTML document only.`
      : enrich ? (prompt ? 'Original request: ' + prompt + '\n\n' : '') + ENRICH
      : 'Change request: ' + prompt + '\n\nReturn the full updated HTML document only.' });
  } else {
    messages.push({ role: 'user', content: (brief ? briefToText(brief) + '\n\n' : '') + 'REQUEST: ' + prompt + '\n\nBuild it now. Output the complete HTML document only.' });
  }

  const payload = { model: MODEL, messages, stream: true, temperature: 0.7, max_completion_tokens: 40000 };
  if (MODEL.startsWith('openai/gpt-oss')) payload.reasoning_effort = fix ? 'low' : (process.env.GROQ_REASONING || 'medium');

  const up = await fetch(`${BASE}/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.GROQ_API_KEY}` },
    body: JSON.stringify(payload),
    signal: req.signal,
  }).catch(e => ({ ok: false, status: 502, text: async () => String(e) }));

  if (!up.ok) {
    const t = await up.text().catch(() => '');
    let msg = 'The model did not answer.';
    try { msg = JSON.parse(t).error?.message || msg; } catch {}
    return bad(`Groq error (${up.status}): ${msg}`, 502);
  }

  // Turn Groq's SSE into a plain text stream of content deltas.
  const dec = new TextDecoder(), enc = new TextEncoder();
  let buf = '';
  const stream = new ReadableStream({
    async start(ctrl) {
      const reader = up.body.getReader();
      try {
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          buf += dec.decode(value, { stream: true });
          let i;
          while ((i = buf.indexOf('\n')) >= 0) {
            const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
            if (!line.startsWith('data:')) continue;
            const data = line.slice(5).trim();
            if (data === '[DONE]') continue;
            try {
              const j = JSON.parse(data);
              const c = j.choices?.[0]?.delta?.content;
              if (c) ctrl.enqueue(enc.encode(c));
              if (j.x_groq?.error) ctrl.enqueue(enc.encode(`\n<!--AELYS_ERROR ${j.x_groq.error}-->`));
            } catch {}
          }
        }
      } catch (e) {
        ctrl.enqueue(enc.encode(`\n<!--AELYS_ERROR ${String(e.message || e)}-->`));
      }
      ctrl.close();
    },
  });
  return new Response(stream, { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', 'X-Model': MODEL } });
}
