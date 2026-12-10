// snaXly — application client
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const da = money; // depuis i18n.js (DA / دج selon la langue)
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
};

let MENU = { categories: [], items: [], settings: {} };
let cart = store.get('snakly-cart', []);
let orderType = 'delivery';
let current = null; // produit ouvert
let trackSource = null;
let lastTrack = null; // dernière commande affichée (pour la retraduire)

const statusLabel = (s) => t('st_' + s);
// Noms affichés : on retrouve le produit/l'option dans le menu pour avoir la bonne langue
const findItem = (id) => MENU.items.find((i) => i.id === id);
const lineName = (l) => L(findItem(l.id), 'name') || (LANG === 'fr' && l.name_fr) || l.name;
const lineOpts = (l) => {
  const item = findItem(l.id);
  if (item && Array.isArray(l.optionIds)) return l.optionIds.map((id) => L(item.options.find((o) => o.id === id), 'name')).filter(Boolean);
  return l.options;
};

// ---------- chargement ----------
async function loadMenu() {
  const r = await fetch(API + '/api/menu');
  MENU = await r.json();
  // retirer du panier ce qui n'existe plus
  cart = cart.filter((l) => MENU.items.some((i) => i.id === l.id));
  renderMenu(); renderCart(); renderShop();
}

function renderShop() {
  const s = MENU.settings;
  const pill = $('#shopStatus');
  pill.textContent = s.open ? t('open') : t('closed');
  pill.classList.toggle('closed', !s.open);
  $('#heroInfo').textContent = s.open
    ? (s.zones?.length
      ? t('heroOpenZones', { fee: da(Math.min(...s.zones.map((z) => z.fee))), dm: s.deliveryMinutes, pm: s.pickupMinutes })
      : t('heroOpen', { fee: da(s.deliveryFee), dm: s.deliveryMinutes, pm: s.pickupMinutes }))
    : (s.manualOpen && s.hoursEnabled && s.openTime ? t('heroClosedHours', { t: s.openTime }) : t('heroClosed'));
}

function renderMenu() {
  $('#cats').innerHTML = MENU.categories
    .filter((c) => MENU.items.some((i) => i.cat === c.id))
    .map((c, i) => `<button class="chip ${i ? '' : 'on'}" data-cat="${esc(c.id)}">${esc(c.emoji)} ${esc(L(c, 'name'))}</button>`).join('');
  $('#menu').innerHTML = MENU.categories.map((c) => {
    const items = MENU.items.filter((i) => i.cat === c.id);
    if (!items.length) return '';
    return `<h2 class="section-title" id="cat-${esc(c.id)}">${esc(c.emoji)} ${esc(L(c, 'name'))}</h2>
      <div class="grid">${items.map((i) => `
        <button class="item${i.promo ? ' promo' : ''}" data-id="${esc(i.id)}">
          <span class="thumb">${esc(c.emoji)}</span>
          <span class="info"><h3>${esc(L(i, 'name'))}${i.popular ? `<span class="badge">${esc(t('popular'))}</span>` : ''}</h3>
            <p>${esc(L(i, 'desc'))}</p><span class="price">${da(i.price)}</span></span>
          <span class="add" aria-hidden="true">+</span>
        </button>`).join('')}</div>`;
  }).join('');
}

$('#cats').addEventListener('click', (e) => {
  const b = e.target.closest('[data-cat]'); if (!b) return;
  document.querySelectorAll('#cats .chip').forEach((x) => x.classList.toggle('on', x === b));
  document.getElementById('cat-' + b.dataset.cat)?.scrollIntoView({ behavior: 'smooth' });
});
$('#menu').addEventListener('click', (e) => {
  const b = e.target.closest('[data-id]'); if (b) openItem(b.dataset.id);
});

// ---------- feuilles ----------
function openSheet(id) { $('#backdrop').classList.add('show'); $(id).classList.add('show'); }
function closeSheets() { $('#backdrop').classList.remove('show'); document.querySelectorAll('.sheet').forEach((s) => s.classList.remove('show')); }
$('#backdrop').addEventListener('click', closeSheets);
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSheets(); });

// ---------- promo : s'affiche à l'ouverture de l'appli ----------
const promoItem = () => MENU.items.find((i) => i.promo);
function fillPromo() {
  const p = promoItem(); if (!p) return false;
  $('#prName').textContent = L(p, 'name');
  $('#prDesc').textContent = L(p, 'desc');
  $('#prPrice').textContent = da(p.price);
  return true;
}
function showPromo() {
  if (sessionStorage.getItem('snaxly-promo-seen') || !fillPromo()) return;
  sessionStorage.setItem('snaxly-promo-seen', '1');
  openSheet('#promoSheet');
}
$('#prLater').onclick = closeSheets;
$('#prAdd').onclick = () => {
  const p = promoItem(); if (!p) return closeSheets();
  const key = p.id + '||';
  const ex = cart.find((l) => l.key === key);
  if (ex) ex.qty = Math.min(20, ex.qty + 1);
  else cart.push({ key, id: p.id, options: [], note: '', qty: 1 });
  saveCart(); closeSheets();
  renderCart(); openSheet('#cartSheet');
};

// ---------- produit ----------
function openItem(id) {
  const item = MENU.items.find((i) => i.id === id); if (!item) return;
  current = { item, qty: 1 };
  $('#isName').textContent = L(item, 'name');
  $('#isDesc').textContent = L(item, 'desc');
  $('#isNote').value = '';
  $('#isOpts').innerHTML = (item.options || []).map((o) => `
    <div class="opt"><label for="o-${esc(o.id)}">${esc(L(o, 'name'))}</label>
      <span class="muted">${o.price ? '+' + da(o.price) : ''}</span>
      <input type="checkbox" id="o-${esc(o.id)}" value="${esc(o.id)}"></div>`).join('');
  updateItemPrice();
  openSheet('#itemSheet');
}
function chosenOpts() { return [...document.querySelectorAll('#isOpts input:checked')].map((i) => i.value); }
function unitPrice(item, opts) {
  return item.price + opts.reduce((s, id) => s + ((item.options || []).find((o) => o.id === id)?.price || 0), 0);
}
function updateItemPrice() {
  $('#isQty').textContent = current.qty;
  $('#isPrice').textContent = da(unitPrice(current.item, chosenOpts()) * current.qty);
}
$('#isOpts').addEventListener('change', updateItemPrice);
$('#isMinus').onclick = () => { current.qty = Math.max(1, current.qty - 1); updateItemPrice(); };
$('#isPlus').onclick = () => { current.qty = Math.min(20, current.qty + 1); updateItemPrice(); };
$('#isAdd').onclick = () => {
  const opts = chosenOpts(), note = $('#isNote').value.trim();
  const key = current.item.id + '|' + opts.sort().join(',') + '|' + note;
  const ex = cart.find((l) => l.key === key);
  if (ex) ex.qty = Math.min(20, ex.qty + current.qty);
  else cart.push({ key, id: current.item.id, options: opts, note, qty: current.qty });
  saveCart(); closeSheets();
};

// ---------- panier ----------
function saveCart() { store.set('snakly-cart', cart); renderCart(); }
function lineInfo(l) {
  const item = MENU.items.find((i) => i.id === l.id);
  const optNames = l.options.map((id) => L(item.options.find((o) => o.id === id), 'name')).filter(Boolean);
  return { item, optNames, total: unitPrice(item, l.options) * l.qty };
}
function totals() {
  const sub = cart.reduce((s, l) => s + lineInfo(l).total, 0);
  const zones = MENU.settings.zones || [];
  const zone = zones.find((z) => z.id === $('#zoneSel').value);
  // avec des zones : pas de prix tant que le client n'a pas choisi son quartier
  const fee = orderType === 'delivery' && cart.length ? (zones.length ? (zone ? zone.fee : 0) : MENU.settings.deliveryFee) : 0;
  return { sub, fee, total: sub + fee };
}
function renderCart() {
  const n = cart.reduce((s, l) => s + l.qty, 0);
  $('#cartbar').classList.toggle('hidden', !n);
  $('#cartCount').textContent = n;
  const tot = totals();
  $('#cartTotal').textContent = da(tot.sub);
  $('#cartLines').innerHTML = cart.length ? cart.map((l, i) => {
    const { item, optNames, total } = lineInfo(l);
    return `<div class="line"><div class="row"><b>${esc(L(item, 'name'))}</b><span class="price">${da(total)}</span></div>
      ${optNames.length ? `<small>${esc(optNames.join(t('sep')))}</small>` : ''}${l.note ? `<small>📝 ${esc(l.note)}</small>` : ''}
      <div class="row" style="margin-top:6px"><span></span><div class="qty"><button data-dec="${i}">−</button><b>${l.qty}</b><button data-inc="${i}">+</button></div></div></div>`;
  }).join('') : `<p class="empty">${esc(t('emptyCart'))}</p>`;
  $('#sSub').textContent = da(tot.sub);
  const zones = MENU.settings.zones || [], zsel = $('#zoneSel');
  if (zsel.dataset.lang !== LANG + zones.map((z) => z.id + z.fee).join()) {      // (re)remplir la liste des quartiers
    const keep = zsel.value || store.get('snakly-customer', {}).zone || '';
    zsel.innerHTML = `<option value="">${esc(t('pickZone'))}</option>` + zones.map((z) => `<option value="${esc(z.id)}">${esc(L(z, 'name'))} — ${da(z.fee)}</option>`).join('');
    zsel.value = zones.some((z) => z.id === keep) ? keep : '';
    zsel.dataset.lang = LANG + zones.map((z) => z.id + z.fee).join();
  }
  $('#zoneField').classList.toggle('hidden', orderType !== 'delivery' || !zones.length);
  $('#sFee').textContent = orderType === 'delivery' && zones.length && !zsel.value ? '—' : da(tot.fee);
  $('#sFeeRow').classList.toggle('hidden', orderType !== 'delivery');
  $('#sTotal').textContent = da(tot.total);
  $('#addrField').classList.toggle('hidden', orderType !== 'delivery');
  const min = MENU.settings.minOrder || 0;
  $('#submitBtn').disabled = !MENU.settings.open || !cart.length || tot.sub < min;
  $('#formErr').textContent = !MENU.settings.open ? t('shopClosed') : (cart.length && tot.sub < min ? t('minOrder', { min: da(min) }) : '');
}
$('#openCart').onclick = () => { renderCart(); openSheet('#cartSheet'); };
$('#zoneSel').addEventListener('change', () => { renderCart(); });
$('#cartLines').addEventListener('click', (e) => {
  const inc = e.target.dataset.inc, dec = e.target.dataset.dec;
  if (inc != null) cart[inc].qty = Math.min(20, cart[inc].qty + 1);
  else if (dec != null) { cart[dec].qty--; if (cart[dec].qty < 1) cart.splice(dec, 1); }
  else return;
  saveCart(); if (!cart.length) closeSheets();
});
$('#typeSeg').addEventListener('click', (e) => {
  const b = e.target.closest('[data-type]'); if (!b) return;
  orderType = b.dataset.type;
  document.querySelectorAll('#typeSeg button').forEach((x) => x.classList.toggle('on', x === b));
  renderCart();
});

// formulaire : se souvenir du client
const form = $('#orderForm');
const saved = store.get('snakly-customer', {});
for (const k of ['name', 'phone', 'address']) if (saved[k]) form[k].value = saved[k];

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = Object.fromEntries(new FormData(form));
  f.phone = f.phone.replace(/\s/g, '');
  if (orderType === 'delivery' && MENU.settings.zones?.length && !f.zone) { $('#formErr').textContent = t('zoneErr'); $('#zoneSel').focus(); return; }
  const btn = $('#submitBtn'); btn.disabled = true; $('#formErr').textContent = '';
  try {
    const r = await fetch(API + '/api/orders?lang=' + LANG, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...f, lang: LANG, type: orderType, items: cart.map(({ id, qty, options, note }) => ({ id, qty, options, note })) }),
    });
    const data = await r.json();
    if (!r.ok) throw new Error(data.error || t('genericErr'));
    store.set('snakly-customer', { name: f.name, phone: f.phone, address: f.address, zone: f.zone || '' });
    store.set('snakly-last', { token: data.token, number: data.order.number });
    cart = []; saveCart(); closeSheets();
    showTrack(data.token);
  } catch (err) {
    // renderCart() remet le message à zéro : on l'appelle d'abord, puis on affiche l'erreur
    renderCart();
    $('#formErr').textContent = err instanceof TypeError ? t('netErr') : err.message;
    return;
  }
  renderCart();
});

// ---------- suivi ----------
function showTrack(token) {
  $('#menuView').classList.add('hidden'); $('#cartbar').classList.add('hidden'); $('#cats').classList.add('hidden');
  $('#trackView').classList.remove('hidden');
  history.replaceState(null, '', '?t=' + token);
  window.scrollTo(0, 0);
  // suivi : on redemande l'état toutes les 5 s, jusqu'à « remise » ou « annulée »
  clearInterval(trackSource);
  const refresh = async () => {
    try {
      const r = await fetch(API + '/api/track?t=' + encodeURIComponent(token), { cache: 'no-store' });
      if (!r.ok) return;
      const o = await r.json(); renderTrack(o);
      if (['done', 'cancelled'].includes(o.status)) { clearInterval(trackSource); trackSource = null; }
    } catch {}
  };
  refresh(); trackSource = setInterval(refresh, 5000);
}
function renderTrack(o) {
  lastTrack = o;
  $('#tNum').textContent = '#' + o.number;
  const flow = o.type === 'delivery' ? ['new', 'preparing', 'out', 'done'] : ['new', 'preparing', 'ready', 'done'];
  const labels = (s) => s === 'done' ? t(o.type === 'delivery' ? 'doneDelivery' : 'donePickup') : statusLabel(s);
  if (o.status === 'cancelled') {
    $('#tSteps').innerHTML = `<li class="done"><span class="dot">✕</span><b>${esc(t('cancelledMsg'))}</b></li>`;
  } else {
    const idx = flow.indexOf(o.status);
    $('#tSteps').innerHTML = flow.map((s, i) =>
      `<li class="${i <= idx ? 'done' : ''} ${i === idx ? 'current' : ''}"><span class="dot">${i < idx ? '✓' : i + 1}</span><b>${esc(labels(s))}</b></li>`).join('');
  }
  const mins = o.type === 'delivery' ? MENU.settings.deliveryMinutes : MENU.settings.pickupMinutes;
  $('#tEta').textContent = ['done', 'cancelled'].includes(o.status) ? '' :
    t(o.type === 'delivery' ? 'etaDelivery' : 'etaPickup', { m: mins });
  $('#tLines').innerHTML = o.items.map((l) => {
    const opts = lineOpts(l);
    return `<div class="line"><div class="row"><span><bdi>${l.qty}×</bdi> ${esc(lineName(l))}</span><span>${da(l.total)}</span></div>
    ${opts.length ? `<small>${esc(opts.join(t('sep')))}</small>` : ''}</div>`;
  }).join('') +
    (o.deliveryFee ? `<div class="line row"><span>${esc(t('deliveryFee'))}</span><span>${da(o.deliveryFee)}</span></div>` : '');
  $('#tTotal').textContent = da(o.total);
  const wa = (MENU.settings.whatsapp || '').replace(/\D/g, '');
  const waBtn = $('#tWa');
  waBtn.classList.toggle('hidden', !wa);
  if (wa) waBtn.href = `https://wa.me/${wa}?text=${encodeURIComponent(t('waToShop', { n: o.number }))}`;
  // confirmer la réception + donner son avis
  const canConfirm = o.status === 'out' || o.status === 'ready' || (o.status === 'preparing' && o.delivery?.state === 'assigned');
  $('#tAct').classList.toggle('hidden', !canConfirm);
  $('#tReview').classList.toggle('hidden', o.status !== 'done');
  if (o.status === 'done') {
    $('#rateForm').classList.toggle('hidden', !!o.review);
    $('#rateDone').classList.toggle('hidden', !o.review);
    if (o.review) $('#rateShown').innerHTML = [1, 2, 3, 4, 5].map((n) => `<span class="${n <= o.review.stars ? 'on' : ''}">★</span>`).join('');
  }
  // on garde la commande en mémoire tant que le client n'a pas donné son avis
  if (o.status === 'cancelled' || (o.status === 'done' && o.review)) store.set('snakly-last', null);
}
let rateStars = 0;
const paintStars = () => document.querySelectorAll('#stars [data-star]').forEach((b) => b.classList.toggle('on', +b.dataset.star <= rateStars));
$('#stars').addEventListener('click', (e) => { const b = e.target.closest('[data-star]'); if (!b) return; rateStars = +b.dataset.star; paintStars(); $('#rateErr').textContent = ''; });
const trackToken = () => new URLSearchParams(location.search).get('t');
async function trackPost(path, body) {
  const r = await fetch(API + path + '?t=' + encodeURIComponent(trackToken()), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) });
  if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || 'error');
  return r.json();
}
$('#tReceived').onclick = async () => {
  const b = $('#tReceived'); b.disabled = true;
  try { renderTrack(await trackPost('/api/track/received')); clearInterval(trackSource); trackSource = null; }
  catch { alert(t('netErr')); } finally { b.disabled = false; }
};
$('#rateSend').onclick = async () => {
  if (!rateStars) { $('#rateErr').textContent = t('ratePick'); return; }
  const b = $('#rateSend'); b.disabled = true;
  try { renderTrack(await trackPost('/api/track/review', { stars: rateStars, comment: $('#rateText').value })); }
  catch { $('#rateErr').textContent = t('netErr'); } finally { b.disabled = false; }
};
$('#backToMenu').onclick = () => {
  clearInterval(trackSource); trackSource = null; lastTrack = null;
  history.replaceState(null, '', '/');
  $('#trackView').classList.add('hidden'); $('#menuView').classList.remove('hidden'); $('#cats').classList.remove('hidden');
  renderCart(); checkLastOrder();
};

async function checkLastOrder() {
  const last = store.get('snakly-last', null);
  const banner = $('#trackBanner');
  banner.classList.add('hidden');
  if (!last) return;
  try {
    const r = await fetch(API + '/api/track?t=' + encodeURIComponent(last.token));
    if (!r.ok) { store.set('snakly-last', null); return; }
    const o = await r.json();
    if (o.status === 'cancelled' || (o.status === 'done' && o.review)) { store.set('snakly-last', null); return; }
    $('#tbNum').textContent = '#' + o.number;
    $('#tbStatus').textContent = o.status === 'done' ? t('rateBanner') : statusLabel(o.status);
    $('#tbOpen').onclick = () => showTrack(last.token);
    banner.classList.remove('hidden');
  } catch {}
}

// ---------- changement de langue ----------
window.addEventListener('langchange', () => {
  document.title = t('title');
  renderMenu(); renderCart(); renderShop();
  if (current && $('#itemSheet').classList.contains('show')) {
    $('#isName').textContent = L(current.item, 'name'); $('#isDesc').textContent = L(current.item, 'desc');
    // on ne retouche que les libellés, pour garder les cases déjà cochées
    $('#isOpts').querySelectorAll('label').forEach((lb) => {
      const o = current.item.options.find((x) => 'o-' + x.id === lb.htmlFor); if (o) lb.textContent = L(o, 'name');
    });
    updateItemPrice();
  }
  if ($('#promoSheet').classList.contains('show')) fillPromo();
  if (lastTrack) renderTrack(lastTrack);
  if (!$('#trackBanner').classList.contains('hidden')) checkLastOrder();
});

// ---------- démarrage ----------
document.title = t('title');
(async () => {
  try { await loadMenu(); } catch { $('#menu').innerHTML = `<p class="empty">${esc(t('menuErr'))}</p>`; }
  const t = new URLSearchParams(location.search).get('t');
  if (t) showTrack(t); else { checkLastOrder(); showPromo(); }
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
})();
