'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPublicClient, createWalletClient, http, formatEther, parseEther, isAddress, getAddress } from 'viem';
import { privateKeyToAccount, generatePrivateKey } from 'viem/accounts';
import QRCode from 'qrcode';
import Top from './Top';
import { elysium, NETWORK, EXPLORER } from '@/lib/elysium';

const K_WALLET = 'aelysium.wallet', K_LIMITS = 'aelysium.limits', K_SPENT = 'aelysium.spent', K_TXS = 'aelysium.txs';
const ls = {
  get: (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } },
  del: k => { try { localStorage.removeItem(k); } catch {} },
};
const b64 = u8 => btoa(String.fromCharCode(...u8));
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
async function deriveKey(pass, salt) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 310000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
async function encryptPk(pk, pass) {
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await deriveKey(pass, salt), new TextEncoder().encode(pk)));
  return { salt: b64(salt), iv: b64(iv), ct: b64(ct) };
}
async function decryptPk(w, pass) {
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(w.iv) }, await deriveKey(pass, unb64(w.salt)), unb64(w.ct));
  return new TextDecoder().decode(pt);
}
const today = () => new Date().toISOString().slice(0, 10);
const fmt = (wei, d = 4) => { const n = Number(formatEther(wei ?? 0n)); return n.toLocaleString('en-US', { maximumFractionDigits: d }); };
const short = a => a ? a.slice(0, 6) + '…' + a.slice(-4) : '';
const normPk = s => { s = s.trim(); if (!s.startsWith('0x')) s = '0x' + s; return /^0x[0-9a-fA-F]{64}$/.test(s) ? s : null; };

export default function WalletApp() {
  const [stored, setStored] = useState(undefined);
  const [account, setAccount] = useState(null);
  const [mode, setMode] = useState('create');
  const [f, setF] = useState({});
  const [msg, setMsg] = useState({});
  const [bal, setBal] = useState(null);
  const [rpcErr, setRpcErr] = useState('');
  const [limits, setLimits] = useState({ daily: '5', askAbove: '0.5' });
  const [spent, setSpent] = useState({ day: today(), amount: '0' });
  const [txs, setTxs] = useState([]);
  const [confirm, setConfirm] = useState(null);
  const [showQr, setShowQr] = useState(false);
  const [qr, setQr] = useState('');
  const [reveal, setReveal] = useState('');
  const [toast, setToast] = useState('');
  const [busy, setBusy] = useState(false);
  const pkRef = useRef(null);

  const rpcUrl = typeof location !== 'undefined' ? location.origin + '/api/rpc' : '/api/rpc';
  const pub = useMemo(() => createPublicClient({ chain: elysium, transport: http(rpcUrl) }), [rpcUrl]);

  useEffect(() => {
    setStored(ls.get(K_WALLET, null)); setLimits(ls.get(K_LIMITS, { daily: '5', askAbove: '0.5' }));
    const s = ls.get(K_SPENT, { day: today(), amount: '0' }); setSpent(s.day === today() ? s : { day: today(), amount: '0' });
    setTxs(ls.get(K_TXS, []));
  }, []);
  useEffect(() => {
    if (!stored?.address) return;
    let live = true;
    const tick = async () => {
      try { const b = await pub.getBalance({ address: stored.address }); if (live) { setBal(b); setRpcErr(''); } }
      catch (e) { if (live) setRpcErr(e.shortMessage || e.message || 'RPC error'); }
    };
    tick(); const t = setInterval(tick, 5000);
    return () => { live = false; clearInterval(t); };
  }, [stored?.address, pub]);
  useEffect(() => { if (showQr && stored?.address) QRCode.toDataURL(stored.address, { margin: 1, width: 360 }).then(setQr).catch(() => setQr('')); }, [showQr, stored?.address]);

  const flash = t => { setToast(t); clearTimeout(flash.t); flash.t = setTimeout(() => setToast(''), 1800); };
  const copy = async t => { try { await navigator.clipboard.writeText(t); flash('Copied'); } catch { flash('Copy blocked'); } };
  const set = k => e => setF(o => ({ ...o, [k]: e.target.value }));
  const lock = () => { pkRef.current = null; setAccount(null); setReveal(''); setF({}); };

  const create = async e => {
    e.preventDefault(); setMsg({});
    let pk = null;
    if (mode === 'import') { pk = normPk(f.pk || ''); if (!pk) return setMsg({ err: 'That is not a valid private key (64 hex characters).' }); }
    if ((f.p1 || '').length < 8) return setMsg({ err: 'Use a password of at least 8 characters.' });
    if (f.p1 !== f.p2) return setMsg({ err: 'The two passwords do not match.' });
    setBusy(true);
    try {
      pk = pk || generatePrivateKey();
      const acc = privateKeyToAccount(pk);
      const w = { v: 1, address: acc.address, created: Date.now(), ...(await encryptPk(pk, f.p1)) };
      if (!ls.set(K_WALLET, w)) throw new Error('This browser blocked storage, so the wallet cannot be saved.');
      pkRef.current = pk; setStored(w); setAccount(acc); setF({});
      setMsg({ ok: mode === 'import' ? 'Wallet imported.' : 'Wallet created. Back up its private key now: Security → Show private key.' });
    } catch (er) { setMsg({ err: er.message }); } finally { setBusy(false); }
  };
  const unlock = async e => {
    e.preventDefault(); setMsg({}); setBusy(true);
    try { const pk = await decryptPk(stored, f.pass || ''); pkRef.current = pk; setAccount(privateKeyToAccount(pk)); setF({}); }
    catch { setMsg({ err: 'Wrong password.' }); } finally { setBusy(false); }
  };
  const forget = () => {
    if (f.forget !== 'REMOVE') return setMsg({ err: 'Type REMOVE to confirm.' });
    ls.del(K_WALLET); ls.del(K_TXS); lock(); setStored(null); setBal(null); setTxs([]); setMsg({ ok: 'Wallet removed from this browser.' });
  };

  const prepare = async e => {
    e.preventDefault(); setMsg({});
    const to = (f.to || '').trim();
    if (!isAddress(to)) return setMsg({ err: 'That is not a valid address.' });
    let value; try { value = parseEther((f.amt || '').trim()); } catch { return setMsg({ err: 'Enter an amount, like 0.1' }); }
    if (value <= 0n) return setMsg({ err: 'Amount must be more than 0.' });
    setBusy(true);
    try {
      const fees = await pub.estimateFeesPerGas();
      const gas = await pub.estimateGas({ account: account.address, to: getAddress(to), value });
      const fee = gas * fees.maxFeePerGas;
      const b = bal ?? await pub.getBalance({ address: account.address });
      if (value + fee > b) return setMsg({ err: `Not enough HYPE. You need ${fmt(value + fee, 6)} including the network fee.` });
      const s = spent.day === today() ? spent : { day: today(), amount: '0' };
      const after = Number(s.amount) + Number(formatEther(value));
      if (limits.daily && after > Number(limits.daily)) return setMsg({ err: `This would pass your daily cap of ${limits.daily} HYPE (already sent today: ${Number(s.amount)}). Raise it in Limits if you mean it.` });
      setConfirm({ to: getAddress(to), value, gas, fees, fee, needPass: limits.askAbove !== '' && Number(formatEther(value)) > Number(limits.askAbove) });
    } catch (er) { setMsg({ err: er.shortMessage || er.message }); } finally { setBusy(false); }
  };
  const send = async () => {
    const c = confirm; setMsg({});
    if (c.needPass) { try { await decryptPk(stored, f.cpass || ''); } catch { return setMsg({ cerr: 'Wrong password.' }); } }
    setBusy(true);
    try {
      const wc = createWalletClient({ account: privateKeyToAccount(pkRef.current), chain: elysium, transport: http(rpcUrl) });
      const hash = await wc.sendTransaction({ to: c.to, value: c.value, gas: c.gas, maxFeePerGas: c.fees.maxFeePerGas, maxPriorityFeePerGas: c.fees.maxPriorityFeePerGas });
      const s = spent.day === today() ? spent : { day: today(), amount: '0' };
      const ns = { day: today(), amount: String(Number(s.amount) + Number(formatEther(c.value))) }; setSpent(ns); ls.set(K_SPENT, ns);
      const tx = { hash, to: c.to, amount: formatEther(c.value), status: 'p', time: Date.now() };
      setTxs(t => { const n = [tx, ...t].slice(0, 50); ls.set(K_TXS, n); return n; });
      setConfirm(null); setF(o => ({ ...o, to: '', amt: '', cpass: '' })); setMsg({ ok: 'Sent. Waiting for the block…' });
      const r = await pub.waitForTransactionReceipt({ hash, timeout: 60000 }).catch(() => null);
      const st = r ? (r.status === 'success' ? 's' : 'f') : 'p';
      setTxs(t => { const n = t.map(x => x.hash === hash ? { ...x, status: st } : x); ls.set(K_TXS, n); return n; });
      setMsg(st === 's' ? { ok: 'Confirmed onchain.' } : st === 'f' ? { err: 'The transaction failed onchain.' } : { ok: 'Sent. Still waiting for confirmation.' });
    } catch (er) { setMsg({ cerr: er.shortMessage || er.message }); } finally { setBusy(false); }
  };
  const setMax = async () => {
    try {
      const fees = await pub.estimateFeesPerGas(); const fee = 21000n * fees.maxFeePerGas * 2n;
      const v = (bal ?? 0n) - fee; setF(o => ({ ...o, amt: v > 0n ? formatEther(v) : '0' }));
    } catch { flash('Could not estimate the fee'); }
  };
  const saveLimits = e => { e.preventDefault(); const l = { daily: (f.daily ?? limits.daily).trim(), askAbove: (f.ask ?? limits.askAbove).trim() };
    if ([l.daily, l.askAbove].some(v => v !== '' && !(Number(v) >= 0))) return setMsg({ err: 'Limits must be numbers (or empty for none).' });
    setLimits(l); ls.set(K_LIMITS, l); setMsg({ ok: 'Limits saved.' }); };
  const showKey = async e => { e.preventDefault(); try { setReveal(await decryptPk(stored, f.rpass || '')); setF(o => ({ ...o, rpass: '' })); } catch { setMsg({ err: 'Wrong password.' }); } };

  const netBadge = <span className={'net' + (NETWORK === 'testnet' ? ' test' : '')}><i />{elysium.name} · chain {elysium.id}</span>;
  const usedPct = limits.daily ? Math.min(100, (Number(spent.day === today() ? spent.amount : 0) / Number(limits.daily)) * 100) : 0;

  return (
    <>
      <Top active="wallet">{account && <button className="btn sm" type="button" onClick={lock}>Lock</button>}</Top>
      <main className="wwrap">
        <div className="whead"><div><h1>Wallet</h1><p className="muted" style={{ margin: '8px 0 0' }}>Self-custody HYPE wallet on Elysium. The key is encrypted with your password and never leaves this browser.</p></div>{netBadge}</div>
        {msg.ok && <p className="ok">{msg.ok}</p>}
        {msg.err && <p className="err">{msg.err}</p>}

        {stored === undefined && <p className="muted">Loading…</p>}

        {stored === null && (
          <div className="wgrid">
            <form className="card" onSubmit={create}>
              <div className="tabs2" role="tablist">
                <button type="button" role="tab" aria-selected={mode === 'create'} onClick={() => setMode('create')}>Create new</button>
                <button type="button" role="tab" aria-selected={mode === 'import'} onClick={() => setMode('import')}>Import</button>
              </div>
              {mode === 'import' && <div className="fld"><label htmlFor="pk">Private key</label><input id="pk" type="password" autoComplete="off" spellCheck={false} value={f.pk || ''} onChange={set('pk')} placeholder="0x…" /><span className="hint">Only import a key you control. It is encrypted before it is saved.</span></div>}
              <div className="fld"><label htmlFor="p1">Password</label><input id="p1" type="password" autoComplete="new-password" value={f.p1 || ''} onChange={set('p1')} /><span className="hint">At least 8 characters. It unlocks the wallet on this browser.</span></div>
              <div className="fld"><label htmlFor="p2">Repeat password</label><input id="p2" type="password" autoComplete="new-password" value={f.p2 || ''} onChange={set('p2')} /></div>
              <button className="btn pri wide" disabled={busy}>{busy ? 'Encrypting…' : mode === 'create' ? 'Create wallet' : 'Import wallet'}</button>
            </form>
            <div className="card">
              <h2>How it works</h2>
              <ul className="muted" style={{ paddingLeft: 18, display: 'grid', gap: 8, margin: '12px 0 0' }}>
                <li>The private key is created in your browser and encrypted with your password (AES-256, PBKDF2).</li>
                <li>Aelysium servers never receive it. They only relay signed transactions to Elysium.</li>
                <li>If you lose both the password and the backed-up key, nobody can recover the funds.</li>
                <li>Gas is paid in HYPE. Bridge HYPE from HyperEVM to Elysium to fund it.</li>
              </ul>
            </div>
          </div>
        )}

        {stored && !account && (
          <div className="wgrid">
            <form className="card" onSubmit={unlock}>
              <h2>Unlock</h2><p className="sub mono">{short(stored.address)}</p>
              <div className="fld"><label htmlFor="pass">Password</label><input id="pass" type="password" autoComplete="current-password" autoFocus value={f.pass || ''} onChange={set('pass')} /></div>
              <button className="btn pri wide" disabled={busy}>{busy ? 'Unlocking…' : 'Unlock'}</button>
            </form>
            <div className="card">
              <h2>Balance</h2>
              <div className="bal">{bal === null ? '—' : fmt(bal)}<small>HYPE</small></div>
              {rpcErr && <p className="err small">{rpcErr}</p>}
              <div className="addr"><code>{stored.address}</code><button className="btn sm" type="button" onClick={() => copy(stored.address)}>Copy</button></div>
            </div>
          </div>
        )}

        {stored && account && (
          <div className="wgrid">
            <div style={{ display: 'grid', gap: 16, alignContent: 'start' }}>
              <div className="card">
                <h2>Balance</h2>
                <div className="bal">{bal === null ? '—' : fmt(bal)}<small>HYPE</small></div>
                {rpcErr && <p className="err small">Can't reach Elysium: {rpcErr}</p>}
                <div className="addr"><code>{account.address}</code><button className="btn sm" type="button" onClick={() => copy(account.address)}>Copy</button></div>
                <div className="acts">
                  <button className="btn" type="button" onClick={() => setShowQr(s => !s)}>{showQr ? 'Hide QR' : 'Receive'}</button>
                  <a className="btn" href="#send">Send</a>
                  {EXPLORER ? <a className="btn" href={`${EXPLORER}/address/${account.address}`} target="_blank" rel="noopener">Explorer</a> : <a className="btn" href="#limits">Limits</a>}
                </div>
                {showQr && (qr ? <img className="qr" src={qr} alt={'QR code for ' + account.address} /> : <p className="muted small">Drawing QR…</p>)}
              </div>
              <form className="card" id="send" onSubmit={prepare}>
                <h2>Send HYPE</h2><p className="sub">Every send shows a summary first. Onchain transfers are final.</p>
                <div className="fld"><label htmlFor="to">To</label><input id="to" autoComplete="off" spellCheck={false} placeholder="0x…" value={f.to || ''} onChange={set('to')} /></div>
                <div className="fld"><label htmlFor="amt">Amount (HYPE)</label><div className="row"><input id="amt" inputMode="decimal" placeholder="0.0" value={f.amt || ''} onChange={set('amt')} /><button className="btn" type="button" onClick={setMax}>Max</button></div></div>
                <button className="btn pri wide" disabled={busy}>{busy ? 'Checking…' : 'Review'}</button>
              </form>
              <div className="card">
                <h2>Activity</h2><p className="sub">Sends made from this browser.</p>
                {txs.length === 0 ? <p className="muted small">Nothing yet.</p> : <div className="txs">{txs.map(t => (
                  <div className="tx" key={t.hash}><span className="ic">↗</span><div><b>{Number(t.amount).toLocaleString('en-US', { maximumFractionDigits: 6 })} HYPE → {short(t.to)}</b>
                    {EXPLORER ? <a href={`${EXPLORER}/tx/${t.hash}`} target="_blank" rel="noopener"><span>{t.hash}</span></a> : <span title={t.hash}>{t.hash}</span>}</div>
                    <span className={'st ' + t.status}>{t.status === 's' ? 'confirmed' : t.status === 'f' ? 'failed' : 'pending'}</span></div>))}</div>}
              </div>
            </div>
            <div style={{ display: 'grid', gap: 16, alignContent: 'start' }}>
              <form className="card" id="limits" onSubmit={saveLimits}>
                <h2>Spending limits</h2><p className="sub">Apply to every send from this wallet, including the agent's.</p>
                <div className="fld"><label htmlFor="daily">Daily cap (HYPE)</label><input id="daily" inputMode="decimal" value={f.daily ?? limits.daily} onChange={set('daily')} placeholder="no cap" />
                  {limits.daily && <><div className="meterbar"><i style={{ width: usedPct + '%' }} /></div><span className="hint">{Number(spent.day === today() ? spent.amount : 0).toLocaleString('en-US', { maximumFractionDigits: 6 })} of {limits.daily} HYPE sent today</span></>}</div>
                <div className="fld"><label htmlFor="ask">Ask for password above (HYPE)</label><input id="ask" inputMode="decimal" value={f.ask ?? limits.askAbove} onChange={set('ask')} placeholder="always ask" /></div>
                <button className="btn wide">Save limits</button>
              </form>
              <div className="card">
                <h2>Security</h2><p className="sub">Back up the private key somewhere offline. Anyone with it controls the funds.</p>
                {!reveal ? <form onSubmit={showKey}><div className="fld"><label htmlFor="rp">Password to show the key</label><input id="rp" type="password" autoComplete="current-password" value={f.rpass || ''} onChange={set('rpass')} /></div><button className="btn wide">Show private key</button></form>
                  : <><div className="wwarn">Never share this. Aelysium will never ask for it.</div><div className="addr"><code style={{ whiteSpace: 'normal', wordBreak: 'break-all' }}>{reveal}</code></div><div className="acts" style={{ gridTemplateColumns: '1fr 1fr' }}><button className="btn" type="button" onClick={() => copy(reveal)}>Copy</button><button className="btn" type="button" onClick={() => setReveal('')}>Hide</button></div></>}
                <div className="fld" style={{ marginTop: 22 }}><label htmlFor="fg">Remove from this browser — type REMOVE</label><div className="row"><input id="fg" value={f.forget || ''} onChange={set('forget')} autoComplete="off" /><button className="btn danger" type="button" onClick={forget}>Remove</button></div><span className="hint">The funds stay onchain. You need the private key to get them back.</span></div>
              </div>
            </div>
          </div>
        )}

        {confirm && (
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="ct" onClick={e => { if (e.target === e.currentTarget && !busy) setConfirm(null); }}>
            <div className="card">
              <h2 id="ct">Confirm send</h2>
              <dl className="kv">
                <dt>To</dt><dd>{confirm.to}</dd>
                <dt>Amount</dt><dd>{formatEther(confirm.value)} HYPE</dd>
                <dt>Network fee (max)</dt><dd>{fmt(confirm.fee, 8)} HYPE</dd>
                <dt>Total (max)</dt><dd>{fmt(confirm.value + confirm.fee, 8)} HYPE</dd>
                <dt>Network</dt><dd>{elysium.name}</dd>
              </dl>
              <div className="wwarn">This transfer is final once it is in a block. Check the address.</div>
              {confirm.needPass && <div className="fld"><label htmlFor="cp">Password (above your {limits.askAbove} HYPE limit)</label><input id="cp" type="password" autoFocus value={f.cpass || ''} onChange={set('cpass')} /></div>}
              {msg.cerr && <p className="err">{msg.cerr}</p>}
              <div className="acts" style={{ gridTemplateColumns: '1fr 1fr' }}>
                <button className="btn" type="button" onClick={() => setConfirm(null)} disabled={busy}>Cancel</button>
                <button className="btn pri" type="button" onClick={send} disabled={busy}>{busy ? 'Sending…' : 'Send'}</button>
              </div>
            </div>
          </div>
        )}
      </main>
      <div className={'toast' + (toast ? ' on' : '')} role="status">{toast}</div>
    </>
  );
}
