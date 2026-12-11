'use client';
// Shopping cart kept in this browser (localStorage). Items: [{ id, qty, mylar?, tapUrl?, tapOk?, needBy? }].
// Prices are never stored here: the checkout recalculates them from lib/catalog.js.
// Each line's photos (uploaded and cropped once in the Merch Studio) live in IndexedDB (lib/photo-store.js).
import { useEffect, useState } from 'react';
import { deletePhotos, clearPhotos } from './photo-store';

const KEY = 'neeksCart';
const EVT = 'neeks-cart';

export function readCart() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(v) ? v.filter(i => i && i.id && i.qty > 0) : [];
  } catch { return []; }
}
export function writeCart(items) {
  try { localStorage.setItem(KEY, JSON.stringify(items)); } catch { /* private mode: cart lives for this page only */ }
  window.dispatchEvent(new CustomEvent(EVT, { detail: items }));
}
const OPTS = ['mylar', 'tapUrl', 'tapOk', 'needBy'];
const pick = o => Object.fromEntries(OPTS.filter(k => o?.[k] !== undefined && o[k] !== '' && o[k] !== false).map(k => [k, o[k]]));
/** one line per product: adding the same product again replaces its quantity and options */
export function addToCart(id, qty, opts = {}) {
  const items = readCart().filter(i => i.id !== id);
  items.push({ id, qty, ...pick(opts) });
  writeCart(items);
}
export const cartLine = id => readCart().find(i => i.id === id) || null;
export function setQty(id, qty) {
  writeCart(readCart().map(i => i.id === id ? { ...i, qty: Math.max(1, Math.min(10000, qty)) } : i));
}
export function removeFromCart(id) {
  writeCart(readCart().filter(i => i.id !== id));
  deletePhotos(id).catch(() => {});
}
export const clearCart = () => { writeCart([]); clearPhotos().catch(() => {}); };

/** live cart for components; `ready` is false until the browser copy is read (avoids SSR mismatch) */
export function useCart() {
  const [state, setState] = useState({ items: [], ready: false });
  useEffect(() => {
    const sync = () => setState({ items: readCart(), ready: true });
    sync();
    const onStorage = e => { if (e.key === KEY) sync(); };
    window.addEventListener(EVT, sync);
    window.addEventListener('storage', onStorage);
    return () => { window.removeEventListener(EVT, sync); window.removeEventListener('storage', onStorage); };
  }, []);
  return state;
}
