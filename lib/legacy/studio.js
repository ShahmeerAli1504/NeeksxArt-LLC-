/* =========================================================
   NeeksxArt Merch Studio: Step 1 "Pick it" + Step 2 "Make it"
   - The customer uploads their photos ONCE here and crops each on the live preview of the real piece.
   - That crop is the print file: "Add to cart" renders it (lib/shop-photos EXPORT_PX) and keeps it in
     IndexedDB (lib/photo-store.js), and checkout uploads it with the order. No second upload, no proof step.
   - Scrolling never zooms. Pinch (or the slider) zooms, one finger drags, rotate is 90° steps + Upright.
   - Every new upload is auto-fitted, starts upright, and phone photos are turned the right way on open.
   Wires itself to the markup in app/(site)/studio/page.jsx.
   ========================================================= */
import { PRODUCTS as CATALOG, money, unitFor, quickQtys, isOrderableQty, MAX_CUSTOM_QTY, mylarFor, requestLink, nextTierFor } from '../catalog.js';
import { cleanTapUrl } from '../bundles.js';
import { addToCart, cartLine } from '../cart.js';
import { savePhotos, loadPhotos } from '../photo-store.js';
import { EXPORT_PX } from '../shop-photos.js';

export function init() {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  const canvas = $('#preview');
  if (!canvas || canvas.dataset.nxInit) return;
  canvas.dataset.nxInit = '1';
  $('#studioForm').addEventListener('submit', e => e.preventDefault());
  const ctx = canvas.getContext('2d');
  const W = 1000;                // logical drawing size
  const RES = 1.4;               // internal resolution multiplier
  canvas.width = W * RES; canvas.height = W * RES;
  const PPI = 168;               // px per inch in the preview

  // Only what NeeksxArt sells online. Standard pieces have one finish (glossy) and silver hardware, so neither
  // is shown as a choice. The only finish choice is Sandy Mylar (+$0.25) on 2.5" square magnets.
  // Mirror keychains and pocket mirrors are special orders: hardware, Tap-to-Connect and the design are set up on /special-order.
  const FAM = {
    keychain: { label: 'Keychain', sizes: [1.5, 2.25], def: 2.25, hang: true, loop: 'metal', rim: 'metal', finish: 'gloss', metal: 'silver', items: { 1.5: { std: 'kc15', ttc: 'ttc15' }, 2.25: { std: 'kc225', ttc: 'ttc225' } } },
    magnet:   { label: 'Magnet', sizes: [2.5, 2.25], def: 2.5, hang: false, shapes: { 2.5: 'square', 2.25: 'round' }, rim: 'none', finish: 'gloss', items: { 2.5: { std: 'mag25', ttc: 'ttcmag25' }, 2.25: { std: 'mag225' } } },
    button:   { label: 'Button', sizes: [1, 2.25], def: 2.25, hang: false, rim: 'metal', finish: 'gloss', items: { 1: { std: 'btn1' }, 2.25: { std: 'btn225' } } },
    mirror:   { label: 'Mirror Keychain', sizes: [2.25], def: 2.25, hang: true, loop: 'tab', rim: 'plastic', finish: 'mylar', metal: 'gold', tassel: '#ff4fa3', mirrorBack: true, special: true, items: { 2.25: { std: 'mirror225' } } },
    pocket:   { label: 'Pocket Mirror', sizes: [3], def: 3, hang: false, rim: 'plastic', finish: 'cotton', mirrorBack: true, special: true, items: { 3: { std: 'pocket3' } } }
  };
  const METALS = {
    silver: ['#ffffff', '#9c9c9c', '#e6e6e6', '#6a6a6a'],
    gold:   ['#fff3c4', '#b5832a', '#f4d37c', '#87600f']
  };
  const SCENES = { studio: ['#2c2c2c', '#0c0c0c'], paper: ['#ffffff', '#d9d9d9'], mustard: ['#f3c94a', '#b38900'] };
  const sizeLabel = (P, s) => P.shapes ? `${s}″ ${P.shapes[s]}` : `${s}″`;

  const S = {
    fam: 'keychain', size: 2.25, ttc: false, qty: 1, mylar: false, needBy: '', tapUrl: '',
    bg: '#0b0b0b', bgTouched: false, side: 'front', scene: 'studio',
    photos: [],      // { id, raw, img, knock, scale, rot, ox, oy, count, isPhoto, name, thumb }
    sel: -1, editing: false
  };
  let sample = null; // the NeeksxArt logo shown before anything is uploaded (never ordered)
  let nextId = 1;
  const P = () => FAM[S.fam];
  const itemId = () => { const it = P().items[S.size]; return S.ttc && it.ttc ? it.ttc : it.std; };
  const item = () => CATALOG.find(p => p.id === itemId());
  const shape = () => (P().shapes ? P().shapes[S.size] : 'round');
  const cur = () => S.photos[S.sel] || null;
  const art = () => cur() || sample;
  const special = () => !!P().special;
  const assigned = () => S.photos.reduce((a, p) => a + p.count, 0);
  const unit = () => unitFor(item(), S.qty) + (S.mylar ? mylarFor(item()) : 0);
  const total = () => Math.round(S.qty * unit() * 100) / 100;

  /* ---------- helpers ---------- */
  const shade = (hex, amt) => {
    const n = parseInt(hex.replace('#', ''), 16);
    const f = v => Math.max(0, Math.min(255, Math.round(amt < 0 ? v * (1 + amt) : v + (255 - v) * amt)));
    return `rgb(${f((n >> 16) & 255)},${f((n >> 8) & 255)},${f(n & 255)})`;
  };
  const metal = () => P().metal || 'silver';
  const metalGrad = (x0, y0, x1, y1, m = metal()) => {
    const c = METALS[m], g = ctx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, c[0]); g.addColorStop(.35, c[1]); g.addColorStop(.6, c[2]); g.addColorStop(1, c[3]);
    return g;
  };
  const rand = i => { const x = Math.sin(i * 999.13) * 43758.5453; return x - Math.floor(x); };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const finish = () => (S.fam === 'magnet' && S.mylar ? 'mylar' : P().finish);
  const nfc = () => S.ttc && !!P().items[S.size].ttc;

  function geometry() {
    const r = (S.size * PPI) / 2, cx = W / 2;
    const cy = P().hang ? 590 + (3 - S.size) * 18 : 510;
    const top = cy - r, ringR = 58, chainTop = top - 30 - 95, ringCy = chainTop - ringR + 8;
    return { r, cx, cy, top, ringR, chainTop, ringCy };
  }
  function facePath(g) {
    ctx.beginPath();
    if (shape() === 'square') { const k = g.r * .16; ctx.roundRect ? ctx.roundRect(g.cx - g.r, g.cy - g.r, g.r * 2, g.r * 2, k) : ctx.rect(g.cx - g.r, g.cy - g.r, g.r * 2, g.r * 2); }
    else ctx.arc(g.cx, g.cy, g.r, 0, Math.PI * 2);
  }

  /* ---------- scene + hardware ---------- */
  function drawScene() {
    const [a, b] = SCENES[S.scene];
    const g = ctx.createRadialGradient(W / 2, W * .42, 50, W / 2, W / 2, W * .75);
    g.addColorStop(0, a); g.addColorStop(1, b);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, W);
  }
  function drawRing(g) {
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 6;
    ctx.lineWidth = 8; ctx.strokeStyle = metalGrad(g.cx - g.ringR, g.ringCy - g.ringR, g.cx + g.ringR, g.ringCy + g.ringR);
    ctx.beginPath(); ctx.arc(g.cx, g.ringCy, g.ringR, 0, Math.PI * 2); ctx.stroke();
    ctx.shadowColor = 'transparent';
    ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(g.cx, g.ringCy, g.ringR - 7, Math.PI * .1, Math.PI * 1.9); ctx.stroke();
    ctx.restore();
  }
  function drawChain(g) {
    const y0 = g.ringCy + g.ringR - 6, y1 = g.top - (P().loop === 'tab' ? 30 : 22);
    const n = Math.max(3, Math.round((y1 - y0) / 22)), step = (y1 - y0) / n;
    ctx.save();
    for (let i = 0; i <= n; i++) {
      const y = y0 + i * step;
      ctx.strokeStyle = metalGrad(g.cx - 12, y - 14, g.cx + 12, y + 14); ctx.lineWidth = 5.5;
      ctx.beginPath();
      if (i % 2 === 0) ctx.ellipse(g.cx, y, 9, 15, 0, 0, Math.PI * 2);
      else { ctx.moveTo(g.cx, y - 13); ctx.lineTo(g.cx, y + 13); ctx.lineWidth = 7; }
      ctx.stroke();
    }
    ctx.restore();
  }
  function drawLoop(g) {
    const { cx, top } = g;
    ctx.save();
    if (P().loop === 'tab') {
      ctx.shadowColor = 'rgba(0,0,0,.3)'; ctx.shadowBlur = 10; ctx.fillStyle = '#f2f2f2';
      ctx.beginPath(); ctx.moveTo(cx - 46, top + 22); ctx.quadraticCurveTo(cx - 20, top - 30, cx, top - 44);
      ctx.quadraticCurveTo(cx + 20, top - 30, cx + 46, top + 22); ctx.closePath(); ctx.fill();
      ctx.shadowColor = 'transparent'; ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.beginPath(); ctx.arc(cx, top - 22, 8, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.lineWidth = 7; ctx.strokeStyle = metalGrad(cx - 16, top - 30, cx + 16, top);
      ctx.beginPath(); ctx.arc(cx, top - 12, 13, Math.PI * .85, Math.PI * 2.15); ctx.stroke();
    }
    ctx.restore();
  }
  function drawTassel(g) {
    const t = P().tassel; if (!t) return;
    ctx.save();
    ctx.translate(g.cx - g.ringR * .78, g.ringCy + g.ringR * .55); ctx.rotate(.62);
    ctx.lineWidth = 5; ctx.strokeStyle = metalGrad(-10, -10, 10, 10);
    ctx.beginPath(); ctx.arc(0, 10, 10, 0, Math.PI * 2); ctx.stroke();
    const capX = -14, capY = 18;
    ctx.fillStyle = metalGrad(capX, capY, capX + 28, capY);
    ctx.beginPath(); ctx.roundRect ? ctx.roundRect(capX, capY, 28, 40, [14, 14, 4, 4]) : ctx.rect(capX, capY, 28, 40); ctx.fill();
    for (let i = 0; i < 22; i++) {
      const k = i / 21, sx = capX + 3 + k * 22, ex = capX - 16 + k * 60 + (rand(i) - .5) * 10, ey = capY + 40 + 175 - rand(i + 50) * 22;
      ctx.strokeStyle = i % 3 === 0 ? shade(t, -.22) : i % 3 === 1 ? t : shade(t, .12);
      ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(sx, capY + 38); ctx.quadraticCurveTo(sx + (ex - sx) * .2, capY + 40 + 87, ex, ey); ctx.stroke();
    }
    ctx.restore();
  }

  /* ---------- face ---------- */
  // a photo's transform is in face units: scale 1 = the photo's long side at 78% of the piece ("Fit"),
  // ox/oy = offset in face radii, rot = 0/90/180/270
  function placeArt(c, a, cx, cy, r) {
    const iw = a.img.width, ih = a.img.height;
    const k = (r * 2 * .78) / Math.max(iw, ih) * a.scale;
    c.save();
    c.translate(cx + a.ox * r, cy + a.oy * r);
    c.rotate(a.rot * Math.PI / 180);
    c.drawImage(a.img, -iw * k / 2, -ih * k / 2, iw * k, ih * k);
    c.restore();
  }
  function drawGloss(g) {
    const { cx, cy, r } = g, f = finish();
    if (f === 'gloss') {
      const hl = ctx.createRadialGradient(cx - r * .38, cy - r * .58, 0, cx - r * .3, cy - r * .5, r * 1.05);
      hl.addColorStop(0, 'rgba(255,255,255,.55)'); hl.addColorStop(.18, 'rgba(255,255,255,.18)'); hl.addColorStop(.42, 'rgba(255,255,255,0)');
      ctx.fillStyle = hl; ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
      if (shape() !== 'square') { ctx.save(); ctx.globalAlpha = .45; ctx.strokeStyle = '#fff'; ctx.lineWidth = r * .035; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(cx, cy, r * .9, Math.PI * 1.08, Math.PI * 1.42); ctx.stroke(); ctx.restore(); }
      ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.beginPath(); ctx.ellipse(cx + r * .52, cy + r * .5, r * .05, r * .025, -Math.PI / 4, 0, Math.PI * 2); ctx.fill();
    } else if (f === 'mylar') {
      const hl = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
      hl.addColorStop(0, 'rgba(255,255,255,.22)'); hl.addColorStop(.45, 'rgba(255,255,255,.04)'); hl.addColorStop(1, 'rgba(255,255,255,.12)');
      ctx.fillStyle = hl; ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
      ctx.fillStyle = 'rgba(255,255,255,.35)';
      for (let i = 0; i < 260; i++) { const a = rand(i + 7) * Math.PI * 2, d = Math.sqrt(rand(i + 300)) * r; ctx.fillRect(cx + Math.cos(a) * d, cy + Math.sin(a) * d, 1.6, 1.6); }
    } else { ctx.fillStyle = 'rgba(255,255,255,.05)'; ctx.fillRect(cx - r, cy - r, r * 2, r * 2); }
    const vg = ctx.createRadialGradient(cx, cy, r * .7, cx, cy, r * 1.02);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, f === 'gloss' ? 'rgba(0,0,0,.38)' : 'rgba(0,0,0,.2)');
    ctx.fillStyle = vg; ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  }
  function drawNfcMark(x, y, size, color) {
    ctx.save(); ctx.strokeStyle = color; ctx.lineCap = 'round'; ctx.lineWidth = size * .14;
    for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(x - size * .5, y, size * (.35 + i * .3), -Math.PI / 4, Math.PI / 4); ctx.stroke(); }
    ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x - size * .5, y, size * .12, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  function drawBack(g) {
    const { cx, cy, r } = g;
    if (P().mirrorBack) {
      const mg = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
      mg.addColorStop(0, '#f4f6f8'); mg.addColorStop(.3, '#b9c0c7'); mg.addColorStop(.5, '#eef1f4'); mg.addColorStop(.7, '#9aa3ab'); mg.addColorStop(1, '#dfe3e7');
      ctx.fillStyle = mg; ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
      ctx.save(); ctx.globalAlpha = .55; ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.moveTo(cx - r * .9, cy - r * .2); ctx.lineTo(cx - r * .2, cy - r * .9); ctx.lineTo(cx - r * .05, cy - r * .9); ctx.lineTo(cx - r * .9, cy - r * .05); ctx.fill();
      ctx.restore();
      return;
    }
    if (S.fam === 'magnet') {
      const bg = ctx.createRadialGradient(cx - r * .3, cy - r * .3, 0, cx, cy, r);
      bg.addColorStop(0, '#3a3a3a'); bg.addColorStop(1, '#141414');
      ctx.fillStyle = bg; ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
      ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.font = `800 ${r * .09}px Manrope`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(nfc() ? 'MAGNET + NFC CHIP' : 'MAGNET', cx, cy + r * .62);
      if (nfc()) drawNfcMark(cx + r * .12, cy - r * .1, r * .22, 'rgba(255,255,255,.7)');
      return;
    }
    const sg = ctx.createRadialGradient(cx - r * .35, cy - r * .4, r * .05, cx, cy, r * 1.05);
    const m = METALS.silver;
    sg.addColorStop(0, m[0]); sg.addColorStop(.45, m[2]); sg.addColorStop(1, m[1]);
    ctx.fillStyle = sg; ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    ctx.strokeStyle = 'rgba(0,0,0,.18)'; ctx.lineWidth = 3;
    [.86, .7].forEach(k => { ctx.beginPath(); ctx.arc(cx, cy, r * k, 0, Math.PI * 2); ctx.stroke(); });
    if (nfc()) {
      ctx.save();
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(cx, cy, r * .5, 0, Math.PI * 2); ctx.fill();
      drawNfcMark(cx + r * .12, cy - r * .1, r * .2, '#111');
      ctx.fillStyle = '#111'; ctx.font = `800 ${r * .075}px Manrope`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('NFC CHIP INSIDE', cx, cy + r * .22);
      ctx.restore();
    }
  }

  function draw() {
    const g = geometry();
    ctx.setTransform(RES, 0, 0, RES, 0, 0);
    ctx.clearRect(0, 0, W, W);
    drawScene();
    if (P().hang) { drawRing(g); drawChain(g); drawLoop(g); }
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 50; ctx.shadowOffsetY = 26;
    facePath(g); ctx.fillStyle = S.side === 'back' && !P().mirrorBack ? '#999' : S.bg; ctx.fill(); ctx.restore();
    ctx.save(); facePath(g); ctx.clip();
    if (S.side === 'front') {
      ctx.fillStyle = S.bg; ctx.fillRect(g.cx - g.r, g.cy - g.r, g.r * 2, g.r * 2);
      const a = art(); if (a) placeArt(ctx, a, g.cx, g.cy, g.r);
      drawGloss(g);
    } else drawBack(g);
    ctx.restore();
    ctx.save(); facePath(g);
    if (P().rim === 'metal') { ctx.lineWidth = Math.max(4, g.r * .028); ctx.strokeStyle = metalGrad(g.cx - g.r, g.cy - g.r, g.cx + g.r, g.cy + g.r, S.fam === 'button' ? 'silver' : metal()); }
    else if (P().rim === 'plastic') { ctx.lineWidth = g.r * .05; ctx.strokeStyle = S.side === 'back' ? shade(S.bg, .05) : 'rgba(255,255,255,.25)'; }
    else { ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(0,0,0,.3)'; }
    ctx.stroke(); ctx.restore();
    if (P().hang) drawTassel(g);
    $('#sizeReadout').textContent = `${S.size}″ · ${Math.round(S.size * 25.4)} mm`;
    $('#sampleBadge').hidden = !!cur();
    canvas.classList.toggle('can-drag', !!cur());
  }

  /** the print file for one photo: a square of exactly the piece's face, as the customer cropped it */
  function exportFace(p, px, type = 'image/jpeg') {
    const c = document.createElement('canvas'); c.width = c.height = px;
    const x = c.getContext('2d');
    x.fillStyle = S.bg; x.fillRect(0, 0, px, px);
    placeArt(x, p, px / 2, px / 2, px / 2);
    return c;
  }
  function thumbOf(p) {
    if (!p.thumb) { const c = exportFace(p, 180); p.thumb = c.toDataURL('image/jpeg', .8); c.width = c.height = 0; }
    return p.thumb;
  }
  const toBlob = (c, type = 'image/jpeg', q = .9) => new Promise(res => c.toBlob(res, type, q));

  /* ---------- opening photos ---------- */
  // through an <img>, which applies the phone's orientation (EXIF), so photos never land sideways or upside-down
  function openImage(src) {
    return new Promise((res, rej) => { const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => res(im); im.onerror = rej; im.src = src; });
  }
  function toCanvas(im, max = 1600) {
    let w = im.naturalWidth || im.width || 800, h = im.naturalHeight || im.height || 800;
    const k = Math.min(1, max / Math.max(w, h));
    const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
    c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
    return c;
  }
  function knockWhite(src) {
    const c = document.createElement('canvas'); c.width = src.width; c.height = src.height;
    const x = c.getContext('2d'); x.drawImage(src, 0, 0);
    const d = x.getImageData(0, 0, c.width, c.height), px = d.data;
    for (let i = 0; i < px.length; i += 4) {
      const m = Math.min(px[i], px[i + 1], px[i + 2]);
      if (m > 245) px[i + 3] = 0; else if (m > 215) px[i + 3] = Math.round(px[i + 3] * (245 - m) / 30);
    }
    x.putImageData(d, 0, 0); return c;
  }
  function cornerColor(c) {
    try {
      const x = c.getContext('2d');
      const pts = [[2, 2], [c.width - 3, 2], [2, c.height - 3], [c.width - 3, c.height - 3]].map(([a, b]) => x.getImageData(a, b, 1, 1).data);
      if (pts.some(p => p[3] < 250)) return null;
      const avg = [0, 1, 2].map(i => Math.round(pts.reduce((s, p) => s + p[i], 0) / 4));
      const spread = Math.max(...pts.map(p => Math.abs(p[0] - avg[0]) + Math.abs(p[1] - avg[1]) + Math.abs(p[2] - avg[2])));
      return spread > 40 ? null : '#' + avg.map(v => v.toString(16).padStart(2, '0')).join('');
    } catch (e) { return null; }
  }
  /** scale where the photo covers the whole piece edge to edge */
  const fillScale = p => { const mx = Math.max(p.img.width, p.img.height), mn = Math.min(p.img.width, p.img.height); return Math.min(4, (mx / mn) / .78 * 1.01); };
  /** auto-fit: photos fill the piece, logos (flat/transparent background) fit inside it */
  function autoFit(p) { p.rot = 0; p.ox = p.oy = 0; p.scale = p.isPhoto ? fillScale(p) : 1; }

  async function addFiles(files) {
    const list = [...files].filter(f => /^image\//.test(f.type) || /\.(heic|heif)$/i.test(f.name));
    if (!list.length) { alert('Please choose image files (JPG, PNG, WEBP or HEIC).'); return; }
    $('#dropTitle').textContent = 'Opening…';
    const firstNew = S.photos.length, wasEmpty = !S.photos.length;
    for (const f of list) {
      if (f.size > 25 * 1024 * 1024) { alert(`${f.name} is over 25 MB. Please use a smaller version.`); continue; }
      const url = URL.createObjectURL(f);
      try {
        const raw = toCanvas(await openImage(url));
        const cc = cornerColor(raw);
        const p = { id: nextId++, raw, img: raw, knock: false, scale: 1, rot: 0, ox: 0, oy: 0, count: 0, name: f.name, isPhoto: !cc && !/png|svg/.test(f.type), thumb: null };
        autoFit(p);
        if (cc && !S.bgTouched && wasEmpty && S.photos.length === firstNew) setBg(cc);
        S.photos.push(p);
      } catch (e) { alert(`Couldn't open ${f.name}. Try saving it as a JPG or PNG first.`); }
      finally { URL.revokeObjectURL(url); }
    }
    // one photo and nothing else yet = a logo for every piece; otherwise one piece each until all are covered
    const added = S.photos.slice(firstNew);
    if (wasEmpty && added.length === 1) added[0].count = special() ? 1 : S.qty;
    else added.forEach(p => { const left = S.qty - assigned(); p.count = left > 0 ? 1 : 0; });
    if (added.length) S.sel = firstNew;
    $('#dropTitle').textContent = 'Add more photos';
    $('#dropSub').textContent = 'Tap a photo below to adjust it on the preview';
    syncAdjust(); renderTiles(); draw(); update();
    // bring the preview into view so the crop is visible straight away
    if (window.innerWidth < 960) $('#stageCol').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  $('#fileInput').addEventListener('change', e => { const f = e.target.files; if (f?.length) addFiles(f); e.target.value = ''; });
  const drop = $('#drop');
  ['dragenter', 'dragover'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add('over'); }));
  ['dragleave', 'drop'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove('over'); }));
  drop.addEventListener('drop', e => e.dataTransfer.files?.length && addFiles(e.dataTransfer.files));
  const stage = $('#stage');
  stage.addEventListener('dragover', e => e.preventDefault());
  stage.addEventListener('drop', e => { e.preventDefault(); if (e.dataTransfer.files?.length) addFiles(e.dataTransfer.files); });

  /* ---------- photo tiles (one per uploaded photo, with how many pieces it goes on) ---------- */
  function renderTiles() {
    const box = $('#photoTiles');
    const left = S.qty - assigned();
    box.innerHTML = S.photos.map((p, i) => `
      <div class="ph-tile${i === S.sel ? ' sel' : ''}" data-i="${i}">
        <button type="button" class="ph-pic ${shape() === 'square' ? '' : 'ph-round'}" data-act="sel" aria-label="Adjust photo ${i + 1} on the preview" aria-pressed="${i === S.sel}">
          <img src="${thumbOf(p)}" alt="" /><span>${i === S.sel ? 'Adjusting' : 'Adjust'}</span>
        </button>
        ${special() ? '' : `<div class="ph-count" role="group" aria-label="Pieces with photo ${i + 1}">
          <button type="button" data-act="minus" aria-label="One piece fewer">−</button>
          <span>× ${p.count}</span>
          <button type="button" data-act="plus" aria-label="One piece more" ${left <= 0 ? 'disabled' : ''}>+</button>
        </div>
        ${S.qty > 1 && p.count < S.qty ? `<button type="button" class="ph-fill" data-act="all">Use for all ${S.qty}</button>` : ''}`}
        <button type="button" class="ph-x" data-act="remove" aria-label="Remove photo ${i + 1}">✕</button>
      </div>`).join('');
    const n = assigned();
    $('#photoStatus').textContent = !S.photos.length ? '' : special() ? 'Your design is on the preview. Send it with your request.'
      : n === S.qty ? `✓ All ${S.qty} piece${S.qty > 1 ? 's have' : ' has'} a photo` : n < S.qty ? `${n} of ${S.qty} pieces have a photo · ${S.qty - n} left` : `${n - S.qty} too many: lower a count`;
    $('#photoStatus').className = 'ph-status' + (S.photos.length && n === S.qty ? ' ok' : '');
  }
  $('#photoTiles').addEventListener('click', e => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const i = +b.closest('.ph-tile').dataset.i, p = S.photos[i];
    const act = b.dataset.act;
    if (act === 'sel') { S.sel = i; syncAdjust(); draw(); }
    if (act === 'minus') p.count = Math.max(0, p.count - 1);
    if (act === 'plus') p.count += 1;
    // "Use this photo/logo for all pieces" (other photos drop to 0, and can still be given pieces again)
    if (act === 'all') { S.photos.forEach(x => { x.count = 0; }); p.count = S.qty; }
    if (act === 'remove') {
      S.photos.splice(i, 1);
      if (S.photos.length === 1 && !special()) S.photos[0].count = S.qty;
      S.sel = Math.min(S.sel, S.photos.length - 1);
      if (!S.photos.length) { $('#dropTitle').textContent = 'Upload your photos or logo'; $('#dropSub').textContent = 'One photo for every piece, or one logo for all of them'; }
      syncAdjust(); draw();
    }
    renderTiles(); update();
  });

  /* ---------- adjust (right under the preview) ---------- */
  function syncAdjust() {
    const p = cur();
    $('#adjustBar').classList.toggle('off', !p);
    $$('#adjustBar button, #adjustBar input').forEach(el => { el.disabled = !p; });
    $('#scale').value = p ? Math.round(p.scale * 100) : 100;
    $('#scaleOut').textContent = p ? Math.round(p.scale * 100) + '%' : '—';
    $('#adjHint').textContent = p ? `Drag to move · pinch or slide to zoom · ${p.rot ? `turned ${p.rot}°` : 'upright'}` : 'Upload a photo below, then drag to move · pinch or slide to zoom';
    $('#knockBtn').setAttribute('aria-pressed', String(!!p?.knock));
  }
  const changed = () => { const p = cur(); if (p) p.thumb = null; syncAdjust(); draw(); renderTilesSoon(); };
  let tileTimer = null;
  const renderTilesSoon = () => { clearTimeout(tileTimer); tileTimer = setTimeout(renderTiles, 250); };
  const setScale = v => { const p = cur(); if (!p) return; p.scale = Math.min(4, Math.max(.2, v)); changed(); };
  $('#scale').addEventListener('input', e => setScale(e.target.value / 100));
  $('#rotL').addEventListener('click', () => { const p = cur(); if (p) { p.rot = (p.rot + 270) % 360; changed(); } });
  $('#rotR').addEventListener('click', () => { const p = cur(); if (p) { p.rot = (p.rot + 90) % 360; changed(); } });
  $('#rotReset').addEventListener('click', () => { const p = cur(); if (p) { p.rot = 0; changed(); } });
  $('#fitBtn').addEventListener('click', () => { const p = cur(); if (p) { p.scale = 1; p.ox = p.oy = 0; changed(); } });
  $('#fillBtn').addEventListener('click', () => { const p = cur(); if (p) { p.scale = fillScale(p); p.ox = p.oy = 0; changed(); } });
  $('#centerBtn').addEventListener('click', () => { const p = cur(); if (p) { p.ox = p.oy = 0; changed(); } });
  $('#knockBtn').addEventListener('click', () => {
    const p = cur(); if (!p) return;
    p.knock = !p.knock; p.img = p.knock ? knockWhite(p.raw) : p.raw; changed();
  });

  // one finger drags the photo, two fingers pinch to zoom. Plain scrolling NEVER changes the design
  // (only a trackpad pinch, which browsers send as ctrl + wheel).
  const pts = new Map();
  let drag = null, pinch = null;
  const toLocal = e => { const r = canvas.getBoundingClientRect(); return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * W / r.height }; };
  const spread = () => { const [a, b] = [...pts.values()]; return Math.hypot(a.x - b.x, a.y - b.y) || 1; };
  canvas.addEventListener('pointerdown', e => {
    const p = cur(); if (!p || S.side !== 'front') return;
    canvas.setPointerCapture(e.pointerId);
    pts.set(e.pointerId, toLocal(e));
    if (pts.size === 1) drag = { p: toLocal(e), ox: p.ox, oy: p.oy };
    else if (pts.size === 2) { drag = null; pinch = { d: spread(), scale: p.scale }; }
    canvas.classList.add('dragging');
  });
  canvas.addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId)) return;
    pts.set(e.pointerId, toLocal(e));
    const p = cur(); if (!p) return;
    if (pinch && pts.size >= 2) { p.scale = Math.min(4, Math.max(.2, pinch.scale * spread() / pinch.d)); p.thumb = null; syncAdjust(); draw(); return; }
    if (!drag) return;
    const q = toLocal(e), r = geometry().r;
    p.ox = drag.ox + (q.x - drag.p.x) / r; p.oy = drag.oy + (q.y - drag.p.y) / r; p.thumb = null; draw();
  });
  const lift = e => {
    pts.delete(e.pointerId);
    if (pts.size < 2) pinch = null;
    const p = cur();
    if (pts.size === 1 && p) { const [q] = pts.values(); drag = { p: q, ox: p.ox, oy: p.oy }; }
    if (!pts.size) { drag = null; canvas.classList.remove('dragging'); renderTilesSoon(); }
  };
  canvas.addEventListener('pointerup', lift); canvas.addEventListener('pointercancel', lift);
  canvas.addEventListener('wheel', e => { if (!e.ctrlKey || !cur()) return; e.preventDefault(); setScale(cur().scale * (1 - e.deltaY * .01)); }, { passive: false });

  /* ---------- background colour ---------- */
  function setBg(c) {
    S.bg = c;
    $$('#bgSwatches button').forEach(b => b.classList.toggle('on', b.dataset.c.toLowerCase() === c.toLowerCase()));
    const matched = $$('#bgSwatches button').some(b => b.classList.contains('on'));
    $('#bgSwatches .custom').classList.toggle('on', !matched);
    if (!matched) $('#bgCustom').value = c.length === 7 ? c : '#000000';
    S.photos.forEach(p => { p.thumb = null; });
  }
  $('#bgSwatches').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { S.bgTouched = true; setBg(b.dataset.c); draw(); renderTiles(); } });
  $('#bgCustom').addEventListener('input', e => { S.bgTouched = true; setBg(e.target.value); draw(); renderTilesSoon(); });

  /* ---------- step 1: pick it ---------- */
  function setFamily(f, { keepSize = false } = {}) {
    S.fam = f;
    const F = P();
    if (!keepSize || !F.sizes.includes(S.size)) S.size = F.def;
    $('#sizeChips').innerHTML = F.sizes.map(s => `<label><input type="radio" name="size" value="${s}" ${s === S.size ? 'checked' : ''}><span>${sizeLabel(F, s)}</span></label>`).join('');
    const radio = $(`input[name=family][value="${f}"]`); if (radio) radio.checked = true;
    afterPick();
  }
  function afterPick() {
    const F = P(), hasTtc = !!F.items[S.size].ttc;
    if (!hasTtc) S.ttc = false;
    $('#typeCtrl').hidden = !hasTtc || !!F.special;
    $(`input[name=type][value="${S.ttc ? 'ttc' : 'std'}"]`).checked = true;
    const it = item();
    if (!isOrderableQty(it, S.qty)) S.qty = 1;
    if (!mylarFor(it)) S.mylar = false;
    $('#mylarCtrl').hidden = !mylarFor(it);
    $('#mylar').checked = S.mylar;
    $('#qtyCtrl').hidden = !!F.special;
    $('#tapCtrl').hidden = !nfc();
    // North Fox Digital sits on every Tap-to-Connect option (mirror keychains included: their TTC version is set up by email)
    $('#nfBox').hidden = !(nfc() || S.fam === 'mirror');
    $('#specialNote').hidden = !F.special;
    $('#specialNote').textContent = F.special
      ? `${F.label}s are a special order: preview your design here, then order online on the special order form. We email you a free digital mockup to approve before production.${S.fam === 'mirror' ? ' Standard or Tap-to-Connect and gold (standard) or silver hardware are chosen there; we match the tassel color to your design.' : ''}`
      : '';
    $('#cartBtn').classList.toggle('hidden', !!F.special);
    $('#quoteBtn').classList.toggle('hidden', !F.special);
    S.photos.forEach(p => { p.thumb = null; });
    if (S.photos.length === 1 && !F.special) S.photos[0].count = S.qty;
    renderQty(); renderTiles(); draw(); update();
  }
  $('#famChips').addEventListener('change', e => { if (e.target.name === 'family') setFamily(e.target.value); });
  $('#studioForm').addEventListener('change', e => {
    const t = e.target;
    if (t.name === 'size') { S.size = parseFloat(t.value); afterPick(); }
    if (t.name === 'type') { S.ttc = t.value === 'ttc'; afterPick(); }
    if (t.id === 'mylar') { S.mylar = t.checked; renderQty(); draw(); update(); }
    if (t.id === 'needBy') S.needBy = t.value;
    if (t.id === 'tapConfirm') update();
  });
  $('#pickEdit').addEventListener('click', () => { $('#pickBody').hidden = false; $('#pickSummary').hidden = true; });

  function setQty(q) {
    const it = item();
    q = Math.round(Number(q));
    if (!isOrderableQty(it, q)) q = Math.max(1, Math.min(MAX_CUSTOM_QTY, q || 1));
    const before = S.qty;
    S.qty = q;
    // a single photo keeps covering every piece; otherwise new pieces need a photo (or "Use for all")
    if (S.photos.length === 1) S.photos[0].count = q;
    else if (q < before) { let over = assigned() - q; for (let i = S.photos.length - 1; i >= 0 && over > 0; i--) { const d = Math.min(over, S.photos[i].count); S.photos[i].count -= d; over -= d; } }
    renderQty(); renderTiles(); update();
  }
  function renderQty() {
    const it = item();
    $('#qtyChips').innerHTML = quickQtys(it).map(q => `<button type="button" data-q="${q}" class="${q === S.qty ? 'on' : ''}" aria-pressed="${q === S.qty}"><b>${q === 1 ? 'Single' : q}</b><small>${money(unitFor(it, q))} each</small></button>`).join('');
    $('#qtyInput').value = S.qty;
    const next = nextTierFor(it, S.qty);
    $('#qtyPrice').innerHTML = special() ? `${esc(it.name)}: from ${money(it.tiers[it.tiers.length - 1][1])} to ${money(it.tiers[0][1])} each. Priced with you by email.`
      : `${esc(it.name)}${S.mylar ? ' · Sandy Mylar' : ''}: ${S.qty} × ${money(unit())} = <b>${money(total())}</b> <span>+ tax</span>${next ? ` <small>· ${next.qty}+ drops to ${money(next.each)} each</small>` : ''}`;
    $('#pickText').innerHTML = `<b>${esc(sizeLabel(P(), S.size))} ${esc(P().label.toLowerCase())}</b>${nfc() ? ' · Tap-to-Connect' : P().items[S.size].ttc ? ' · Standard' : ''}${special() ? '' : ` · ${S.qty} piece${S.qty > 1 ? 's' : ''}`}${S.mylar ? ' · Sandy Mylar' : ''}`;
  }
  $('#qtyChips').addEventListener('click', e => { const b = e.target.closest('button'); if (b) setQty(b.dataset.q); });
  $$('[data-qstep]').forEach(b => b.addEventListener('click', () => setQty(Math.min(MAX_CUSTOM_QTY, S.qty + parseInt(b.dataset.qstep, 10)))));
  $('#qtyInput').addEventListener('change', e => setQty(e.target.value));
  $('#qtyInput').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); setQty(e.target.value); } });
  $('#nfcUrl').addEventListener('input', e => { S.tapUrl = e.target.value.trim(); $('#tapConfirm').checked = false; update(); });

  /* ---------- what's missing + the add-to-cart button ---------- */
  function missing() {
    const out = [];
    if (special()) return out; // special orders: the design is uploaded (or emailed) on the special order form
    const n = assigned();
    if (!S.photos.length) out.push({ text: S.qty > 1 ? 'Upload your photos (or one logo for all)' : 'Upload your photo', btn: 'Upload your photo to continue', at: '#makeGroup' });
    else if (n < S.qty) out.push({ text: `Photos for ${S.qty - n} more piece${S.qty - n > 1 ? 's' : ''}`, btn: `Add photos for ${S.qty - n} more piece${S.qty - n > 1 ? 's' : ''}`, at: '#makeGroup' });
    else if (n > S.qty) out.push({ text: `${n - S.qty} photo piece${n - S.qty > 1 ? 's' : ''} too many`, btn: 'Lower a photo count', at: '#makeGroup' });
    if (nfc()) {
      const url = cleanTapUrl(S.tapUrl);
      if (!url) out.push({ text: S.tapUrl ? 'Check your tap link' : 'Your Tap-to-Connect link', btn: S.tapUrl ? 'Check your tap link' : 'Add your tap link', at: '#tapCtrl' });
      else if (!$('#tapConfirm').checked) out.push({ text: 'Test your tap link and tick the box', btn: 'Test your tap link', at: '#tapCtrl' });
    }
    return out;
  }
  function update() {
    const url = cleanTapUrl(S.tapUrl);
    $('#tapCheck').hidden = !(nfc() && url);
    if (url) { $('#tapShow').textContent = url; $('#tapTest').href = url; }
    $('#nfcUrl').setAttribute('aria-invalid', String(nfc() && !!S.tapUrl && !url));
    const miss = missing();
    $('#cartLabel').textContent = miss.length ? (miss[0].btn || miss[0].text) : `${S.editing ? 'Update cart' : 'Add to cart'} · ${money(total())} + tax`;
    $('#cartBtn').classList.toggle('is-waiting', miss.length > 0);
    $('#cartBtn').setAttribute('aria-disabled', String(miss.length > 0));
    $('#missingList').hidden = !miss.length || (!S.photos.length && miss.length === 1);
    $('#missingList').innerHTML = miss.map(m => `<li><button type="button" data-at="${m.at}">${esc(m.text)}</button></li>`).join('');
    $('#orderNote').textContent = special() ? '' : `${S.qty} × ${item().name}${S.mylar ? ' with Sandy Mylar' : ''}. Your photos print exactly as they look on the preview.`;
    renderQty();
  }
  function goTo(sel) {
    const el = $(sel); if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash');
  }
  $('#missingList').addEventListener('click', e => { const b = e.target.closest('[data-at]'); if (b) goTo(b.dataset.at); });

  $('#cartBtn').addEventListener('click', async () => {
    const miss = missing();
    if (miss.length) { if (!S.photos.length) $('#fileInput').click(); else goTo(miss[0].at); return; }
    const it = item();
    const existing = cartLine(it.id);
    if (existing && !S.editing && !confirm(`Your cart already has ${it.name}. Replace them with this design? (Tip: you can upload several photos here and set how many pieces each goes on.)`)) return;
    const btn = $('#cartBtn'); btn.disabled = true; $('#cartLabel').textContent = 'Saving your photos…';
    try {
      const photos = [];
      for (const p of S.photos.filter(x => x.count > 0)) {
        const printC = exportFace(p, EXPORT_PX);
        const print = await toBlob(printC, 'image/jpeg', .9); printC.width = printC.height = 0;
        const src = await toBlob(p.raw, p.isPhoto ? 'image/jpeg' : 'image/png', .9);
        photos.push({ id: p.id, src, print, scale: p.scale, rot: p.rot, ox: p.ox, oy: p.oy, knock: p.knock, count: p.count, isPhoto: p.isPhoto });
      }
      await savePhotos(it.id, { photos, bg: S.bg });
      addToCart(it.id, S.qty, { mylar: S.mylar || undefined, tapUrl: nfc() ? cleanTapUrl(S.tapUrl) : undefined, tapOk: nfc() ? true : undefined, needBy: S.needBy || undefined });
      S.editing = true;
      $('#cartAdded').hidden = false;
      $('#cartAdded').scrollIntoView({ behavior: 'smooth', block: 'center' });
    } catch (e) {
      console.error(e);
      alert('Your browser could not save the photos (private browsing can block this). Try a regular window, or email us your photos.');
    } finally { btn.disabled = false; update(); }
  });

  /* ---------- special orders + help → the contact form ---------- */
  function snapshot() { const prev = S.side; S.side = 'front'; draw(); const url = canvas.toDataURL('image/jpeg', .86); S.side = prev; draw(); return url; }
  function sendToContact(intent) {
    const it = item(), p = cur();
    const payload = {
      product: S.fam, intent, mockup: snapshot(), fileName: p?.name || '', qty: S.qty, needBy: S.needBy,
      summary: [['Product', it.name], ['Size', `${S.size}″`], ...(S.needBy ? [['Need by', S.needBy]] : []), ['Artwork', p?.name || 'None yet']],
      logo: null
    };
    try {
      if (p) { const c = exportFace(p, 700); payload.logo = c.toDataURL('image/jpeg', .85); c.width = c.height = 0; }
      sessionStorage.setItem('neeksMockup', JSON.stringify(payload));
    } catch (e) { try { payload.logo = null; sessionStorage.setItem('neeksMockup', JSON.stringify(payload)); } catch (e2) { /* storage unavailable */ } }
    location.href = intent === 'order' ? requestLink(it, S.qty).replace('#contactForm', '&from=studio#contactForm') : '/contact?from=studio';
  }
  // special orders (mirror keychains, pocket mirrors) are ordered and paid on the special order form
  $('#quoteBtn').addEventListener('click', () => { location.href = `/special-order?item=${encodeURIComponent(item().id)}`; });
  $('#helpBtn').addEventListener('click', () => sendToContact('help'));

  /* ---------- preview tools ---------- */
  $$('[data-side]').forEach(b => b.addEventListener('click', () => { S.side = b.dataset.side; $$('[data-side]').forEach(x => x.classList.toggle('on', x === b)); draw(); }));
  $$('[data-scene]').forEach(b => b.addEventListener('click', () => { S.scene = b.dataset.scene; $$('[data-scene]').forEach(x => x.classList.toggle('on', x === b)); draw(); }));
  $('#downloadBtn').addEventListener('click', () => { const a = document.createElement('a'); a.download = `neeksxart-${S.fam}-preview.png`; a.href = canvas.toDataURL('image/png'); a.click(); });

  /* ---------- start ---------- */
  // /studio?item=mag25&qty=20&mylar=1 (from a catalog card) · /studio?product=magnet · /studio?edit=mag25 (from checkout)
  const params = new URLSearchParams(location.search);
  const editId = params.get('edit');
  const startId = editId || params.get('item');
  const fromItem = Object.entries(FAM).map(([f, F]) => {
    const hit = Object.entries(F.items).find(([, v]) => v.std === startId || v.ttc === startId);
    return hit ? { f, size: Number(hit[0]), ttc: hit[1].ttc === startId } : null;
  }).find(Boolean) || (startId === 'ttcmirror' ? { f: 'mirror', size: 2.25, ttc: false } : null);
  const fontsReady = document.fonts ? document.fonts.load('800 40px Manrope').catch(() => {}) : Promise.resolve();
  if (fromItem) { S.size = fromItem.size; S.ttc = fromItem.ttc; }
  const line = editId ? cartLine(editId) : null;
  if (fromItem && !FAM[fromItem.f].special) {
    const q = Number(line?.qty || params.get('qty'));
    const it = CATALOG.find(p => p.id === startId);
    if (it && isOrderableQty(it, q)) S.qty = q;
    S.mylar = !!(line?.mylar || params.get('mylar') === '1');
    if (line?.tapUrl) { S.tapUrl = line.tapUrl; $('#nfcUrl').value = line.tapUrl; $('#tapConfirm').checked = !!line.tapOk; }
    if (line?.needBy) { S.needBy = line.needBy; $('#needBy').value = line.needBy; }
  }
  setFamily(fromItem ? fromItem.f : FAM[params.get('product')] ? params.get('product') : 'keychain', { keepSize: !!fromItem });
  // they already picked the product in the catalog: fold Step 1 into one line (Change reopens it)
  if (fromItem && !FAM[fromItem.f].special) { $('#pickBody').hidden = true; $('#pickSummary').hidden = false; }
  syncAdjust();
  openImage('/brand/neeksxart-logo-white.png').then(im => { sample = { img: toCanvas(im, 1000), scale: 1, rot: 0, ox: 0, oy: 0 }; draw(); }).catch(() => {});
  // coming back from checkout to change photos: load what was saved with the cart line
  if (editId && line) {
    loadPhotos(editId).then(async rec => {
      if (!rec?.photos?.length) return;
      if (rec.bg) setBg(rec.bg);
      for (const sp of rec.photos) {
        const url = URL.createObjectURL(sp.src);
        try {
          const raw = toCanvas(await openImage(url));
          S.photos.push({ id: nextId++, raw, img: sp.knock ? knockWhite(raw) : raw, knock: !!sp.knock, scale: sp.scale, rot: sp.rot, ox: sp.ox, oy: sp.oy, count: sp.count, isPhoto: sp.isPhoto, name: 'Your photo', thumb: null });
        } catch (e) { /* skip a photo that can't be reopened */ }
        finally { URL.revokeObjectURL(url); }
      }
      S.sel = S.photos.length ? 0 : -1; S.editing = true;
      $('#dropTitle').textContent = 'Add more photos';
      syncAdjust(); renderTiles(); draw(); update();
    });
  }
  fontsReady.then(draw);
}
