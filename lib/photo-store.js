/* =========================================================
   Customer photos for online orders, kept in this browser (IndexedDB) between
   Step 2 "Make it" (the Merch Studio, where they're uploaded and cropped ONCE)
   and Step 3 "Send it" (checkout, which uploads the print files with the order).
   One record per cart line (product id):
     { photos: [{ id, src: Blob (the photo as uploaded, downsized), print: Blob (the exact print crop, JPEG),
                  scale, rot, ox, oy, knock, count }], bg, at }
   ========================================================= */
const DB = 'neeksxart-cart', STORE = 'cartPhotos';

let dbPromise = null;
/** open the database; if it exists without our store (half-created), bump the version and add it */
function open(version) {
  return new Promise((res, rej) => {
    const r = version ? indexedDB.open(DB, version) : indexedDB.open(DB);
    r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains(STORE)) r.result.createObjectStore(STORE); };
    r.onsuccess = () => {
      const d = r.result;
      if (d.objectStoreNames.contains(STORE)) { d.onversionchange = () => { d.close(); dbPromise = null; }; res(d); return; }
      const v = d.version + 1; d.close();
      open(v).then(res, rej);
    };
    r.onerror = () => rej(r.error);
    r.onblocked = () => rej(new Error('Photo storage is busy in another tab. Close other tabs of this site and try again.'));
  });
}
function db() {
  if (typeof indexedDB === 'undefined') return Promise.reject(new Error('This browser cannot keep photos'));
  if (!dbPromise) dbPromise = open().catch(e => { dbPromise = null; throw e; });
  return dbPromise;
}
async function tx(mode, fn) {
  const d = await db();
  return new Promise((res, rej) => {
    const t = d.transaction(STORE, mode);
    const out = fn(t.objectStore(STORE));
    t.oncomplete = () => res(out?.result);
    t.onerror = () => rej(t.error);
    t.onabort = () => rej(t.error);
  });
}

export const savePhotos = (id, value) => tx('readwrite', s => s.put({ ...value, at: Date.now() }, id));
export const loadPhotos = id => tx('readonly', s => s.get(id)).catch(() => null);
export const deletePhotos = id => tx('readwrite', s => s.delete(id));
export const clearPhotos = () => tx('readwrite', s => s.clear());

/** pieces covered by a saved photo list */
export const piecesIn = rec => (rec?.photos || []).reduce((a, p) => a + (p.count || 0), 0);
