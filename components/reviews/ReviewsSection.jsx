import Link from 'next/link';
import { getReviews, getGoogleSettings } from '@/lib/reviews';
import YelpEmbeds from './YelpEmbeds';

const Stars = ({ n }) => <span className="rv-stars" aria-label={`${n} out of 5 stars`}>{'★'.repeat(n)}<i>{'★'.repeat(5 - n)}</i></span>;
const date = d => new Date(d).toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
const GoogleG = () => (
  <svg viewBox="0 0 48 48" width="22" height="22" aria-hidden="true">
    <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
    <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
    <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
    <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
  </svg>
);

const YelpMark = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><rect width="24" height="24" rx="5" fill="#d32323" /><path fill="#fff" d="M10.6 4.2c.5-.2 1.2 0 1.3.6l.6 6.5c0 .5-.6.8-1 .5L8 7.5c-.4-.4-.3-1 .2-1.3l2.4-2zM8.5 13.3l-3.1.8c-.5.1-.9-.3-.8-.8l.4-2.3c.1-.5.7-.7 1.1-.4l2.6 1.8c.4.3.3.8-.2.9zm.9 1.9-1.6 2.8c-.3.4-.1 1 .4 1.1l2 .7c.5.2 1-.2 1-.7l-.2-3.4c0-.5-.7-.7-1-.2zm3.6-.6 2.2 2.6c.3.4.9.4 1.2-.1l1.1-2c.2-.4 0-1-.5-1.1l-3.4-.8c-.5-.1-.9.5-.6 1zm.6-2.3 3.4-.9c.5-.1.7-.7.4-1.1L16 8.5c-.3-.4-1-.4-1.2.1l-1.8 3c-.3.4.1.9.6.7z" /></svg>
);

/** Google reviews first, then Yelp reviews added as text (Google added by Nexora; Yelp added in Dashboard → Reviews), then reviews left on the site, then Yelp embeds. */
export default async function ReviewsSection({ limit, showWrite = true, className = 'pad' }) {
  const [r, g] = await Promise.all([getReviews(), getGoogleSettings()]);
  const site = limit ? r.site.slice(0, limit) : r.site;
  const yelp = limit ? r.yelp.slice(0, 3) : r.yelp;
  const google = limit ? r.google.slice(0, 3) : r.google;
  const yelpText = limit ? r.yelpText.slice(0, 3) : r.yelpText;
  return (
    <section className={`${className} rv-section`} id="reviews">
      <div className="wrap">
        <div className="sec-head" style={{ marginBottom: '28px' }}>
          <div>
            <span className="eyebrow">Reviews</span>
            <h2 style={{ marginTop: '14px' }}>Kind words <span className="script" style={{ textTransform: 'none' }}>from customers</span></h2>
          </div>
          <div className="rv-summary">
            <a className="rv-google-badge" href={g.url} target="_blank" rel="noopener">
              <GoogleG />
              <b>{g.rating.toFixed(1)}</b> <Stars n={Math.round(g.rating)} />
              <span>{g.count ? `${g.count} Google review${g.count > 1 ? 's' : ''}` : 'on Google'}</span>
            </a>
            {r.count > 0 && <p><b>{r.average.toFixed(1)}</b> <Stars n={Math.round(r.average)} /> <span>{r.count} review{r.count > 1 ? 's' : ''} on our site</span></p>}
            <div className="rv-ctas">
              {showWrite && <Link className="btn btn-orange" href="/reviews#write">Leave a review</Link>}
              <a className="btn btn-ghost" href={g.url} target="_blank" rel="noopener"><span>Read our Google reviews</span></a>
              {r.yelpUrl && <a className="btn btn-ghost" href={r.yelpUrl} target="_blank" rel="noopener"><span>See us on Yelp</span></a>}
            </div>
          </div>
        </div>
        {google.length > 0 && (
          <>
            <p className="rv-source"><GoogleG /> Reviews from Google</p>
            <div className="rv-grid">
              {google.map(x => (
                <article className="rv-card rv-card-google" key={x.id}>
                  <Stars n={x.rating || 5} />
                  <p>{x.body.length > 420 ? x.body.slice(0, 400).trimEnd() + '…' : x.body}</p>
                  <footer>
                    <b>{x.name}</b>
                    <time>{date(x.created_at)}</time>
                    <a className="rv-g-link" href={x.yelp_url || g.url} target="_blank" rel="noopener nofollow">on Google</a>
                  </footer>
                </article>
              ))}
            </div>
          </>
        )}
        {yelpText.length > 0 && (
          <>
            <p className="rv-source"><YelpMark /> Reviews from Yelp</p>
            <div className="rv-grid">
              {yelpText.map(x => (
                <article className="rv-card rv-card-google rv-card-yelp" key={x.id}>
                  {x.rating ? <Stars n={x.rating} /> : null}
                  <p>{x.body.length > 520 ? x.body.slice(0, 500).trimEnd() + '…' : x.body}</p>
                  <footer>
                    <b>{x.name}</b>
                    {x.product && <span>{x.product}</span>}
                    <time>{date(x.created_at)}</time>
                    <a className="rv-g-link" href={r.yelpUrl} target="_blank" rel="noopener nofollow">on Yelp</a>
                  </footer>
                </article>
              ))}
            </div>
          </>
        )}
        {site.length === 0 && yelp.length === 0 && google.length === 0 && yelpText.length === 0 && <p className="rv-empty">Be the first to review your order.</p>}
        {site.length > 0 && (
          <>
            {(google.length > 0 || yelpText.length > 0) && <p className="rv-source">Reviews left on our site</p>}
            <div className="rv-grid">
              {site.map(x => (
                <article className="rv-card" key={x.id}>
                  <Stars n={x.rating} />
                  <p>{x.body}</p>
                  <footer><b>{x.name}</b>{x.product && <span>{x.product}</span>}<time>{date(x.created_at)}</time></footer>
                </article>
              ))}
            </div>
          </>
        )}
        <YelpEmbeds reviews={yelp} />
        {limit && (r.site.length > limit || r.google.length > 3 || r.yelpText.length > 3) && <p style={{ marginTop: '18px' }}><Link className="link-arrow" href="/reviews">Read all reviews →</Link></p>}
      </div>
    </section>
  );
}
