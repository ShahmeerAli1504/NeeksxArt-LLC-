'use client';
// One catalog card per product family (Step 1 "Pick it"): size first, then Standard or Tap-to-Connect where
// that exists, then quantity (and the Sandy Mylar upgrade on 2.5" square magnets). "Next: add your photos"
// opens the Merch Studio on Step 2 with all of that already chosen. Special orders (mirrors) go to /special-order.
import { useState } from 'react';
import Link from 'next/link';
import { pics, thumbs, money, studioLink, mylarFor, quickQtys } from '@/lib/catalog';
import { productById } from '@/lib/checkout';
import { Arrow } from '@/components/icons';
import TierTable from './TierTable';
import QtyPicker from '@/components/shop/QtyPicker';
import NorthFox from './NorthFox';

export default function FamilyCard({ family: f, photos = {}, ttc = false }) {
  // the Tap-to-Connect tab opens each card on a size that has a Tap-to-Connect version
  const firstTtc = Math.max(0, f.sizes.findIndex(s => s.ttc));
  const [si, setSi] = useState(ttc ? firstTtc : 0);
  const size = f.sizes[si];
  const [tap, setTap] = useState(ttc && !!f.sizes[ttc ? firstTtc : 0].ttc);
  const id = tap && size.ttc ? size.ttc : size.std;
  const p = productById(id);
  const [qty, setQty] = useState(1);
  const [mylar, setMylar] = useState(false);
  const [on, setOn] = useState(0);
  const big = photos[id]?.big?.length ? photos[id].big : pics(p);
  const small = photos[id]?.small?.length ? photos[id].small : thumbs(p);
  const pickSize = i => { setSi(i); setOn(0); if (!f.sizes[i].ttc) setTap(false); };
  const up = mylarFor(p);
  // a quantity that isn't on the new product's price list falls back to 1
  const safeQty = quickQtys(p).includes(qty) || (qty >= 1 && qty <= 100) ? qty : 1;

  return (
    <article className="shop-card fam-card reveal in" id={f.id}>
      {f.special ? <span className="tag special">Special order</span> : p.tag ? <span className="tag hot">{p.tag}</span> : <span className="tag">No minimum</span>}
      <div className="shop-media"><img src={big[Math.min(on, big.length - 1)]} alt={p.name} loading="lazy" /></div>
      {big.length > 1 && (
        <div className="shop-thumbs">
          {small.map((s, i) => (
            <button type="button" key={s + i} className={i === on ? 'on' : ''} onClick={() => setOn(i)} aria-label={`Photo ${i + 1} of ${p.name}`}>
              <img src={s} alt="" loading="lazy" />
            </button>
          ))}
        </div>
      )}
      <div className="shop-body">
        <small className="shop-group">{f.sub}</small>
        <h3>{f.title}</h3>

        {f.sizes.length > 1 && (
          <div className="fam-opt">
            <small>Size</small>
            <div className="fam-seg" role="radiogroup" aria-label={`${f.title} size`}>
              {f.sizes.map((s, i) => (
                <button type="button" key={s.label} role="radio" aria-checked={i === si} className={i === si ? 'on' : ''} onClick={() => pickSize(i)}>{s.label}</button>
              ))}
            </div>
          </div>
        )}
        {size.ttc && !f.special && (
          <div className="fam-opt">
            <small>Type</small>
            <div className="fam-seg" role="radiogroup" aria-label={`${f.title} type`}>
              <button type="button" role="radio" aria-checked={!tap} className={!tap ? 'on' : ''} onClick={() => setTap(false)}>Standard</button>
              <button type="button" role="radio" aria-checked={tap} className={tap ? 'on' : ''} onClick={() => setTap(true)}>Tap-to-Connect</button>
            </div>
          </div>
        )}

        <p className="shop-from">
          <b className="fam-name">{p.name}</b><br />
          From <strong>{money(p.tiers[p.tiers.length - 1][1])}</strong> <span>to {money(p.tiers[0][1])} each + tax · the more you order, the less each costs</span>
        </p>
        <p>{p.desc}</p>
        {f.special && size.ttc && <p className="fam-note">Order online on the special order form: choose Standard or Tap-to-Connect and gold (standard) or silver hardware. We match the tassel color to your design and email you a free digital mockup to approve before production.</p>}
        <details>
          <summary>Price per piece</summary>
          <TierTable product={p} />
        </details>

        {!f.special && (
          <>
            <QtyPicker product={p} value={safeQty} onChange={setQty} extraEach={mylar ? up : 0} extraLabel="Sandy Mylar" />
            {up > 0 && (
              <label className="fam-check">
                <input type="checkbox" checked={mylar} onChange={e => setMylar(e.target.checked)} />
                <span>Add Sandy Mylar finish — +{money(up)} each</span>
              </label>
            )}
          </>
        )}
        {tap && <NorthFox />}
        {f.special && p.studio === 'mirror' && <NorthFox />}

        <div className="shop-ctas">
          {f.special ? (
            <>
              <Link className="btn btn-orange" href={`/special-order?item=${p.id}`}>Order online <Arrow /></Link>
              <Link className="link-arrow" href={`/studio?item=${p.id}`}>Preview it</Link>
            </>
          ) : (
            <Link className="btn btn-orange fam-next" href={studioLink(p.id, { qty: safeQty, mylar })}>Next: add your photos <Arrow /></Link>
          )}
        </div>
        {!f.special && <small className="fam-steps">Step 1 of 3 · Pick it → <b>Make it</b> (one upload) → Send it</small>}
      </div>
    </article>
  );
}
