import PrintAsIs from '@/components/notes/PrintAsIs';
import NorthFox from '@/components/catalog/NorthFox';
import LegacyMount from '@/components/LegacyMount';
import { pageMeta, webPage, breadcrumbs } from '@/lib/seo';
import JsonLd from '@/components/JsonLd';

export const metadata = pageMeta({
  title: "Merch Studio | Design Your Custom Keychain, Magnet or Button — NeeksxArt",
  description: "Pick your product, upload your photos or logo once and crop them on a live preview of the real piece, then check out. Keychains, magnets, buttons, Tap-to-Connect NFC merch and mirrors.",
  path: '/studio'
});

const FAMILIES = [
  ['keychain', 'Keychain', 'pi-key'], ['magnet', 'Magnet', 'pi-magnet'], ['button', 'Button', 'pi-button'],
  ['mirror', 'Mirror Keychain', 'pi-mirror', 'Special order'], ['pocket', 'Pocket Mirror', 'pi-mirror', 'Special order']
];

/*
  Online order, 3 steps:  1 Pick it (this page, or a catalog card)  →  2 Make it (this page: ONE upload,
  cropped on the live preview; that crop is the print file)  →  3 Send it (checkout: details, delivery, pay).
  The interactive part lives in lib/legacy/studio.js.
*/
export default function StudioPage() {
  return (
    <>
      <JsonLd data={[webPage({ type: 'WebPage', name: metadata.title.absolute, description: metadata.description, path: '/studio' }), breadcrumbs([['Merch Studio', '/studio']])]} />
      <section className="studio-top dark grain">
        <div className="wrap">
          <span className="eyebrow">The Merch Studio</span>
          <h1 className="display">
            Design it.{" "}
            <span className="script">see it.</span>
            {" "}Keep it.
          </h1>
          <ol className="studio-steps" aria-label="How ordering works">
            <li className="on"><b>1</b> Pick it</li>
            <li className="on"><b>2</b> Make it</li>
            <li><b>3</b> Send it</li>
          </ol>
        </div>
      </section>
      <section className="studio dark">
        <div className="wrap studio-grid">
          <div className="stage-col" id="stageCol">
            <div className="stage" id="stage">
              <canvas id="preview" width="1000" height="1000" aria-label="Live preview of your custom piece. Drag to move your photo, pinch to zoom."></canvas>
              <span className="stage-badge" id="sampleBadge">Sample · upload yours below</span>
              <div className="stage-size" id="sizeReadout">2.25″ · 57 mm</div>
              <div className="stage-tools">
                <div className="seg" role="group" aria-label="View side">
                  <button type="button" className="on" data-side="front">Front</button>
                  {" "}
                  <button type="button" data-side="back">Back</button>
                </div>
                <div className="seg scenes" role="group" aria-label="Background scene">
                  <button type="button" className="on" data-scene="studio" title="Studio" aria-label="Dark studio scene" style={{ "--sw": "#1a1a1a" }}></button>
                  {" "}
                  <button type="button" data-scene="paper" title="White" aria-label="White scene" style={{ "--sw": "#ffffff" }}></button>
                  {" "}
                  <button type="button" data-scene="mustard" title="Mustard" aria-label="Mustard scene" style={{ "--sw": "#E1AD01" }}></button>
                </div>
                <button type="button" className="tool-btn" id="downloadBtn" title="Save the preview as a picture">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M12 16V4M7 9l5-5 5 5"></path>
                    <path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"></path>
                  </svg>
                  <span>Save PNG</span>
                </button>
              </div>
            </div>
            {/* adjust controls sit right under the preview, so you see the change while you make it */}
            <div className="adjust" id="adjustBar" aria-label="Adjust your photo">
              <div className="adj-size">
                <label htmlFor="scale">Size <output id="scaleOut">100%</output></label>
                <input type="range" id="scale" min="20" max="400" defaultValue="100" />
              </div>
              <div className="adj-btns" role="group" aria-label="Rotate and fit">
                <button type="button" id="rotL" aria-label="Rotate left 90 degrees">⟲ 90°</button>
                <button type="button" id="rotR" aria-label="Rotate right 90 degrees">⟳ 90°</button>
                <button type="button" id="rotReset" aria-label="Reset rotation to upright">Upright</button>
                <button type="button" id="fitBtn">Fit</button>
                <button type="button" id="fillBtn">Fill</button>
                <button type="button" id="centerBtn">Center</button>
              </div>
              <p className="adj-hint" id="adjHint">Upload a photo below, then drag to move · pinch or slide to zoom</p>
            </div>
          </div>

          <form className="panel" id="studioForm" noValidate>
            <fieldset className="group" id="pickGroup">
              <legend><b>1</b> Pick it</legend>
              <div className="pick-summary" id="pickSummary" hidden>
                <p id="pickText"></p>
                <button type="button" className="link-arrow" id="pickEdit">Change</button>
              </div>
              <div id="pickBody">
                <div className="ctrl">
                  <label>Product</label>
                  <div className="chips fam-chips" id="famChips">
                    {FAMILIES.map(([v, label, icon, note], i) => (
                      <label key={v}>
                        <input type="radio" name="family" value={v} defaultChecked={i === 0} />
                        <span><i className={`pi ${icon}`} aria-hidden="true"></i>{label}{note && <small>{note}</small>}</span>
                      </label>
                    ))}
                  </div>
                </div>
                <div className="ctrl">
                  <label>Size</label>
                  <div className="chips" id="sizeChips"></div>
                </div>
                <div className="ctrl" id="typeCtrl">
                  <label>Type</label>
                  <div className="chips" id="typeChips">
                    <label><input type="radio" name="type" value="std" defaultChecked /><span>Standard</span></label>
                    <label><input type="radio" name="type" value="ttc" /><span>Tap-to-Connect</span></label>
                  </div>
                </div>
                <div className="ctrl" id="qtyCtrl">
                  <label htmlFor="qtyInput">Quantity <em>any amount 1–100</em></label>
                  <div className="qp">
                    <div className="qp-chips" id="qtyChips"></div>
                    <div className="atc-qty qp-step">
                      <button type="button" data-qstep="-1" aria-label="One fewer">−</button>
                      <label className="qp-input"><span className="sr-only">Quantity</span><input type="number" id="qtyInput" inputMode="numeric" min="1" max="100" defaultValue="1" /></label>
                      <button type="button" data-qstep="1" aria-label="One more">+</button>
                    </div>
                  </div>
                </div>
                <label className="fam-check" id="mylarCtrl" hidden>
                  <input type="checkbox" id="mylar" />
                  <span>Add Sandy Mylar finish — +$0.25 each</span>
                </label>
              </div>
              <p className="qty-price" id="qtyPrice" aria-live="polite"></p>
              <div className="ctrl" id="tapCtrl" hidden>
                <label htmlFor="nfcUrl">Tap-to-Connect link <em>required</em></label>
                <input type="url" id="nfcUrl" inputMode="url" autoComplete="url" autoCapitalize="none" spellCheck="false" maxLength="300" placeholder="https://instagram.com/yourbusiness" />
                <p className="fine" id="tapHint" style={{ marginTop: 0 }}>We program the NFC chip in every piece so any phone opens this link with a tap. No app needed.</p>
                <div className="tap-check" id="tapCheck" hidden>
                  <p>Your pieces will open: <b id="tapShow"></b> <a id="tapTest" href="#" target="_blank" rel="noopener noreferrer">Test my link ↗</a></p>
                  <label><input type="checkbox" id="tapConfirm" /><span>I opened my link and it goes to the right page</span></label>
                </div>
              </div>
              <div className="nf-wrap" id="nfBox" hidden><NorthFox /></div>
              <div className="ctrl">
                <label htmlFor="needBy">Need it by <em>optional</em></label>
                <input type="date" id="needBy" />
              </div>
              <p className="fine" id="specialNote" hidden></p>
            </fieldset>

            <fieldset className="group" id="makeGroup">
              <legend><b>2</b> Make it</legend>
              <PrintAsIs className="studio-print-note" />
              <p className="fine studio-no-proof"><b>No proof step:</b> what you see on the preview is exactly what we print. Use your best original photos (no screenshots).</p>
              <label className="drop" id="drop">
                <input type="file" id="fileInput" accept="image/*" multiple />
                <span className="drop-ic" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 16V4M7 9l5-5 5 5"></path>
                    <path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"></path>
                  </svg>
                </span>
                <strong id="dropTitle">Upload your photos or logo</strong>
                <small id="dropSub">One photo for every piece, or one logo for all of them</small>
              </label>
              <p className="ph-status" id="photoStatus" aria-live="polite"></p>
              <div className="ph-tiles" id="photoTiles"></div>
              <details className="logo-opts">
                <summary>Logo options: background colour &amp; white background</summary>
                <div className="ctrl">
                  <label>Background colour <em>shows behind logos</em></label>
                  <div className="swatches" id="bgSwatches">
                    {[['#0b0b0b', 'Black'], ['#ffffff', 'White'], ['#f3eee6', 'Cream'], ['#E1AD01', 'Mustard'], ['#ff2d8a', 'Hot pink'], ['#1f8f4e', 'Green'], ['#1d4ed8', 'Blue'], ['#c8a24a', 'Gold']].map(([c, n], i) => (
                      <button key={c} type="button" style={{ "--c": c }} data-c={c} className={i === 0 ? 'on' : undefined} aria-label={n}></button>
                    ))}
                    <label className="custom" aria-label="Custom colour">
                      <input type="color" id="bgCustom" defaultValue="#6b21a8" />
                    </label>
                  </div>
                </div>
                <div className="mini-btns">
                  <button type="button" id="knockBtn" aria-pressed="false">Remove white background (selected photo)</button>
                </div>
              </details>
            </fieldset>

            <div className="panel-actions">
              <p className="order-note" id="orderNote"></p>
              <ul className="studio-missing" id="missingList" hidden></ul>
              <button type="button" className="btn btn-orange" id="cartBtn"><span id="cartLabel">Add to cart</span></button>
              <button type="button" className="btn btn-orange hidden" id="quoteBtn">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
                  <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.4-5A8 8 0 1 1 21 12z"></path>
                </svg>
                {" "}Send my order request
              </button>
              <div className="cart-added" id="cartAdded" hidden>
                <p>Added to your cart ✓</p>
                <a className="btn btn-orange" href="/checkout">Step 3: Send it (checkout) →</a>
                <a className="link-arrow" href="/catalog">Add another product</a>
              </div>
            </div>
            <div className="help-card">
              <strong>Need help with your artwork, or custom text?</strong>
              <p>
                We aren&apos;t graphic designers, but creative assistance is available for custom logos, artwork and text for a small fee of $40–$60, depending on the complexity. Email or DM us to set it up.
              </p>
              <button type="button" className="link-arrow" id="helpBtn">Ask about creative assistance</button>
            </div>
          </form>
        </div>
      </section>
      <LegacyMount module="studio" />
    </>
  );
}
