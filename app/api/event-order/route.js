// Live pop-up step 2: confirm the order, take the card payment (or flag it CASH), and email it to the
// owner with every photo attached. One order can hold several packs under one order number.
//   storage mode: photos are already in Supabase Storage → saved to `event_orders` (shows on /admin),
//                 then downloaded and attached to the email.
//   email mode:   Supabase isn't connected → the phone sends the cropped photos here and they go
//                 straight into the email (Gmail SMTP).
// Payment rides in the `price` text (no schema change): "PAID $58.45 · Visa •••• 1111 · …" or
// "CASH — collect $58.45 at the booth · …". The dashboard reads that prefix (lib/live-pay.js).
import { NextResponse } from 'next/server';
import { supabaseAdmin, BUCKETS, decodeDataUrl } from '@/lib/supabase/admin';
import { sendEmail, emailConfigured, siteUrl } from '@/lib/email';
import { orderEmail, receivedAt } from '@/lib/email-templates';
import { getPopup } from '@/lib/popup';
import { BUNDLES, MAX_LIVE_PIECES, cleanTapUrl } from '@/lib/bundles';
import { cleanConsent, consentLine } from '@/lib/consent';
import { withTax } from '@/lib/popup-tax';
import { isAdmin } from '@/lib/admin-auth';
import { chargeCard } from '@/lib/payments';
import { paidLine, cashLine } from '@/lib/live-pay';

export const runtime = 'nodejs';
export const maxDuration = 60;

const clean = (v, max = 200) => String(v ?? '').trim().slice(0, max);
const UUID_RE = /^[0-9a-f-]{36}$/i;
const usd = c => '$' + (c / 100).toFixed(2);

/** packs from the phone → [{ pack, qty }] (old pages send one bundleId) */
function readPacks(b) {
  const raw = Array.isArray(b.packs) ? b.packs : b.bundleId ? [{ id: b.bundleId, qty: 1 }] : [];
  const out = [];
  for (const r of raw.slice(0, 20)) {
    const pack = BUNDLES.find(x => x.id === clean(r?.id, 30));
    const qty = Math.round(Number(r?.qty));
    if (!pack || !(qty >= 1 && qty <= 20)) continue;
    const hit = out.find(x => x.pack === pack);
    if (hit) hit.qty += qty; else out.push({ pack, qty });
  }
  return out;
}

export async function POST(req) {
  let b;
  try { b = await req.json(); } catch { b = {}; }
  b = b || {};
  const name = clean(b.name, 60);
  const orderId = clean(b.orderId, 20);
  if (!orderId || !name) return NextResponse.json({ ok: false, error: 'Missing order details' }, { status: 400 });

  const popup = await getPopup();
  if (!popup.live && !(await isAdmin())) return NextResponse.json({ ok: false, error: 'Live ordering is closed. It opens during NeeksxArt pop-up events.' }, { status: 403 });

  const packs = readPacks(b);
  if (!packs.length) return NextResponse.json({ ok: false, error: 'Pick a pack first.' }, { status: 400 });
  // the pieces come from the packs on the server (never trusted from the phone)
  const items = packs.flatMap(({ pack, qty }) => Array.from({ length: qty }, () => pack.items).flat());
  if (items.length > MAX_LIVE_PIECES) return NextResponse.json({ ok: false, error: `One order can hold up to ${MAX_LIVE_PIECES} pieces.` }, { status: 400 });
  const anyTap = packs.some(({ pack }) => pack.tap);
  // Tap-to-Connect packs: the link to program into the NFC chips is required
  const tapUrl = anyTap ? cleanTapUrl(b.tapUrl) : '';
  if (anyTap && !tapUrl) return NextResponse.json({ ok: false, error: 'Add a valid tap link (the website or profile the keychains should open).' }, { status: 400 });
  const note = clean(b.note, 500);
  // photo permissions (the order page requires both answers; an old cached page may not send them → "not recorded", treated as do-not-post)
  const consent = cleanConsent(b.consent);

  // priced here from the pack list + this pop-up's tax rate, never from the phone
  const totals = packs.reduce((a, { pack, qty }) => {
    const p = withTax(pack.price, popup.taxRate);
    return p ? { sub: a.sub + p.sub * qty, tax: a.tax + p.tax * qty, total: a.total + p.total * qty } : a;
  }, { sub: 0, tax: 0, total: 0 });
  const taxNote = totals.tax ? `${usd(totals.sub)} + ${usd(totals.tax)} tax, ${Number(popup.taxRate)}%` : '';
  const label = packs.map(({ pack, qty }) => `${qty > 1 ? `${qty} × ` : ''}${pack.name}`).join(' + ');
  const shape = packs.some(({ pack }) => pack.shape === 'square' && pack.items.includes('magnet')) ? 'square' : 'round';

  const details = {
    event_name: popup.live ? popup.name : 'Preview',
    event_slug: popup.live ? popup.slug : 'preview',
    bundle: label.slice(0, 300),
    bundle_id: packs.map(({ pack, qty }) => (qty > 1 ? `${pack.id}x${qty}` : pack.id)).join(',').slice(0, 120),
    items,
    shape,
    price: null, // set below once the payment is settled
    name,
    phone: clean(b.phone, 40) || null,
    email: clean(b.email, 120) || null,
    // the tap link and photo permissions ride in the note so they show on the order board without a schema change
    note: [tapUrl && `Tap link: ${tapUrl}`, consentLine(consent), note].filter(Boolean).join(' | ')
  };

  const sb = supabaseAdmin();
  const wantsCard = b.payment?.method === 'card';
  if (wantsCard && !totals.total) return NextResponse.json({ ok: false, error: 'These packs are priced at the booth. Choose cash at the booth.' }, { status: 400 });

  /** charge the card (only once the order is otherwise good to go) → sets details.price */
  async function settle() {
    if (!wantsCard) { details.price = totals.total ? cashLine(totals.total, taxNote) : 'CASH — priced at the booth'; return { ok: true, paid: false }; }
    const p = b.payment || {};
    const charge = await chargeCard({
      sourceId: clean(p.sourceId, 400), amountCents: totals.total, orderNo: orderId, email: details.email || undefined,
      note: `${orderId} · Live pop-up ${details.event_name} · ${label}`.slice(0, 500),
      brand: clean(p.brand, 30), last4: clean(p.last4, 4).replace(/\D/g, '')
    });
    if (!charge.ok) return { ok: false, error: charge.error };
    details.price = paidLine(totals.total, taxNote, charge);
    return { ok: true, paid: true, charge };
  }

  /* ---------------- email-only mode (no Supabase) ---------------- */
  if (!sb) {
    if (b.mode !== 'email' || !emailConfigured()) {
      if (process.env.EVENT_REQUIRE_LIVE === '1' || process.env.NODE_ENV === 'production') return NextResponse.json({ ok: false, error: 'Ordering is not configured' }, { status: 500 });
      return NextResponse.json({ ok: true, demo: true, paid: wantsCard, total: totals.total });
    }
    const photos = (Array.isArray(b.photoData) ? b.photoData : []).slice(0, MAX_LIVE_PIECES).map(decodeDataUrl);
    if (!photos.length || photos.some(p => !p)) return NextResponse.json({ ok: false, error: 'Missing photos' }, { status: 400 });
    const pay = await settle();
    if (!pay.ok) return NextResponse.json({ ok: false, error: pay.error }, { status: 402 });
    const sheet = decodeDataUrl(b.sheetData);
    const mail = await emailOrder({ orderId, details, photos: photos.map(p => p.buffer), sheet: sheet?.buffer, boardLink: false, tapUrl });
    if (!mail.sent) return NextResponse.json({ ok: false, error: pay.paid ? `Your payment went through, but the order didn't reach us. Show order ${orderId} at the booth.` : 'Could not email the order' }, { status: 502 });
    return NextResponse.json({ ok: true, emailed: true, paid: pay.paid, total: totals.total, last4: pay.charge?.last4 || '' });
  }

  /* ---------------- storage mode ---------------- */
  if (!UUID_RE.test(b.reservation || '')) return NextResponse.json({ ok: false, error: 'Missing reservation' }, { status: 400 });

  const { data: order, error: findErr } = await sb.from('event_orders')
    .select('id, order_id, event_slug, token, status, price')
    .eq('order_id', orderId).eq('token', b.reservation).maybeSingle();
  if (findErr || !order) return NextResponse.json({ ok: false, error: 'Order not found' }, { status: 404 });
  if (order.status !== 'uploading') return NextResponse.json({ ok: true, token: order.token, paid: /^PAID/.test(order.price || ''), total: totals.total }); // already confirmed (double tap)

  // only accept files inside this order's folder, and make sure they really were uploaded
  const folder = `${order.event_slug}/${order.order_id}`;
  const photoPaths = (Array.isArray(b.photos) ? b.photos : []).slice(0, MAX_LIVE_PIECES).map(String).filter(p => p.startsWith(folder + '/'));
  const sheetPath = typeof b.sheet === 'string' && b.sheet.startsWith(folder + '/') ? b.sheet : null;
  const { data: files } = await sb.storage.from(BUCKETS.events).list(folder, { limit: 100 });
  const have = new Set((files || []).map(f => `${folder}/${f.name}`));
  if (!photoPaths.length || photoPaths.some(p => !have.has(p))) {
    return NextResponse.json({ ok: false, error: 'Photos did not finish uploading' }, { status: 400 });
  }
  if (photoPaths.length !== items.length) return NextResponse.json({ ok: false, error: 'Add a photo for every piece.' }, { status: 400 });

  // take the payment last, right before the order is saved
  const pay = await settle();
  if (!pay.ok) return NextResponse.json({ ok: false, error: pay.error }, { status: 402 });

  const { event_slug, ...rest } = details;
  const update = {
    ...rest,
    status: 'new',
    submitted_at: new Date().toISOString(),
    photo_paths: photoPaths,
    sheet_path: sheetPath && have.has(sheetPath) ? sheetPath : null
  };
  const { error: upErr } = await sb.from('event_orders').update(update).eq('id', order.id);
  if (upErr) {
    console.error('confirm order', orderId, pay.paid ? 'PAID BY CARD' : '', upErr);
    if (pay.paid) {
      await sendEmail({ subject: `ACTION NEEDED: live order ${orderId} was paid by card but NOT saved`, html: `<p>${name} paid ${usd(totals.total)} (${details.price}). Photos are in Storage → ${BUCKETS.events} → ${folder}.</p>` }).catch(() => {});
      return NextResponse.json({ ok: false, error: `Your payment went through, but our system hiccupped saving the order. Don't pay again: show order ${orderId} at the booth.` }, { status: 500 });
    }
    return NextResponse.json({ ok: false, error: 'Could not save the order' }, { status: 500 });
  }

  // download the print files from Storage and attach them
  if (process.env.EVENT_EMAILS !== 'off' && emailConfigured()) {
    const download = async path => {
      if (!path) return null;
      const { data, error } = await sb.storage.from(BUCKETS.events).download(path);
      if (error || !data) { console.error('download', path, error); return null; }
      return Buffer.from(await data.arrayBuffer());
    };
    const [sheet, ...photos] = await Promise.all([download(update.sheet_path), ...photoPaths.map(download)]);
    const mail = await emailOrder({ orderId, details: { ...details, event_slug: order.event_slug }, photos, sheet, boardLink: true, tapUrl });
    if (!mail.sent) console.error('order saved but the email failed', orderId);
  }

  return NextResponse.json({ ok: true, token: order.token, paid: pay.paid, total: totals.total, last4: pay.charge?.last4 || '' });
}

/** One email per order: photos shown inside the email + attached full-size as print files. */
async function emailOrder({ orderId, details: d, photos, sheet, boardLink, tapUrl }) {
  const present = photos.map((p, i) => ({ p, i })).filter(x => x.p);
  const attachments = [];
  // shown inside the email
  present.forEach(({ p }, n) => attachments.push({ filename: `photo-${n + 1}.jpg`, content: p, contentType: 'image/jpeg', cid: `photo${n + 1}` }));
  if (sheet) attachments.push({ filename: `${orderId}-overview.jpg`, content: sheet, contentType: 'image/jpeg', cid: 'overview' });
  // print files, as regular attachments
  present.forEach(({ p, i }) => attachments.push({
    filename: `${orderId}-${String(i + 1).padStart(2, '0')}-${d.items[i] || 'photo'}.jpg`, content: p, contentType: 'image/jpeg'
  }));

  const { subject, html } = orderEmail(
    { orderId, event: d.event_name, bundle: d.bundle, price: d.price, tapUrl, name: d.name, phone: d.phone, email: d.email,
      note: d.note, items: present.map(x => d.items[x.i] || 'photo'), shape: d.shape, receivedAt: receivedAt() },
    { photoCount: present.length, hasSheet: !!sheet, boardUrl: boardLink ? `${siteUrl()}/admin?event=${encodeURIComponent(d.event_slug)}` : null }
  );
  return sendEmail({ to: process.env.EVENT_TO_EMAIL || undefined, fromName: 'NeeksxArt Live', subject: `${/^CASH/.test(d.price || '') ? '[CASH] ' : /^PAID/.test(d.price || '') ? '[PAID] ' : ''}${subject}`, html, replyTo: d.email || undefined, attachments });
}
