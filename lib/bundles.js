/* =========================================================
   NeeksxArt pop-up bundle packs — the ONE list of live packs.
   The events page, the live order page, the booth poster and the
   pricing page's "Live" price lists all read from here.
   Edit this list to change what customers can order at events.
   - items:  product for each slot ("magnet" | "keychain" | "keychain15" | "mirror" | "button")
             keychain = 2.25-inch, keychain15 = 1.5-inch
   - shape:  "square" or "round" magnets
   - price:  before sales tax, e.g. "$25" (null shows "Pay at the booth"); tax is added
             from the location picked when Live ordering is switched on (lib/popup-tax.js)
   ========================================================= */
export const BUNDLES = [
  { id: 'nine', name: '2.5" Photo Magnets - 9 Pack', blurb: 'Nine 2.5-inch photo magnets. Your camera roll, on the fridge.', shape: 'square', cols: 3,
    items: Array(9).fill('magnet'), tag: 'Best value', price: '$53.99' },
  { id: 'six', name: '2.5" Photo Magnets - 6 Pack', blurb: 'Six photo magnets for your favorite memories.', shape: 'square', cols: 3,
    items: Array(6).fill('magnet'), tag: 'Most popular', price: '$37.99' },
  { id: 'trio', name: '2.5" Photo Magnets - 3 Pack', blurb: 'Three 2.5-inch square photo magnets.', shape: 'square', cols: 3,
    items: Array(3).fill('magnet'), price: '$19.99' },
  { id: 'single', name: '2.5" Photo Magnet - Single', blurb: 'One photo magnet, made while you wait.', shape: 'square', cols: 1,
    items: ['magnet'], price: '$7.99' },
  { id: 'keys9', name: '2.25" Photo Keychains - 9 Pack', blurb: 'Nine 2.25-inch personalized keychains, one photo each.', shape: 'round', cols: 3,
    items: Array(9).fill('keychain'), tag: 'Best value', price: '$53.99' },
  { id: 'keys6', name: '2.25" Photo Keychains - 6 Pack', blurb: 'Six 2.25-inch personalized keychains, one photo each.', shape: 'round', cols: 3,
    items: Array(6).fill('keychain'), tag: 'Most popular', price: '$37.99' },
  { id: 'keys3', name: '2.25" Photo Keychains - 3 Pack', blurb: 'Three 2.25-inch personalized photo keychains.', shape: 'round', cols: 3,
    items: Array(3).fill('keychain'), price: '$19.99' },
  { id: 'keys1', name: '2.25" Photo Keychain - Single', blurb: 'One personalized photo keychain, made while you wait.', shape: 'round', cols: 1,
    items: ['keychain'], price: '$7.99' },
  // 1.5-inch keychains ("keychain15"): printed on the MPRO Round 1.5" sheet (15 per sheet)
  { id: 'mini9', name: '1.5" Photo Keychains - 9 Pack', blurb: 'Nine 1.5-inch mini photo keychains, one photo each.', shape: 'round', cols: 3,
    items: Array(9).fill('keychain15'), tag: 'Best value', price: '$44.99' },
  { id: 'mini6', name: '1.5" Photo Keychains - 6 Pack', blurb: 'Six 1.5-inch mini photo keychains, one photo each.', shape: 'round', cols: 3,
    items: Array(6).fill('keychain15'), tag: 'Most popular', price: '$31.99' },
  { id: 'mini3', name: '1.5" Photo Keychains - 3 Pack', blurb: 'Three 1.5-inch mini photo keychains.', shape: 'round', cols: 3,
    items: Array(3).fill('keychain15'), price: '$16.99' },
  { id: 'mini1', name: '1.5" Photo Keychain - Single', blurb: 'One 1.5-inch mini photo keychain, made while you wait.', shape: 'round', cols: 1,
    items: ['keychain15'], price: '$5.99' },
  // Tap-to-Connect: live/event-only prices; the guest gives the link we program into every chip in the pack
  { id: 'tap9', name: '2.25" Tap-to-Connect Keychains - 9 Pack', blurb: 'Nine 2.25-inch tap-to-connect keychains. One tap on a phone opens your link.', shape: 'round', cols: 3,
    items: Array(9).fill('keychain'), tap: true, tag: 'Best value', price: '$197.99' },
  { id: 'tap6', name: '2.25" Tap-to-Connect Keychains - 6 Pack', blurb: 'Six 2.25-inch tap-to-connect keychains with your photos and link.', shape: 'round', cols: 3,
    items: Array(6).fill('keychain'), tap: true, tag: 'Most popular', price: '$134.99' },
  { id: 'tap3', name: '2.25" Tap-to-Connect Keychains - 3 Pack', blurb: 'Three 2.25-inch tap-to-connect keychains with your photos and link.', shape: 'round', cols: 3,
    items: Array(3).fill('keychain'), tap: true, price: '$69.99' },
  { id: 'tap1', name: '2.25" Tap-to-Connect Keychain - Single', blurb: 'One 2.25-inch tap-to-connect keychain. NFC chip programmed with your link.', shape: 'round', cols: 1,
    items: ['keychain'], tap: true, price: '$24.99' },
  { id: 'tapmini9', name: '1.5" Tap-to-Connect Keychains - 9 Pack', blurb: 'Nine 1.5-inch tap-to-connect (TTC) keychains. One tap on a phone opens your link.', shape: 'round', cols: 3,
    items: Array(9).fill('keychain15'), tap: true, tag: 'Best value', price: '$152.99' },
  { id: 'tapmini6', name: '1.5" Tap-to-Connect Keychains - 6 Pack', blurb: 'Six 1.5-inch TTC keychains with your photos and link.', shape: 'round', cols: 3,
    items: Array(6).fill('keychain15'), tap: true, tag: 'Most popular', price: '$104.99' },
  { id: 'tapmini3', name: '1.5" Tap-to-Connect Keychains - 3 Pack', blurb: 'Three 1.5-inch TTC keychains with your photos and link.', shape: 'round', cols: 3,
    items: Array(3).fill('keychain15'), tap: true, price: '$54.99' },
  { id: 'tapmini1', name: '1.5" Tap-to-Connect Keychain - Single', blurb: 'One 1.5-inch TTC keychain. NFC chip programmed with your link.', shape: 'round', cols: 1,
    items: ['keychain15'], tap: true, price: '$19.99' },
  // 2.25-inch buttons ("button"): printed on the same 2.25" round sheet as the keychains
  { id: 'buttons9', name: '2.25" Photo Buttons - 9 Pack', blurb: 'Nine 2.25-inch personalized photo buttons, one photo each.', shape: 'round', cols: 3,
    items: Array(9).fill('button'), tag: 'Best value', price: '$21.00' },
  { id: 'buttons6', name: '2.25" Photo Buttons - 6 Pack', blurb: 'Six 2.25-inch personalized photo buttons, one photo each.', shape: 'round', cols: 3,
    items: Array(6).fill('button'), tag: 'Most popular', price: '$15.00' },
  { id: 'buttons3', name: '2.25" Photo Buttons - 3 Pack', blurb: 'Three 2.25-inch personalized photo buttons.', shape: 'round', cols: 3,
    items: Array(3).fill('button'), price: '$8.00' },
  { id: 'buttons1', name: '2.25" Photo Button - Single', blurb: 'One personalized photo button, made while you wait.', shape: 'round', cols: 1,
    items: ['button'], price: '$3.00' }
];

/** Product headings on the live order page: each pack shows under the first group it matches. */
export const BUNDLE_GROUPS = [
  { id: 'magnet', title: 'Photo Magnets', sub: '2.5-inch square magnets', shape: 'square', match: b => b.items.every(i => i === 'magnet') },
  { id: 'keychain', title: 'Keychains', sub: '2.25-inch round keychains', shape: 'round', match: b => !b.tap && b.items.every(i => i === 'keychain') },
  { id: 'keychain15', title: 'Mini Keychains', sub: '1.5-inch round keychains', shape: 'round', small: true, match: b => !b.tap && b.items.every(i => i === 'keychain15') },
  { id: 'tap', title: 'Tap-to-Connect', sub: '2.25-inch NFC keychains that open your link', shape: 'round', match: b => b.tap && b.items.every(i => i === 'keychain') },
  { id: 'tap15', title: 'Mini Tap-to-Connect', sub: '1.5-inch NFC keychains that open your link', shape: 'round', small: true, match: b => b.tap && b.items.every(i => i === 'keychain15') },
  { id: 'button', title: 'Buttons', sub: '2.25-inch round photo buttons', shape: 'round', match: b => !b.tap && b.items.every(i => i === 'button') },
  { id: 'other', title: 'More packs', sub: 'Mix and match', shape: 'round', match: () => true }
];
export const bundleGroup = b => BUNDLE_GROUPS.find(g => g.match(b));

/** Category tabs on the live order page and /events: tap one and only that category's packs show.
    Both keychain sizes (2.25" and 1.5") are under Keychains, so nobody has to know to look for "Mini". */
export const LIVE_TABS = [
  { id: 'magnets', label: 'Magnets', match: b => !b.tap && b.items.every(i => i === 'magnet') },
  { id: 'keychains', label: 'Keychains', match: b => !b.tap && b.items.every(i => i === 'keychain' || i === 'keychain15') },
  { id: 'tap-to-connect', label: 'Tap-to-Connect', match: b => !!b.tap },
  { id: 'buttons', label: 'Buttons', match: b => !b.tap && b.items.every(i => i === 'button') }
];
export const liveTabOf = b => LIVE_TABS.find(t => t.match(b)) || LIVE_TABS[0];
const SIZE_LABEL = { magnet: '2.5" square magnet', keychain: '2.25" keychain', keychain15: '1.5" keychain', button: '2.25" button', mirror: '2.25" mirror' };
/** '2.5" square magnet', '1.5" Tap-to-Connect keychain' … */
export const packSize = b => {
  const s = SIZE_LABEL[b.items[0]] || b.items[0];
  return b.tap ? s.replace('keychain', 'Tap-to-Connect keychain') : s;
};
/** 'Single', '3-pack', '9-pack' */
export const packCount = b => (b.items.length === 1 ? 'Single' : `${b.items.length}-pack`);
/** most pieces one live order can hold (packs can be combined under one order number) */
export const MAX_LIVE_PIECES = 36;

// a real domain: dot-separated labels (letters, digits, inner hyphens), ending in a letters-only TLD (or punycode)
const LABEL_RE = /^(?!-)[a-z0-9-]{1,63}(?<!-)$/;
const TLD_RE = /^([a-z]{2,24}|xn--[a-z0-9-]{2,59})$/;
const validHost = h => {
  const parts = h.split('.');
  return parts.length >= 2 && parts.every(p => LABEL_RE.test(p)) && TLD_RE.test(parts[parts.length - 1]);
};

/**
 * Tap link for the NFC chip: adds https:// when missing, only http(s) with a real domain
 * (catches "instagram..com", "instagram,com", "instagram.c", spaces). Returns '' if it isn't usable.
 * A typo inside a valid address (instagram.com/neeksxar) can't be detected, so the forms also ask the customer
 * to open the link and confirm it.
 */
export function cleanTapUrl(v) {
  let s = String(v ?? '').trim().slice(0, 300);
  if (!s || /\s/.test(s)) return '';
  if (!/^[a-z][a-z0-9+.-]*:/i.test(s)) s = 'https://' + s;
  try {
    const u = new URL(s);
    return /^https?:$/.test(u.protocol) && validHost(u.hostname) && !u.username && !u.password ? u.href : '';
  } catch { return ''; }
}

export const POPUP = {
  readyMinutes: [10, 15], // shown to customers as "ready in 10–15 min"
  orderPrefix: 'NX'
};

export const ORDER_STATUSES = ['new', 'printing', 'ready', 'picked_up', 'cancelled'];
export const STATUS_LABEL = {
  new: 'Received', printing: 'Pressing now', ready: 'Ready for pickup', picked_up: 'Picked up', cancelled: 'Cancelled'
};

/** "1 piece", "3 pieces" */
export const pieceCount = n => `${n} piece${n === 1 ? '' : 's'}`;

export const slugify = s =>
  String(s || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'pop-up';
