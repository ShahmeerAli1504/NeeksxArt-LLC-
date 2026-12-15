import 'server-only';
// After the card is charged: save the order (with retries), email both sides and record whether
// each email went out. Shared by the cart checkout (/api/checkout) and the special order form
// (/api/special-order) so a paid order is never lost on either.
import { NextResponse } from 'next/server';
import { insertOrder, updateOrder, getOrderByNo } from '@/lib/shop-orders';
import { sendEmail, esc } from '@/lib/email';
import { paymentsMode } from '@/lib/payments';

/** sendEmail result → 'sent' | 'failed' | 'not_configured' */
const mailStatus = r => {
  const v = r.status === 'fulfilled' ? r.value : null;
  return v?.sent ? 'sent' : v?.skipped ? 'not_configured' : 'failed';
};

/**
 * row: the shop_orders row · charge: chargeCard() result · customer: { name, email }
 * ownerHtml: the order as the owner sees it (also used in the rescue email if saving fails)
 * rescueExtra: more HTML for the rescue email (e.g. upload paths)
 * owner / toCustomer: { subject, html } for the two emails
 * → NextResponse ({ ok, mode, storage, order } or { error })
 */
export async function finishPaidOrder({ row, charge, customer, ownerHtml, rescueExtra = '', owner, toCustomer, tag = 'checkout', started = Date.now() }) {
  const orderNo = row.order_no;
  // save the order; a hiccup gets two more tries. The card is already charged at this point, so if it
  // still fails the owner gets the whole order by email (upload paths included) and nothing is lost.
  let saved, saveErr;
  for (let attempt = 1; attempt <= 3 && !saved; attempt++) {
    try { saved = await insertOrder(row); }
    catch (e) {
      saveErr = e;
      // a retry that hits "duplicate order number" means an earlier try did save (only its reply was lost)
      if (attempt > 1 && e?.code === '23505') {
        const existing = await getOrderByNo(orderNo).catch(() => null);
        if (existing) { saved = { order: existing, storage: 'supabase' }; break; }
      }
      console.error(`save ${tag} order ${orderNo} (attempt ${attempt})`, e?.code || '', e?.message || e, e?.details || '', e?.hint || '');
      if (attempt < 3) await new Promise(r => setTimeout(r, 400 * attempt));
    }
  }
  if (!saved) {
    const why = [saveErr?.code, saveErr?.message, saveErr?.details, saveErr?.hint].filter(Boolean).join(' · ') || String(saveErr);
    const rescue = await sendEmail({
      subject: `${charge.demo ? '[DEMO] ' : ''}ACTION NEEDED: online order ${orderNo} was paid but NOT saved`,
      replyTo: customer.email,
      html: `<p style="color:#b91c1c"><b>The card was charged (${esc(charge.id)}) but the order could not be saved to the dashboard.</b> Everything you need to make it is below.</p>
             <p>Database error: <code>${esc(why)}</code></p>${ownerHtml}${rescueExtra}`
    }).catch(e => { console.error('rescue email', orderNo, e); return null; });
    const told = !!rescue?.sent;
    console.error(tag, orderNo, 'NOT SAVED', `rescue_email=${told ? 'sent' : 'failed'}`, why);
    return NextResponse.json({
      error: told
        ? `Your payment went through and we received your order (${orderNo}), but our system hiccupped saving it. No need to pay again: we'll email you to confirm.`
        : `Payment went through but we could not save the order. Please don't pay again; contact us with ${orderNo}.`
    }, { status: 500 });
  }

  const [ownerMail, customerMail] = await Promise.allSettled([
    sendEmail({ subject: owner.subject, replyTo: customer.email, html: owner.html }),
    sendEmail({ to: customer.email, fromName: 'NeeksxArt', subject: toCustomer.subject, html: toCustomer.html })
  ]);

  // record on the order whether each email actually went out (shown on Dashboard → Payments)
  const at = new Date().toISOString();
  const emails = {
    owner: { status: mailStatus(ownerMail), at },
    customer: { status: mailStatus(customerMail), to: customer.email, at }
  };
  saved.order.emails = emails;
  // own column first; if the database can't take it (column missing / API schema cache not reloaded),
  // keep it inside the fulfillment record, which every order already has
  try { await updateOrder(saved.order.id, { emails }); }
  catch (e) {
    console.error('save email status (emails column)', orderNo, e?.code || '', e?.message || e);
    try { await updateOrder(saved.order.id, { fulfillment: { ...row.fulfillment, emails } }); }
    catch (e2) { console.error('save email status (fulfillment)', orderNo, e2?.code || '', e2?.message || e2); }
  }
  console.log(tag, orderNo, `saved=${saved.storage}`, `owner_email=${emails.owner.status}`, `customer_email=${emails.customer.status}`, `${Date.now() - started}ms`);

  return NextResponse.json({ ok: true, mode: paymentsMode(), storage: saved.storage, order: saved.order });
}
