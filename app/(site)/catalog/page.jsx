import CatalogView from '@/components/catalog/CatalogView';
import { CatalogHero, CatalogCta } from '@/components/catalog/CatalogBits';
import { pageMeta, webPage, breadcrumbs, productList } from '@/lib/seo';
import JsonLd from '@/components/JsonLd';

// product photos can change from the dashboard; refreshed on upload and at least hourly
export const revalidate = 3600;

export const metadata = pageMeta({
  title: "Catalog | NeeksxArt — Custom Magnets, Keychains, Mirrors & Buttons",
  description: "The full NeeksxArt catalog: custom magnets, pin buttons, keychains, Tap-to-Connect NFC keychains and magnets, mirror keychains and pocket mirrors. Any quantity from 1 to 100 with tier pricing.",
  path: '/catalog'
});

export default function CatalogPage() {
  return (
    <>
      <JsonLd data={[webPage({ type: 'CollectionPage', name: metadata.title.absolute, description: metadata.description, path: '/catalog' }), breadcrumbs([['Catalog', '/catalog']]), productList()]} />
      <CatalogHero />
      <CatalogView tab="all" />
      <CatalogCta />
    </>
  );
}
