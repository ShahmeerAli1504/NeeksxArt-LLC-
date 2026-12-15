/* =========================================================
   Special order form (/special-order): mirror keychains and pocket mirrors, ordered and paid online.
   Shared by the form (browser) and /api/special-order (server re-checks everything).
   Prices come from the catalog (lib/catalog.js): the 2.25" mirror keychain, its Tap-to-Connect version
   and the 3" pocket mirror. Money rules (deposit on $1,000+) live in lib/checkout.js → quote({ special: true }).
   Everything else (save-the-dates, debuts, weddings, events) stays a DM / email special order.
   ========================================================= */
import { MIRROR_FINISHES } from './catalog.js';

export const SPECIAL_KINDS = {
  keychain: { label: 'Mirror keychain', std: 'mirror225', ttc: 'ttcmirror' },
  pocket: { label: 'Pocket mirror', std: 'pocket3' }
};

/** the catalog product for a choice: the Tap-to-Connect mirror keychain has its own price tiers */
export const specialProductId = (kind, tap) => {
  const k = SPECIAL_KINDS[kind];
  if (!k) return null;
  return kind === 'keychain' && tap ? k.ttc : k.std;
};
/** ?item= from catalog links → { kind, tap } */
export const kindForProduct = id =>
  id === 'pocket3' ? { kind: 'pocket', tap: false }
    : id === 'ttcmirror' ? { kind: 'keychain', tap: true }
      : id === 'mirror225' ? { kind: 'keychain', tap: false } : null;

export const HARDWARE = ['Gold', 'Silver']; // first = standard
export const FINISHES = MIRROR_FINISHES;    // mirror keychains: Sandy Mylar (standard) or Glossy
export const TASSEL_NOTE = "We pick the tassel color that best matches your logo or design. Have a preference? Note it below. Final color is our call, based on availability and what matches best.";

/** design upload: what the private customer-uploads bucket takes (images, 10 MB) */
export const DESIGN_TYPES = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif', 'image/svg+xml': 'svg' };
export const DESIGN_ACCEPT = '.png,.jpg,.jpeg,.webp,.gif,.svg,' + Object.keys(DESIGN_TYPES).join(',');
export const MAX_DESIGN_BYTES = 10 * 1024 * 1024;

/**
 * clean the options for a kind (keychain-only choices are dropped for pocket mirrors)
 * → { kind, tap, hardware, finish } or null
 */
export function cleanOptions(o = {}) {
  const kind = SPECIAL_KINDS[o.kind] ? o.kind : null;
  if (!kind) return null;
  if (kind === 'pocket') return { kind, tap: false, hardware: null, finish: null };
  return {
    kind,
    tap: o.tap === true,
    hardware: HARDWARE.includes(o.hardware) ? o.hardware : HARDWARE[0],
    finish: FINISHES.includes(o.finish) ? o.finish : FINISHES[0]
  };
}

/** one-line descriptions for the order line, receipt, emails and dashboard */
export function optionLines(o, { design, tapUrl } = {}) {
  const out = [];
  if (o.kind === 'keychain') {
    out.push(`${o.hardware} hardware${o.hardware === HARDWARE[0] ? ' (standard)' : ''}`);
    out.push(`${o.finish} finish`);
    out.push('Tassel color: matched to the design by NeeksxArt');
    if (o.tap) out.push(`Tap-to-Connect${tapUrl ? `: ${tapUrl}` : ''}`);
  }
  if (design) out.push(design === 'email' ? 'Design: to be emailed (order number in the subject line)' : 'Design: uploaded with the order');
  return out;
}

/** mailto for sending the design after ordering (order number in the subject line) */
export const designMailto = (email, orderNo) =>
  `mailto:${email}?subject=${encodeURIComponent(`${orderNo} design`)}`;
