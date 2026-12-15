'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { PRODUCTS, pics, money, totalFor, requestLink, unitFor, nextTierFor, mylarFor, studioLink, MAX_CUSTOM_QTY } from '@/lib/catalog';
import { Arrow } from '@/components/icons';
import QtyPicker from '@/components/shop/QtyPicker';

export default function Estimator({ className, ...rest }) {
  const [id, setId] = useState(PRODUCTS[0].id);
  const [qty, setQty] = useState(10);
  const [mylar, setMylar] = useState(false);

  // preselect from /pricing?p=<id>
  useEffect(() => {
    const pre = PRODUCTS.find(p => p.id === new URLSearchParams(window.location.search).get('p'));
    if (pre) setId(pre.id);
  }, []);

  const p = PRODUCTS.find(x => x.id === id);
  const up = mylar ? mylarFor(p) : 0;
  const total = (totalFor(p, qty) || 0) + up * qty;
  const next = nextTierFor(p, qty);

  return (
    <div className={className} {...rest}>
      <div className="est-grid">
        <div className="est-controls">
          <div className="field">
            <label htmlFor="estP">Product</label>
            <select id="estP" value={id} onChange={e => { setId(e.target.value); setMylar(false); }}>
              {PRODUCTS.map(x => (
                <option key={x.id} value={x.id}>{x.name}{x.special ? ' (special order)' : ''}</option>
              ))}
            </select>
          </div>
          <div className="field">
            <label>Quantity</label>
            <QtyPicker product={p} value={qty} onChange={setQty} extraEach={up} extraLabel="Sandy Mylar" />
            {mylarFor(p) > 0 && (
              <label className="fam-check">
                <input type="checkbox" checked={mylar} onChange={e => setMylar(e.target.checked)} />
                <span>Add Sandy Mylar finish — +{money(mylarFor(p))} each</span>
              </label>
            )}
            <small className="est-other">Need more than {MAX_CUSTOM_QTY}? <Link href={requestLink(p)}>Send a request</Link> or DM us.</small>
          </div>
        </div>
        <div className="est-out">
          <img src={pics(p)[0]} alt="" />
          <small>Estimated total</small>
          <div className="est-total">{money(total)} <span className="est-tax">+ tax</span></div>
          <p>{qty} × {money(unitFor(p, qty) + up)} · {p.name}</p>
          <p className="est-next">
            {next ? `At ${next.qty}+ pieces it drops to ${money(next.each)} each.` : "You're at our best price per piece."}
          </p>
          {p.special ? (
            <Link className="btn btn-orange" href={`/special-order?item=${p.id}${qty > 1 && qty <= MAX_CUSTOM_QTY ? `&qty=${qty}` : ''}`}>Order online <Arrow /></Link>
          ) : (
            <div className="est-btns">
              <Link className="btn btn-orange" href={studioLink(p.id, { qty, mylar })}>Next: add your photos <Arrow /></Link>
            </div>
          )}
          <small className="est-fine">Prices are before sales tax and shipping; tax is added at checkout from your ZIP. Free local delivery in Reno &amp; Sparks on orders of $30+ (under $30, local delivery is $8 flat; the $8 fee also applies if weather or an emergency prevents delivery) · no pickup · $8 flat-rate shipping under $150 · free shipping out of state on $150 and over.</small>
        </div>
      </div>
    </div>
  );
}
