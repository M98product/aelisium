import { BRIEF_SYSTEM } from '@/lib/prompt';
import { limited } from '@/lib/rate';

export const runtime = 'nodejs';
export const maxDuration = 60;

const MODEL = process.env.GROQ_BRIEF_MODEL || process.env.GROQ_MODEL || 'openai/gpt-oss-120b';
const BASE = (process.env.GROQ_BASE_URL || 'https://api.groq.com/openai/v1').replace(/\/$/, '');
const HEX = /^#[0-9a-fA-F]{6}$/;

function clean(b) {
  if (!b || typeof b !== 'object') return null;
  const s = (v, n = 400) => (typeof v === 'string' ? v.slice(0, n) : '');
  const arr = (v, n = 10) => (Array.isArray(v) ? v.slice(0, n).map(x => s(x, 300)).filter(Boolean) : []);
  const pal = {};
  for (const k of ['bg', 'surface', 'ink', 'muted', 'accent', 'accent2']) if (HEX.test(b.palette?.[k] || '')) pal[k] = b.palette[k];
  return {
    title: s(b.title, 80), kind: ['site', 'tool', 'game', 'dashboard', 'app'].includes(b.kind) ? b.kind : 'site',
    concept: s(b.concept), mood: s(b.mood, 120), palette: pal,
    fonts: { display: s(b.fonts?.display, 40), body: s(b.fonts?.body, 40), mono: s(b.fonts?.mono, 40) || null },
    signature: s(b.signature, 600), layout: arr(b.layout, 10), interactions: arr(b.interactions, 10), motion: s(b.motion, 400),
    data: s(b.data, 400) || null, copy: { headline: s(b.copy?.headline, 120), subhead: s(b.copy?.subhead, 240), cta: s(b.copy?.cta, 40) },
    libs: arr(b.libs, 4),
  };
}

export async function POST(req) {
  if (!process.env.GROQ_API_KEY) return Response.json({ error: 'GROQ_API_KEY is not set on the server.' }, { status: 500 });
  if (limited(req, 'brief', 30, 10 * 60 * 1000)) return Response.json({ error: 'Too many runs. Try again in a few minutes.' }, { status: 429 });
  let body; try { body = await req.json(); } catch { return Response.json({ error: 'Invalid JSON.' }, { status: 400 }); }
  const prompt = String(body.prompt || '').trim().slice(0, 4000);
  if (!prompt) return Response.json({ error: 'Write a prompt first.' }, { status: 400 });
  const payload = { model: MODEL, temperature: 0.8, max_completion_tokens: 4000, response_format: { type: 'json_object' },
    messages: [{ role: 'system', content: BRIEF_SYSTEM }, { role: 'user', content: prompt }] };
  if (MODEL.startsWith('openai/gpt-oss')) payload.reasoning_effort = 'low';
  const r = await fetch(`${BASE}/chat/completions`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.GROQ_API_KEY}` }, body: JSON.stringify(payload), signal: req.signal }).catch(() => null);
  if (!r || !r.ok) {
    // The brief is a bonus: if it fails, the build still runs without it.
    return Response.json({ brief: null });
  }
  const j = await r.json().catch(() => null);
  const text = j?.choices?.[0]?.message?.content || '';
  let parsed = null;
  try { parsed = JSON.parse(text); } catch { const m = text.match(/\{[\s\S]*\}/); if (m) { try { parsed = JSON.parse(m[0]); } catch {} } }
  return Response.json({ brief: clean(parsed) });
}
