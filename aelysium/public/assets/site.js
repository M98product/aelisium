/* Aelysium — shared script for every page */
const CA = ""; // ← colle ici le contrat de $AELYSIUM quand il est lancé (une seule fois, valable pour tout le site)
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(hover:hover) and (pointer:fine)').matches;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const esc = v => String(v).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ua = navigator.userAgent, os = /Win/.test(ua) ? 'w' : /Linux/.test(ua) && !/Android/.test(ua) ? 'l' : 'm';
let px = innerWidth / 2, py = innerHeight / 2;

const toast = t => { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(e._t); e._t = setTimeout(() => e.classList.remove('on'), 1600); };
const copy = async t => { try { await navigator.clipboard.writeText(t); toast('Copied'); } catch (e) { toast('Copy blocked: select it by hand'); } };
const short = a => a.length > 12 ? a.slice(0, 6) + '…' + a.slice(-4) : a;

/* contract address everywhere */
$$('.caTxt').forEach(e => e.textContent = CA ? short(CA) : 'Soon');
$$('.caFull').forEach(e => e.textContent = CA || 'Not deployed yet');
document.addEventListener('click', e => { if (e.target.closest('.caBtn')) CA ? copy(CA) : toast('Contract address coming soon'); });

/* copy buttons on code blocks: <button data-copy="#id"> or data-copy-text */
document.addEventListener('click', e => {
  const b = e.target.closest('[data-copy]'); if (!b) return;
  const t = b.dataset.copy.startsWith('#') ? $(b.dataset.copy)?.textContent : b.closest('.code')?.querySelector('code')?.textContent;
  if (t) copy(t.trim());
});

/* reveal on scroll, with stagger helper */
const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), {threshold: .12});
const watch = () => $$('.rv:not([data-w])').forEach(e => { e.dataset.w = 1; io.observe(e); });
const stagger = sel => $$(sel).forEach(box => [...box.children].forEach((c, i) => { c.style.setProperty('--d', (i * .07) + 's'); c.classList.add('rv'); }));

/* count-up for any .cnt[data-to] (supports decimals via data-dec) */
const cio = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return; cio.unobserve(e.target);
  const el = e.target, to = +el.dataset.to, dec = +(el.dataset.dec || 0), t0 = performance.now(), dur = 1600;
  const fmt = v => v.toLocaleString('en-US', {minimumFractionDigits: dec, maximumFractionDigits: dec});
  if (reduce) { el.textContent = fmt(to); return; }
  const step = n => { const k = Math.min(1, (n - t0) / dur); el.textContent = fmt(to * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}), {threshold: .5});
const counts = () => $$('.cnt:not([data-c])').forEach(e => { e.dataset.c = 1; cio.observe(e); });

/* svg line drawings: any .draw svg draws itself when revealed */
const drawLines = () => $$('.draw svg *').forEach(el => { try { el.style.setProperty('--len', Math.ceil(el.getTotalLength()) || 400); } catch (e) {} });

/* 3D tilt */
const tilt = sel => { if (!fine || reduce) return; $$(sel).forEach(c => {
  c.addEventListener('pointermove', e => { const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    c.style.transform = `perspective(900px) rotateX(${(.5 - y) * 8}deg) rotateY(${(x - .5) * 10}deg) translateY(-4px)`; c.style.setProperty('--mx', x * 100 + '%'); c.style.setProperty('--my', y * 100 + '%'); });
  c.addEventListener('pointerleave', () => c.style.transform = '');
}); };

/* scroll progress */
const prog = $('#prog');
const onScroll = () => { const h = document.documentElement; prog.style.transform = `scaleX(${h.scrollTop / Math.max(1, h.scrollHeight - h.clientHeight)})`; $('nav').classList.toggle('sc', h.scrollTop > 10); };
addEventListener('scroll', onScroll, {passive: true});

/* cursor glow, dot, magnetic buttons (delegated, works on buttons added later) */
addEventListener('pointermove', e => { px = e.clientX; py = e.clientY; });
if (fine && !reduce) {
  document.body.classList.add('cur');
  const glow = $('#glow'), dot = $('#dot'); let gx = px, gy = py;
  addEventListener('pointermove', () => dot.style.transform = `translate(${px}px,${py}px)`);
  const follow = () => { gx += (px - gx) * .08; gy += (py - gy) * .08; glow.style.transform = `translate(${gx}px,${gy}px)`; requestAnimationFrame(follow); };
  follow();
  document.addEventListener('pointerover', e => dot.classList.toggle('big', !!e.target.closest('a,button,summary,.cap,input,select,textarea')));
  document.addEventListener('pointermove', e => { const b = e.target.closest('.btn'); if (!b) return; const r = b.getBoundingClientRect(); b.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * .18}px,${(e.clientY - r.top - r.height / 2) * .3}px)`; });
  document.addEventListener('pointerout', e => { const b = e.target.closest('.btn'); if (b && !b.contains(e.relatedTarget)) b.style.transform = ''; });
}

/* mobile menu */
$('#menuBtn')?.addEventListener('click', () => { const o = document.body.classList.toggle('menu'); $('#menuBtn').setAttribute('aria-expanded', o); });
$$('.mmenu a').forEach(a => a.addEventListener('click', () => document.body.classList.remove('menu')));

/* page-header sky: drifting stars + shooting stars on any canvas.sky */
$$('canvas.sky').forEach(cv => {
  const cx = cv.getContext('2d'); let W = 0, H = 0, st = [], sh = [];
  const size = () => { const d = Math.min(devicePixelRatio || 1, 2); W = cv.clientWidth; H = cv.clientHeight; cv.width = W * d; cv.height = H * d; cx.setTransform(d, 0, 0, d, 0, 0);
    st = Array.from({length: Math.round(W * H / 5200)}, () => ({x: Math.random() * W, y: Math.random() * H, r: Math.random() * 1.3 + .3, p: Math.random() * 6, z: Math.random() * .8 + .2})); };
  new ResizeObserver(size).observe(cv);
  const fr = t => { t /= 1000; cx.clearRect(0, 0, W, H);
    const r0 = cv.getBoundingClientRect(), ox = ((px - r0.left) / Math.max(1, W) - .5) * 20, oy = ((py - r0.top) / Math.max(1, H) - .5) * 12;
    for (const s of st) { cx.globalAlpha = (.25 + .6 * Math.abs(Math.sin(t * .9 + s.p))) * s.z; cx.fillStyle = s.z > .8 ? '#ffffff' : '#8e9098';
      cx.beginPath(); cx.arc((s.x - ox * s.z + t * 4 * s.z) % W, s.y - oy * s.z, s.r, 0, 6.283); cx.fill(); }
    if (Math.random() < .01 && sh.length < 2) sh.push({x: W * (.3 + Math.random() * .7), y: Math.random() * H * .5, vx: -(6 + Math.random() * 5), vy: 2 + Math.random() * 2, l: 1});
    sh = sh.filter(s => { s.x += s.vx; s.y += s.vy; s.l -= .02; const g = cx.createLinearGradient(s.x, s.y, s.x - s.vx * 12, s.y - s.vy * 12);
      g.addColorStop(0, 'rgba(234,255,248,' + s.l + ')'); g.addColorStop(1, 'rgba(94,242,200,0)'); cx.globalAlpha = 1; cx.strokeStyle = g; cx.lineWidth = 1.5;
      cx.beginPath(); cx.moveTo(s.x, s.y); cx.lineTo(s.x - s.vx * 12, s.y - s.vy * 12); cx.stroke(); return s.l > 0; });
    if (!reduce) requestAnimationFrame(fr); };
  requestAnimationFrame(fr);
});

/* run the shared passes once the page script has rendered its content */
const ready = () => { drawLines(); watch(); counts(); onScroll(); };
addEventListener('DOMContentLoaded', ready);
addEventListener('load', ready);
