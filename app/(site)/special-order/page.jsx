import Link from 'next/link';
import SpecialOrder from '@/components/shop/SpecialOrder';
import { kindForProduct } from '@/lib/special-order';
import { CHECKOUT } from '@/lib/checkout';
import { pageMeta } from '@/lib/seo';

export const metadata = pageMeta({
  title: 'Special Order: Mirror Keychains & Pocket Mirrors | NeeksxArt LLC',
  description: 'Order custom mirror keychains (Standard or Tap-to-Connect) and 3-inch pocket mirrors online. Upload your logo, pay securely and approve a free digital mockup before production.',
  path: '/special-order'
});

export default async function SpecialOrderPage({ searchParams }) {
  const sp = await searchParams;
  const pick = kindForProduct(String(sp?.item || '')) || { kind: sp?.kind === 'pocket' ? 'pocket' : 'keychain', tap: sp?.tap === '1' };
  const n = parseInt(sp?.qty, 10);
  const qty = n >= 1 && n <= CHECKOUT.specialOrder.maxQty ? n : 1;
  return (
    <>
      <section className="page-hero dark grain co-hero">
        <div className="wrap">
          <span className="eyebrow">Special order</span>
          <h1 className="display">Mirrors, <span className="script">made yours.</span></h1>
          <p className="lead">
            Mirror keychains and pocket mirrors, ordered and paid right here. We email you a free digital mockup to approve before anything goes into production.
          </p>
        </div>
      </section>
      <section className="pad co-section">
        <div className="wrap">
          <SpecialOrder initialKind={pick.kind} initialTap={pick.tap} initialQty={qty} />
          <p className="co-hint" style={{ marginTop: '28px' }}>
            Save-the-date magnets, debuts, weddings and event orders are still special orders by DM or email:{' '}
            <Link href="/contact">send us a message</Link> or email <a href={`mailto:${CHECKOUT.largeOrder.email}`}>{CHECKOUT.largeOrder.email}</a>.
          </p>
        </div>
      </section>
    </>
  );
}
