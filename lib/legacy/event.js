/* =========================================================
   NeeksxArt live pop-up ordering
   QR code → pick packs (tabs, nothing preselected, packs can be combined) → upload + adjust photos
   → name, permissions, pay by card now or cash at the booth → ticket with ONE order number.
   Photos are saved to Supabase Storage by /api/event-order and the ticket polls the
   order status the staff set in /admin.
   ========================================================= */
import { BUNDLES, LIVE_TABS, liveTabOf, packSize, packCount, MAX_LIVE_PIECES, POPUP as CFG, STATUS_LABEL, cleanTapUrl } from '@/lib/bundles';
import { cleanConsent } from '@/lib/consent';
import { withTax } from '@/lib/popup-tax';

export function init() {
  const $ = s => document.querySelector(s);
  if (!$('#orderView') || $('#orderView').dataset.nxInit) return;
  $('#orderView').dataset.nxInit = '1';
  let pollTimer = null;
  const KIND = { magnet: 'Magnet', keychain: 'Keychain', keychain15: '1.5" Keychain', mirror: 'Mirror', button: 'Button' };
  // the live pop-up (started from the dashboard) decides which event orders belong to
  const shell = document.querySelector('.ev-shell');
  const params = new URLSearchParams(location.search);
  const eventSlug = (shell?.dataset.eventSlug || params.get('e') || 'pop-up').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 40) || 'pop-up';
  const eventName = shell?.dataset.eventName || eventSlug.split('-').filter(Boolean).map(w => w[0].toUpperCase() + w.slice(1)).join(' ');
  $('#eventName').textContent = `NeeksxArt Live · ${eventName}`;
  document.title = `${eventName} | NeeksxArt Live Pop-Up`;
  // sales tax for this pop-up's location (picked in the dashboard when Live ordering is switched on)
  const taxRate = Number(shell?.dataset.taxRate) || 0;
  const priced = b => withTax(b.price, taxRate);
  const usd = c => '$' + (c / 100).toFixed(2);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  $('#readyRange').textContent = `${CFG.readyMinutes[0]}–${CFG.readyMinutes[1]} min`;

  /* ---------- order state ---------- */
  // nothing is picked on arrival: the guest picks every pack themselves
  let order = [];                       // [{ id, qty }] packs in this order (one order number for all)
  let slots = [];                       // one per piece: { img, zoom, ox, oy, rot, kind, thumb } | null
  let spare = [];                       // photos kept aside when the order shrinks
  const linkPack = BUNDLES.find(b => b.id === params.get('pack'));
  let tab = (linkPack ? liveTabOf(linkPack) : LIVE_TABS[0]).id;
  const bundleOf = id => BUNDLES.find(b => b.id === id);
  /** every piece in the order, in pack order: [{ b, kind, pack, copy, n }] */
  function pieces() {
    const out = [];
    order.forEach((o, pack) => {
      const b = bundleOf(o.id);
      for (let copy = 0; copy < o.qty; copy++) b.items.forEach((kind, n) => out.push({ b, kind, pack, copy, n }));
    });
    return out;
  }
  const round = (b, kind) => b.shape === 'round' || kind !== 'magnet';
  const totals = () => order.reduce((a, o) => {
    const p = priced(bundleOf(o.id));
    return p ? { sub: a.sub + p.sub * o.qty, tax: a.tax + p.tax * o.qty, total: a.total + p.total * o.qty } : a;
  }, { sub: 0, tax: 0, total: 0 });
  const pieceTotal = () => order.reduce((a, o) => a + bundleOf(o.id).items.length * o.qty, 0);

  /** re-fit the photo list to the pieces in the order; a photo moved to a different product starts un-zoomed */
  function reslot() {
    const list = pieces();
    const have = [...slots.filter(Boolean), ...spare];
    slots = list.map((pc, i) => {
      const s = have[i]; if (!s) return null;
      if (s.kind !== pc.kind || s.round !== round(pc.b, pc.kind)) {
        s.zoom = 1; s.ox = 0; s.oy = 0; s.kind = pc.kind; s.round = round(pc.b, pc.kind); s.thumb = null;
      }
      return s;
    });
    spare = have.slice(list.length);
  }

  /* ---------- step 1: tabs + pack cards ---------- */
  function renderTabs() {
    $('#packTabs').innerHTML = LIVE_TABS.map(t => {
      const n = order.filter(o => t.match(bundleOf(o.id))).reduce((a, o) => a + o.qty, 0);
      return `<button type="button" role="tab" id="tab-${t.id}" aria-selected="${t.id === tab}" aria-controls="bundleList" data-tab="${t.id}">${t.label}${n ? `<i aria-label="${n} in your order">${n}</i>` : ''}</button>`;
    }).join('');
  }
  function renderBundles() {
    const t = LIVE_TABS.find(x => x.id === tab);
    const list = BUNDLES.filter(t.match);
    $('#bundleList').setAttribute('aria-labelledby', `tab-${t.id}`);
    // within a tab, packs are grouped by size (e.g. 2.25" and 1.5" keychains)
    const sizes = [...new Set(list.map(packSize))];
    // two sizes in one tab (2.25" and 1.5" keychains, same for Tap-to-Connect): each size gets its own boxed section
    // with a big heading, a size dot and its own accent colour, so nobody mixes them up
    const mini = size => /^1\.5/.test(size);
    $('#bundleList').innerHTML = sizes.map(size => `
      <section class="pack-sec${sizes.length > 1 ? ' split' : ''}${mini(size) ? ' mini' : ''}" aria-label="${esc(size)}s">
      ${sizes.length > 1 ? `<h3 class="pack-group"><span class="pg-dot" aria-hidden="true"></span><span><b>${esc(size)}s</b><small>${mini(size) ? 'Mini size · 1.5 inches across' : 'Full size · 2.25 inches across'}</small></span></h3>` : ''}
      <div class="pack-grid">
      ${list.filter(b => packSize(b) === size).map(b => {
        const p = priced(b), inOrder = order.find(o => o.id === b.id);
        return `
        <article class="pack${inOrder ? ' on' : ''}" data-id="${b.id}">
          ${b.tag ? `<span class="btag">${b.tag}</span>` : ''}
          <span class="pack-size">${esc(packSize(b))}</span>
          <span class="pack-count">${packCount(b)}</span>
          <span class="pack-price">${p ? `<b>${usd(p.total)}</b><small>${p.tax ? `with tax · ${usd(p.sub)} + ${usd(p.tax)} tax` : 'total'}</small>` : '<b>Priced at the booth</b>'}</span>
          ${inOrder
            ? `<div class="pack-qty" role="group" aria-label="How many ${esc(b.name)}">
                 <button type="button" data-step="-1" aria-label="${inOrder.qty > 1 ? 'One fewer' : 'Remove this pack'}">${inOrder.qty > 1 ? '−' : '✕'}</button>
                 <output aria-live="polite">${inOrder.qty} in order</output>
                 <button type="button" data-step="1" aria-label="One more of this pack">+</button>
               </div>`
            : `<button type="button" class="btn btn-orange pack-pick" aria-label="Pick this pack: ${esc(b.name)}">Pick this pack</button>`}
        </article>`;
      }).join('')}
      </div>
      </section>`).join('');
  }
  $('#packTabs').addEventListener('click', e => {
    const b = e.target.closest('[data-tab]'); if (!b) return;
    tab = b.dataset.tab; renderTabs(); renderBundles();
  });
  $('#packTabs').addEventListener('keydown', e => {
    if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    const i = LIVE_TABS.findIndex(t => t.id === tab), d = e.key === 'ArrowRight' ? 1 : -1;
    tab = LIVE_TABS[(i + d + LIVE_TABS.length) % LIVE_TABS.length].id; renderTabs(); renderBundles();
    $(`#tab-${tab}`)?.focus();
  });
  $('#bundleList').addEventListener('click', e => {
    const card = e.target.closest('.pack'); if (!card) return;
    const id = card.dataset.id, b = bundleOf(id), o = order.find(x => x.id === id);
    if (e.target.closest('.pack-pick')) {
      if (pieceTotal() + b.items.length > MAX_LIVE_PIECES) { alert(`One order can hold up to ${MAX_LIVE_PIECES} pieces. Send this order first, then start another.`); return; }
      order.push({ id, qty: 1 });
    } else {
      const step = e.target.closest('[data-step]'); if (!step || !o) return;
      const d = Number(step.dataset.step);
      if (d > 0 && pieceTotal() + b.items.length > MAX_LIVE_PIECES) { alert(`One order can hold up to ${MAX_LIVE_PIECES} pieces. Send this order first, then start another.`); return; }
      o.qty += d;
      if (o.qty < 1) order = order.filter(x => x !== o);
    }
    reslot(); renderTabs(); renderBundles(); renderSlots(); update();
  });

  /* ---------- image utils ---------- */
  // Photos open through an <img> (applies the phone's orientation, so nothing lands sideways or upside-down),
  // are downsized once, then kept as a lightweight ImageBitmap. Thumbnails are plain <img>s.
  // (Many big <canvas> elements run iPhones out of canvas memory, which drew blank white previews.)
  async function decode(file) {
    const url = URL.createObjectURL(file);
    try {
      const im = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
      const max = 1400, k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(im.naturalWidth * k)); c.height = Math.max(1, Math.round(im.naturalHeight * k));
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
      if (window.createImageBitmap) {
        try { const bmp = await createImageBitmap(c); c.width = c.height = 0; return bmp; } catch { /* keep the canvas */ }
      }
      return c;
    } finally { URL.revokeObjectURL(url); }
  }
  const release = s => { try { s?.img?.close?.(); } catch { /* already closed */ } };
  const turned = s => ((s.rot || 0) % 180) !== 0;
  /** zoom where the whole photo fits inside the piece (zoom 1 = fills it edge to edge) */
  const fitZoom = s => { const w = s.img.width, h = s.img.height; return Math.min(w, h) / Math.max(w, h); };
  // draw a photo's crop into ctx as a size×size square (white behind a fitted photo)
  function drawCrop(ctx, s, size) {
    const iw = turned(s) ? s.img.height : s.img.width, ih = turned(s) ? s.img.width : s.img.height;
    const k = size / Math.min(iw, ih) * s.zoom;
    const w = iw * k, h = ih * k;
    const mx = Math.max(0, (w - size) / 2 / size), my = Math.max(0, (h - size) / 2 / size);
    s.ox = Math.max(-mx, Math.min(mx, s.ox)); s.oy = Math.max(-my, Math.min(my, s.oy));
    ctx.save();
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, size, size);
    ctx.translate(size / 2 + s.ox * size, size / 2 + s.oy * size);
    ctx.rotate((s.rot || 0) * Math.PI / 180);
    ctx.drawImage(s.img, -s.img.width * k / 2, -s.img.height * k / 2, s.img.width * k, s.img.height * k);
    ctx.restore();
  }
  const scratch = document.createElement('canvas');
  function thumb(s) {
    if (!s.thumb) {
      scratch.width = scratch.height = 300;
      drawCrop(scratch.getContext('2d'), s, 300);
      s.thumb = scratch.toDataURL('image/jpeg', .82);
    }
    return s.thumb;
  }

  /* ---------- step 2: photo slots ---------- */
  function renderSlots() {
    const list = pieces(), box = $('#slots');
    $('#addBtn').hidden = !list.length;
    $('#progress').hidden = !list.length;
    if (!list.length) { box.innerHTML = ''; $('#slotHint').textContent = 'Pick a pack first, then add your photos here.'; return; }
    $('#slotHint').textContent = 'Tap a spot to add a photo, or add them all at once. Tap a photo (✎) to adjust it.';
    let html = '', i = 0;
    order.forEach(o => {
      const b = bundleOf(o.id);
      for (let copy = 0; copy < o.qty; copy++) {
        html += `<div class="slot-group"><p class="slot-head">${esc(b.name)}${o.qty > 1 ? ` <small>· pack ${copy + 1} of ${o.qty}</small>` : ''}</p>
          <div class="slots" style="grid-template-columns:repeat(${Math.max(3, b.cols)},1fr)">`;
        b.items.forEach(k => {
          html += `<button type="button" class="slot ${round(b, k) ? 'round' : ''} ${k}" data-i="${i}" aria-label="${KIND[k]} ${i + 1}: add a photo">+<small>${KIND[k]} ${i + 1}</small></button>`;
          i++;
        });
        html += '</div></div>';
      }
    });
    box.innerHTML = html;
    slots.forEach((s, j) => s && paintSlot(j));
  }
  function paintSlot(i) {
    const el = $(`.slot[data-i="${i}"]`); if (!el) return;
    const s = slots[i], pc = pieces()[i];
    if (!s) { el.classList.remove('filled'); el.innerHTML = `+<small>${KIND[pc.kind]} ${i + 1}</small>`; el.setAttribute('aria-label', `${KIND[pc.kind]} ${i + 1}: add a photo`); return; }
    el.classList.add('filled');
    el.setAttribute('aria-label', `${KIND[pc.kind]} ${i + 1}: adjust photo`);
    el.innerHTML = `<img src="${thumb(s)}" alt="" /><span class="slot-edit" aria-hidden="true">✎</span>${order.length > 1 || pc.kind !== 'magnet' ? `<span class="kind">${KIND[pc.kind]}</span>` : ''}`;
  }
  $('#slots').addEventListener('click', e => {
    const el = e.target.closest('.slot'); if (!el) return;
    const i = +el.dataset.i;
    if (slots[i]) openEditor(i, [i]);
    else { pendingSlot = i; singleInput.click(); }
  });
  const singleInput = document.createElement('input');
  // tapping a spot still lets people pick several photos: the tapped spot gets the first, the rest fill the next empty spots
  singleInput.type = 'file'; singleInput.accept = 'image/*'; singleInput.multiple = true;
  let pendingSlot = -1;
  singleInput.addEventListener('change', async () => {
    const files = [...singleInput.files]; singleInput.value = '';
    if (files.length && pendingSlot > -1) await placeFiles(files, pendingSlot);
  });
  $('#multiInput').addEventListener('change', async e => {
    const files = [...e.target.files]; e.target.value = '';
    await placeFiles(files, -1);
  });
  async function placeFiles(files, at) {
    const list = pieces(), added = [];
    for (const f of files) {
      if (!/^image\//.test(f.type) && !/\.(heic|heif)$/i.test(f.name)) continue;
      const idx = at > -1 ? at : slots.findIndex(s => !s);
      if (idx < 0) break;
      // big camera photos can take a few seconds to open on a phone: show that the spot is working on it
      const el = $(`.slot[data-i="${idx}"]`);
      if (el && !slots[idx]) { el.classList.add('loading'); el.innerHTML = `<small>Loading photo…</small>`; }
      try {
        const img = await decode(f);
        release(slots[idx]);
        slots[idx] = { img, zoom: 1, ox: 0, oy: 0, rot: 0, kind: list[idx].kind, round: round(list[idx].b, list[idx].kind), thumb: null };
        added.push(idx);
      } catch (err) { alert(`Couldn't open ${f.name}. Try a JPG or PNG screenshot of it.`); }
      el?.classList.remove('loading');
      paintSlot(idx);
      at = -1;
    }
    update();
    // open the Adjust screen right away, so nobody has to guess that photos can be adjusted
    if (added.length) openEditor(added[0], added);
  }
  $('#repeatBtn').addEventListener('click', () => {
    const have = slots.filter(Boolean); if (!have.length) return;
    let j = 0;
    const list = pieces();
    slots = slots.map((s, i) => {
      if (s) return s;
      const src = have[j++ % have.length];
      const copy = { ...src, thumb: null, kind: list[i].kind, round: round(list[i].b, list[i].kind) };
      if (copy.kind !== src.kind || copy.round !== src.round) { copy.zoom = 1; copy.ox = copy.oy = 0; }
      return copy;
    });
    renderSlots(); update();
  });

  /* ---------- adjust screen ---------- */
  const ed = $('#editor'), ec = $('#editCanvas'), ex = ec.getContext('2d');
  let editing = -1, queue = [];
  function openEditor(i, list) {
    editing = i; queue = list || [i];
    ed.hidden = false;
    syncEditor();
    $('#doneBtn').focus({ preventScroll: true });
  }
  function syncEditor() {
    const s = slots[editing], pc = pieces()[editing];
    $('#editorTitle').textContent = `${KIND[pc.kind]} ${editing + 1}`;
    const at = queue.indexOf(editing);
    $('#editorCount').textContent = queue.length > 1 ? `Photo ${at + 1} of ${queue.length}` : '';
    $('#doneBtn').textContent = at > -1 && at < queue.length - 1 ? 'Next photo →' : 'Done';
    const zmin = Math.floor(fitZoom(s) * 100);
    $('#editZoom').min = String(Math.min(100, zmin));
    $('#editZoom').value = Math.round(s.zoom * 100);
    drawEditor();
  }
  function drawEditor() {
    const s = slots[editing]; if (!s) return;
    const S = ec.width;
    drawCrop(ex, s, S);
    ex.save(); ex.fillStyle = 'rgba(0,0,0,.55)';
    ex.beginPath(); ex.rect(0, 0, S, S);
    if (s.round) ex.arc(S / 2, S / 2, S / 2 - 6, 0, Math.PI * 2, true);
    else ex.rect(S - 6, 6, -(S - 12), S - 12);
    ex.fill('evenodd'); ex.restore();
    ex.strokeStyle = '#fff'; ex.lineWidth = 3; ex.beginPath();
    s.round ? ex.arc(S / 2, S / 2, S / 2 - 6, 0, Math.PI * 2) : ex.rect(6, 6, S - 12, S - 12); ex.stroke();
  }
  const setZoom = z => { const s = slots[editing]; s.zoom = Math.max(Math.min(1, fitZoom(s)), Math.min(3, z)); s.thumb = null; $('#editZoom').value = Math.round(s.zoom * 100); drawEditor(); };
  $('#editZoom').addEventListener('input', e => setZoom(e.target.value / 100));
  $('#fitBtn').addEventListener('click', () => { const s = slots[editing]; s.ox = s.oy = 0; setZoom(fitZoom(s)); });
  $('#fillBtn').addEventListener('click', () => { const s = slots[editing]; s.ox = s.oy = 0; setZoom(1); });
  $('#rotBtn').addEventListener('click', () => { const s = slots[editing]; s.rot = ((s.rot || 0) + 90) % 360; s.ox = s.oy = 0; s.thumb = null; syncEditor(); });
  $('#resetBtn').addEventListener('click', () => { const s = slots[editing]; s.rot = 0; s.ox = s.oy = 0; s.zoom = 1; s.thumb = null; syncEditor(); });
  // one finger drags, two fingers pinch to zoom
  const pts = new Map();
  let drag = null, pinch = null;
  const dist = () => { const [a, b] = [...pts.values()]; return Math.hypot(a.x - b.x, a.y - b.y) || 1; };
  ec.addEventListener('pointerdown', e => {
    ec.setPointerCapture(e.pointerId);
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const s = slots[editing];
    if (pts.size === 1) drag = { x: e.clientX, y: e.clientY, ox: s.ox, oy: s.oy };
    else if (pts.size === 2) { drag = null; pinch = { d: dist(), zoom: s.zoom }; }
  });
  ec.addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId)) return;
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const s = slots[editing];
    if (pinch && pts.size >= 2) { setZoom(pinch.zoom * dist() / pinch.d); return; }
    if (!drag) return;
    const r = ec.getBoundingClientRect();
    s.ox = drag.ox + (e.clientX - drag.x) / r.width; s.oy = drag.oy + (e.clientY - drag.y) / r.height; s.thumb = null; drawEditor();
  });
  const lift = e => {
    pts.delete(e.pointerId);
    if (pts.size < 2) pinch = null;
    if (pts.size === 1) { const [p] = pts.values(), s = slots[editing]; drag = { x: p.x, y: p.y, ox: s.ox, oy: s.oy }; }
    if (!pts.size) drag = null;
  };
  ['pointerup', 'pointercancel'].forEach(t => ec.addEventListener(t, lift));
  // trackpad pinch (ctrl + wheel) on a laptop; plain scrolling never zooms
  ec.addEventListener('wheel', e => { if (!e.ctrlKey) return; e.preventDefault(); setZoom(slots[editing].zoom * (1 - e.deltaY * .01)); }, { passive: false });
  function closeEditor() { ed.hidden = true; if (editing > -1) paintSlot(editing); editing = -1; queue = []; update(); }
  $('#doneBtn').addEventListener('click', () => {
    paintSlot(editing);
    const at = queue.indexOf(editing);
    if (at > -1 && at < queue.length - 1 && slots[queue[at + 1]]) { editing = queue[at + 1]; syncEditor(); return; }
    closeEditor();
  });
  ed.addEventListener('click', e => { if (e.target === ed) closeEditor(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !ed.hidden) closeEditor(); });
  $('#removeBtn').addEventListener('click', () => { release(slots[editing]); slots[editing] = null; queue = queue.filter(i => i !== editing); closeEditor(); });
  $('#replaceInput').addEventListener('change', async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try {
      const img = await decode(f), old = slots[editing];
      release(old);
      slots[editing] = { ...old, img, zoom: 1, ox: 0, oy: 0, rot: 0, thumb: null };
      syncEditor();
    } catch (err) { alert('Couldn\'t open that photo.'); }
  });

  /* ---------- step 3: payment (card now or cash at the booth) ---------- */
  // Square Web Payments: Apple Pay / Google Pay buttons (when the phone supports them) + the card form.
  // The payment box shows EVERY time "Pay by card now" is picked (it used to stay hidden after switching to cash and
  // back, or on a second order, so Pay sent an empty card: "Credit card number is not valid").
  let payCfg = null, payments = null, card = null, payRequest = null, payLoading = null;
  const wallets = { apple: null, google: null };
  const payMethod = () => $('input[name=evPay]:checked')?.value || '';
  const amountStr = () => (totals().total / 100).toFixed(2);
  const showPayBox = () => { $('#cardBox').hidden = payMethod() !== 'card'; };
  /** a fresh, empty card form (also clears the last customer's card on a new order) */
  async function attachCard() {
    try { await card?.destroy(); } catch { /* already gone */ }
    card = null;
    card = await payments.card();
    await card.attach('#evCard');
  }
  async function loadPay() {
    if (payLoading) return payLoading;
    payLoading = (async () => {
      $('#cardMsg').textContent = 'Loading secure payment…';
      try {
        payCfg = await fetch('/api/checkout/config', { cache: 'no-store' }).then(r => r.json());
        if (payCfg.error) throw new Error(payCfg.error);
        if (payCfg.mode === 'demo') { $('#cardMsg').textContent = 'Demo mode: no card is charged. Tap Pay to test the flow.'; return; }
        const src = payCfg.env === 'production' ? 'https://web.squarecdn.com/v1/square.js' : 'https://sandbox.web.squarecdn.com/v1/square.js';
        if (!window.Square) await new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
        payments = window.Square.payments(payCfg.appId, payCfg.locationId);
        await attachCard();
        // APPLE PAY / GOOGLE PAY: switched off for now (a separate new feature, to be scoped and quoted with the client).
        // To turn it on later: uncomment this block, the walletPay block below, the wallet buttons in app/(live)/event/page.jsx
        // and walletConfig() in lib/payments.js.
        // // phone wallets: optional, they only appear where the phone/browser supports them
        // payRequest = payments.paymentRequest({ countryCode: 'US', currencyCode: 'USD', total: { amount: amountStr(), label: 'NeeksxArt Live' } });
        // if (payCfg.wallets?.applePay) {
        // try { wallets.apple = await payments.applePay(payRequest); $('#applePayBtn').hidden = false; }
        // catch (e) { console.info('Apple Pay not available here', e?.message || e); }
        // }
        // if (payCfg.wallets?.googlePay) {
        // try {
        // wallets.google = await payments.googlePay(payRequest);
        // await wallets.google.attach('#googlePayBtn', { buttonColor: 'black', buttonSizeMode: 'fill', buttonType: 'pay' });
        // $('#googlePayBtn').hidden = false;
        // } catch (e) { wallets.google = null; console.info('Google Pay not available here', e?.message || e); }
        // }
        // $('#walletOr').hidden = !(wallets.apple || wallets.google);
        $('#cardMsg').textContent = payCfg.env === 'sandbox' ? 'Square sandbox: test card 4111 1111 1111 1111, any future date, CVV 111.' : 'Paid securely through Square. Your card number never touches our site.';
      } catch (err) {
        console.error('card form', err);
        payLoading = null; payCfg = { error: true };
        $('#cardMsg').textContent = 'Card payments aren\'t available right now. Choose cash at the booth.';
      }
      update();
    })();
    return payLoading;
  }
  let lastAmount = '';
  /** keep the Apple Pay / Google Pay sheet's total in step with the order */
  function syncWalletTotal() {
    if (!payRequest || !totals().total || amountStr() === lastAmount) return;
    lastAmount = amountStr();
    try { payRequest.update({ total: { amount: lastAmount, label: 'NeeksxArt Live' } }); } catch (e) { /* older SDK: total is read on tap */ }
  }
  $('#paySet').addEventListener('change', () => {
    showPayBox();
    if (payMethod() === 'card') loadPay();
    update();
  });
        // // Apple Pay / Google Pay: the wallet sheet has to open straight from the tap, so it's asked for before anything else
        // const walletPay = which => () => {
        // if (sending) return;
        // const miss = missing();
        // if (miss.length) { goTo(miss[0].at); return; }
        // const w = wallets[which]; if (!w) return;
        // syncWalletTotal();
        // const tokenizing = w.tokenize();
        // placeOrder(async () => {
        // const r = await tokenizing;
        // if (r.status !== 'OK') throw Object.assign(new Error(r.status === 'Cancel' ? 'Payment cancelled. Nothing was charged.' : (r.errors?.[0]?.message || 'The payment didn\'t go through. Nothing was charged.')), { shown: true, quiet: r.status === 'Cancel' });
        // const c = r.details?.card || {};
        // return { method: 'card', sourceId: r.token, brand: which === 'apple' ? 'Apple Pay' : 'Google Pay', last4: c.last4 || '' };
        // });
        // };
        // $('#applePayBtn').addEventListener('click', walletPay('apple'));
        // $('#googlePayBtn').addEventListener('click', walletPay('google'));

  /* ---------- what's still missing (the sticky button says the next step) ---------- */
  function readConsent() {
    return cleanConsent({ social: $('input[name=evSocial]:checked')?.value, minor: $('input[name=evMinor]:checked')?.value });
  }
  const hasTap = () => order.some(o => bundleOf(o.id).tap);
  function missing() {
    const out = [];
    const total = pieces().length, n = slots.filter(Boolean).length;
    if (!order.length) return [{ key: 'pack', text: 'Pick a pack', btn: 'Pick a pack', at: '#step1' }];
    if (n < total) out.push({ key: 'photos', text: `${total - n} more photo${total - n > 1 ? 's' : ''}`, btn: `Add ${total - n} photo${total - n > 1 ? 's' : ''} to continue`, at: '#step2' });
    if (!$('#evName').value.trim()) out.push({ key: 'name', text: 'Your first name', btn: 'Add your first name', at: '#nameField' });
    if (hasTap()) {
      const raw = $('#evTap').value.trim(), url = cleanTapUrl(raw);
      if (!url) out.push({ key: 'tap', text: raw ? 'Check your tap link' : 'Your tap link', btn: raw ? 'Check your tap link' : 'Add your tap link', at: '#tapField' });
      else if (!$('#tapConfirm').checked) out.push({ key: 'tap', text: 'Test your tap link and tick the box', btn: 'Test your tap link', at: '#tapField' });
    }
    if (!$('input[name=evSocial]:checked')) out.push({ key: 'social', text: 'Answer: may we share photos?', btn: 'Answer the photo questions', at: '#evSocialSet' });
    if (!$('input[name=evMinor]:checked')) out.push({ key: 'minor', text: 'Answer: any child under 18?', btn: 'Answer the photo questions', at: '#evMinorSet' });
    if (!payMethod()) out.push({ key: 'pay', text: 'Card now or cash at the booth', btn: 'Choose how to pay', at: '#paySet' });
    else if (payMethod() === 'card' && payCfg?.error) out.push({ key: 'pay', text: 'Card isn\'t available: choose cash', btn: 'Choose cash at the booth', at: '#paySet' });
    return out;
  }

  /* ---------- state ---------- */
  function update() {
    const list = pieces(), total = list.length, n = slots.filter(Boolean).length;
    $('#progText').textContent = `${n} of ${total} added`;
    $('#progBar').style.width = total ? `${n / total * 100}%` : '0';
    $('#addLabel').textContent = n ? (n < total ? `Add more photos (${total - n} left)` : 'All set! Tap a photo (✎) to adjust it') : `Add ${total} photo${total === 1 ? '' : 's'}`;
    $('#repeatBtn').hidden = !(n > 0 && n < total);
    const t = totals();
    syncWalletTotal();
    const packs = order.reduce((a, o) => a + o.qty, 0);
    $('#barBundle').textContent = !order.length ? 'No pack yet'
      : order.length === 1 && order[0].qty === 1 ? bundleOf(order[0].id).name : `${packs} packs · ${total} pieces`;
    $('#barPrice').textContent = !order.length ? 'Pick a pack to start'
      : t.total ? `${usd(t.total)} total${taxRate ? ' with tax' : ''}${payMethod() === 'cash' ? ' · pay at the booth' : ''}` : 'Pay at the booth';
    // Tap-to-Connect packs need the link we program into the chips
    $('#tapField').hidden = !hasTap();
    const tapRaw = $('#evTap').value.trim(), tapUrl = cleanTapUrl(tapRaw);
    $('#tapCheck').hidden = !(hasTap() && tapUrl);
    if (tapUrl) { $('#tapShow').textContent = tapUrl; $('#tapTest').href = tapUrl; }
    $('#evTap').setAttribute('aria-invalid', String(hasTap() && !!tapRaw && !tapUrl));
    $('#minorNote').hidden = $('input[name=evMinor]:checked')?.value !== 'yes';
    // the button always says what to do next; it only sends once nothing is missing
    const miss = missing();
    const btn = $('#submitBtn');
    if (!sending) {
      btn.textContent = miss.length ? miss[0].btn : payMethod() === 'card' ? `Pay ${usd(t.total)} & send to the press` : 'Send to the press';
      btn.classList.toggle('is-waiting', miss.length > 0);
      btn.setAttribute('aria-disabled', String(miss.length > 0));
    }
    $('#missingBox').hidden = !order.length || !miss.length;
    $('#missingList').innerHTML = miss.map(m => `<li><button type="button" data-at="${m.at}">${m.text}</button></li>`).join('');
  }
  function goTo(sel) {
    const el = $(sel); if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el.classList.remove('ev-flash'); void el.offsetWidth; el.classList.add('ev-flash');
    el.querySelector('input:not([type=radio]):not([type=checkbox])')?.focus({ preventScroll: true });
  }
  $('#missingList').addEventListener('click', e => { const b = e.target.closest('[data-at]'); if (b) goTo(b.dataset.at); });
  $('#evName').addEventListener('input', update);
  $('#evTap').addEventListener('input', () => { $('#tapConfirm').checked = false; update(); });
  $('#detailsForm').addEventListener('change', update);

  /* ---------- submit ---------- */
  function exportSlot(s, q = .86) {
    const c = document.createElement('canvas'); c.width = c.height = 900;
    drawCrop(c.getContext('2d'), s, 900);
    const url = c.toDataURL('image/jpeg', q);
    c.width = c.height = 0;
    return url;
  }
  function contactSheet(orderId, name, label) {
    const list = pieces();
    const cols = Math.min(6, Math.max(3, Math.ceil(Math.sqrt(list.length)))), rows = Math.ceil(list.length / cols);
    const cell = list.length > 12 ? 220 : 300, gap = 24, pad = 36, head = 110;
    const c = document.createElement('canvas');
    c.width = pad * 2 + cols * cell + (cols - 1) * gap; c.height = head + pad + rows * cell + (rows - 1) * gap;
    const x = c.getContext('2d');
    x.fillStyle = '#0b0b0b'; x.fillRect(0, 0, c.width, c.height);
    x.fillStyle = '#E1AD01'; x.font = '64px Anton, Impact, sans-serif'; x.textBaseline = 'top';
    x.fillText(orderId, pad, 26);
    x.fillStyle = '#ffffff'; x.font = '700 22px Manrope, sans-serif'; x.textAlign = 'right';
    x.fillText(`${name} · ${label}`.slice(0, 70), c.width - pad, 36); x.textAlign = 'left';
    const t = document.createElement('canvas'); t.width = t.height = cell;
    slots.forEach((s, i) => {
      const cx = pad + (i % cols) * (cell + gap), cy = head + Math.floor(i / cols) * (cell + gap);
      drawCrop(t.getContext('2d'), s, cell);
      x.save(); x.beginPath();
      s.round ? x.arc(cx + cell / 2, cy + cell / 2, cell / 2, 0, Math.PI * 2) : (x.roundRect ? x.roundRect(cx, cy, cell, cell, 16) : x.rect(cx, cy, cell, cell));
      x.clip(); x.drawImage(t, cx, cy); x.restore();
      x.fillStyle = 'rgba(0,0,0,.7)'; x.fillRect(cx + 8, cy + 8, 58, 30);
      x.fillStyle = '#fff'; x.font = '800 18px Manrope, sans-serif'; x.fillText(`#${i + 1}`, cx + 16, cy + 13);
    });
    const url = c.toDataURL('image/jpeg', .85);
    c.width = c.height = t.width = t.height = 0;
    return url;
  }
  function makeOrderId() {
    const n = Math.floor(100 + Math.random() * 900);
    const l = 'ABCDEFGHJKLMNPQRSTUVWXYZ'[Math.floor(Math.random() * 24)];
    return `${CFG.orderPrefix}-${n}${l}`;
  }
  const orderLabel = () => order.map(o => `${o.qty > 1 ? `${o.qty} × ` : ''}${bundleOf(o.id).name}`).join(' + ');

  const postJson = async (url, body) => {
    const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const out = await res.json().catch(() => ({}));
    if (!res.ok || !out.ok) { const e = new Error(out.error || 'failed'); e.shown = !!out.error; throw e; }
    return out;
  };
  const toBlob = dataUrl => fetch(dataUrl).then(r => r.blob());

  let sending = false;
  /** the card typed into the card form → payment for the order (throws a message the customer can act on) */
  async function cardPayment(name) {
    await loadPay();
    if (payCfg?.error) throw Object.assign(new Error('Card payments aren\'t available right now. Choose cash at the booth.'), { shown: true });
    if (payCfg.mode === 'demo') return { method: 'card', sourceId: 'cnon:demo-' + Math.random().toString(36).slice(2, 12), brand: 'Card', last4: '' };
    if (!card) await attachCard();
    const r = await card.tokenize({ amount: amountStr(), currencyCode: 'USD', intent: 'CHARGE', customerInitiated: true, sellerKeyedIn: false, billingContact: { givenName: name } });
    if (r.status !== 'OK') {
      const msg = r.errors?.[0]?.message || '';
      showPayBox(); goTo('#cardBox');
      throw Object.assign(new Error(/number/i.test(msg)
        ? `Please enter your card number in the card box${wallets.apple || wallets.google ? ', or tap Apple Pay / Google Pay' : ''}. Nothing was charged.`
        : (msg ? `${msg}. Nothing was charged.` : 'Please check your card details. Nothing was charged.')), { shown: true });
    }
    const c = r.details?.card || {};
    return { method: 'card', sourceId: r.token, brand: c.brand || 'Card', last4: c.last4 || '' };
  }
  $('#submitBtn').addEventListener('click', () => {
    if (sending) return;
    const miss = missing();
    if (miss.length) { goTo(miss[0].at); return; }
    const name = $('#evName').value.trim();
    placeOrder(payMethod() === 'card' ? () => cardPayment(name) : async () => ({ method: 'cash' }));
  });
  /** send the order: getPayment() settles how it's paid (card form, Apple/Google Pay, or cash) */
  async function placeOrder(getPayment) {
    const name = $('#evName').value.trim();
    const tapUrl = hasTap() ? cleanTapUrl($('#evTap').value) : '';
    const consent = readConsent();
    const method = payMethod();
    const btn = $('#submitBtn');
    sending = true; btn.setAttribute('aria-disabled', 'true');
    try {
      // 0. payment details first (nothing is charged until the order is confirmed on the server)
      if (method === 'card') btn.textContent = 'Checking payment…';
      const payment = await getPayment();
      btn.textContent = 'Sending…';
      // 1. reserve an order number + get one-time upload links for each photo
      const pre = await postJson('/api/event-order/prepare', { orderId: makeOrderId(), eventSlug, count: slots.length });
      const orderId = pre.orderId;
      const label = orderLabel();
      const sheet = contactSheet(orderId, name, label);
      // email-only mode: a bit lighter so the photos fit in one request
      const photos = slots.map(sl => exportSlot(sl, pre.mode === 'email' ? .72 : .86));

      // 2. upload the cropped photos + overview sheet straight to Supabase Storage
      let paths = [], sheetPath = null;
      if (pre.mode === 'storage') {
        const { uploadToSignedUrl } = await import('@/lib/supabase/browser');
        let done = 0;
        const queue2 = [...photos.map((p, i) => [pre.uploads[i], p]), [pre.sheet, sheet]];
        const worker = async () => {
          while (queue2.length) {
            const [u, dataUrl] = queue2.shift();
            await uploadToSignedUrl(pre.bucket, u.path, u.token, await toBlob(dataUrl));
            done++; btn.textContent = `Uploading ${Math.min(done, photos.length)} of ${photos.length}…`;
          }
        };
        await Promise.all([worker(), worker(), worker()]);
        paths = pre.uploads.map(u => u.path); sheetPath = pre.sheet.path;
      }

      // 3. confirm the order (card charged here, saved to the database, staff notified)
      btn.textContent = method === 'card' ? 'Paying…' : 'Sending…';
      const list = pieces();
      const out = await postJson('/api/event-order', {
        orderId, reservation: pre.reservation, event: eventName, eventSlug,
        packs: order.map(o => ({ id: o.id, qty: o.qty })),
        items: list.map(p => p.kind), shape: list.some(p => p.kind === 'magnet' && p.b.shape === 'square') ? 'square' : 'round',
        name, phone: $('#evPhone').value.trim(), email: $('#evEmail').value.trim(),
        ...(tapUrl ? { tapUrl } : {}),
        consent, payment,
        photos: paths, sheet: sheetPath, demo: !!pre.demo, mode: pre.mode,
        // no Supabase yet: the photos travel with the order straight into the owner's email
        ...(pre.mode === 'email' ? { photoData: photos, sheetData: sheet } : {})
      });
      const ready = new Date(Date.now() + CFG.readyMinutes[1] * 60000);
      const t = totals();
      const ticket = {
        orderId, token: out.token || null, name, bundle: label, tapUrl: tapUrl || null, event: eventName,
        paid: out.paid === true,
        price: out.paid ? `Paid ✓ ${usd(out.total ?? t.total)}${out.last4 ? ` (•••• ${out.last4})` : ''}` : t.total ? `Cash · pay ${usd(t.total)} at the booth` : 'Pay at the booth',
        ready: ready.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
        sheet, demo: !!out.demo, at: Date.now()
      };
      try { localStorage.setItem('nxTicket', JSON.stringify(ticket)); } catch (e) { /* storage full or blocked */ }
      showTicket(ticket);
    } catch (err) {
      console.error(err);
      if (err.quiet) return;
      alert(err.shown ? err.message : 'Hmm, that didn\'t go through. Nothing was charged. Check your connection and try again, or show your photos to Neeks at the booth.');
    } finally {
      sending = false; update();
    }
  }

  function showTicket(t) {
    $('#orderView').hidden = true; $('#ticketView').hidden = false;
    $('#tNum').textContent = t.orderId; $('#tTime').textContent = t.ready;
    $('#tName').textContent = t.name; $('#tBundle').textContent = t.bundle;
    $('#tTap').textContent = t.tapUrl || ''; $('#tTap').hidden = $('#tTapLabel').hidden = !t.tapUrl;
    $('#tEvent').textContent = t.event;
    $('#tPrice').textContent = t.price; $('#tSheet').src = t.sheet; $('#tDemo').hidden = !t.demo;
    $('#tPayNote').textContent = t.paid
      ? 'You\'re all paid. Show this screen at the NeeksxArt booth when we call your name and number.'
      : 'Show this screen at the NeeksxArt booth and pay when you pick up. We\'ll call your name and number when your order comes off the press.';
    $('#tStatus').textContent = t.demo ? 'Demo order' : STATUS_LABEL.new;
    window.scrollTo(0, 0);
    startPolling(t);
  }

  // live status from the staff dashboard: Received → Pressing now → Ready for pickup
  function startPolling(t) {
    clearInterval(pollTimer);
    if (t.demo || !t.token) return;
    const check = async () => {
      try {
        const r = await fetch(`/api/event-order/status?id=${encodeURIComponent(t.orderId)}&t=${encodeURIComponent(t.token)}`, { cache: 'no-store' });
        const out = await r.json();
        if (!out.ok) return;
        const el = $('#tStatus'); if (!el) return;
        el.textContent = STATUS_LABEL[out.status] || out.status;
        el.dataset.status = out.status;
        if (out.status === 'ready' && navigator.vibrate) navigator.vibrate([200, 100, 200]);
        if (['picked_up', 'cancelled'].includes(out.status)) clearInterval(pollTimer);
      } catch (e) { /* offline for a moment, try again next tick */ }
    };
    check();
    pollTimer = setInterval(check, 15000);
  }
  $('#newOrderBtn').addEventListener('click', () => {
    clearInterval(pollTimer);
    try { localStorage.removeItem('nxTicket'); } catch (e) {}
    slots.forEach(release); spare.forEach(release);
    order = []; slots = []; spare = [];
    $('#detailsForm').reset(); showPayBox();
    // a fresh card form for the next customer (the last card number must never carry over)
    if (payments) attachCard().catch(e => console.error('card form', e));
    $('#ticketView').hidden = true; $('#orderView').hidden = false;
    renderTabs(); renderBundles(); renderSlots(); update(); window.scrollTo(0, 0);
  });

  /* ---------- init ---------- */
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem('nxTicket') || 'null'); } catch (e) {}
  renderTabs(); renderBundles(); renderSlots(); update(); showPayBox();
  if (saved && saved.orderId && Date.now() - (saved.at || 0) < 3 * 3600e3 && params.get('new') !== '1') showTicket(saved);

  return () => { clearInterval(pollTimer); try { card?.destroy(); } catch { /* gone */ } };
}
