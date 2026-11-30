'use client';
// Cyber Week banner (top of every page, inside the site header) + section for the homepage. Both read the CYBERWEEK promo in lib/checkout.js
// and only show while it's running (checked on the visitor's clock, since the homepage is prerendered).
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { CHECKOUT, promoTiers, promoPct, fmt, productById } from '@/lib/checkout';
import { totalFor } from '@/lib/catalog';

const CYBER = CHECKOUT.promos.find(p => p.code === 'CYBERWEEK');
const live = () => !!CYBER && Date.now() >= Date.parse(CYBER.starts) && Date.now() < Date.parse(CYBER.ends);

function useCyber() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    setOn(live());
    // switch off on its own after Friday 11:59 PM PST if the page is left open
    const t = setInterval(() => setOn(live()), 60000);
    return () => clearInterval(t);
  }, []);
  return on;
}

const pctOf = r => Math.round(r * 100) + '%';
const range = (tiers, i) => tiers[i + 1] ? `${fmt(tiers[i][0])}–${fmt(tiers[i + 1][0] - 1)}` : `${fmt(tiers[i][0])}+`;

/** online orders that land in each tier (prices from the catalog, so they stay correct) */
const EXAMPLES = [['mag25', 4], ['mag25', 10], ['mag25', 25]].map(([id, qty]) => {
  const p = productById(id);
  const before = Math.round(totalFor(p, qty) * 100);
  const rate = promoPct(CYBER, before);
  return { label: `${qty} × ${p.name}`, before, rate, after: before - Math.round(before * rate) };
});

/** Sale strip at the top of the fixed site header, on every page. While it shows, <html> gets the
    `cm-on` class and `--cm-h` (the strip's height) so page content moves down to clear it. */
export function CyberBanner() {
  const on = useCyber();
  const ref = useRef(null);
  useEffect(() => {
    const root = document.documentElement;
    if (!on) { root.classList.remove('cm-on'); return; }
    const fit = () => root.style.setProperty('--cm-h', (ref.current?.offsetHeight || 0) + 'px');
    root.classList.add('cm-on');
    fit();
    window.addEventListener('resize', fit);
    return () => { window.removeEventListener('resize', fit); root.classList.remove('cm-on'); };
  }, [on]);
  if (!on) return null;
  return (
    <Link ref={ref} className="cm-banner" href="/#cyber-week">
      <b>Cyber Week</b>
      <span>{pctOf(promoTiers(CYBER)[0][1])}–{pctOf(promoTiers(CYBER).at(-1)[1])} off online orders with code <code>{CYBER.code}</code></span>
      <small>Mon, Nov 30 – Fri, Dec 4 · ends Friday 11:59 PM PST (Reno time)</small>
    </Link>
  );
}

export function CyberSection() {
  const on = useCyber();
  if (!on) return null;
  const tiers = promoTiers(CYBER);
  return (
    <section className="pad cm-section dark grain" id="cyber-week">
      <div className="wrap">
        <span className="eyebrow">Online only · Monday, Nov 30 – Friday, Dec 4</span>
        <h2 style={{ marginTop: '14px' }}>
          Cyber <span className="script" style={{ textTransform: 'none' }}>Week</span>
        </h2>
        <p className="lead">
          The more you order, the more you save. Enter <b className="cm-code">{CYBER.code}</b> at checkout and the right discount is applied automatically. Ends Friday, December 4 at 11:59 PM PST.
        </p>
        <div className="cm-tiers">
          {tiers.map(([, r], i) => (
            <div className="cm-tier" key={i}>
              <strong>{pctOf(r)} off</strong>
              <span>Orders {range(tiers, i)}</span>
            </div>
          ))}
        </div>
        <ul className="cm-examples">
          {EXAMPLES.map(e => (
            <li key={e.label}>{e.label}: <s>{fmt(e.before)}</s> <b>{fmt(e.after)}</b> <small>({pctOf(e.rate)} off)</small></li>
          ))}
        </ul>
        <p className="cm-fine">
          Based on your product subtotal before the discount, tax and shipping. Online orders only (not live pop-up orders). Tax is figured on the discounted price; shipping isn&apos;t discounted.
        </p>
        <div className="hero-ctas">
          <Link href="/catalog" className="btn btn-orange">Shop the catalog</Link>
          <Link href="/studio" className="btn btn-ghost"><span>Design yours first</span></Link>
        </div>
      </div>
    </section>
  );
}
