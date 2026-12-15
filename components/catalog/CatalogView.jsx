import Link from 'next/link';
import { FAMILIES, CATALOG_TABS } from '@/lib/catalog';
import { getProductPhotos } from '@/lib/product-photos';
import FamilyCard from './FamilyCard';
import ShippingNote from '@/components/notes/ShippingNote';
import PrintAsIs from '@/components/notes/PrintAsIs';

/** sticky sub-tabs under the Catalog tab; each is a real link (shareable, Back button works) */
export function CatalogTabs({ active }) {
  return (
    <nav className="cat-tabs" aria-label="Catalog categories">
      <div className="wrap cat-tabs-row">
        {CATALOG_TABS.map(t => (
          <Link key={t.id} href={t.path} className={t.id === active ? 'on' : undefined} aria-current={t.id === active ? 'page' : undefined} scroll={false}>
            {t.label}
          </Link>
        ))}
      </div>
    </nav>
  );
}

/** the catalog for one sub-tab: one card per product family */
export default async function CatalogView({ tab: tabId = 'all' }) {
  const tab = CATALOG_TABS.find(t => t.id === tabId) || CATALOG_TABS[0];
  const photos = await getProductPhotos();
  const families = tab.families.map(id => FAMILIES.find(f => f.id === id));
  const special = families.filter(f => f.special), standard = families.filter(f => !f.special);
  const famPhotos = f => Object.fromEntries(f.sizes.flatMap(s => [s.std, s.ttc]).filter(Boolean).map(id => [id, photos[id]]));
  return (
    <>
      <CatalogTabs active={tab.id} />
      <section className="pad cat-pad" id="catalog">
        <div className="wrap">
          {standard.length > 0 && (
            <>
              <div className="cat-intro">
                <p className="lead">
                  {tab.ttc
                    ? 'Tap-to-Connect pieces have an NFC chip inside: one tap on a phone opens your link. Pick the size, then Tap-to-Connect, and you add your link in the studio.'
                    : 'Pick the product, size and quantity, then add your photos. Any quantity from 1 to 100, and the more you order the less each piece costs.'}
                </p>
                <ol className="cat-steps" aria-label="How ordering works">
                  <li><b>1</b> Pick it</li><li><b>2</b> Make it</li><li><b>3</b> Send it</li>
                </ol>
              </div>
              <div className="notes-row">
                <PrintAsIs />
                <ShippingNote />
              </div>
              <div className="shop-grid fam-grid">
                {standard.map(f => <FamilyCard key={f.id + tab.id} family={f} photos={famPhotos(f)} ttc={!!tab.ttc} />)}
              </div>
            </>
          )}
          {special.length > 0 && (
            <div className="cat-special" id="special">
              <div className="sec-head" style={{ marginBottom: '24px' }}>
                <div>
                  <span className="eyebrow">Order online · free mockup first</span>
                  <h2 style={{ marginTop: '14px' }}>Special <span className="script" style={{ textTransform: 'none' }}>orders</span></h2>
                </div>
                <p className="lead">
                  Mirror keychains (Standard or Tap-to-Connect) and pocket mirrors are ordered on our special order form. Tap <b>Order online</b>, upload your design (or email it after) and pay. We email you a free digital mockup to approve before production starts.
                </p>
              </div>
              <div className="shop-grid fam-grid">
                {special.map(f => <FamilyCard key={f.id + tab.id} family={f} photos={famPhotos(f)} ttc={!!tab.ttc} />)}
              </div>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
