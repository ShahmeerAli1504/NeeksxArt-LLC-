'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireAdmin } from '@/lib/admin-auth';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { parseYelpEmbed, GOOGLE_TAG } from '@/lib/reviews';

const done = () => { revalidatePath('/admin/reviews'); revalidatePath('/reviews'); revalidatePath('/'); };

export async function setReviewStatus(formData) {
  await requireAdmin();
  const status = String(formData.get('status'));
  if (!['approved', 'hidden', 'pending'].includes(status)) return;
  await supabaseAdmin()?.from('reviews').update({ status }).eq('id', String(formData.get('id')));
  done();
}

export async function deleteReview(formData) {
  await requireAdmin();
  await supabaseAdmin()?.from('reviews').delete().eq('id', String(formData.get('id')));
  done();
}

const cleanText = (v, n) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);

/** add one Google or Yelp review by hand (copied from Google / Yelp); it shows on the site right away */
export async function addGoogleReview(formData) {
  await requireAdmin();
  const name = cleanText(formData.get('name'), 60);
  const body = String(formData.get('body') ?? '').trim().slice(0, 2000);
  const rating = Math.round(Number(formData.get('rating')));
  const link = cleanText(formData.get('link'), 500);
  const day = String(formData.get('date') || '');
  const yelp = formData.get('source') === 'yelp';
  const city = cleanText(formData.get('city'), 60);
  const key = yelp ? 'yelptext' : 'google';
  if (!name || !body || (!yelp && !(rating >= 1 && rating <= 5))) redirect(`/admin/reviews?${key}=bad`);
  const row = {
    status: 'approved', name, rating: rating >= 1 && rating <= 5 ? rating : null, body, ...(yelp && city ? { product: city } : {}),
    // the link to the review on Google rides in the yelp_url column (it's the review's "open it" link)
    yelp_url: /^https:\/\//.test(link) ? link : null,
    ...(/^\d{4}-\d{2}-\d{2}$/.test(day) ? { created_at: new Date(day + 'T12:00:00-08:00').toISOString() } : {})
  };
  const sb = supabaseAdmin();
  let { error } = await sb.from('reviews').insert({ ...row, source: yelp ? 'yelp' : 'google' });
  // the database doesn't allow 'google' yet (supabase/updates-dec-2026.sql not run): save it tagged instead
  if (!yelp && error?.code === '23514') ({ error } = await sb.from('reviews').insert({ ...row, source: 'site', product: GOOGLE_TAG }));
  if (error) { console.error('add review', error); redirect(`/admin/reviews?${key}=error`); }
  done();
  redirect(`/admin/reviews?${key}=added`);
}

/** the Google badge on the site: star rating, number of reviews, and the link to the Google reviews */
export async function saveGoogleSettings(formData) {
  await requireAdmin();
  const rating = Math.round(Number(formData.get('rating')) * 10) / 10;
  const count = Math.round(Number(formData.get('count')));
  const url = cleanText(formData.get('url'), 500);
  const value = {
    rating: rating >= 1 && rating <= 5 ? rating : 5,
    count: count > 0 ? count : 0,
    url: /^https:\/\//.test(url) ? url : '',
    updated_at: new Date().toISOString()
  };
  await supabaseAdmin()?.from('site_settings').upsert({ key: 'google_reviews', value, updated_at: value.updated_at });
  done();
  redirect('/admin/reviews?google=saved');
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
