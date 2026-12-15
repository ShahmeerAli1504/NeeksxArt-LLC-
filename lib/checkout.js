/* =========================================================
   NeeksxArt checkout math (single source of truth)
   Used by the checkout page (live breakdown) AND the server (/api/checkout re-checks
   every number, so a tampered browser can't change the price).

   Everything is in cents. Edit the settings below and every page updates.
   ⚠ Demo values: confirm tax rates with an accountant and delivery prices with NeeksxArt
     before switching on real Square payments.
   ========================================================= */
import { PRODUCTS, totalFor, unitFor, isOrderableQty, nextTierFor, mylarFor, MAX_CUSTOM_QTY } from './catalog.js';

export const CHECKOUT = {
  // ---- local delivery (hand-delivered by NeeksxArt) ----
  // free on orders of $30+ (product subtotal BEFORE any discount); under $30 local delivery is $8 flat.
  // There is no minimum to buy: this only decides whether delivery is free. No pickup.
  delivery: {
    label: 'Free local delivery — Reno / Sparks',
    paidLabel: 'Local delivery — Reno / Sparks',
    minCents: 3000,
    feeCents: 800,
    zips: ['89501','89502','89503','89506','89508','89509','89510','89511','89512','89519','89520','89521','89523',
           '89431','89433','89434','89436','89441'],
    note: "If weather, a family emergency or something similar means we can't deliver, we'll ship your order instead and the standard $8.00 shipping fee applies."
  },

  // ---- shipping ----
  shipping: {
    label: 'Flat-rate shipping',
    flatCents: 800,                    // $8 flat rate on orders under $150
    freeOverCents: 15000,              // free on out-of-state orders of $150+ (merchandise subtotal, before tax)
    homeState: 'NV',
    noFreeStates: ['AK', 'HI']         // Alaska and Hawaii are excluded from free shipping
  },

  // ---- sales tax on merchandise (shipping/delivery not taxed here) ----
  tax: {
    zones: [
      { label: 'Washoe County, NV', rate: 0.08265,
        zips: ['89501','89502','89503','89506','89508','89509','89510','89511','89512','89519','89520','89521','89523','89431','89433','89434','89436','89441','89439','89704','89450','89451','89452'] },
      { label: 'Carson City, NV', rate: 0.076, zips: ['89701','89702','89703','89705','89706'] }
    ],
    nevadaDefault: { label: 'Nevada (state minimum)', rate: 0.0685 }    // other NV ZIPs (889xx–898xx)
  },

  // ---- production time (online orders only: shown at checkout, on the special order form and the receipt;
  //      never on the live pop-up checkout) ----
  production: 'Production time is 7–10 business days. Timelines may be longer during holidays or due to inclement weather.',

  // ---- payment ----
  // every cart order is paid in full at checkout. Orders of $1,000+ can email us to arrange payment instead.
  largeOrder: { thresholdCents: 100000, email: 'info@neeksxart.com' },
  // special orders (mirror keychains + pocket mirrors, /special-order): under $1,000 paid in full,
  // $1,000+ (order total) pays a 50% deposit now and the balance before delivery / shipping
  specialOrder: { maxQty: 100, depositPct: 0.5 },
  square: { pct: 0.029, fixedCents: 30, label: 'Square online card fee (2.9% + 30¢)' }, // paid by NeeksxArt, not the customer

  // ---- discount codes ----
  // pct off the merchandise subtotal (after bundle pricing). Tax is figured on the discounted amount;
  // shipping is never discounted, and the free-shipping $150 check uses the subtotal BEFORE the discount.
  // Dates are Reno time (Pacific): `starts` is inclusive, `ends` is the moment it stops working.
  // A promo has one `pct` + `minCents`, or `tiers` ([minCents, pct], lowest first): the tier is picked from the
  // subtotal BEFORE the discount. `aliases` are other spellings that apply the same promo.
  promos: [
    { code: 'NEEKS10', pct: 0.10, minCents: 7500,
      starts: '2026-11-20T00:00:00-08:00', ends: '2026-11-28T00:00:00-08:00', endsLabel: 'Nov 27' },
    { code: 'CYBERWEEK', name: 'Cyber Week', aliases: ['CYBERMONDAY', 'CYBER25', 'CYBER30', 'CYBER35'],
      tiers: [[2000, 0.25], [5000, 0.30], [10000, 0.35]],
      starts: '2026-11-30T00:00:00-08:00', ends: '2026-12-05T00:00:00-08:00', endsLabel: 'Fri, Dec 4 at 11:59 PM PST' }
  ]
};

/** a promo's tiers as [[minCents, pct], …] (single-rate promos become one tier) */
export const promoTiers = p => p.tiers || [[p.minCents, p.pct]];
/** lowest subtotal that gets any discount */
export const promoMin = p => promoTiers(p)[0][0];
/** the rate for a subtotal (0 below the minimum) */
export const promoPct = (p, subtotal) => promoTiers(p).filter(([min]) => subtotal >= min).pop()?.[1] || 0;
const pctLabel = r => Math.round(r * 100) + '%';
/** "10%" or "25–35%" */
export const promoRange = p => { const t = promoTiers(p); return t.length > 1 ? `${pctLabel(t[0][1])}–${pctLabel(t[t.length - 1][1])}` : pctLabel(t[0][1]); };

const promoByCode = code => {
  const c = String(code || '').trim().toUpperCase();
  return CHECKOUT.promos.find(p => p.code === c || p.aliases?.includes(c));
};
const promoLive = (p, now = Date.now()) => now >= Date.parse(p.starts) && now < Date.parse(p.ends);
/** the code running right now (for the catalog's "% off" stickers and the Cyber Monday banner), or null */
export const activePromo = (now = Date.now()) => CHECKOUT.promos.find(p => promoLive(p, now)) || null;

/** discount on a merchandise subtotal → { code, status: 'applied'|'below_min'|'expired'|'invalid'|'', amount, message } */
function discountFor(code, subtotal, now) {
  const entered = String(code || '').trim().toUpperCase();
  if (!entered) return { code: '', status: '', amount: 0, message: '' };
  const p = promoByCode(entered);
  if (!p) return { code: entered, status: 'invalid', amount: 0, message: "That code isn't valid." };
  if (!promoLive(p, now)) {
    return { code: p.code, status: 'expired', amount: 0,
      message: now < Date.parse(p.starts) ? `${p.code} isn't active yet.` : 'This code has expired.' };
  }
  const min = promoMin(p);
  if (subtotal < min) {
    return { code: p.code, status: 'below_min', amount: 0, label: `${p.code} · ${promoRange(p)} off`,
      message: `${p.code} takes ${promoRange(p)} off orders of ${fmt(min)} or more. Add ${fmt(min - subtotal)} more to use it.` };
  }
  const rate = promoPct(p, subtotal);
  const amount = Math.round(subtotal * rate);
  const tiers = promoTiers(p);
  const next = tiers.find(([m]) => m > subtotal);
  return { code: p.code, status: 'applied', amount, label: `${p.code} · ${pctLabel(rate)} off`,
    message: `You saved ${fmt(amount)}`,
    upsell: next ? `Add ${fmt(next[0] - subtotal)} more in products for ${pctLabel(next[1])} off.` : '',
    explain: tiers.length > 1
      ? `${pctLabel(rate)} off ${fmt(subtotal)} in products (${tiers.map(([m, r], i) => `${fmt(m)}${tiers[i + 1] ? `–${fmt(tiers[i + 1][0] - 1)}` : '+'}: ${pctLabel(r)}`).join(' · ')}, through ${p.endsLabel}). Tax and shipping aren't discounted.`
      : `${pctLabel(rate)} off ${fmt(subtotal)} in products (orders of ${fmt(min)}+, through ${p.endsLabel}). Shipping isn't discounted.` };
}

/** one line for product pages, the policy and the footer */
export const SHIPPING_SUMMARY = {
  delivery: 'Free local delivery in Reno & Sparks on orders of $30 and over (before discounts); local delivery under $30 is $8 flat. No minimum order and no pickup. (If inclement weather or an emergency prevents delivery, the $8 flat-rate shipping fee applies instead)',
  shipping: '$8 flat-rate shipping on orders under $150',
  free: 'Free shipping on out-of-state orders of $150 and over (merchandise subtotal before tax; Alaska & Hawaii excluded)',
  time: 'Standard shipping takes 7–10 business days, but may take longer due to the holidays'
};

/** "$1,000" — the large-order amount as people write it */
export const LARGE_ORDER = '$' + (CHECKOUT.largeOrder.thresholdCents / 100).toLocaleString('en-US');

export const cents = d => Math.round(Number(d) * 100);
export const fmt = c => (c < 0 ? '-' : '') + '$' + (Math.abs(c) / 100).toFixed(2);
const pct = r => (r * 100).toFixed(3).replace(/\.?0+$/, '') + '%';
const zip5 = z => String(z || '').replace(/\D/g, '').slice(0, 5);
const isNevadaZip = z => { const n = Number(z); return z.length === 5 && n >= 88900 && n <= 89899; };

export const productById = id => PRODUCTS.find(p => p.id === id);
export const SELLABLE = PRODUCTS.filter(p => !p.special); // special orders (mirrors, mirror TTC, pocket mirrors) use /special-order, not the cart
/** Tap-to-Connect lines: checkout asks for the link to program into their NFC chips */
export const needsTapLink = id => !!productById(id)?.tap;

export const isLocalZip = zip => CHECKOUT.delivery.zips.includes(zip5(zip));

/** two-letter state from the address, or from the ZIP for AK/HI when the state is blank */
function stateOf(state, zip) {
  const st = String(state || '').trim().toUpperCase().slice(0, 2);
  if (st) return st;
  const n = Number(zip5(zip));
  if (n >= 99500 && n <= 99999) return 'AK';
  if (n >= 96700 && n <= 96899) return 'HI';
  if (isNevadaZip(zip5(zip))) return 'NV';
  return '';
}

function shippingFor(merchCents, state) {
  const S = CHECKOUT.shipping;
  const over = merchCents >= S.freeOverCents;
  const outOfState = state && state !== S.homeState;
  const excluded = S.noFreeStates.includes(state);
  if (over && outOfState && !excluded) {
    return { amount: 0, explain: [`Merchandise subtotal ${fmt(merchCents)} is ${fmt(S.freeOverCents)} or more and ships out of state (${state})`, 'Free shipping'] };
  }
  const why = !over
    ? `Merchandise subtotal ${fmt(merchCents)} is under ${fmt(S.freeOverCents)}`
    : excluded ? `${state === 'AK' ? 'Alaska' : 'Hawaii'} is excluded from free shipping`
      : state === S.homeState ? `Free shipping at ${fmt(S.freeOverCents)} and over is for out-of-state orders (this ships within Nevada)`
        : 'Enter the shipping state to check for free shipping';
  return { amount: S.flatCents, explain: [why, `Flat-rate shipping: ${fmt(S.flatCents)}`] };
}

function taxFor(method, zip) {
  const T = CHECKOUT.tax;
  const z = zip5(zip);
  const zone = T.zones.find(x => x.zips.includes(z));
  if (zone) return { rate: zone.rate, label: zone.label };
  if (isNevadaZip(z)) return { rate: T.nevadaDefault.rate, label: T.nevadaDefault.label };
  return { rate: 0, label: z.length === 5 ? 'Out of state — no Nevada sales tax collected' : 'Enter a ZIP to calculate tax' };
}

/**
 * quote({ items: [{ id, qty }], method: 'delivery'|'shipping', zip, state, code, special })
 * → full price breakdown. Throws nothing; problems come back in `errors`.
 * A discount code that doesn't apply is not an error: it comes back in `discount` with a message.
 * special: true = the special order form (mirror keychains + pocket mirrors only, 1–100 pieces,
 * 50% deposit on orders of $1,000+). The cart (special: false) never takes special-order products.
 */
export function quote({ items = [], method = 'shipping', zip = '', state = '', code = '', now = Date.now(), special = false } = {}) {
  if (method !== 'delivery') method = 'shipping';
  const errors = [];
  const lines = [];
  for (const it of items) {
    const p = productById(it.id);
    const qty = Math.max(1, Math.min(10000, parseInt(it.qty, 10) || 0));
    if (!p) { errors.push(`Unknown product ${it.id}`); continue; }
    if (p.special && !special) { errors.push(`${p.name} is a special order. Order it on the special order form.`); continue; }
    if (!p.special && special) { errors.push(`${p.name} is ordered through the catalog, not the special order form.`); continue; }
    if (special && !(qty >= 1 && qty <= CHECKOUT.specialOrder.maxQty)) {
      errors.push(`${p.name}: choose 1–${CHECKOUT.specialOrder.maxQty} pieces. For more, email us for a custom quote.`);
      continue;
    }
    if (!isOrderableQty(p, qty)) {
      errors.push(`${p.name}: choose 1–${MAX_CUSTOM_QTY} pieces. For bigger quantities, email or DM us.`);
      continue;
    }
    // Sandy Mylar finish upgrade (2.5" square magnets only): + per piece
    const mylar = !!it.mylar && mylarFor(p) > 0;
    const listUnit = cents(unitFor(p, qty));
    const upUnit = mylar ? cents(mylarFor(p)) : 0;
    const totalC = cents(totalFor(p, qty)) + upUnit * qty;
    const next = (t => (t && !(special && t.qty > CHECKOUT.specialOrder.maxQty) ? t : null))(nextTierFor(p, qty));
    lines.push({
      id: p.id, name: p.name + (mylar ? ' · Sandy Mylar finish' : ''), qty, totalCents: totalC, unitCents: Math.round(totalC / qty),
      tierUnitCents: listUnit, ...(mylar ? { mylar: true, mylarUnitCents: upUnit } : {}),
      tierNote: `${qty} × ${fmt(listUnit)}${mylar ? ` + Sandy Mylar ${fmt(upUnit)} each` : ''}`,
      nextTier: next ? `${next.qty}+ → ${fmt(cents(next.each))} each` : null
    });
  }
  const subtotal = lines.reduce((a, l) => a + l.totalCents, 0);

  // ---- delivery / shipping ----
  let delivery;
  const D = CHECKOUT.delivery;
  // free local delivery at $30+ (before any discount); under $30 local delivery is $8 flat. No minimum to order.
  const freeLocal = subtotal >= D.minCents;
  const localFee = freeLocal ? 0 : D.feeCents;
  const localLabel = freeLocal ? D.label : `${D.paidLabel} (${fmt(D.feeCents)})`;
  if (method === 'delivery') {
    const z = zip5(zip);
    if (!z) { errors.push('Enter your ZIP code for delivery.'); delivery = { method, amount: localFee, label: localLabel, explain: ['Enter a ZIP code to check local delivery'] }; }
    else if (!isLocalZip(z)) { errors.push('Local delivery is for Reno and Sparks addresses. Choose shipping instead.'); delivery = { method, amount: localFee, label: localLabel, explain: [`ZIP ${z} is outside Reno / Sparks — choose shipping`] }; }
    else delivery = {
      method, amount: localFee, label: localLabel,
      explain: freeLocal
        ? [`ZIP ${z} is in Reno / Sparks and the products total ${fmt(D.minCents)} or more — local delivery is free`, D.note]
        : [`Products ${fmt(subtotal)} are under ${fmt(D.minCents)} — local delivery is ${fmt(D.feeCents)} flat`, `Add ${fmt(D.minCents - subtotal)} more for free local delivery`, D.note]
    };
  } else {
    const st = stateOf(state, zip);
    if (zip5(zip).length !== 5) errors.push('Enter your 5-digit ZIP code for shipping.');
    const s = shippingFor(subtotal, st);
    delivery = { method, amount: s.amount, label: s.amount ? `${CHECKOUT.shipping.label} (${fmt(s.amount)})` : 'Free shipping', explain: s.explain, state: st };
  }

  // ---- discount code (products only; free shipping above was checked on the full subtotal) ----
  const discount = discountFor(code, subtotal, now);
  const taxable = subtotal - discount.amount;

  // ---- tax (merchandise only, after any discount) ----
  const t = taxFor(method, zip);
  const taxCents = Math.round(taxable * t.rate);
  const tax = { rate: t.rate, label: t.label, amount: taxCents,
    explain: t.rate ? `${pct(t.rate)} of ${fmt(taxable)} merchandise${discount.amount ? ' after the discount' : ''} (${t.label})` : t.label };

  const total = taxable + delivery.amount + taxCents;

  // ---- cart orders: paid in full at checkout. Special orders of $1,000+: 50% deposit now ----
  const deposit = special && total >= CHECKOUT.largeOrder.thresholdCents;
  const dueNow = deposit ? Math.round(total * CHECKOUT.specialOrder.depositPct) : total;
  const balance = total - dueNow;
  const largeOrder = !special && total >= CHECKOUT.largeOrder.thresholdCents;

  // ---- what NeeksxArt keeps (fee is charged on what's paid now) ----
  const fee = dueNow ? Math.round(dueNow * CHECKOUT.square.pct) + CHECKOUT.square.fixedCents : 0;

  return {
    lines, subtotal, discount, delivery, tax, total,
    // "Add $X more for free local delivery" (0 once the products reach $30)
    freeDeliveryGap: Math.max(0, D.minCents - subtotal),
    plan: deposit ? 'deposit' : 'full', largeOrder, dueNow, balance,
    fee: { amount: fee, label: CHECKOUT.square.label },
    net: dueNow - fee,
    errors
  };
}
