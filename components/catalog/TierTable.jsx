import { money, MAX_CUSTOM_QTY } from '@/lib/catalog';

/** price per piece by quantity: any amount 1–100 gets the tier it reaches; bigger tiers are exact quantities */
export default function TierTable({ product: p }) {
  const rows = p.tiers.map(([min, each], i) => {
    const nextMin = p.tiers[i + 1]?.[0];
    const range = min > MAX_CUSTOM_QTY ? `${min} exactly`
      : nextMin && nextMin - 1 <= MAX_CUSTOM_QTY ? (nextMin - 1 > min ? `${min}–${nextMin - 1}` : `${min}`)
        : min < MAX_CUSTOM_QTY ? `${min}–${MAX_CUSTOM_QTY}` : `${min}`;
    return { range, each, min };
  });
  return (
    <>
      <table className="tiers">
        <thead><tr><th>Quantity</th><th>Each</th><th>Example</th></tr></thead>
        <tbody>
          {rows.map(r => (
            <tr key={r.min}><td><b>{r.range}</b></td><td>{money(r.each)}</td><td>{r.min} = {money(r.min * r.each)}</td></tr>
          ))}
        </tbody>
      </table>
      <p className="tiers-note">All prices + tax. {p.special ? 'Special order: order online on the special order form (1–100 pieces; email us for more).' : `Order any quantity from 1 to ${MAX_CUSTOM_QTY}; it's priced at the tier it reaches.`}</p>
    </>
  );
}
