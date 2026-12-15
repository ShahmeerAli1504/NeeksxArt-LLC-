// Special order form (/special-order): mirror keychains and pocket mirrors.
// Re-prices on the server (the browser's numbers are never trusted), checks the uploaded design,
// charges the card (in full under $1,000, a 50% deposit at $1,000+), saves the order and emails both sides.
import { NextResponse } from 'next/server';
import { quote, fmt, CHECKOUT } from '@/lib/checkout';
import { chargeCard } from '@/lib/payments';
import { newOrderNo, canSaveOrders } from '@/lib/shop-orders';
import { table, esc, siteUrl } from '@/lib/email';
import { supabaseAdmin, BUCKETS } from '@/lib/supabase/admin';
import { cleanTapUrl } from '@/lib/bundles';
import { cleanConsent, consentLine } from '@/lib/consent';
import { cleanOptions, specialProductId, optionLines, designMailto, DESIGN_TYPES } from '@/lib/special-order';
import { finishPaidOrder } from '@/lib/order-finish';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const clean = (s, n = 200) => String(s ?? '').trim().slice(0, n);
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DESIGN_PATH_RE = new RegExp(`^special/[0-9a-f-]{36}/design\\.(${[...new Set(Object.values(DESIGN_TYPES))].join('|')})$`, 'i');
const bad = msg => NextResponse.json({ error: msg }, { status: 400 });

/** the uploaded design must sit where /api/special-order/upload put it and really exist → { path } | { none } | { error } */
async function checkDesign(input) {
  if (input?.mode === 'email') return { email: true };
  const sb = supabaseAdmin();
  if (!sb) return { none: true }; // local demo without Supabase: nothing was uploaded
  const path = String(input?.path || '');
  if (!DESIGN_PATH_RE.test(path)) return { error: 'Please upload your design again, or choose to email it after ordering.' };
  const folder = path.slice(0, path.lastIndexOf('/'));
  const { data, error } = await sb.storage.from(BUCKETS.uploads).list(folder, { limit: 10 });
  if (error) { console.error('list special order design', error); return { error: 'Could not check your upload. Please try again.' }; }
  if (!(data || []).some(f => `${folder}/${f.name}` === path)) return { error: 'Your design did not finish uploading. Please try again.' };
  return { path, name: clean(input?.name, 120) };
}

export async function POST(req) {
  const started = Date.now();
  let b;
  try { b = await req.json(); } catch { return bad('Bad request'); }
  if (!canSaveOrders()) {
    console.error('special order refused: this server has no database connection (check its environment variables)');
    return NextResponse.json({ error: 'Online ordering is down for a moment, and nothing was charged. Please try again shortly or email us.' }, { status: 503 });
  }

  const opts = cleanOptions(b.options);
  if (!opts) return bad('Choose a mirror keychain or a pocket mirror.');
  const id = specialProductId(opts.kind, opts.tap);
  const qty = parseInt(b.qty, 10) || 0;
  const method = b.method === 'delivery' ? 'delivery' : 'shipping';
  const customer = { name: clean(b.customer?.name, 120), email: clean(b.customer?.email, 160).toLowerCase(), phone: clean(b.customer?.phone, 40) };
  if (!customer.name) return bad('Please enter your name.');
  if (!EMAIL_RE.test(customer.email)) return bad('Please enter a valid email.');
  const address = {
    line1: clean(b.address?.line1), line2: clean(b.address?.line2), city: clean(b.address?.city, 80),
    state: clean(b.address?.state, 2).toUpperCase(), zip: clean(b.address?.zip, 10)
  };
  if (!address.line1 || !address.city || !address.zip) return bad('Please complete your address.');

  const q = quote({ items: [{ id, qty }], method, zip: address.zip, state: address.state, special: true });
  if (q.errors.length) return bad(q.errors[0]);
  if (b.expectedTotal != null && Number(b.expectedTotal) !== q.total) return bad('Prices changed. Please review your order and try again.');

  // Tap-to-Connect mirror keychains need the link we program into the NFC chips
  let tapUrl = '';
  if (opts.tap) {
    tapUrl = cleanTapUrl(b.tapUrl);
    if (!tapUrl) return bad('Add a valid tap link (Instagram, website or booking page).');
  }
  const design = await checkDesign(b.design);
  if (design.error) return bad(design.error);
  const consent = cleanConsent(b.consent);
  const note = clean(b.note, 1000);

  const pay = b.payment || {};
  if (!pay.sourceId) return bad('Missing card details.');
  const orderNo = newOrderNo();
  const [l] = q.lines;
  const designMode = design.email ? 'email' : 'upload';
  const options = optionLines(opts, { design: designMode, tapUrl });
  const charge = await chargeCard({
    sourceId: clean(pay.sourceId, 400), verificationToken: clean(pay.verificationToken, 2000) || undefined, amountCents: q.dueNow, orderNo, email: customer.email,
    note: `${orderNo} · special order · ${l.qty}x ${l.name}${q.balance ? ' · 50% deposit' : ''}`,
    brand: clean(pay.brand, 30), last4: clean(pay.last4, 4).replace(/\D/g, '')
  });
  if (!charge.ok) return NextResponse.json({ error: charge.error }, { status: 402 });

  const now = new Date().toISOString();
  const line = {
    ...l,
    special: { ...opts, design: designMode, ...(design.name ? { file: design.name } : {}) },
    options,
    ...(design.path ? { photos: [{ path: design.path, count: l.qty }] } : {}),
    ...(tapUrl ? { tapUrl } : {})
  };
  const row = {
    order_no: orderNo,
    status: 'new',
    payment_status: q.balance > 0 ? 'deposit' : 'paid',
    demo: !!charge.demo,
    customer: consent ? { ...customer, consent } : customer,
    fulfillment: { method, label: q.delivery.label, address, explain: q.delivery.explain, kind: 'special' },
    items: [line],
    tax_label: q.tax.label,
    amounts: {
      subtotal: q.subtotal, delivery: q.delivery.amount, tax: q.tax.amount, tax_rate: q.tax.rate, tax_explain: q.tax.explain,
      total: q.total, plan: q.plan, paid: q.dueNow, balance: q.balance, fees: q.fee.amount, net: q.net
    },
    payments: [{ kind: 'charge', id: charge.id, amount: q.dueNow, fee: q.fee.amount, brand: charge.brand, last4: charge.last4, status: charge.status, receipt_url: charge.receiptUrl, at: now, demo: !!charge.demo }],
    note: note ? `Special order notes: ${note}` : ''
  };

  // emails (skipped quietly if SMTP isn't configured)
  const rows = [
    [`${l.qty} × ${l.name}`, fmt(l.totalCents)],
    ...options.map(o => ['', o]),
    [q.delivery.label, q.delivery.amount ? fmt(q.delivery.amount) : 'Free'],
    [`Sales tax (${q.tax.label})`, fmt(q.tax.amount)], ['Total', fmt(q.total)],
    [q.balance ? 'Deposit paid today (50%)' : 'Paid today', `${fmt(q.dueNow)} · ${charge.brand} •••• ${charge.last4}`],
    ...(q.balance ? [['Balance due before delivery / shipping', fmt(q.balance)]] : [])
  ];
  const demoNote = charge.demo ? '<p style="color:#c9521b"><b>DEMO ORDER — no card was charged.</b></p>' : '';
  const consentHtml = consent ? `<p><b>${esc(consentLine(consent))}</b></p>` : '';
  const designHtml = design.email
    ? `<p><b>Design: the customer will email it</b> with ${esc(orderNo)} in the subject line.</p>`
    : design.path ? `<p><b>Design uploaded</b>${design.name ? ` (${esc(design.name)})` : ''}. <a href="${siteUrl()}/admin/payments">Open Dashboard → Payments</a> to download it.</p>` : '';
  const ownerHtml = `${demoNote}<h2>${esc(orderNo)} · special order</h2><p>${esc(customer.name)} · ${esc(customer.email)} ${esc(customer.phone)}</p>${table(rows)}
             <p><b>${esc(q.delivery.label)}</b><br>${esc(address.line1)} ${esc(address.line2)}<br>${esc(address.city)}, ${esc(address.state)} ${esc(address.zip)}</p>
             ${designHtml}${consentHtml}
             <p>Next: email the customer a free digital mockup and wait for their approval before production.</p>
             <p>Square fee ${fmt(q.fee.amount)} · Net ${fmt(q.net)}</p>${note ? `<p>Notes: ${esc(note)}</p>` : ''}`;
  const inbox = CHECKOUT.largeOrder.email;
  const sendDesign = design.email
    ? `<p><b>Send us your photo or logo:</b> email it to <a href="${esc(designMailto(inbox, orderNo))}">${esc(inbox)}</a> with <b>${esc(orderNo)}</b> in the subject line.</p>` : '';

  return finishPaidOrder({
    row, charge, customer, ownerHtml, tag: 'special-order', started,
    rescueExtra: design.path ? `<p><b>Design</b> (Supabase → Storage → customer-uploads): ${esc(design.path)}</p>` : '',
    owner: {
      subject: `${charge.demo ? '[DEMO] ' : ''}New special order ${orderNo} — ${fmt(q.dueNow)} ${q.balance ? 'deposit ' : ''}paid`,
      html: ownerHtml
    },
    toCustomer: {
      subject: `Your NeeksxArt special order ${orderNo}`,
      html: `${demoNote}<p>Hi ${esc(customer.name.split(' ')[0])}, thanks for your order!</p>
             <p><b>What happens next:</b> we'll email you a free digital mockup to approve before production starts. Nothing is made until you say it looks right.</p>
             ${sendDesign}${table(rows)}${consentHtml}<p>${esc(CHECKOUT.production)}</p>`
    }
  });
}
