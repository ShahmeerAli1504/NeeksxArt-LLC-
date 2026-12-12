import Link from 'next/link';
import LegacyMount from '@/components/LegacyMount';
import { getPopup } from '@/lib/popup';
import { isAdmin } from '@/lib/admin-auth';
import { pageMeta } from '@/lib/seo';
import { CONSENT, MINOR_NOTE } from '@/lib/consent';

export const metadata = pageMeta({
  title: "NeeksxArt Live Pop-Up | Upload Your Photos",
  description: "Pick your packs, upload your photos, pay by card or cash, and pick up your custom merch at the NeeksxArt booth in 10–15 minutes.",
  path: '/event',
  noindex: true
});

export const dynamic = 'force-dynamic';

const Logo = () => <img src="/brand/neeksxart-logo-white.png" alt="Neeks Art" width="967" height="712" />;

function Closed() {
  return (
    <div className="ev-shell">
      <div className="ev-app ev-closed">
        <header className="ev-top"><Link href="/" className="ev-logo" aria-label="NeeksxArt home"><Logo /></Link></header>
        <section className="ev-hero">
          <p className="ev-event">NeeksxArt Live</p>
          <h1 className="display">Live ordering <span className="script">is closed</span></h1>
          <p className="ev-closed-text">Our Live products are available during NeeksxArt pop-up events. Please visit the booth when Live ordering reopens.</p>
          <div className="ev-closed-ctas">
            <Link className="btn btn-orange" href="/events">See pop-ups &amp; live packs</Link>
            <Link className="btn btn-ghost" href="/catalog"><span>Order custom merch</span></Link>
          </div>
        </section>
      </div>
    </div>
  );
}

export default async function EventPage() {
  const popup = await getPopup();
  const admin = !popup.live && await isAdmin();
  if (!popup.live && !admin) return <Closed />;
  return (
    <div className="ev-shell" data-event-slug={popup.live ? popup.slug : 'preview'} data-event-name={popup.live ? popup.name : 'Preview'} data-tax-rate={popup.taxRate ?? 0}>
      <div className="ev-app">
        <header className="ev-top">
          <Link href="/" className="ev-logo" aria-label="NeeksxArt home">
            <img src="/brand/neeksxart-logo-white.png" alt="Neeks Art" width="967" height="712" />
          </Link>
          {" "}
          <span className="ev-live">
            <i></i>
            {" "}Live pop-up
          </span>
        </header>
        {admin && <p className="ev-preview">Preview: live ordering is closed to guests. Start a pop-up in the dashboard to open it.</p>}
        <div id="orderView">
          <section className="ev-hero">
            <p className="ev-event" id="eventName">Pop-Up</p>
            <h1 className="display">
              Your photos.{" "}
              <span className="script">pressed</span>
              {" "}while you wait.
            </h1>
            <div className="ev-timer">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 2l2.4 6.6L21 11l-6.6 2.4L12 20l-2.4-6.6L3 11l6.6-2.4z"></path>
              </svg>
              {" "}Ready in{" "}
              <b id="readyRange">10–15 min</b>
            </div>
          </section>
          <section className="ev-step" id="step1">
            <h2>
              <b>1</b>
              {" "}Pick your pack
            </h2>
            <div className="ev-tabs" id="packTabs" role="tablist" aria-label="Product categories"></div>
            <div className="ev-packs" id="bundleList" role="tabpanel"></div>
            <p className="ev-tax-note" id="packNote">
              {popup.taxRate > 0 ? `Prices include sales tax (${popup.taxRate}%). ` : ''}Want more than one? Tap + on a pack, or pick packs from other tabs. Everything goes in one order.
            </p>
          </section>
          <section className="ev-step" id="step2">
            <h2>
              <b>2</b>
              {" "}Add your photos
            </h2>
            <p className="ev-sub" id="slotHint">Pick a pack first, then add your photos here.</p>
            <label className="btn btn-orange ev-add" id="addBtn" hidden>
              <input type="file" id="multiInput" accept="image/*" multiple hidden />
              {" "}
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 16V4M7 9l5-5 5 5"></path>
                <path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"></path>
              </svg>
              {" "}
              <span id="addLabel">Add photos</span>
            </label>
            <div id="slots"></div>
            <div className="ev-progress" id="progress" hidden>
              <div className="bar">
                <i id="progBar"></i>
              </div>
              <span id="progText">0 of 0 added</span>
            </div>
            <button type="button" className="ev-repeat" id="repeatBtn" hidden>Fill the empty spots by repeating my photos</button>
          </section>
          <section className="ev-step" id="step3">
            <h2>
              <b>3</b>
              {" "}Who&apos;s it for?
            </h2>
            <form id="detailsForm" noValidate>
              <div className="field" id="nameField">
                <label htmlFor="evName">
                  First name{" "}
                  <em>*</em>
                </label>
                <input id="evName" autoComplete="given-name" required placeholder="So we can call your name" />
              </div>
              <div className="field">
                <label htmlFor="evPhone">
                  Phone{" "}
                  <em className="opt">optional</em>
                </label>
                <input id="evPhone" type="tel" autoComplete="tel" inputMode="tel" placeholder="In case we need to reach you" />
              </div>
              <div className="field">
                <label htmlFor="evEmail">
                  Email{" "}
                  <em className="opt">optional</em>
                </label>
                <input id="evEmail" type="email" autoComplete="email" placeholder={"For your receipt & future drops"} />
              </div>
              <div className="field" id="tapField" hidden>
                <label htmlFor="evTap">
                  Tap link{" "}
                  <em>*</em>
                </label>
                <input id="evTap" type="url" inputMode="url" autoComplete="url" autoCapitalize="none" spellCheck="false" maxLength="300" placeholder="https://instagram.com/yourname" />
                <p className="ev-sub" id="tapHint">We program the NFC chip in every Tap-to-Connect keychain in your order so any phone opens this link with a tap. No app needed.</p>
                <div className="ev-tap-check" id="tapCheck" hidden>
                  <p>Your keychains will open: <b id="tapShow"></b> <a id="tapTest" href="#" target="_blank" rel="noopener noreferrer">Test my link ↗</a></p>
                  <label><input type="checkbox" id="tapConfirm" /><span>I opened my link and it goes to the right page <em>*</em></span></label>
                </div>
              </div>
              {[['evSocial', CONSENT.social], ['evMinor', CONSENT.minor]].map(([name, d]) => (
                <fieldset key={name} className="ev-ask" id={`${name}Set`}>
                  <legend>{d.q} <em>*</em></legend>
                  <div className="ev-ask-opts">
                    <label><input type="radio" name={name} value="yes" /><span>{d.yes}</span></label>
                    <label><input type="radio" name={name} value="no" /><span>{d.no}</span></label>
                  </div>
                </fieldset>
              ))}
              <p className="ev-sub ev-minor-note" id="minorNote" hidden>{MINOR_NOTE}</p>

              <fieldset className="ev-ask ev-pay" id="paySet">
                <legend>How do you want to pay? <em>*</em></legend>
                <div className="ev-pay-opts">
                  <label>
                    <input type="radio" name="evPay" value="card" />
                    <span><b>Pay by card now</b><small>On your phone. Your order goes in paid, no stop at the register.</small></span>
                  </label>
                  <label>
                    <input type="radio" name="evPay" value="cash" />
                    <span><b>Cash at the booth</b><small>Pay when you pick up. No card needed.</small></span>
                  </label>
                </div>
                <div className="ev-card" id="cardBox" hidden>
                  {/* APPLE PAY / GOOGLE PAY: switched off for now (a separate new feature, to be scoped and quoted with the client).
                  <div className="ev-wallets">
                    <button type="button" className="apple-pay-btn" id="applePayBtn" aria-label="Pay with Apple Pay" hidden></button>
                    <div className="gpay-btn" id="googlePayBtn" role="button" aria-label="Pay with Google Pay" hidden></div>
                  </div>
                  <p className="ev-or" id="walletOr" hidden><span>or pay with card</span></p>
                  */}
                  <div id="evCard"></div>
                  <p className="ev-sub" id="cardMsg"></p>
                </div>
              </fieldset>
            </form>
          </section>
          <div className="ev-missing" id="missingBox" hidden>
            <b>Still needed</b>
            <ul id="missingList"></ul>
          </div>
          <div className="ev-bar">
            <div className="ev-bar-info">
              <strong id="barBundle">No pack yet</strong>
              <span id="barPrice">Pick a pack to start</span>
            </div>
            <button type="button" className="btn btn-orange" id="submitBtn" aria-describedby="missingBox">Pick a pack</button>
          </div>
        </div>
        <div id="ticketView" hidden>
          <section className="ticket">
            <div className="ticket-head">
              <span className="ev-live">
                <i></i>
                {" "}Order received
              </span>
              <p>Your order number</p>
              <div className="ticket-num" id="tNum">NX-000</div>
              <p className="ticket-ready">
                Ready around{" "}
                <b id="tTime">--:--</b>
              </p>
            </div>
            <div className="ticket-body">
              <img id="tSheet" alt="Your photos" />
              <dl>
                <dt>Name</dt>
                <dd id="tName"></dd>
                <dt>Order</dt>
                <dd id="tBundle"></dd>
                <dt id="tTapLabel" hidden>Tap link</dt>
                <dd id="tTap" hidden style={{ overflowWrap: 'anywhere' }}></dd>
                <dt>Event</dt>
                <dd id="tEvent"></dd>
                <dt>Payment</dt>
                <dd id="tPrice"></dd>
                <dt>Status</dt>
                <dd id="tStatus" className="t-status">Received</dd>
              </dl>
              <p className="ticket-note">
                <strong>Keep this page open, or reopen it anytime on this phone, to check your order status.</strong>
              </p>
              <p className="ticket-note" id="tPayNote">
                Show this screen at the NeeksxArt booth. We&apos;ll call your name and number when your order comes off the press.
              </p>
              <p className="ticket-demo" id="tDemo" hidden>Demo mode: this order wasn&apos;t saved because the site isn&apos;t connected to Supabase yet.</p>
            </div>
          </section>
          <div className="ticket-actions">
            <a className="btn btn-ghost" href="https://www.instagram.com/neeksxart/" target="_blank" rel="noopener">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <rect x="3" y="3" width="18" height="18" rx="5"></rect>
                <circle cx="12" cy="12" r="4"></circle>
                <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none"></circle>
              </svg>
              {" "}
              <span>Tag @neeksxart</span>
            </a>
            {" "}
            <button type="button" className="btn btn-orange" id="newOrderBtn">Start another order</button>
          </div>
        </div>
      </div>
      <div className="editor" id="editor" hidden role="dialog" aria-modal="true" aria-labelledby="editorTitle">
        <div className="editor-card">
          <div className="editor-head">
            <p className="editor-title" id="editorTitle">Photo 1</p>
            <span className="editor-count" id="editorCount"></span>
          </div>
          <div className="editor-stage">
            <canvas id="editCanvas" width="700" height="700" aria-label="Your photo. Pinch or use the slider to zoom, drag to move."></canvas>
          </div>
          <p className="editor-hint">Pinch to zoom · Drag to move · Slide to zoom</p>
          <input type="range" id="editZoom" min="100" max="300" defaultValue="100" aria-label="Zoom" />
          <div className="editor-tools" role="group" aria-label="Quick fixes">
            <button type="button" className="mini" id="fitBtn">Fit</button>
            <button type="button" className="mini" id="fillBtn">Fill</button>
            <button type="button" className="mini" id="rotBtn" aria-label="Rotate 90 degrees">Rotate ⟳</button>
            <button type="button" className="mini" id="resetBtn">Reset</button>
          </div>
          <div className="editor-btns">
            <label className="mini">
              Replace
              <input type="file" id="replaceInput" accept="image/*" hidden />
            </label>
            {" "}
            <button type="button" className="mini danger" id="removeBtn">Remove</button>
            {" "}
            <button type="button" className="btn btn-orange" id="doneBtn">Done</button>
          </div>
        </div>
      </div>
      <LegacyMount module="event" />
    </div>
  );
}
