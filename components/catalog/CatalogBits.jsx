import Link from 'next/link';

export function CatalogHero({ title = 'Made custom.', script = 'Made personal.', lead }) {
  return (
    <section className="page-hero dark grain cat-hero">
      <div className="wrap">
        <span className="eyebrow reveal">The catalog</span>
        <h1 className="display reveal d1">{title}{' '}<span className="script">{script}</span></h1>
        <p className="lead reveal d2">{lead || 'Custom photo magnets, keychains, buttons, mirrors and Tap-to-Connect smart merch. Every piece is pressed by hand in Reno.'}</p>
      </div>
    </section>
  );
}

export function CatalogCta() {
  return (
    <section className="pad">
      <div className="wrap">
        <div className="cta-band reveal">
          <div>
            <h2>Got an idea? <span className="script" style={{ textTransform: 'none' }}>Let&apos;s make it.</span></h2>
            <p>Need more than 100 pieces, custom text, or help creating artwork? Email or DM us (creative assistance is $40–$60).</p>
          </div>
          <div className="ctas">
            <a href="/contact#contactForm" className="btn btn-ink">info@neeksxart.com</a>{' '}
            <Link href="/studio" className="btn btn-ghost" style={{ color: '#fff' }}><span>Open the Merch Studio</span></Link>
          </div>
        </div>
      </div>
    </section>
  );
}
