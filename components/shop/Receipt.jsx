'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { fmt, CHECKOUT } from '@/lib/checkout';
import { designMailto } from '@/lib/special-order';

export default function Receipt() {
  const [o, setO] = useState(undefined);
  useEffect(() => {
    try { setO(JSON.parse(sessionStorage.getItem('neeksLastOrder') || 'null')); } catch { setO(null); }
  }, []);
  if (o === undefined) return null;
  if (!o) return (
    <div className="co-empty"><h2>Order placed</h2><p>Check your email for the receipt.</p><Link className="btn btn-orange" href="/catalog">Back to the catalog</Link></div>
  );
  const a = o.amounts, f = o.fulfillment, pay = (o.payments || [])[0] || {};
  const special = f.kind === 'special' || o.items.some(l => l.special);
  const emailDesign = o.items.some(l => l.special?.design === 'email');
  const inbox = CHECKOUT.largeOrder.email;
  return (
    <div className="rc">
      <div className="rc-head">
        <div><small>Order</small><b>{o.order_no}</b></div>
        <div><small>{a.balance > 0 ? 'Deposit paid today' : 'Paid today'}</small><b>{fmt(a.paid)}</b></div>
        <div><small>Card</small><b>{pay.brand} •••• {pay.last4}</b></div>
      </div>
      {o.demo && <p className="co-demo"><b>Demo</b> This was a test payment. No card was charged.</p>}
      {special && (
        <div className="rc-special">
          <p><b>Next: your free digital mockup.</b> We&apos;ll email a mockup to {o.customer?.email || 'you'} for your approval before production starts. Nothing is made until you approve it.</p>
          {emailDesign && (
            <p className="rc-send">
              <b>Send us your photo or logo:</b> email it to{' '}
              <a href={designMailto(inbox, o.order_no)}>{inbox}</a> with <b>{o.order_no}</b> in the subject line.
            </p>
          )}
        </div>
      )}
      <table className="rc-table">
        <tbody>
          {o.items.map(l => <tr key={l.id}><td>{l.qty} × {l.name}<small>{l.tierNote}</small>{(l.options || []).map(x => <small key={x}>{x}</small>)}</td><td>{fmt(l.totalCents)}</td></tr>)}
          <tr className="rc-sub"><td>Subtotal</td><td>{fmt(a.subtotal)}</td></tr>
          {a.discount > 0 && <tr><td>Discount <small>{a.discount_code}</small></td><td>−{fmt(a.discount)}</td></tr>}
          <tr><td>{f.label}</td><td>{a.delivery ? fmt(a.delivery) : 'Free'}</td></tr>
          <tr><td>Sales tax <small>{o.tax_label}</small></td><td>{fmt(a.tax)}</td></tr>
          <tr className="rc-total"><td>Total</td><td>{fmt(a.total)}</td></tr>
          <tr><td>{a.balance > 0 ? 'Deposit paid today (50%)' : 'Paid today'}</td><td>{fmt(a.paid)}</td></tr>
          {a.balance > 0 && <tr className="rc-bal"><td>Balance due before {f.method === 'delivery' ? 'delivery' : 'shipping'}</td><td>{fmt(a.balance)}</td></tr>}
        </tbody>
      </table>
      <p className="rc-next">
        {f.method === 'delivery' && `${special ? 'Once you approve your mockup, we make your order' : 'Next: we print your order exactly as you uploaded it'}, then deliver to ${f.address?.line1}, ${f.address?.city}. If weather or an emergency means we can't deliver, we'll ship it instead and the standard $8.00 shipping fee applies.`}
        {f.method === 'shipping' && `${special ? 'Once you approve your mockup, we make your order' : 'Next: we print your order exactly as you uploaded it'}, then ship it with tracking. Standard shipping takes 7–10 business days, but may take longer due to the holidays.`}
      </p>
      <p className="rc-next">{CHECKOUT.production}</p>
      <Link className="btn btn-orange" href="/catalog">Keep shopping</Link>
    </div>
  );
}
