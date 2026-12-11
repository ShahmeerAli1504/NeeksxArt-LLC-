'use client';
// Live pop-up packs on /events, with the same category tabs as the live order page:
// tap a category and only those packs show (link straight to one with /events#keychains).
import { useEffect, useState } from 'react';
import { BUNDLES, LIVE_TABS, packSize, packCount } from '@/lib/bundles';

export default function LivePacks({ className = 'pop-bundles' }) {
  const [tab, setTab] = useState(LIVE_TABS[0].id);
  useEffect(() => {
    const read = () => { const h = location.hash.slice(1); if (LIVE_TABS.some(t => t.id === h)) setTab(h); };
    read();
    window.addEventListener('hashchange', read);
    return () => window.removeEventListener('hashchange', read);
  }, []);
  const pick = id => { setTab(id); history.replaceState(null, '', `#${id}`); };
  const t = LIVE_TABS.find(x => x.id === tab);
  const list = BUNDLES.filter(t.match);
  return (
    <div className="live-packs">
      <div className="cat-tabs-row live-tabs" role="tablist" aria-label="Live pack categories">
        {LIVE_TABS.map(x => (
          <button type="button" role="tab" key={x.id} id={`lt-${x.id}`} aria-selected={x.id === tab} aria-controls="livePackList" className={x.id === tab ? 'on' : ''} onClick={() => pick(x.id)}>{x.label}</button>
        ))}
      </div>
      <div className={className} id="livePackList" role="tabpanel" aria-labelledby={`lt-${tab}`}>
        {list.map(b => (
          <article className="pop-bundle reveal in" key={b.id}>
            {b.tag && <span className="tag">{b.tag}</span>}
            <small className="pop-size">{packSize(b)}</small>
            <h3>{packCount(b)}</h3>
            <span className="count">{b.price ? `${b.price} + tax` : 'Priced at the booth'}</span>
          </article>
        ))}
      </div>
    </div>
  );
}
