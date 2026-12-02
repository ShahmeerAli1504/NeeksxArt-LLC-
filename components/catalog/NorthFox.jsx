// North Fox Digital sponsor placement on the Tap-to-Connect product cards.
// Logo: the black-background version supplied by North Fox, used exactly as supplied (no retyping, recoloring
// or restyling). Do NOT swap in the white-background version: its white text disappears on white.
// Prices follow North Fox promotions, so they aren't locked: update NORTH_FOX below when they change.
export const NORTH_FOX = {
  url: 'https://northfoxdigital.live/digital-business-card',
  logo: '/north-fox-digital-logo.jpg',
  referral: 'NeeksxArt',
  addons: [
    { name: 'Custom Digital Business Card', price: 797, publicPrice: 897, url: 'https://northfoxdigital.live/digital-business-card' },
    { name: 'Marketing Funnel System', price: 1197, publicPrice: 1297, url: 'https://northfoxdigital.live/marketing-funnel-system' }
  ]
};

const usd = n => '$' + n.toLocaleString('en-US');

export default function NorthFox() {
  const { url, logo, referral, addons } = NORTH_FOX;
  return (
    <aside className="nf" aria-label="Sponsor: North Fox Digital">
      <a className="nf-head" href={url} target="_blank" rel="noopener sponsored">
        <img src={logo} alt="North Fox Digital (NOFO) logo" width="800" height="800" loading="lazy" />
        <span>
          <b>Interested in a digital business card?</b>
          <small>From our partner North Fox Digital ↗</small>
        </span>
      </a>
      <details>
        <summary>Add-ons through NeeksxArt</summary>
        <ul>
          {addons.map(a => (
            <li key={a.name}>
              <b>{a.name}</b> · <b>{usd(a.price)}</b> through NeeksxArt <s>{usd(a.publicPrice)} public</s>
              {a.url && <> · <a href={a.url} target="_blank" rel="noopener sponsored">Learn more ↗</a></>}
              <br />Includes one 1.5&quot; Tap-to-Connect keychain · Referral code: <span className="nf-ref">{referral}</span>
            </li>
          ))}
        </ul>
        <small className="nf-fine">
          {usd(addons[0].publicPrice - addons[0].price)} off the public price for clients referred through NeeksxArt.
          Mention referral code {referral} when you order with North Fox.
          Pricing follows North Fox promotions and may change.
        </small>
      </details>
    </aside>
  );
}
