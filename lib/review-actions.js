'use server';
// Dashboard → Reviews actions. Google reviews are NOT managed here: the dashboard can't add, change, hide or delete
// them, or edit the Google badge. Nexora adds them from the Google Business Profile (straight in the database), so
// what the site shows always matches Google.
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireAdmin } from '@/lib/admin-auth';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { parseYelpEmbed, isGoogle } from '@/lib/reviews';

const done = () => { revalidatePath('/admin/reviews'); revalidatePath('/reviews'); revalidatePath('/'); };

/** a review the dashboard may change (anything but a Google review) → its id, or null */
async function editable(sb, id) {
  if (!sb || !id) return null;
  const { data } = await sb.from('reviews').select('id, source, product').eq('id', id).maybeSingle();
  return data && !isGoogle(data) ? data.id : null;
}

export async function setReviewStatus(formData) {
  await requireAdmin();
  const status = String(formData.get('status'));
  if (!['approved', 'hidden', 'pending'].includes(status)) return;
  const sb = supabaseAdmin();
  const id = await editable(sb, String(formData.get('id') || ''));
  if (!id) return;
  await sb.from('reviews').update({ status }).eq('id', id);
  done();
}

export async function deleteReview(formData) {
  await requireAdmin();
  const sb = supabaseAdmin();
  const id = await editable(sb, String(formData.get('id') || ''));
  if (!id) return;
  await sb.from('reviews').delete().eq('id', id);
  done();
}

const cleanText = (v, n) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);

/** add one Yelp review by hand (copied from the Yelp page); it shows on the site right away */
export async function addYelpTextReview(formData) {
  await requireAdmin();
  const name = cleanText(formData.get('name'), 60);
  const body = String(formData.get('body') ?? '').trim().slice(0, 2000);
  const rating = Math.round(Number(formData.get('rating')));
  const day = String(formData.get('date') || '');
  const city = cleanText(formData.get('city'), 60);
  if (!name || !body) redirect('/admin/reviews?yelptext=bad');
  const { error } = await supabaseAdmin().from('reviews').insert({
    source: 'yelp', status: 'approved', name, body,
    rating: rating >= 1 && rating <= 5 ? rating : null,
    // the reviewer's city rides in `product`
    ...(city ? { product: city } : {}),
    ...(/^\d{4}-\d{2}-\d{2}$/.test(day) ? { created_at: new Date(day + 'T12:00:00-08:00').toISOString() } : {})
  });
  if (error) { console.error('add yelp review', error); redirect('/admin/reviews?yelptext=error'); }
  done();
  redirect('/admin/reviews?yelptext=added');
}

/** paste the code from a Yelp review's "Embed review" button */
export async function addYelpReview(formData) {
  await requireAdmin();
  const y = parseYelpEmbed(formData.get('code'));
  if (!y) redirect('/admin/reviews?yelp=bad');
  const sb = supabaseAdmin();
  const { data: dupe } = await sb.from('reviews').select('id').eq('yelp_review_id', y.yelp_review_id).maybeSingle();
  if (!dupe) await sb.from('reviews').insert({ source: 'yelp', status: 'approved', name: y.name, yelp_review_id: y.yelp_review_id, yelp_url: y.yelp_url, yelp_biz_url: y.yelp_biz_url });
  done();
  redirect('/admin/reviews?yelp=added');
}
