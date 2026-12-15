import { notFound } from 'next/navigation';
import CatalogView from '@/components/catalog/CatalogView';
import { CatalogHero, CatalogCta } from '@/components/catalog/CatalogBits';
import { CATALOG_TABS } from '@/lib/catalog';
import { pageMeta, webPage, breadcrumbs } from '@/lib/seo';
import JsonLd from '@/components/JsonLd';

// product photos can change from the dashboard; refreshed on upload and at least hourly
export const revalidate = 3600;
export const dynamicParams = false;

const COPY = {
  magnets: { title: 'Your photos.', script: 'On the fridge.', desc: 'Custom 2.5-inch square (Standard or Tap-to-Connect) and 2.25-inch round photo and logo magnets. Any quantity from 1 to 100.' },
  keychains: { title: 'Keys, but', script: 'make it you.', desc: 'Custom 1.5-inch and 2.25-inch photo and logo keychains, Standard or Tap-to-Connect. Any quantity from 1 to 100.' },
  buttons: { title: 'Pin it.', script: 'Wear it.', desc: 'Custom 1-inch and 2.25-inch pin-back buttons for merch tables, campaigns and parties. Any quantity from 1 to 100.' },
  'tap-to-connect': { title: 'One tap.', script: 'Your link.', desc: 'Tap-to-Connect NFC keychains and 2.5-inch square magnets: one tap on a phone opens your website, menu or socials.' },
  mirrors: { title: 'Look good,', script: 'both sides.', desc: 'Custom mirror keychains (Standard or Tap-to-Connect) and 3-inch pocket mirrors. Order online on our special order form.' }
};

export function generateStaticParams() {
  return CATALOG_TABS.filter(t => t.id !== 'all').map(t => ({ tab: t.id }));
}

export async function generateMetadata({ params }) {
  const { tab } = await params;
  const t = CATALOG_TABS.find(x => x.id === tab);
  if (!t || t.id === 'all') return {};
  return pageMeta({ title: `${t.label} | NeeksxArt Catalog — Custom Merch in Reno, NV`, description: COPY[t.id].desc, path: t.path });
}

export default async function CatalogTabPage({ params }) {
  const { tab } = await params;
  const t = CATALOG_TABS.find(x => x.id === tab);
  if (!t || t.id === 'all') notFound();
  const c = COPY[t.id];
  return (
    <>
      <JsonLd data={[webPage({ type: 'CollectionPage', name: `${t.label} | NeeksxArt Catalog`, description: c.desc, path: t.path }), breadcrumbs([['Catalog', '/catalog'], [t.label, t.path]])]} />
      <CatalogHero title={c.title} script={c.script} lead={c.desc} />
      <CatalogView tab={t.id} />
      <CatalogCta />
    </>
  );
}
