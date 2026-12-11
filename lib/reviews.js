import 'server-only';
// Customer reviews, table public.reviews:
//   site   — written on the website, approved in Dashboard → Reviews before they show
//   google — copied from the Google Business Profile by Nexora, straight into the database. The dashboard can only VIEW them:
//            it can't add, change, hide or delete Google reviews, or edit the Google badge (site_settings 'google_reviews').
//   yelp   — added from Yelp's own "Embed review" code (shown in Yelp's widget), or typed in by hand in Dashboard →
//            Reviews (name, stars, text; the reviewer's city rides in product), shown as cards like the Google ones
// Google reviews need supabase/updates-dec-2026.sql (adds 'google' to the allowed sources). Until it's run, they're
// saved as source 'site' with product GOOGLE_TAG, and read back as Google reviews (nobody can send that product
// from the public form: /api/reviews only accepts real product names).
// The Google rating badge (rating, review count, link) lives in site_settings ('google_reviews'), set by Nexora.
import { supabaseAdmin } from '@/lib/supabase/admin';

export const YELP_URL = process.env.NEXT_PUBLIC_YELP_URL || 'https://www.yelp.com/biz/neeks-x-art-reno-2';
export const GOOGLE_TAG = 'Google review';
export const GOOGLE_DEFAULTS = {
  rating: 5.0,
  count: 0,
  url: 'https://www.google.com/maps/search/?api=1&query=NeeksxArt%20Reno%20NV'
};
export const isGoogle = r => r.source === 'google' || (r.source === 'site' && r.product === GOOGLE_TAG);

/** the Google badge: { rating, count, url } as saved in the dashboard */
export async function getGoogleSettings() {
  const sb = supabaseAdmin();
  if (!sb) return GOOGLE_DEFAULTS;
  const { data } = await sb.from('site_settings').select('value').eq('key', 'google_reviews').maybeSingle();
  const v = data?.value || {};
  return {
    rating: Number(v.rating) >= 1 && Number(v.rating) <= 5 ? Number(v.rating) : GOOGLE_DEFAULTS.rating,
    count: Number(v.count) > 0 ? Math.round(Number(v.count)) : 0,
    url: typeof v.url === 'string' && /^https:\/\//.test(v.url) ? v.url : GOOGLE_DEFAULTS.url
  };
}

/** approved reviews for the site: { google, yelpText, site, yelp (embeds), average, count, yelpUrl } */
export async function getReviews({ limit = 80 } = {}) {
  const empty = { google: [], yelpText: [], site: [], yelp: [], average: 0, count: 0, yelpUrl: YELP_URL };
  const sb = supabaseAdmin();
  if (!sb) return empty;
  const { data, error } = await sb.from('reviews').select('id, created_at, source, name, rating, body, product, yelp_review_id, yelp_url, yelp_biz_url')
    .eq('status', 'approved').order('created_at', { ascending: false }).limit(limit);
  if (error) return empty;
  const google = (data || []).filter(isGoogle);
  const site = (data || []).filter(r => r.source === 'site' && !isGoogle(r));
  const yelp = (data || []).filter(r => r.source === 'yelp' && r.yelp_review_id);
  const yelpText = (data || []).filter(r => r.source === 'yelp' && !r.yelp_review_id && r.body);
  const rated = site.filter(r => r.rating);
  return {
    google, yelpText, site, yelp, count: site.length,
    average: rated.length ? Math.round(rated.reduce((a, r) => a + r.rating, 0) / rated.length * 10) / 10 : 0,
    yelpUrl: YELP_URL || yelp.find(r => r.yelp_biz_url)?.yelp_biz_url || ''
  };
}

/** pull the review id, reviewer and links out of Yelp's "Embed review" code (nothing else is kept) */
export function parseYelpEmbed(code) {
  const s = String(code || '');
  const id = /data-review-id="([A-Za-z0-9_-]{10,40})"/.exec(s)?.[1] || /[?&]hrid=([A-Za-z0-9_-]{10,40})/.exec(s)?.[1];
  if (!id) return null;
  const links = [...s.matchAll(/<a href="(https:\/\/www\.yelp\.com\/[^"]*)"[^>]*>([^<]{1,120})<\/a>/g)].map(m => ({ href: m[1], text: m[2] }));
  const user = links.find(l => l.href.includes('/user_details'));
  const biz = links.find(l => /\/biz\/[^?"]+$/.test(l.href)) || links.find(l => l.href.includes('/biz/'));
  const review = links.find(l => l.href.includes('hrid='));
  const clean = u => (u ? u.replace(/&amp;/g, '&').split('&utm_')[0] : null);
  return {
    yelp_review_id: id,
    name: user?.text?.trim() || 'Yelp reviewer',
    yelp_url: clean(review?.href) || null,
    yelp_biz_url: biz ? clean(biz.href).split('?')[0] : null,
    biz_name: biz?.text?.trim() || 'NeeksxArt'
  };
}
