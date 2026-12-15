'use client';
// Step 3 "Send it": one screen. Details, delivery or shipping + one address block, the photo permissions as two
// checkboxes, the order summary (with the photos uploaded in Step 2, discount code) and the card.
// Photos are NOT uploaded again here: they were uploaded and cropped once in the Merch Studio and kept in this
// browser (lib/photo-store.js); this page uploads those exact print files with the order.
// Delivery: free Reno/Sparks local delivery at $30+, $8 flat under $30 (no minimum order, no pickup), or $8 flat-rate
// shipping (free out of state at $150 and over), plus Nevada sales tax.
// With Square keys set (see lib/payments.js) the card is entered in Square's own secure field; without them it's a demo form.
import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCart, setQty, removeFromCart, clearCart } from '@/lib/cart';
import { quote, fmt, CHECKOUT, SHIPPING_SUMMARY, productById, LARGE_ORDER, needsTapLink } from '@/lib/checkout';
import { pics, isOrderableQty, MAX_CUSTOM_QTY } from '@/lib/catalog';
import { cleanTapUrl } from '@/lib/bundles';
import { MINOR_NOTE } from '@/lib/consent';
import { photoSpec } from '@/lib/shop-photos';
import { loadPhotos, piecesIn } from '@/lib/photo-store';
import SquareCard from './SquareCard';

const METHODS = [
  { id: 'delivery', title: 'Local delivery', sub: `Reno & Sparks · free at ${fmt(CHECKOUT.delivery.minCents)}+, ${fmt(CHECKOUT.delivery.feeCents)} under` },
  { id: 'shipping', title: 'Shipping', sub: `${fmt(CHECKOUT.shipping.flatCents)} flat rate · free out of state at ${fmt(CHECKOUT.shipping.freeOverCents)} and over` }
];

const brandOf = n => /^4/.test(n) ? 'Visa' : /^(5[1-5]|2[2-7])/.test(n) ? 'Mastercard' : /^3[47]/.test(n) ? 'American Express' : /^6(011|5)/.test(n) ? 'Discover' : 'Card';
const groupCard = d => (/^3[47]/.test(d) ? d.replace(/^(\d{0,4})(\d{0,6})(\d{0,5}).*/, '$1 $2 $3') : d.replace(/(\d{4})(?=\d)/g, '$1 ')).trim();
const niceDate = d => { try { return new Date(d + 'T12:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }); } catch { return d; } };

function Explain({ lines }) {
  if (!lines?.length) return null;
  return (
    <details className="co-explain">
      <summary>How this was calculated</summary>
      <ul>{lines.map((l, i) => <li key={i}>{l}</li>)}</ul>
    </details>
  );
}

/** the photos saved in Step 2 for each cart line: { [id]: { photos: [{ print, count, url }], pieces } } */
function useCartPhotos(items) {
  const [map, setMap] = useState({});
  const key = items.map(i => `${i.id}:${i.qty}`).join(',');
  useEffect(() => {
    let off = false; const urls = [];
    (async () => {
      const out = {};
      for (const i of items) {
        if (!photoSpec(i.id)) continue;
        const rec = await loadPhotos(i.id);
        const photos = (rec?.photos || []).filter(p => p.count > 0 && p.print).map(p => { const url = URL.createObjectURL(p.print); urls.push(url); return { ...p, url }; });
        out[i.id] = { photos, pieces: piecesIn({ photos }) };
      }
      if (!off) setMap(out);
    })();
    return () => { off = true; urls.forEach(u => URL.revokeObjectURL(u)); };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return map;
}

export default function Checkout() {
  const router = useRouter();
  const { items, ready } = useCart();
  const [method, setMethod] = useState('delivery');
  const [c, setC] = useState({ name: '', email: '', phone: '', line1: '', line2: '', city: '', state: 'NV', zip: '', note: '' });
  const [card, setCard] = useState({ number: '', exp: '', cvc: '', zip: '' });
  const [busy, setBusy] = useState(false);
  const [busyText, setBusyText] = useState('');
  const [err, setErr] = useState('');
  const [tapLinks, setTapLinks] = useState({}); // typed here only when Step 1 didn't capture one
  const [tapChecked, setTapChecked] = useState({});
  const [consent, setConsent] = useState({ social: false, minor: false }); // two checkboxes, unchecked = no
  const [payCfg, setPayCfg] = useState(null);
  const squareCard = useRef(null);
  const photos = useCartPhotos(items);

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

  // carts saved before custom quantities may hold a quantity that isn't orderable now, and special-order
  // items go through /special-order, not the cart: fix those quietly
  useEffect(() => {
    if (!ready) return;
    items.forEach(i => {
      const p = productById(i.id);
      if (!p || p.special) return removeFromCart(i.id);
      if (!isOrderableQty(p, i.qty)) setQty(i.id, Math.min(MAX_CUSTOM_QTY, Math.max(1, i.qty)));
    });
  }, [items, ready]);

  const [codeInput, setCodeInput] = useState('');
  const [code, setCode] = useState('');
  const q = useMemo(() => quote({ items, method, zip: c.zip, state: c.state, code }), [items, method, c.zip, c.state, code]);
  const applyCode = () => setCode(codeInput.trim().toUpperCase());
  const removeCode = () => { setCode(''); setCodeInput(''); };
  const bigEmail = CHECKOUT.largeOrder.email;
  const set = k => e => setC(v => ({ ...v, [k]: e.target.value }));
  // iPhone Safari AutoFill can drop an address into the fields without telling React, which leaves
  // the ZIP (and so the tax) blank in the order summary. Read the fields back from the page to catch it.
  const ADDR = { line1: 'coL1', line2: 'coL2', city: 'coCity', state: 'coState', zip: 'coZip' };
  const syncAddress = () => setC(v => {
    let next = v;
    for (const [k, id] of Object.entries(ADDR)) {
      const el = document.getElementById(id); if (!el) continue;
      const val = k === 'state' ? el.value.toUpperCase() : el.value;
      if (val !== v[k]) next = { ...next, [k]: val };
    }
    return next;
  });
  useEffect(() => { const t = setInterval(syncAddress, 1000); return () => clearInterval(t); }, []);
  const hasZip = c.zip.replace(/\D/g, '').length >= 5;
  const digits = card.number.replace(/\D/g, '');
  const itemOf = id => items.find(i => i.id === id) || {};
  const tapFor = id => cleanTapUrl(itemOf(id).tapUrl || tapLinks[id]);
  const tapOkFor = id => (itemOf(id).tapUrl && itemOf(id).tapOk) || tapChecked[id];
  const tapLines = q.lines.filter(l => needsTapLink(l.id));
  const photoLines = q.lines.filter(l => photoSpec(l.id));
  const hasPhotos = photoLines.length > 0;
  const gap = q.freeDeliveryGap;

  async function pay(e) {
    e.preventDefault();
    setErr('');
    if (!items.length) return setErr('Your cart is empty.');
    if (q.errors.length) return setErr(q.errors[0]);
    const short = photoLines.find(l => (photos[l.id]?.pieces || 0) !== l.qty);
    if (short) return setErr(`${short.name}: add your photos in the Merch Studio first (tap "Add photos" next to it in your order).`);
    const noLink = tapLines.find(l => !tapFor(l.id));
    if (noLink) return setErr(`Add the tap link for ${noLink.name}.`);
    const unchecked = tapLines.find(l => !tapOkFor(l.id));
    if (unchecked) return setErr(`Open your tap link for ${unchecked.name} and tick the box to confirm it goes to the right page.`);
    if (!payCfg) return setErr('The payment form is still loading. Please wait a moment.');
    if (payCfg.error) return setErr(payCfg.error);
    if (isDemo) {
      if (digits.length < 12) return setErr('Enter a card number (any number works in demo mode).');
      if (!/^\d{2}\s*\/\s*\d{2}$/.test(card.exp)) return setErr('Enter the expiry as MM/YY.');
      if (!/^\d{3,4}$/.test(card.cvc)) return setErr('Enter the 3 or 4 digit security code.');
    }
    setBusy(true);
    try {
      // 0. card → one-time Square token (checks the card details before anything is uploaded)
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
      // 1. upload the print files made in Step 2 straight to storage (before the card is charged)
      let photoPayload = null;
      const all = photoLines.flatMap(l => photos[l.id].photos.map(p => ({ lineId: l.id, p })));
      if (all.length) {
        setBusyText('Preparing photos…');
        const pre = await fetch('/api/checkout/photos', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ count: all.length }) })
          .then(r => r.json()).catch(() => ({}));
        if (!pre.ok) throw new Error(pre.error || 'Could not upload your photos. Please try again.');
        if (pre.mode === 'storage') {
          const { uploadToSignedUrl } = await import('@/lib/supabase/browser');
          let done = 0;
          const queue = all.map((x, i) => ({ ...x, u: pre.uploads[i] }));
          const work = queue.slice();
          const worker = async () => {
            while (work.length) {
              const { p, u } = work.shift();
              await uploadToSignedUrl(pre.bucket, u.path, u.token, p.print);
              setBusyText(`Sending photos ${++done} of ${all.length}…`);
            }
          };
          await Promise.all([worker(), worker(), worker()]);
          const lines = {};
          queue.forEach(({ lineId, p, u }) => (lines[lineId] ||= []).push({ path: u.path, count: p.count }));
          photoPayload = { uploadId: pre.uploadId, lines };
        }
      }
      setBusyText('Processing payment…');
      const needBy = items.filter(i => i.needBy).map(i => `Need ${productById(i.id)?.name || i.id} by ${niceDate(i.needBy)}`);
      const res = await fetch('/api/checkout', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: items.map(i => ({ id: i.id, qty: i.qty, mylar: !!i.mylar })), method,
          customer: { name: c.name, email: c.email, phone: c.phone },
          address: { line1: c.line1, line2: c.line2, city: c.city, state: c.state, zip: c.zip },
          note: [...needBy, c.note].filter(Boolean).join(' · '),
          payment,
          code: q.discount.status === 'applied' ? q.discount.code : '',
          expectedTotal: q.total,
          photos: photoPayload,
          tapLinks: Object.fromEntries(tapLines.map(l => [l.id, tapFor(l.id)])),
          consent: hasPhotos ? { social: !!consent.social, minor: !!consent.minor } : null
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Payment failed. Please try again.');
      try { sessionStorage.setItem('neeksLastOrder', JSON.stringify(data.order)); } catch { /* ignore */ }
      clearCart();
      router.push('/checkout/success?order=' + encodeURIComponent(data.order.order_no));
    } catch (e2) {
      setErr(e2.message === 'Failed to fetch' ? 'Connection problem. Check your connection and try again.' : e2.message);
      setBusy(false);
      setBusyText('');
    }
  }

  if (ready && !items.length) {
    return (
      <div className="co-empty">
        <h2>Your cart is empty</h2>
        <p>Pick a product in the catalog, add your photos in the Merch Studio, and you&apos;ll check out here.</p>
        <Link className="btn btn-orange" href="/catalog">Browse the catalog</Link>
      </div>
    );
  }

  return (
    <form className="co" onSubmit={pay} noValidate onBlurCapture={syncAddress} onChangeCapture={syncAddress}>
      <div className="co-main">
        <p className="co-stepline"><b>Step 3 of 3 · Send it.</b> Your photos are already in (Step 2). Fill this in, check your order and pay.</p>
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
          <legend>Your details</legend>
          <div className="field-row">
            <div className="field"><label htmlFor="coName">Full name <em>*</em></label><input id="coName" required autoComplete="name" value={c.name} onChange={set('name')} /></div>
            <div className="field"><label htmlFor="coPhone">Phone</label><input id="coPhone" type="tel" autoComplete="tel" value={c.phone} onChange={set('phone')} /></div>
          </div>
          <div className="field"><label htmlFor="coEmail">Email <em>*</em></label><input id="coEmail" type="email" required autoComplete="email" value={c.email} onChange={set('email')} /></div>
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
          <div className="field"><label htmlFor="coL1">Street address <em>*</em></label><input id="coL1" autoComplete="address-line1" value={c.line1} onChange={set('line1')} /></div>
          <div className="field"><label htmlFor="coL2">Apt / suite</label><input id="coL2" autoComplete="address-line2" value={c.line2} onChange={set('line2')} /></div>
          <div className="field-row co-row3">
            <div className="field"><label htmlFor="coCity">City <em>*</em></label><input id="coCity" autoComplete="address-level2" value={c.city} onChange={set('city')} /></div>
            <div className="field"><label htmlFor="coState">State</label><input id="coState" autoComplete="address-level1" maxLength={2} value={c.state} onChange={e => setC(v => ({ ...v, state: e.target.value.toUpperCase() }))} /></div>
            <div className="field"><label htmlFor="coZip">ZIP <em>*</em></label><input id="coZip" inputMode="numeric" autoComplete="postal-code" maxLength={10} value={c.zip} onChange={set('zip')} /></div>
          </div>
          <div className="field"><label htmlFor="coNote">Order note</label><input id="coNote" value={c.note} onChange={set('note')} placeholder="Colors, anything we should know" /></div>
        </fieldset>

        <fieldset className="co-step">
          <legend>Payment</legend>
          {hasPhotos && (
            <div className="co-perms">
              <label className="co-check">
                <input type="checkbox" checked={consent.social} onChange={e => setConsent(v => ({ ...v, social: e.target.checked }))} />
                <span>You may share photos of my finished order on social media</span>
              </label>
              <label className="co-check">
                <input type="checkbox" checked={consent.minor} onChange={e => setConsent(v => ({ ...v, minor: e.target.checked }))} />
                <span>My photos show a child under 18</span>
              </label>
              {consent.minor && <p className="co-hint">{MINOR_NOTE}</p>}
              <small className="co-hint">Leave a box unticked for “no”. We only post finished orders with your OK, and never photos of children.</small>
            </div>
          )}
          {q.largeOrder && (
            <p className="co-hint co-note">
              <b>Ordering {LARGE_ORDER} or more?</b> Email us at{' '}
              <a href={`mailto:${bigEmail}?subject=${encodeURIComponent('Large order inquiry')}`}>{bigEmail}</a>{' '}
              before you pay and we&apos;ll work out the order and payment with you.
            </p>
          )}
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
          <button className="btn btn-orange co-pay" type="submit" disabled={busy || !ready || !payCfg || !!payCfg.error}>
            {busy ? (busyText || 'Processing…') : `Pay ${fmt(q.dueNow)}`}
          </button>
          <small className="co-fine">Payments are processed securely by Square. We print exactly the photos you cropped in the studio, with no proof step. See our <Link href="/policy">policy</Link>.</small>
        </fieldset>
      </div>

      <aside className="co-side">
        <div className="co-summary">
          <h3>Order summary</h3>
          <ul className="co-lines">
            {q.lines.map(l => {
              const p = productById(l.id), ph = photos[l.id], it = itemOf(l.id);
              const need = photoSpec(l.id) && (ph?.pieces || 0) !== l.qty;
              const round = photoSpec(l.id)?.shape === 'round';
              const tapRaw = tapLinks[l.id] || '', tapTyped = cleanTapUrl(tapRaw);
              return (
                <li key={l.id}>
                  <img src={pics(p)[0]} alt="" />
                  <div className="co-line-main">
                    <b>{l.qty} × {l.name}</b>
                    <small>{l.tierNote}</small>
                    {l.nextTier && <small className="co-next">{l.nextTier}</small>}
                    {it.needBy && <small>Need it by {niceDate(it.needBy)}</small>}
                    {ph?.photos?.length > 0 && (
                      <div className="co-photos" aria-label="Your photos">
                        {ph.photos.slice(0, 8).map(x => (
                          <span key={x.id} className={round ? 'round' : ''}><img src={x.url} alt="" />{x.count > 1 && <i>×{x.count}</i>}</span>
                        ))}
                        {ph.photos.length > 8 && <span className="more">+{ph.photos.length - 8}</span>}
                      </div>
                    )}
                    {need && <p className="co-need">{ph?.photos?.length ? `Photos cover ${ph.pieces} of ${l.qty} pieces.` : 'No photos yet.'} <Link href={`/studio?edit=${l.id}`}>Add photos →</Link></p>}
                    {needsTapLink(l.id) && (it.tapUrl
                      ? <small className="co-tap-ok">Tap link: {it.tapUrl} ✓</small>
                      : (
                        <div className="co-tap-inline">
                          <label htmlFor={`coTap-${l.id}`}>Tap link <em>*</em></label>
                          <input id={`coTap-${l.id}`} type="url" inputMode="url" autoCapitalize="none" spellCheck="false" maxLength={300} placeholder="https://instagram.com/yourname"
                            aria-invalid={!!tapRaw.trim() && !tapTyped} value={tapRaw}
                            onChange={e => { const v = e.target.value; setTapLinks(x => ({ ...x, [l.id]: v })); setTapChecked(x => ({ ...x, [l.id]: false })); }} />
                          {tapTyped && (
                            <label className="co-check">
                              <input type="checkbox" checked={!!tapChecked[l.id]} onChange={e => setTapChecked(x => ({ ...x, [l.id]: e.target.checked }))} />
                              <span>I opened <a href={tapTyped} target="_blank" rel="noopener noreferrer">my link ↗</a> and it goes to the right page</span>
                            </label>
                          )}
                        </div>
                      ))}
                    <div className="co-line-qty">
                      <Link className="co-change" href={`/studio?edit=${l.id}`}>Change</Link>
                      <button type="button" className="co-remove" onClick={() => removeFromCart(l.id)}>Remove</button>
                    </div>
                  </div>
                  <span className="co-line-total">{fmt(l.totalCents)}</span>
                </li>
              );
            })}
          </ul>
          <div className="co-code">
            {q.discount.status === 'applied' || q.discount.status === 'below_min' ? (
              <p className="co-code-on">
                <b>{q.discount.code}</b> {q.discount.status === 'applied' ? 'applied' : 'added'}
                <button type="button" className="co-remove" onClick={removeCode}>Remove</button>
              </p>
            ) : (
              <div className="co-code-row">
                <label htmlFor="coCode" className="sr-only">Discount code</label>
                <input id="coCode" placeholder="Discount code" autoCapitalize="characters" autoComplete="off" spellCheck="false" maxLength={30}
                  value={codeInput} onChange={e => setCodeInput(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); applyCode(); } }} />
                <button type="button" className="btn btn-ink" onClick={applyCode} disabled={!codeInput.trim()}>Apply</button>
              </div>
            )}
            {q.discount.status && q.discount.status !== 'applied' && (
              <small className={'co-code-msg' + (q.discount.status === 'below_min' ? '' : ' bad')} role="status">{q.discount.message}</small>
            )}
            {q.discount.status === 'applied' && q.discount.upsell && <small className="co-code-msg" role="status">{q.discount.upsell}</small>}
          </div>
          <dl className="co-totals">
            <dt>Subtotal</dt><dd>{fmt(q.subtotal)}</dd>
            {q.discount.amount > 0 && (
              <>
                <dt className="co-disc">Discount<small>{q.discount.label}</small></dt><dd className="co-disc">−{fmt(q.discount.amount)}</dd>
                <dd className="co-x"><Explain lines={[q.discount.explain]} /></dd>
              </>
            )}
            <dt>{method === 'delivery' ? 'Local delivery' : 'Shipping'}<small>{q.delivery.label}</small></dt>
            <dd>{q.delivery.amount ? fmt(q.delivery.amount) : 'Free'}</dd>
            {method === 'delivery' && gap > 0 && <dd className="co-x co-gap-line" role="status">Add {fmt(gap)} more for free local delivery</dd>}
            <dd className="co-x"><Explain lines={q.delivery.explain} /></dd>
            <dt>Sales tax<small>{q.tax.rate ? (q.tax.rate * 100).toFixed(3).replace(/0+$/, '') + '%' : hasZip ? '' : 'Added once you enter your ZIP'}</small></dt><dd>{hasZip ? fmt(q.tax.amount) : '—'}</dd>
            <dd className="co-x"><Explain lines={[q.tax.explain, 'Tax is charged on products only, not on delivery or shipping']} /></dd>
            <dt className="co-grand">Total</dt><dd className="co-grand">{fmt(q.total)}</dd>
          </dl>
          <small className="co-fine">{CHECKOUT.production}</small>
          <small className="co-fine">Orders are paid in full at checkout. Ordering {LARGE_ORDER} or more? Email <a href={`mailto:${bigEmail}?subject=${encodeURIComponent('Large order inquiry')}`}>{bigEmail}</a>.</small>
        </div>
      </aside>
    </form>
  );
}
