'use client';
// Quantity for online orders: any number from 1 to 100 (bigger tiers like 250 at their exact quantity),
// priced at the tier it reaches. Quick-pick chips for the common amounts, plus a typed custom quantity.
import { useEffect, useState } from 'react';
import { money, unitFor, quickQtys, isOrderableQty, MAX_CUSTOM_QTY, nextTierFor } from '@/lib/catalog';
import usePromo from './usePromo';
import { promoPct } from '@/lib/checkout';

export default function QtyPicker({ product: p, value, onChange, label, extraEach = 0, extraLabel = '', maxQty = 0 }) {
  // maxQty: cap the quantity (the special order form stops at 100; bigger quantities get a custom quote)
  const okQty = q => isOrderableQty(p, q) && (!maxQty || q <= maxQty);
  const promo = usePromo();
  const [typed, setTyped] = useState(String(value || 1));
  useEffect(() => setTyped(String(value || 1)), [value]);
  const set = q => { if (okQty(q)) onChange(q); };
  const commit = () => {
    const n = Math.round(Number(typed));
    if (okQty(n)) onChange(n);
    else { const c = Math.max(1, Math.min(MAX_CUSTOM_QTY, n || 1)); onChange(c); setTyped(String(c)); }
  };
  const next = (t => (t && (!maxQty || t.qty <= maxQty) ? t : null))(nextTierFor(p, value));
  // quantities that reach the running code's minimum on their own get a "% off" sticker
  const dealPct = q => (promo ? Math.round(promoPct(promo, Math.round(q * unitFor(p, q) * 100)) * 100) : 0);
  const big = !(value >= 1 && value <= MAX_CUSTOM_QTY);

  return (
    <div className="qp" role="group" aria-label={label || `Quantity for ${p.name}`}>
      <div className="qp-chips">
        {quickQtys(p).filter(q => !maxQty || q <= maxQty).map(q => (
          <button type="button" key={q} className={value === q ? 'on' : ''} aria-pressed={value === q} onClick={() => set(q)}>
            <b>{q === 1 ? 'Single' : q}</b><small>{money(unitFor(p, q))} each</small>
            {dealPct(q) > 0 && <i className="qp-deal" aria-label={`${dealPct(q)}% off with code ${promo.code}`}>{dealPct(q)}% off</i>}
          </button>
        ))}
      </div>
      <div className="atc-qty qp-step">
        <button type="button" aria-label="One fewer" disabled={value <= 1 || big} onClick={() => set(value - 1)}>−</button>
        <label className="qp-input">
          <span className="sr-only">Custom quantity (1 to {MAX_CUSTOM_QTY})</span>
          <input type="number" inputMode="numeric" min="1" max={MAX_CUSTOM_QTY} value={typed}
            onChange={e => { setTyped(e.target.value); const n = Math.round(Number(e.target.value)); if (n >= 1 && n <= MAX_CUSTOM_QTY) onChange(n); }}
            onBlur={commit} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); commit(); } }} />
        </label>
        <button type="button" aria-label="One more" disabled={value >= MAX_CUSTOM_QTY} onClick={() => set(Math.min(MAX_CUSTOM_QTY, value + 1))}>+</button>
        <small>any amount 1–{MAX_CUSTOM_QTY}</small>
      </div>
      <p className="qp-total" aria-live="polite">
        {value} × {money(unitFor(p, value) + extraEach)}{extraEach ? ` (incl. ${extraLabel})` : ''} = <b>{money(value * (unitFor(p, value) + extraEach))}</b> <span className="plus-tax">+ tax</span>
        {next && <small> · {next.qty}+ drops to {money(next.each)} each</small>}
      </p>
    </div>
  );
}
