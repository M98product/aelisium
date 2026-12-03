'use client';
export default function Top({ active, children }) {
  return (
    <header className="atop">
      <a className="abrand" href="/" aria-label="Aelysium home">
        <svg viewBox="0 0 512 512" aria-hidden="true"><defs><linearGradient id="tg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff"/><stop offset="1" stopColor="#8e9098"/></linearGradient></defs><path d="M146 410V236a110 110 0 0 1 220 0v174" fill="none" stroke="url(#tg)" strokeWidth="40" strokeLinecap="round"/><path d="M256 214c6 38 16 48 54 54-38 6-48 16-54 54-6-38-16-48-54-54 38-6 48-16 54-54z" fill="#5ef2c8"/></svg>
        Aelysium
      </a>
      <nav className="alinks">
        <a href="/run" className={active === 'run' ? 'on' : ''}>Build</a>
        <a href="/wallet" className={active === 'wallet' ? 'on' : ''}>Wallet</a>
        <a href="/docs.html">Guide</a>
      </nav>
      <div className="aright">{children}</div>
    </header>
  );
}
