'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Arrow } from '@/components/icons';
import CartLink from '@/components/shop/CartLink';
import { CyberBanner } from '@/components/promo/CyberWeek';

const NAV = [
  ['/', 'Home'],
  ['/catalog', 'Catalog'],
  ['/favors', 'Events & Party Favors'],
  ['/pricing', 'Estimate Pricing'],
  ['/story', 'About Us'],
  ['/contact', 'Contact']
];

export default function Header() {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 30);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // publish the header's real height (it changes with the promo strip and on scroll) so sticky bars
  // like the catalog sub-tabs and the studio preview sit right under it
  useEffect(() => {
    const el = document.querySelector('.site-header');
    if (!el || typeof ResizeObserver === 'undefined') return;
    const set = () => document.documentElement.style.setProperty('--hdr-h', `${Math.round(el.getBoundingClientRect().height)}px`);
    set();
    const ro = new ResizeObserver(set); ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // close the mobile menu whenever the route changes
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [open]);

  const cls = ['site-header', scrolled && 'scrolled', open && 'menu-open'].filter(Boolean).join(' ');

  return (
    <header className={cls}>
      <CyberBanner />
      <nav className="wrap nav" aria-label="Main">
        <Link href="/" className="brand" aria-label="NeeksxArt home">
          <img className="logo-dark" src="/brand/neeksxart-logo-black.png" alt="Neeks Art" width="1020" height="750" />
          <img className="logo-light" src="/brand/neeksxart-logo-white.png" alt="" width="967" height="712" aria-hidden="true" />
        </Link>
        <div className={'nav-links' + (open ? ' open' : '')} id="nav-links">
          {NAV.map(([href, label]) => (
            <Link key={href} href={href} className={pathname === href || (href !== '/' && pathname?.startsWith(href + '/')) ? 'active' : undefined} onClick={() => setOpen(false)}>
              {label}
            </Link>
          ))}
          <CartLink onClick={() => setOpen(false)} />
          <Link href="/studio" className="btn btn-orange" onClick={() => setOpen(false)}>
            Design Yours <Arrow />
          </Link>
        </div>
        <button
          type="button"
          className="burger"
          aria-label="Open menu"
          aria-controls="nav-links"
          aria-expanded={open}
          onClick={() => setOpen(o => !o)}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
            <path d="M4 7h16M4 12h16M4 17h10" />
          </svg>
        </button>
      </nav>
    </header>
  );
}
