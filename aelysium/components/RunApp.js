'use client';
import { useEffect, useRef, useState, useCallback } from 'react';
import Top from './Top';

const LS = 'aelysium.projects';
const EXAMPLES = [
  { t: 'HYPE live terminal', tag: 'Live data', th: 'term', p: 'A live crypto terminal for HYPE, BTC, ETH and SOL using Hyperliquid data: big price tiles with 24h change and flashing ticks, a 15-minute candle chart for the selected coin, funding rate and open interest, refreshing every 3 seconds. Dark, precise, trading-desk feel.' },
  { t: '$GLOW launch site', tag: 'Website', th: 'glow', p: 'A launch site for a memecoin called $GLOW on Elysium: a glowing animated orb hero that follows the cursor, a live HYPE price ticker, tokenomics with an animated donut chart, how-to-buy steps, a roadmap timeline, FAQ and a copy-contract button. Playful, neon, premium.' },
  { t: 'Neon Snake', tag: 'Game', th: 'snake', p: 'A neon Snake game: glowing grid, smooth movement, particles when eating, speed that ramps up, a combo multiplier, pause on space, swipe controls on mobile, start and game-over screens with best score.' },
  { t: 'Split the bill', tag: 'Tool', th: 'split', p: 'A split-the-bill app: add people and items, tap to assign items to people, tip and tax sliders, and a live breakdown of who owes what with a share-ready summary card. Friendly, colorful, very polished.' },
  { t: 'Designer portfolio', tag: 'Website', th: 'folio', p: 'A portfolio site for a 3D motion designer called Nova Reyes: bold editorial typography, an interactive 3D-looking hero drawn in canvas that follows the cursor, a project grid with hover previews, services, a client list, and a contact form with validation.' },
  { t: 'Focus timer', tag: 'App', th: 'focus', p: 'A Pomodoro focus app: a big animated ring timer, work and break cycles, a task list you can reorder, a weekly focus chart, an ambient sound toggle made with WebAudio, and keyboard shortcuts. Calm, soft and beautiful.' },
];
function Thumb({ k }) {
  if (k === 'term') return <div className="th th-term">{[38, 52, 44, 66, 58, 74, 63, 82, 70, 88].map((h, i) => <i key={i} style={{ height: h + '%', background: i % 3 === 1 ? '#ff6b81' : '#5ef2c8' }} />)}<b>HYPE <em>+4.2%</em></b></div>;
  if (k === 'glow') return <div className="th th-glow"><span /><b>$GLOW</b></div>;
  if (k === 'snake') return <div className="th th-snake">{[[2, 3], [3, 3], [4, 3], [5, 3], [5, 4], [5, 5]].map(([x, y], i) => <i key={i} style={{ left: x * 10 + '%', top: y * 14 + '%' }} />)}<u style={{ left: '70%', top: '28%' }} /></div>;
  if (k === 'split') return <div className="th th-split"><div><i style={{ background: '#ffb86b' }} /><i style={{ background: '#7aa7ff' }} /><i style={{ background: '#5ef2c8' }} /></div><b>$42.80</b><s /><s style={{ width: '55%' }} /></div>;
  if (k === 'folio') return <div className="th th-folio"><b>Nova<br />Reyes</b><span /></div>;
  return <div className="th th-focus"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="38" /><circle cx="50" cy="50" r="38" className="p" /></svg><b>24:18</b></div>;
}
const FOLLOW = ['Make it more premium', 'Add more motion', 'Add a new section', 'Try a light theme', 'Polish the mobile layout'];

const uid = () => Math.random().toString(36).slice(2, 10);
const load = () => { try { return JSON.parse(localStorage.getItem(LS) || '[]'); } catch { return []; } };
const save = list => { try { localStorage.setItem(LS, JSON.stringify(list.slice(0, 40))); } catch {} };
const titleOf = (html, prompt) => (html.match(/<title[^>]*>([^<]{1,80})<\/title>/i)?.[1] || prompt.split(/\s+/).slice(0, 6).join(' ')).trim();
const ago = t => { const s = (Date.now() - t) / 1000; return s < 60 ? 'now' : s < 3600 ? Math.floor(s / 60) + ' min' : s < 86400 ? Math.floor(s / 3600) + ' h' : Math.floor(s / 86400) + ' d'; };

function extractHtml(raw) {
  let s = raw.replace(/<!--AELYS_ERROR[\s\S]*?-->/g, '');
  const a = s.search(/<!doctype html|<html[\s>]/i);
  if (a < 0) return '';
  s = s.slice(a);
  const b = s.search(/<\/html>/i);
  if (b >= 0) return s.slice(0, b + 7);
  const f = s.indexOf('```');
  return f >= 0 ? s.slice(0, f) : s;
}

const CATCH = `<script>(function(){function s(m){try{parent.postMessage({__aelys:1,err:String(m).slice(0,300)},'*')}catch(e){}}addEventListener('error',function(e){var t=e.target;if(t&&t!==window&&(t.src||t.href)){s('Failed to load '+(t.src||t.href));return}s((e.message||'Script error')+(e.lineno?' (line '+e.lineno+')':''))},true);addEventListener('unhandledrejection',function(e){var r=e.reason;s('Unhandled promise rejection: '+(r&&r.message||r))})})();</script>`;
const withCatcher = html => /<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, m => m + CATCH) : CATCH + html;

function checkPage(html) {
  return new Promise(res => {
    const f = document.createElement('iframe');
    f.setAttribute('sandbox', 'allow-scripts allow-forms');
    f.style.cssText = 'position:fixed;left:-9999px;top:0;width:1280px;height:800px;opacity:0;pointer-events:none';
    const errs = new Set();
    const on = e => { if (e.source === f.contentWindow && e.data?.__aelys) errs.add(e.data.err); };
    addEventListener('message', on);
    f.srcdoc = withCatcher(html);
    document.body.appendChild(f);
    setTimeout(() => { removeEventListener('message', on); f.remove(); res([...errs].filter(e => !/ResizeObserver loop/.test(e)).slice(0, 8)); }, 3000);
  });
}

async function streamGen(body, onText, signal) {
  const r = await fetch('/api/generate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal });
  if (!r.ok) { let m = 'The run failed.'; try { m = (await r.json()).error || m; } catch {} throw new Error(m); }
  const rd = r.body.getReader(), dec = new TextDecoder(); let all = '';
  for (;;) { const { value, done } = await rd.read(); if (done) break; all += dec.decode(value, { stream: true }); onText(all); }
  const e = all.match(/<!--AELYS_ERROR ([\s\S]*?)-->/); if (e) throw new Error(e[1]);
  return all;
}

function BriefCard({ b }) {
  if (!b) return null;
  const pal = Object.values(b.palette || {});
  return (
    <div className="brief">
      <div className="bhead"><b>{b.title}</b><span>{b.kind}</span></div>
      {b.concept && <p>{b.concept}</p>}
      {pal.length > 0 && <div className="sw">{pal.map((c, i) => <i key={i} style={{ background: c }} title={c} />)}</div>}
      <div className="bf">{[b.fonts?.display, b.fonts?.body].filter(Boolean).join(' · ')}{b.mood ? ' — ' + b.mood : ''}</div>
    </div>
  );
}

export default function RunApp() {
  const [projects, setProjects] = useState([]);
  const [cur, setCur] = useState(null);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState('');
  const [tab, setTab] = useState('preview');
  const [device, setDevice] = useState('desk');
  const [side, setSide] = useState(false);
  const [toast, setToast] = useState('');
  const [liveErr, setLiveErr] = useState([]);
  const abortRef = useRef(null), logRef = useRef(null), frameRef = useRef(null), taRef = useRef(null), lastPrev = useRef(0);

  useEffect(() => {
    const list = load(); setProjects(list);
    const q = new URLSearchParams(location.search).get('p');
    if (q) setInput(q.slice(0, 4000));
    else if (list[0]) { setCur(list[0]); setPreview(list[0].html || ''); }
  }, []);
  useEffect(() => { logRef.current?.scrollTo({ top: 1e9, behavior: 'smooth' }); }, [cur?.messages?.length, cur?.messages?.at?.(-1)?.steps]);
  useEffect(() => {
    const on = e => { if (frameRef.current && e.source === frameRef.current.contentWindow && e.data?.__aelys) setLiveErr(l => l.includes(e.data.err) ? l : [...l, e.data.err].slice(-5)); };
    addEventListener('message', on); return () => removeEventListener('message', on);
  }, []);

  useEffect(() => { setLiveErr([]); }, [preview]);
  const flash = t => { setToast(t); clearTimeout(flash.t); flash.t = setTimeout(() => setToast(''), 1800); };
  const copy = async t => { try { await navigator.clipboard.writeText(t); flash('Copied'); } catch { flash('Copy blocked'); } };

  const persist = useCallback(p => {
    setCur(p);
    setProjects(prev => { const next = [p, ...prev.filter(x => x.id !== p.id)]; save(next); return next; });
  }, []);

  const run = async text => {
    const prompt = (text ?? input).trim();
    if (!prompt || busy) return;
    setInput(''); setBusy(true); setTab('preview'); setLiveErr([]);
    let p = cur && cur.html ? { ...cur } : { id: uid(), title: '', html: '', messages: [], created: Date.now() };
    const isEdit = !!p.html;
    const agent = { role: 'agent', steps: isEdit ? [{ k: 'write', label: 'Apply the change', state: 'run', info: '' }] : [{ k: 'brief', label: 'Set the design direction', state: 'run' }] };
    p.messages = [...(p.messages || []), { role: 'user', text: prompt }, agent];
    p.updated = Date.now(); persist(p);
    const upd = fn => { fn(agent); p = { ...p, messages: [...p.messages.slice(0, -1), { ...agent, steps: agent.steps.map(s => ({ ...s })) }] }; setCur(p); };
    const step = (k, patch) => upd(a => { const s = a.steps.find(x => x.k === k); if (s) Object.assign(s, patch); else a.steps.push({ k, ...patch }); });
    const ctrl = new AbortController(); abortRef.current = ctrl;
    const t0 = performance.now();
    try {
      const gen = async (body, k) => {
        const raw = await streamGen(body, all => {
          step(k, { info: `${(all.length / 1000).toFixed(1)}k chars · ${((performance.now() - t0) / 1000).toFixed(1)}s` });
          const now = performance.now();
          if (now - lastPrev.current > 450) { lastPrev.current = now; const h = extractHtml(all); if (/<body/i.test(h)) setPreview(h); }
        }, ctrl.signal);
        const h = extractHtml(raw);
        if (!/<html[\s>]/i.test(h)) throw new Error('The model did not return a full HTML page. Try again or rephrase.');
        return h;
      };
      let brief = p.brief || null;
      if (!isEdit) {
        const br = await fetch('/api/brief', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ prompt }), signal: ctrl.signal }).then(r => r.json()).catch(e => { if (e.name === 'AbortError') throw e; return {}; });
        brief = br.brief || null;
        p = { ...p, brief };
        upd(a => { a.brief = brief; });
        step('brief', { state: 'done', info: brief ? (brief.fonts?.display || 'ready') : 'skipped' });
        step('write', { label: 'Build the page', state: 'run', info: '' });
      }
      let html = await gen({ prompt, html: p.html, brief }, 'write');
      setPreview(html);
      step('write', { state: 'done' });
      step('check', { label: 'Check it in a sandboxed browser', state: 'run' });
      let errs = await checkPage(html);
      if (errs.length) {
        step('check', { state: 'warn', info: errs.length + ' error' + (errs.length > 1 ? 's' : '') + ' found' });
        step('fix', { label: 'Fix the errors', state: 'run' });
        const fixed = await gen({ prompt: '', html, errors: errs, brief }, 'fix').catch(() => null);
        if (fixed) { html = fixed; setPreview(html); errs = await checkPage(html); }
        step('fix', { state: errs.length ? 'warn' : 'done', info: errs.length ? errs.length + ' left: ' + errs[0] : 'clean' });
      } else step('check', { state: 'done', info: 'no errors' });
      const thin = !isEdit && html.length < ((brief?.kind || 'site') === 'site' ? 16000 : 10000);
      if (thin) {
        step('enrich', { label: 'Add depth and polish', state: 'run' });
        const rich = await gen({ prompt, html, brief, enrich: true }, 'enrich').catch(e => { if (e.name === 'AbortError') throw e; return null; });
        if (rich && rich.length > html.length * 0.9) {
          let e2 = await checkPage(rich);
          if (e2.length) { const f2 = await gen({ prompt: '', html: rich, brief, errors: e2 }, 'enrich').catch(() => null); if (f2) { e2 = await checkPage(f2); if (e2.length <= errs.length) html = f2; } }
          else html = rich;
          setPreview(html);
        }
        step('enrich', { state: 'done', info: (html.length / 1000).toFixed(1) + 'k chars' });
      }
      step('ship', { label: p.pageId ? 'Update the live link' : 'Publish to a live link', state: 'run' });
      const title = titleOf(html, prompt);
      const r = await fetch('/api/publish', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ html, title, prompt, id: p.pageId, key: p.key }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || 'Publishing failed.');
      p = { ...p, html, title, pageId: j.id, key: j.key || p.key, url: j.url, versions: j.versions };
      step('ship', { state: 'done', info: `v${j.versions}` });
      upd(a => { a.link = j.url; a.time = ((performance.now() - t0) / 1000).toFixed(1); });
      p.updated = Date.now(); persist(p);
    } catch (e) {
      const aborted = e.name === 'AbortError';
      upd(a => { a.steps.forEach(s => { if (s.state === 'run') s.state = aborted ? 'stop' : 'fail'; }); a.error = aborted ? 'Stopped.' : e.message; });
      persist(p);
    } finally { setBusy(false); abortRef.current = null; }
  };

  const newRun = () => { if (busy) return; setCur(null); setPreview(''); setInput(''); setSide(false); setLiveErr([]); taRef.current?.focus(); };
  const open = p => { if (busy) return; setCur(p); setPreview(p.html || ''); setSide(false); setLiveErr([]); };
  const remove = id => { const next = projects.filter(x => x.id !== id); setProjects(next); save(next); if (cur?.id === id) newRun(); };
  const full = cur?.url && typeof location !== 'undefined' ? location.origin + cur.url : '';
  const download = () => { const b = new Blob([cur?.html || preview], { type: 'text/html' }); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = (cur?.title || 'aelysium-page').replace(/[^\w-]+/g, '-').toLowerCase() + '.html'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); };

  const empty = !cur?.messages?.length && !busy;
  return (
    <div className="runwrap">
      <Top active="run">
        <button className="btn sm" type="button" onClick={() => setSide(s => !s)} aria-expanded={side}>Runs</button>
        <button className="btn sm pri" type="button" onClick={newRun} disabled={busy}>New run</button>
      </Top>
      <div className={'runapp' + (side ? ' sideon' : '') + (empty ? ' isempty' : '')}>
        <aside className="runs" aria-label="Your runs">
          <div className="runsh"><b>Your runs</b><span>{projects.length}</span></div>
          {projects.length === 0 && <p className="muted small">Runs you make appear here. They are saved in this browser.</p>}
          {projects.map(p => (
            <div key={p.id} className={'ritem' + (cur?.id === p.id ? ' on' : '')}>
              <button type="button" onClick={() => open(p)}><b>{p.title || 'Untitled'}</b><span>{p.url ? '● live' : 'draft'} · {ago(p.updated)}</span></button>
              <button type="button" className="x" aria-label={'Remove ' + (p.title || 'run') + ' from this list'} onClick={() => remove(p.id)}>×</button>
            </div>
          ))}
          <p className="muted small" style={{ marginTop: 16 }}>Removing a run from this list does not take its link offline.</p>
        </aside>

        {empty ? (
        <section className="start">
          <div className="sglow" aria-hidden="true" />
          <div className="sin">
            <p className="eyebrow"><span className="dotlive" /> Built on Elysium</p>
            <h1>What should go <em>live</em>?</h1>
            <p className="slead">Describe a site, a tool, a dashboard or a game. Aelysium designs it, builds it, tests it in a real browser and puts it on a link.</p>
            <form className="bigc" onSubmit={e => { e.preventDefault(); run(); }}>
              <textarea ref={taRef} value={input} onChange={e => setInput(e.target.value)} rows={3} maxLength={4000} autoFocus
                placeholder="A launch site for my token with a live price chart…" aria-label="Prompt"
                onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); run(); } }} />
              <div className="crow">
                <span className="muted small">Enter to run · Shift+Enter for a new line</span>
                <button className="btn pri" type="submit" disabled={!input.trim()}>Build it <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg></button>
              </div>
            </form>
            <div className="galh"><b>Start from an idea</b><span className="muted small">Click to fill the prompt · Run it now to go straight away</span></div>
            <div className="gal">{EXAMPLES.map(e => (
              <div key={e.t} className="ex2">
                <button type="button" className="exfill" onClick={() => { setInput(e.p); taRef.current?.focus(); }} aria-label={'Use the idea: ' + e.t}>
                  <Thumb k={e.th} />
                  <div className="exb"><span className="tag">{e.tag}</span><b>{e.t}</b><small>{e.p.split(':')[0]}.</small></div>
                </button>
                <button type="button" className="exrun" onClick={() => run(e.p)}>Run it now</button>
              </div>))}
            </div>
          </div>
        </section>
        ) : (<>
        <section className="chatcol">
          <div className="log" ref={logRef}>
            {cur?.messages?.map((m, i) => m.role === 'user'
              ? <div key={i} className="msg you">{m.text}</div>
              : <div key={i} className="msg ag">
                  <ul className="steps2">{m.steps.map(s => <li key={s.k} className={s.state}><i aria-hidden="true" /> <span>{s.label}</span>{s.info && <em>{s.info}</em>}</li>)}</ul>
                  <BriefCard b={m.brief} />
                  {m.error && <p className="errline">{m.error}</p>}
                  {m.link && <div className="linkcard"><span className="dotlive" /> <a href={m.link} target="_blank" rel="noopener">{(typeof location !== 'undefined' ? location.host : '') + m.link}</a><small>{m.time}s</small></div>}
                </div>)}
            {cur?.url && !busy && <div className="follow">{FOLLOW.map(f => <button key={f} type="button" onClick={() => run(f)}>{f}</button>)}</div>}
          </div>
          <form className="composer" onSubmit={e => { e.preventDefault(); run(); }}>
            <textarea ref={taRef} value={input} onChange={e => setInput(e.target.value)} rows={3} maxLength={4000}
              placeholder={cur?.html ? 'Ask for a change…' : 'Describe what you want built…'} aria-label="Prompt"
              onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); run(); } }} />
            <div className="crow">
              <span className="muted small">{cur?.html ? 'Changes update the same link' : 'Enter to run · Shift+Enter for a new line'}</span>
              {busy ? <button className="btn sm" type="button" onClick={() => abortRef.current?.abort()}>Stop</button>
                : <button className="btn sm pri" type="submit" disabled={!input.trim()}>{cur?.html ? 'Update' : 'Run'}</button>}
            </div>
          </form>
        </section>

        <section className="prevcol">
          <div className="pbar">
            <div className={'plink' + (cur?.url ? ' live' : '')}><span className="dotlive" />{cur?.url ? <a href={cur.url} target="_blank" rel="noopener">{full.replace(/^https?:\/\//, '')}</a> : <span>{busy ? 'building…' : 'no link yet'}</span>}</div>
            {cur?.url && <><button className="btn sm" type="button" onClick={() => copy(full)}>Copy link</button><a className="btn sm" href={cur.url} target="_blank" rel="noopener">Open</a></>}
          </div>
          <div className="ptabs">
            <div role="tablist" className="seg">
              <button role="tab" type="button" aria-selected={tab === 'preview'} onClick={() => setTab('preview')}>Preview</button>
              <button role="tab" type="button" aria-selected={tab === 'code'} onClick={() => setTab('code')}>Code</button>
            </div>
            {tab === 'preview' ? <div className="seg">
              <button type="button" aria-pressed={device === 'desk'} onClick={() => setDevice('desk')}>Desktop</button>
              <button type="button" aria-pressed={device === 'mob'} onClick={() => setDevice('mob')}>Mobile</button>
            </div> : <div className="seg"><button type="button" onClick={() => copy(cur?.html || preview)}>Copy</button><button type="button" onClick={download} disabled={!preview}>Download</button></div>}
          </div>
          <div className="pstage">
            {!preview && <div className="pempty"><svg viewBox="0 0 512 512" aria-hidden="true"><path d="M146 410V236a110 110 0 0 1 220 0v174" fill="none" stroke="#3a3a40" strokeWidth="30" strokeLinecap="round"/><path d="M256 214c6 38 16 48 54 54-38 6-48 16-54 54-6-38-16-48-54-54 38-6 48-16 54-54z" fill="#5ef2c8"/></svg><p>Your page appears here while it is being written.</p></div>}
            {preview && tab === 'preview' && <div className={'frame ' + device}>
              <iframe ref={frameRef} title="Preview" sandbox="allow-scripts allow-forms allow-modals allow-popups" srcDoc={withCatcher(preview)} />
            </div>}
            {preview && tab === 'code' && <pre className="codeview"><code>{cur?.html || preview}</code></pre>}
            {busy && <div className="scan" aria-hidden="true" />}
          </div>
          {liveErr.length > 0 && !busy && tab === 'preview' && <div className="errbar"><b>{liveErr.length} error{liveErr.length > 1 ? 's' : ''} in the page</b><span>{liveErr[0]}</span><button className="btn sm" type="button" onClick={() => run('Fix these errors: ' + liveErr.join(' | '))}>Ask to fix</button></div>}
        </section>
        </>)}
      </div>
      <div className={'toast' + (toast ? ' on' : '')} role="status">{toast}</div>
    </div>
  );
}
