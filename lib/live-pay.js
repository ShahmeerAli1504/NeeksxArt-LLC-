/* =========================================================
   Live pop-up payment status, kept as a prefix on the order's `price` text
   (no database change needed):
     "PAID $58.45 · Visa •••• 1111 · $53.99 + $4.46 tax, 8.265%"
     "CASH — collect $58.45 at the booth · $53.99 + $4.46 tax, 8.265%"
     "PAID (cash) $58.45 · …"   ← after staff tap "Cash collected" on the board
   Older orders (before Dec 2026) have no prefix: they were all pay-at-the-booth.
   ========================================================= */
const usd = c => '$' + (c / 100).toFixed(2);

export const paidLine = (totalCents, taxNote, charge) =>
  `PAID ${usd(totalCents)} · ${[charge?.brand, charge?.last4 && `•••• ${charge.last4}`].filter(Boolean).join(' ') || 'card'}${charge?.demo ? ' (TEST)' : ''}${taxNote ? ` · ${taxNote}` : ''}`;

export const cashLine = (totalCents, taxNote) =>
  `CASH — collect ${usd(totalCents)} at the booth${taxNote ? ` · ${taxNote}` : ''}`;

/** price text → { state: 'paid'|'cash'|'collected'|'unknown', amount, rest } */
export function payState(price) {
  const s = String(price || '');
  let m;
  if ((m = /^PAID \(cash\) (\$[\d.,]+)/.exec(s))) return { state: 'collected', amount: m[1] };
  if ((m = /^PAID (\$[\d.,]+)/.exec(s))) return { state: 'paid', amount: m[1] };
  if ((m = /^CASH — collect (\$[\d.,]+)/.exec(s))) return { state: 'cash', amount: m[1] };
  if (/^CASH/.test(s)) return { state: 'cash', amount: '' };
  return { state: 'unknown', amount: '' };
}

/** "CASH — collect $58.45 at the booth · …" → "PAID (cash) $58.45 · …" */
export const markCashCollected = price => String(price || '').replace(/^CASH — collect (\$[\d.,]+) at the booth/, 'PAID (cash) $1');
