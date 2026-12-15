'use client';
// Special order form (/special-order): mirror keychains and pocket mirrors, ordered and paid online.
// Pick the product → quantity 1–100 (tier pricing; more than 100 = email for a custom quote) → mirror keychain
// options (Tap-to-Connect, hardware, finish; tassel color is ours to match) → upload the design or email it later
// → notes → details, delivery/shipping, card. Under $1,000 is paid in full; $1,000+ pays a 50% deposit.
// The server (/api/special-order) re-prices and re-checks everything.
import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { quote, fmt, CHECKOUT, SHIPPING_SUMMARY, productById, LARGE_ORDER } from '@/lib/checkout';
import { pics, money } from '@/lib/catalog';
import { cleanTapUrl } from '@/lib/bundles';
import { MINOR_NOTE } from '@/lib/consent';
import {
  SPECIAL_KINDS, specialProductId, HARDWARE, FINISHES, TASSEL_NOTE,
  DESIGN_TYPES, DESIGN_ACCEPT, MAX_DESIGN_BYTES
} from '@/lib/special-order';
import QtyPicker from './QtyPicker';
import SquareCard from './SquareCard';

const MAX_QTY = CHECKOUT.specialOrder.maxQty;
const INBOX = CHECKOUT.largeOrder.email;
const METHODS = [
  { id: 'delivery', title: 'Local delivery', sub: `Reno & Sparks · free at ${fmt(CHECKOUT.delivery.minCents)}+, ${fmt(CHECKOUT.delivery.feeCents)} under` },
  { id: 'shipping', title: 'Shipping', sub: `${fmt(CHECKOUT.shipping.flatCents)} flat rate · free out of state at ${fmt(CHECKOUT.shipping.freeOverCents)} and over` }
];
const brandOf = n => /^4/.test(n) ? 'Visa' : /^(5[1-5]|2[2-7])/.test(n) ? 'Mastercard' : /^3[47]/.test(n) ? 'American Express' : /^6(011|5)/.test(n) ? 'Discover' : 'Card';
const groupCard = d => (/^3[47]/.test(d) ? d.replace(/^(\d{0,4})(\d{0,6})(\d{0,5}).*/, '$1 $2 $3') : d.replace(/(\d{4})(?=\d)/g, '$1 ')).trim();
const mb = n => (n / 1024 / 1024).toFixed(1) + ' MB';

export default function SpecialOrder({ initialKind = 'keychain', initialTap = false, initialQty = 1 }) {
  const router = useRouter();
  const [kind, setKind] = useState(SPECIAL_KINDS[initialKind] ? initialKind : 'keychain');
  const [tap, setTap] = useState(!!initialTap);
  const [qty, setQty] = useState(initialQty);
  const [hardware, setHardware] = useState(HARDWARE[0]);
  const [finish, setFinish] = useState(FINISHES[0]);
  const [tapRaw, setTapRaw] = useState('');
  const [designMode, setDesignMode] = useState('upload'); // upload | email
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState('');
  const [fileErr, setFileErr] = useState('');
  const [notes, setNotes] = useState('');
  const [method, setMethod] = useState('delivery');
  const [c, setC] = useState({ name: '', email: '', phone: '', line1: '', line2: '', city: '', state: 'NV', zip: '' });
  const [consent, setConsent] = useState({ social: false, minor: false });
  const [card, setCard] = useState({ number: '', exp: '', cvc: '', zip: '' });
  const [payCfg, setPayCfg] = useState(null);
  const [busy, setBusy] = useState(false);
  const [busyText, setBusyText] = useState('');
  const [err, setErr] = useState('');
  const squareCard = useRef(null);

  useEffect(() => {
    let off = false;
    fetch('/api/checkout/config', { cache: 'no-store' })
      .then(r => r.json())
      .then(cfg => { if (!off) setPayCfg(cfg); })
      .catch(() => { if (!off) setPayCfg({ mode: 'square', error: 'Could not load the payment form. Check your connection and reload the page.' }); });
    return () => { off = true; };
  }, []);
  const isDemo = payCfg?.mode === 'demo';
  const squareOk = payCfg?.mode === 'square' && !payCfg.error;

  // preview of the uploaded design
  useEffect(() => {
    if (!file) { setPreview(''); return; }
    const u = URL.createObjectURL(file); setPreview(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);

  const keychain = kind === 'keychain';
  const isTap = keychain && tap;
  const id = specialProductId(kind, isTap);
  const p = productById(id);
  const q = useMemo(() => quote({ items: [{ id, qty }], method, zip: c.zip, state: c.state, special: true }), [id, qty, method, c.zip, c.state]);
  const line = q.lines[0];
  const deposit = q.balance > 0;
  const tapUrl = cleanTapUrl(tapRaw);
  const hasZip = c.zip.replace(/\D/g, '').length >= 5;
  const digits = card.number.replace(/\D/g, '');
  const gap = q.freeDeliveryGap;
  const set = k => e => setC(v => ({ ...v, [k]: e.target.value }));
  const quoteMail = `mailto:${INBOX}?subject=${encodeURIComponent(`Custom quote: more than ${MAX_QTY} ${SPECIAL_KINDS[kind].label.toLowerCase()}s`)}`;

  // iPhone Safari AutoFill can fill the address without telling React; read the fields back (same as checkout)
  const ADDR = { line1: 'soL1', line2: 'soL2', city: 'soCity', state: 'soState', zip: 'soZip' };
  const syncAddress = () => setC(v => {
    let next = v;
    for (const [k, elId] of Object.entries(ADDR)) {
      const el = document.getElementById(elId); if (!el) continue;
      const val = k === 'state' ? el.value.toUpperCase() : el.value;
      if (val !== v[k]) next = { ...next, [k]: val };
    }
    return next;
  });
  useEffect(() => { const t = setInterval(syncAddress, 1000); return () => clearInterval(t); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  function pickFile(e) {
    const f = e.target.files?.[0];
    setFileErr('');
    if (!f) return setFile(null);
    if (!DESIGN_TYPES[f.type]) { setFile(null); e.target.value = ''; return setFileErr('That file type can’t be uploaded here. Use PNG, JPG, WEBP, GIF or SVG, or choose “Email it after ordering”.'); }
    if (f.size > MAX_DESIGN_BYTES) { setFile(null); e.target.value = ''; return setFileErr(`That file is ${mb(f.size)}; the limit is ${mb(MAX_DESIGN_BYTES)}. Choose “Email it after ordering” to send the full file.`); }
    setFile(f);
  }

  async function pay(e) {
    e.preventDefault();
    setErr('');
    if (q.errors.length) return setErr(q.errors[0]);
    if (isTap && !tapUrl) return setErr('Add your tap link (Instagram, website or booking page).');
    if (designMode === 'upload' && !file) return setErr('Upload your photo or logo, or choose “Email it after ordering”.');
    if (!c.name.trim()) return setErr('Please enter your name.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email.trim())) return setErr('Please enter a valid email.');
    if (!payCfg) return setErr('The payment form is still loading. Please wait a moment.');
    if (payCfg.error) return setErr(payCfg.error);
    if (isDemo) {
      if (digits.length < 12) return setErr('Enter a card number (any number works in demo mode).');
      if (!/^\d{2}\s*\/\s*\d{2}$/.test(card.exp)) return setErr('Enter the expiry as MM/YY.');
      if (!/^\d{3,4}$/.test(card.cvc)) return setErr('Enter the 3 or 4 digit security code.');
    }
    setBusy(true);
    try {
      // 0. card → one-time Square token (checks the card before anything is uploaded)
      let payment;
      if (isDemo) {
        payment = { sourceId: 'cnon:demo-' + Math.random().toString(36).slice(2, 12), brand: brandOf(digits), last4: digits.slice(-4), exp: card.exp.replace(/\s/g, ''), postal: card.zip };
      } else {
        setBusyText('Checking card…');
        const [givenName, ...rest] = c.name.trim().split(/\s+/);
        const t = await squareCard.current?.tokenize({
          amount: (q.dueNow / 100).toFixed(2), currencyCode: 'USD', intent: 'CHARGE',
          customerInitiated: true, sellerKeyedIn: false,
          billingContact: {
            givenName, familyName: rest.join(' ') || undefined, email: c.email || undefined, phone: c.phone || undefined,
            addressLines: [c.line1, c.line2].filter(Boolean), city: c.city || undefined, state: c.state || undefined,
            postalCode: c.zip || undefined, countryCode: 'US'
          }
        });
        if (!t) throw new Error('The card form is still loading. Please wait a moment and try again.');
        payment = { sourceId: t.token, brand: t.brand, last4: t.last4 };
      }
      // 1. upload the design straight to storage (before the card is charged)
      let design = { mode: 'email' };
      if (designMode === 'upload') {
        setBusyText('Uploading your design…');
        const pre = await fetch('/api/special-order/upload', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: file.type }) })
          .then(r => r.json()).catch(() => ({}));
        if (!pre.ok) throw new Error(pre.error || 'Could not upload your design. Please try again.');
        design = { mode: 'upload', name: file.name };
        if (pre.mode === 'storage') {
          const { uploadToSignedUrl } = await import('@/lib/supabase/browser');
          await uploadToSignedUrl(pre.bucket, pre.path, pre.token, file);
          design.path = pre.path;
        }
      }
      setBusyText(deposit ? 'Processing deposit…' : 'Processing payment…');
      const res = await fetch('/api/special-order', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          options: { kind, tap: isTap, hardware, finish }, qty, method,
          tapUrl: isTap ? tapUrl : '',
          design, note: notes,
          customer: { name: c.name, email: c.email, phone: c.phone },
          address: { line1: c.line1, line2: c.line2, city: c.city, state: c.state, zip: c.zip },
          consent: { social: !!consent.social, minor: !!consent.minor },
          payment, expectedTotal: q.total
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Payment failed. Please try again.');
      try { sessionStorage.setItem('neeksLastOrder', JSON.stringify(data.order)); } catch { /* ignore */ }
      router.push('/checkout/success?order=' + encodeURIComponent(data.order.order_no));
    } catch (e2) {
      setErr(e2.message === 'Failed to fetch' ? 'Connection problem. Check your connection and try again.' : e2.message);
      setBusy(false);
      setBusyText('');
    }
  }

  return (
    <form className="co so" onSubmit={pay} noValidate onBlurCapture={syncAddress} onChangeCapture={syncAddress}>
      <div className="co-main">
        {isDemo && (
          <div className="co-demo" role="note">
            <b>Demo checkout</b> No real payment is taken. Any card number is accepted, e.g. <code>4111 1111 1111 1111</code>, any future date, any CVC.
          </div>
        )}
        {squareOk && payCfg.env === 'sandbox' && (
          <div className="co-demo" role="note">
            <b>Square sandbox</b> Test payments only, no real money moves. Use Square&apos;s test card <code>4111 1111 1111 1111</code>, any future date, CVV <code>111</code>, any ZIP.
          </div>
        )}

        <fieldset className="co-step">
          <legend>What are you ordering?</legend>
          <div className="co-methods co-methods-2 so-products" role="radiogroup" aria-label="Product">
            {Object.entries(SPECIAL_KINDS).map(([k, v]) => {
              const sp = productById(v.std);
              return (
                <label key={k} className={'co-method so-product' + (kind === k ? ' on' : '')}>
                  <input type="radio" name="kind" value={k} checked={kind === k} onChange={() => setKind(k)} />
                  <img src={pics(sp)[0]} alt="" />
                  <b>{v.label}</b>
                  <small>{k === 'keychain' ? '2.25" · mirror back, tassel, backer card' : '3" · your design on the back'} · from {money(sp.tiers[sp.tiers.length - 1][1])} each</small>
                </label>
              );
            })}
          </div>
        </fieldset>

        {keychain && (
          <fieldset className="co-step">
            <legend>Mirror keychain options</legend>
            <label className="co-check so-tap">
              <input type="checkbox" checked={tap} onChange={e => setTap(e.target.checked)} />
              <span><b>Add Tap-to-Connect</b> — an NFC chip inside: one tap on a phone opens your link. Uses Tap-to-Connect pricing.</span>
            </label>
            {tap && (
              <div className="field">
                <label htmlFor="soTap">Your tap link <em>*</em></label>
                <input id="soTap" type="url" inputMode="url" autoCapitalize="none" spellCheck="false" maxLength={300} required
                  placeholder="https://instagram.com/yourname" aria-invalid={!!tapRaw.trim() && !tapUrl}
                  value={tapRaw} onChange={e => setTapRaw(e.target.value)} />
                <small className="co-hint">Instagram, website or booking page.{tapUrl && <> <a href={tapUrl} target="_blank" rel="noopener noreferrer">Test your link ↗</a></>}</small>
              </div>
            )}
            <div className="so-opt">
              <small>Hardware</small>
              <div className="fam-seg" role="radiogroup" aria-label="Hardware">
                {HARDWARE.map(h => (
                  <button type="button" key={h} role="radio" aria-checked={hardware === h} className={hardware === h ? 'on' : ''} onClick={() => setHardware(h)}>
                    {h}{h === HARDWARE[0] ? ' (standard)' : ''}
                  </button>
                ))}
              </div>
            </div>
            <div className="so-opt">
              <small>Finish</small>
              <div className="fam-seg" role="radiogroup" aria-label="Finish">
                {FINISHES.map(f => (
                  <button type="button" key={f} role="radio" aria-checked={finish === f} className={finish === f ? 'on' : ''} onClick={() => setFinish(f)}>
                    {f}{f === FINISHES[0] ? ' (standard)' : ''}
                  </button>
                ))}
              </div>
            </div>
            <p className="co-hint co-note"><b>Tassel color:</b> {TASSEL_NOTE}</p>
          </fieldset>
        )}

        <fieldset className="co-step">
          <legend>Quantity</legend>
          <QtyPicker product={p} value={qty} onChange={setQty} maxQty={MAX_QTY} />
          <p className="co-hint">Need more than {MAX_QTY}? <a href={quoteMail}>Email us at {INBOX}</a> for a custom quote.</p>
        </fieldset>

        <fieldset className="co-step">
          <legend>Your photo or logo</legend>
          <div className="co-methods co-methods-2" role="radiogroup" aria-label="Design">
            <label className={'co-method' + (designMode === 'upload' ? ' on' : '')}>
              <input type="radio" name="design" checked={designMode === 'upload'} onChange={() => setDesignMode('upload')} />
              <b>Upload it now</b><small>PNG, JPG, WEBP, GIF or SVG · up to {mb(MAX_DESIGN_BYTES)}</small>
            </label>
            <label className={'co-method' + (designMode === 'email' ? ' on' : '')}>
              <input type="radio" name="design" checked={designMode === 'email'} onChange={() => setDesignMode('email')} />
              <b>Email it after ordering</b><small>Send it to {INBOX} with your order number in the subject line</small>
            </label>
          </div>
          {designMode === 'upload' && (
            <div className="so-upload">
              <input id="soFile" type="file" accept={DESIGN_ACCEPT} onChange={pickFile} className="so-file" />
              <label htmlFor="soFile" className="so-drop">
                {preview ? <img src={preview} alt="Your design" /> : <span>Choose a file</span>}
                <small>{file ? `${file.name} · ${mb(file.size)}` : 'A high-resolution PNG with a transparent background works best.'}</small>
              </label>
              {fileErr && <p className="co-err" role="alert">{fileErr}</p>}
            </div>
          )}
          {designMode === 'email' && (
            <p className="co-hint co-note">After you pay, you&apos;ll get an order number (like <b>NXS-ABC12</b>). Email your photo or logo to <b>{INBOX}</b> with that order number in the subject line. PDF, AI and other design files are fine by email.</p>
          )}
          <p className="co-hint">We&apos;ll email you a <b>free digital mockup</b> to approve before production starts.</p>
        </fieldset>

        <fieldset className="co-step">
          <legend>Notes</legend>
          <div className="field">
            <label htmlFor="soNotes">Anything specific?</label>
            <textarea id="soNotes" rows={4} maxLength={1000} value={notes} onChange={e => setNotes(e.target.value)}
              placeholder={keychain ? 'Tassel color preference, layout, text, a date you need it by…' : 'Layout, text, a date you need it by…'} />
          </div>
        </fieldset>

        <fieldset className="co-step">
          <legend>Your details</legend>
          <div className="field-row">
            <div className="field"><label htmlFor="soName">Full name <em>*</em></label><input id="soName" required autoComplete="name" value={c.name} onChange={set('name')} /></div>
            <div className="field"><label htmlFor="soPhone">Phone</label><input id="soPhone" type="tel" autoComplete="tel" value={c.phone} onChange={set('phone')} /></div>
          </div>
          <div className="field"><label htmlFor="soEmail">Email <em>*</em></label><input id="soEmail" type="email" required autoComplete="email" value={c.email} onChange={set('email')} /></div>
        </fieldset>

        <fieldset className="co-step">
          <legend>Delivery or shipping</legend>
          <div className="co-methods co-methods-2" role="radiogroup">
            {METHODS.map(m => (
              <label key={m.id} className={'co-method' + (method === m.id ? ' on' : '')}>
                <input type="radio" name="method" value={m.id} checked={method === m.id} onChange={() => setMethod(m.id)} />
                <b>{m.title}</b><small>{m.sub}</small>
              </label>
            ))}
          </div>
          {method === 'delivery' && (
            <p className={'co-hint co-note' + (gap > 0 ? ' co-gap' : '')} role="status">
              {gap > 0
                ? <><b>Add {fmt(gap)} more for free local delivery.</b> Local delivery is {fmt(CHECKOUT.delivery.feeCents)} on orders under {fmt(CHECKOUT.delivery.minCents)}. </>
                : <><b>Your local delivery is free.</b> </>}
              Reno &amp; Sparks only, no pickup. {CHECKOUT.delivery.note}
            </p>
          )}
          {method === 'shipping' && <p className="co-hint co-note">{SHIPPING_SUMMARY.shipping}. {SHIPPING_SUMMARY.free}. {SHIPPING_SUMMARY.time}.</p>}
          <p className="co-hint co-note co-timeline"><b>Delivery timeline:</b> {CHECKOUT.production}</p>
          <div className="field"><label htmlFor="soL1">Street address <em>*</em></label><input id="soL1" autoComplete="address-line1" value={c.line1} onChange={set('line1')} /></div>
          <div className="field"><label htmlFor="soL2">Apt / suite</label><input id="soL2" autoComplete="address-line2" value={c.line2} onChange={set('line2')} /></div>
          <div className="field-row co-row3">
            <div className="field"><label htmlFor="soCity">City <em>*</em></label><input id="soCity" autoComplete="address-level2" value={c.city} onChange={set('city')} /></div>
            <div className="field"><label htmlFor="soState">State</label><input id="soState" autoComplete="address-level1" maxLength={2} value={c.state} onChange={e => setC(v => ({ ...v, state: e.target.value.toUpperCase() }))} /></div>
            <div className="field"><label htmlFor="soZip">ZIP <em>*</em></label><input id="soZip" inputMode="numeric" autoComplete="postal-code" maxLength={10} value={c.zip} onChange={set('zip')} /></div>
          </div>
        </fieldset>

        <fieldset className="co-step">
          <legend>Payment</legend>
          <div className="co-perms">
            <label className="co-check">
              <input type="checkbox" checked={consent.social} onChange={e => setConsent(v => ({ ...v, social: e.target.checked }))} />
              <span>You may share photos of my finished order on social media</span>
            </label>
            <label className="co-check">
              <input type="checkbox" checked={consent.minor} onChange={e => setConsent(v => ({ ...v, minor: e.target.checked }))} />
              <span>My design shows a child under 18</span>
            </label>
            {consent.minor && <p className="co-hint">{MINOR_NOTE}</p>}
            <small className="co-hint">Leave a box unticked for “no”.</small>
          </div>
          <p className="co-hint co-note">
            {deposit
              ? <><b>Orders of {LARGE_ORDER} or more pay a 50% deposit today</b> ({fmt(q.dueNow)}). The balance of {fmt(q.balance)} is due before delivery or shipping.</>
              : <>Orders under {LARGE_ORDER} are paid in full today. Orders of {LARGE_ORDER} or more pay a 50% deposit.</>}
          </p>
          {!payCfg && <div className="sq-card"><small className="sq-brand">Loading secure card form…</small></div>}
          {payCfg?.error && <p className="co-err" role="alert">{payCfg.error} Nothing will be charged. Please try again shortly or email us.</p>}
          {squareOk && <SquareCard ref={squareCard} config={payCfg} />}
          {isDemo && <div className="sq-card">
            <div className="sq-card-head"><span>Card</span><span className="sq-mark">▣ Square <i>demo</i></span></div>
            <div className="sq-fields">
              <input className="sq-num" aria-label="Card number" placeholder="Card number" inputMode="numeric" autoComplete="cc-number"
                value={groupCard(digits)} onChange={e => setCard(v => ({ ...v, number: e.target.value.replace(/\D/g, '').slice(0, 19) }))} />
              <input aria-label="Expiry MM/YY" placeholder="MM/YY" inputMode="numeric" autoComplete="cc-exp" maxLength={5}
                value={card.exp} onChange={e => { const d = e.target.value.replace(/\D/g, '').slice(0, 4); setCard(v => ({ ...v, exp: d.length > 2 ? d.slice(0, 2) + '/' + d.slice(2) : d })); }} />
              <input aria-label="Security code" placeholder="CVV" inputMode="numeric" autoComplete="cc-csc" maxLength={4}
                value={card.cvc} onChange={e => setCard(v => ({ ...v, cvc: e.target.value.replace(/\D/g, '').slice(0, 4) }))} />
              <input aria-label="Billing ZIP" placeholder="ZIP" inputMode="numeric" autoComplete="postal-code" maxLength={5}
                value={card.zip} onChange={e => setCard(v => ({ ...v, zip: e.target.value.replace(/\D/g, '').slice(0, 5) }))} />
            </div>
            {digits.length >= 2 && <small className="sq-brand">{brandOf(digits)}</small>}
          </div>}
          {err && <p className="co-err" role="alert">{err}</p>}
          <button className="btn btn-orange co-pay" type="submit" disabled={busy || !payCfg || !!payCfg.error}>
            {busy ? (busyText || 'Processing…') : deposit ? `Pay ${fmt(q.dueNow)} deposit` : `Pay ${fmt(q.dueNow)}`}
          </button>
          <small className="co-fine">Payments are processed securely by Square. Nothing goes into production until you approve your free digital mockup. See our <Link href="/policy">policy</Link>.</small>
        </fieldset>
      </div>

      <aside className="co-side">
        <div className="co-summary">
          <h3>Order summary</h3>
          {line && (
            <ul className="co-lines">
              <li>
                <img src={pics(p)[0]} alt="" />
                <div className="co-line-main">
                  <b>{line.qty} × {line.name}</b>
                  <small>{line.tierNote}</small>
                  {line.nextTier &&<small className="co-next">{line.nextTier}</small>}
                  {keychain && <small>{hardware} hardware · {finish} finish · tassel matched to your design</small>}
                  {isTap && <small>{tapUrl ? `Tap link: ${tapUrl}` : 'Tap link: add it on the left'}</small>}
                  <small>{designMode === 'upload' ? (file ? `Design: ${file.name}` : 'Design: upload it on the left') : 'Design: you’ll email it after ordering'}</small>
                </div>
                <span className="co-line-total">{fmt(line.totalCents)}</span>
              </li>
            </ul>
          )}
          <dl className="co-totals">
            <dt>Subtotal</dt><dd>{fmt(q.subtotal)}</dd>
            <dt>{method === 'delivery' ? 'Local delivery' : 'Shipping'}<small>{q.delivery.label}</small></dt>
            <dd>{q.delivery.amount ? fmt(q.delivery.amount) : 'Free'}</dd>
            <dt>Sales tax<small>{q.tax.rate ? (q.tax.rate * 100).toFixed(3).replace(/0+$/, '') + '%' : hasZip ? '' : 'Added once you enter your ZIP'}</small></dt><dd>{hasZip ? fmt(q.tax.amount) : '—'}</dd>
            <dt className="co-grand">Total</dt><dd className="co-grand">{fmt(q.total)}</dd>
            {deposit && (
              <>
                <dt>Deposit today (50%)</dt><dd>{fmt(q.dueNow)}</dd>
                <dt>Balance before delivery / shipping</dt><dd>{fmt(q.balance)}</dd>
              </>
            )}
          </dl>
          <small className="co-fine">{CHECKOUT.production}</small>
        </div>
      </aside>
    </form>
  );
}
