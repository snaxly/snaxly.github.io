// snaXly — tableau de bord du magasin
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const da = money; // depuis i18n.js
let MENU = null; // pour afficher les produits dans la langue choisie
const lineName = (l) => (LANG === 'fr' && l.name_fr) || l.name;
const lineOpts = (l) => {
  const item = MENU?.items.find((i) => i.id === l.id);
  if (item && Array.isArray(l.optionIds)) return l.optionIds.map((id) => L(item.options.find((o) => o.id === id), 'name')).filter(Boolean);
  return l.options;
};
let PIN = sessionStorage.getItem('snakly-pin') || '';
let orders = new Map();
let fresh = new Set(); // commandes pas encore acceptées → rouge clignotant + sonnerie

const api = async (path, opts = {}) => {
  const r = await fetch(API + path, { ...opts, headers: { 'Content-Type': 'application/json', 'x-admin-pin': PIN, ...(opts.headers || {}) } });
  if (r.status === 401) { logout(); throw new Error('PIN'); }
  return r.json();
};

// ---------- connexion ----------
// Les claviers arabes tapent ٠١٢٣ (ou ۰۱۲۳) : on les ramène à 0123, sinon l'en-tête HTTP
// refuse ces caractères et la connexion échoue sans message.
const normalizePin = (s) => String(s)
  .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
  .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06F0))
  .trim();
$('#showPin').addEventListener('change', (e) => { $('#pin').type = e.target.checked ? 'text' : 'password'; });
$('#loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const err = $('#loginErr'), btn = e.target.querySelector('button');
  PIN = normalizePin($('#pin').value);
  if (/[^\x20-\x7E]/.test(PIN)) { err.textContent = t('a_pinLatin'); return; }
  btn.disabled = true;
  // Render gratuit : le serveur peut dormir et mettre ~1 min à se réveiller
  const slow = setTimeout(() => { err.textContent = t('a_waking'); }, 3000);
  try {
    const r = await fetch(API + '/api/admin/login', { headers: { 'x-admin-pin': PIN } });
    clearTimeout(slow);
    if (!r.ok) { err.textContent = r.status === 429 ? t('a_tooMany') : t('a_pinWrong'); return; }
    err.textContent = '';
    sessionStorage.setItem('snakly-pin', PIN);
    unlockAudio(); start();
  } catch {
    clearTimeout(slow);
    err.textContent = t('a_noNet');
  } finally { btn.disabled = false; }
});
function logout() {
  sessionStorage.removeItem('snakly-pin'); clearInterval(pollTimer);
  $('#app').classList.add('hidden'); $('#login').classList.remove('hidden');
}

// ---------- sonnerie (Web Audio, se débloque au premier clic) ----------
let ctx = null, ringTimer = null;
function unlockAudio() { try { ctx = ctx || new (window.AudioContext || window.webkitAudioContext)(); ctx.resume(); } catch {} }
document.addEventListener('click', unlockAudio);
function beep() {
  if (!ctx) return;
  const t = ctx.currentTime;
  [0, .18, .36].forEach((d, i) => {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'square'; o.frequency.value = i === 2 ? 1320 : 880;
    g.gain.setValueAtTime(.0001, t + d); g.gain.exponentialRampToValueAtTime(.25, t + d + .02); g.gain.exponentialRampToValueAtTime(.0001, t + d + .15);
    o.connect(g).connect(ctx.destination); o.start(t + d); o.stop(t + d + .16);
  });
}
function updateAlarm() {
  const ringing = fresh.size > 0;
  $('#alarmBtn').classList.toggle('hidden', !ringing);
  document.title = ringing ? t('a_newTitle', { n: fresh.size }) : t('a_title');
  if (ringing && !ringTimer) { beep(); ringTimer = setInterval(beep, 2500); }
  if (!ringing && ringTimer) { clearInterval(ringTimer); ringTimer = null; }
}
$('#alarmBtn').onclick = () => { fresh.clear(); updateAlarm(); render(); };

// ---------- démarrage + rafraîchissement ----------
// Le serveur Cloudflare ne garde pas de connexion ouverte : on demande les changements toutes les 3 s.
let lastSync = 0, pollTimer = null, booted = false;
const setLive = (ok) => { $('#live').textContent = ok ? t('a_live') : t('a_offline'); $('#live').classList.toggle('closed', !ok); };
async function poll() {
  try {
    const r = await api('/api/admin/orders' + (lastSync ? '?since=' + lastSync : ''));
    const list = Array.isArray(r) ? r : r.orders;
    if (r.now) lastSync = r.now - 2000;            // petit chevauchement : on ne rate rien
    let changed = false, newOnes = [];
    for (const o of list) {
      const prev = orders.get(o.number);
      if (prev && prev.updatedAt && prev.updatedAt === o.updatedAt && prev.status === o.status) continue;
      orders.set(o.number, o); changed = true;
      if (o.status === 'new') { if (!fresh.has(o.number)) { fresh.add(o.number); if (booted && !prev) newOnes.push(o); } }
      else fresh.delete(o.number);
    }
    if (changed || !booted) { render(); updateAlarm(); loadStats(); }
    for (const o of newOnes)
      if (window.Notification?.permission === 'granted') new Notification(t('a_newNotif', { n: o.number }), { body: `${o.name} — ${da(o.total)}`, icon: '/icons/snaxly-icon-v2-192.png' });
    booted = true; setLive(true);
  } catch (e) { if (e.message !== 'PIN') setLive(false); }
}
async function start() {
  $('#login').classList.add('hidden'); $('#app').classList.remove('hidden');
  MENU = await api('/api/admin/menu').catch(() => null);
  orders = new Map(); fresh = new Set(); lastSync = 0; booted = false;
  await poll(); loadSettings();
  clearInterval(pollTimer); pollTimer = setInterval(poll, 3000);
}
if (PIN) fetch(API + '/api/admin/login', { headers: { 'x-admin-pin': PIN } }).then((r) => r.ok ? start() : logout());
if ('Notification' in window && Notification.permission === 'default') document.addEventListener('click', () => Notification.requestPermission(), { once: true });

// ---------- rendu des commandes ----------
const ago = (iso) => { const m = Math.floor((Date.now() - Date.parse(iso)) / 60000); return m < 1 ? t('a_now') : t('a_ago', { m }); };
const intl = (p) => p.startsWith('+') ? p.slice(1) : p.startsWith('0') ? '213' + p.slice(1) : p;

function nextActions(o) {
  const a = [];
  if (o.status === 'new') a.push(['preparing', t('a_accept'), 'primary']);
  if (o.status === 'preparing') a.push(o.type === 'delivery' ? ['out', t('a_out'), 'primary'] : ['ready', t('a_ready'), 'primary']);
  if (o.status === 'ready' || o.status === 'out') a.push(['done', t('a_done'), 'primary']);
  if (['new', 'preparing'].includes(o.status)) a.push(['cancelled', t('a_cancel'), 'danger']);
  return a;
}
function card(o) {
  // message dans la langue choisie par le client au moment de commander
  const waMsg = encodeURIComponent((WA_TO_CUSTOMER[o.lang] || WA_TO_CUSTOMER.ar).replace('{name}', o.name).replace('{n}', o.number));
  return `<article class="card ${fresh.has(o.number) ? 'fresh' : ''}">
    <div class="head"><span class="num">#${o.number}</span>
      <span class="tag ${o.type}">${t(o.type === 'delivery' ? 'a_delivery' : 'a_pickup')}</span>${o.lang === 'fr' ? ' <span class="ago">FR</span>' : ''}
      <span class="ago">${ago(o.createdAt)}</span></div>
    ${o.externalRef ? `<div class="ago">${esc(t('a_pos'))} ${esc(o.externalRef)}</div>` : ''}
    <ul>${o.items.map((l) => { const op = lineOpts(l); return `<li><b><bdi>${l.qty}×</bdi></b> ${esc(lineName(l))}
      ${op.length ? `<small>+ ${esc(op.join(t('sep')))}</small>` : ''}${l.note ? `<small>📝 ${esc(l.note)}</small>` : ''}</li>`; }).join('')}</ul>
    ${o.note ? `<div>📝 ${esc(o.note)}</div>` : ''}
    <div class="row"><span>${esc(t('total'))}</span><span class="price">${da(o.total)}</span></div>
    <div class="cust">👤 ${esc(o.name)} — <a href="tel:${esc(o.phone)}">${esc(o.phone)}</a>${o.address ? `<br>📍 ${esc(o.address)}` : ''}</div>
    <div class="actions">
      ${nextActions(o).map(([s, label, cls]) => `<button class="btn ${cls}" data-num="${o.number}" data-status="${s}">${label}</button>`).join('')}
      <a class="btn wa" target="_blank" rel="noopener" href="https://wa.me/${esc(intl(o.phone))}?text=${waMsg}">${esc(t('a_whatsapp'))}</a>
      <button class="btn" data-print="${o.number}">🖨️</button>
    </div></article>`;
}
function render() {
  const by = { new: [], preparing: [], ready: [], done: [] };
  [...orders.values()].sort((a, b) => b.number - a.number).forEach((o) => {
    const k = o.status === 'out' ? 'ready' : o.status === 'cancelled' ? 'done' : o.status;
    by[k]?.push(o);
  });
  for (const k of ['new', 'preparing', 'ready']) {
    by[k].reverse(); // les plus anciennes en premier
    $('#c-' + k).innerHTML = by[k].map(card).join('') || '<p class="empty">—</p>';
    $('#n-' + k).textContent = by[k].length;
  }
  $('#c-done').innerHTML = by.done.map((o) => `<div class="mrow"><b>#${o.number}</b><span class="nm">${esc(o.name)} · ${o.status === 'cancelled' ? esc(t('a_cancelled')) : '✔'}</span><span class="price">${da(o.total)}</span></div>`).join('') || '<p class="empty">—</p>';
}
setInterval(render, 60000); // rafraîchir les "قبل x د"

$('#tab-orders').addEventListener('click', async (e) => {
  const b = e.target.closest('[data-status]');
  if (b) {
    if (b.dataset.status === 'cancelled' && !confirm(t('a_cancelConfirm'))) return;
    b.disabled = true;
    const o = await api('/api/admin/orders/' + b.dataset.num, { method: 'PATCH', body: JSON.stringify({ status: b.dataset.status }) });
    orders.set(o.number, o); fresh.delete(o.number); render(); updateAlarm(); loadStats();
    return;
  }
  const p = e.target.closest('[data-print]');
  if (p) printTicket(orders.get(Number(p.dataset.print)));
});

function printTicket(o) {
  $('#printArea').innerHTML = `<h1>SNAXLY #${o.number}</h1>
    <div>${esc(t(o.type === 'delivery' ? 'a_deliveryPlain' : 'a_pickupPlain'))} — ${new Date(o.createdAt).toLocaleString('fr-DZ')}</div><hr>
    ${o.items.map((l) => `<div><b>${l.qty}×</b> ${esc(lineName(l))}${lineOpts(l).length ? ' (' + esc(lineOpts(l).join(t('sep'))) + ')' : ''}${l.note ? ' — ' + esc(l.note) : ''}</div>`).join('')}
    <hr>${o.note ? `<div>${esc(t('a_noteLbl'))} ${esc(o.note)}</div>` : ''}
    <div><b>${esc(t('total'))}: ${da(o.total)}</b></div><div>${esc(o.name)} — ${esc(o.phone)}</div>${o.address ? `<div>${esc(o.address)}</div>` : ''}`;
  window.print();
}

// ---------- stats + ouvert/fermé ----------
async function loadStats() {
  const s = await api('/api/admin/stats');
  $('#stCount').textContent = s.count; $('#stRev').textContent = da(s.revenue);
}
let SETTINGS = {};
// « Ouvert » manuel, mais « fermé (hors horaires) » si les horaires automatiques le ferment
const openLabel = () => !SETTINGS.open ? t('closed') : SETTINGS.openNow === false ? t('a_closedNow') : t('open');
async function loadSettings() {
  SETTINGS = await api('/api/admin/settings');
  $('#openToggle').checked = SETTINGS.open; $('#openLbl').textContent = openLabel();
  const f = $('#setForm');
  for (const k of ['deliveryFee', 'minOrder', 'pickupMinutes', 'deliveryMinutes', 'whatsapp', 'openTime', 'closeTime']) f[k].value = SETTINGS[k] ?? '';
  f.hoursEnabled.checked = !!SETTINGS.hoursEnabled;
}
setInterval(() => { if (!$('#app').classList.contains('hidden')) loadSettings(); }, 60000); // l'état ouvert/fermé suit l'heure
$('#openToggle').onchange = async (e) => {
  SETTINGS = await api('/api/admin/settings', { method: 'PATCH', body: JSON.stringify({ open: e.target.checked }) });
  $('#openLbl').textContent = openLabel();
};
$('#setForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target, body = { whatsapp: f.whatsapp.value, hoursEnabled: f.hoursEnabled.checked, openTime: f.openTime.value, closeTime: f.closeTime.value };
  for (const k of ['deliveryFee', 'minOrder', 'pickupMinutes', 'deliveryMinutes']) body[k] = Number(f[k].value);
  SETTINGS = await api('/api/admin/settings', { method: 'PATCH', body: JSON.stringify(body) });
  $('#openLbl').textContent = openLabel();
  $('#setMsg').textContent = t('a_saved');
  setTimeout(() => ($('#setMsg').textContent = ''), 2000);
});

// ---------- onglets + menu ----------
document.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => {
  document.querySelectorAll('[data-tab]').forEach((x) => x.classList.toggle('on', x === b));
  for (const t of ['orders', 'menu', 'settings']) $('#tab-' + t).classList.toggle('hidden', t !== b.dataset.tab);
  if (b.dataset.tab === 'menu') loadMenu();
}));
async function loadMenu() {
  const m = MENU = await api('/api/admin/menu');
  const catOpts = m.categories.map((c) => `<option value="${esc(c.id)}">${esc(c.emoji)} ${esc(L(c, 'name'))}</option>`).join('');
  $('#tab-menu').innerHTML = `<p class="muted">${esc(t('a_menuHelp'))}</p>
    <details class="card"><summary><b>${esc(t('a_addItem'))}</b></summary>
      <form id="addItem">
        <label class="field"><span>${esc(t('a_cat'))}</span><select name="cat" class="sel">${catOpts}</select></label>
        <label class="field"><span>${esc(t('a_nameAr'))}</span><input name="name" maxlength="60" required></label>
        <label class="field"><span>${esc(t('a_nameFr'))}</span><input name="name_fr" maxlength="60" dir="ltr"></label>
        <label class="field"><span>${esc(t('a_descAr'))}</span><input name="desc" maxlength="200"></label>
        <label class="field"><span>${esc(t('a_descFr'))}</span><input name="desc_fr" maxlength="200" dir="ltr"></label>
        <div class="row" style="gap:12px"><label class="field" style="flex:1"><span>${esc(t('a_price'))}</span><input name="price" type="number" min="0" required></label>
          <label class="row" style="gap:8px"><input type="checkbox" name="popular" style="width:20px;height:20px;accent-color:var(--brand)"> ${esc(t('a_popular'))}</label></div>
        <button class="btn primary block">${esc(t('a_add'))}</button><p class="muted" data-msg></p>
      </form></details>
    <details class="card"><summary><b>${esc(t('a_addCat'))}</b></summary>
      <form id="addCat"><div class="row" style="gap:12px">
        <label class="field" style="width:90px"><span>${esc(t('a_emoji'))}</span><input name="emoji" maxlength="8" placeholder="🍽️"></label>
        <label class="field" style="flex:1"><span>${esc(t('a_nameAr'))}</span><input name="name" maxlength="40" required></label></div>
        <label class="field"><span>${esc(t('a_nameFr'))}</span><input name="name_fr" maxlength="40" dir="ltr"></label>
        <button class="btn primary block">${esc(t('a_add'))}</button><p class="muted" data-msg></p>
      </form></details>` +
    m.categories.map((c) => {
      const items = m.items.filter((i) => i.cat === c.id);
      return `<h3 class="row">${esc(c.emoji)} ${esc(L(c, 'name'))}${items.length ? '' : ` <button class="btn danger" data-delcat="${esc(c.id)}" data-name="${esc(L(c, 'name'))}">🗑 ${esc(t('a_delete'))}</button>`}</h3>` +
        items.map((i) => `
      <div class="mrow"><span class="nm">${esc(L(i, 'name'))}</span>
        <input type="number" min="0" value="${i.price}" data-price="${esc(i.id)}"> ${esc(t('cur'))}
        <label class="switch"><input type="checkbox" data-avail="${esc(i.id)}" ${i.available !== false ? 'checked' : ''}><span></span></label>
        <button class="btn danger" data-delitem="${esc(i.id)}" data-name="${esc(L(i, 'name'))}" aria-label="${esc(t('a_delete'))}">🗑</button></div>`).join('');
    }).join('');
}
// formulaires d'ajout + suppression (délégation sur l'onglet Menu)
$('#tab-menu').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target, msg = f.querySelector('[data-msg]'), data = Object.fromEntries(new FormData(f));
  if (!data.name?.trim() || (f.id === 'addItem' && data.price === '')) { msg.textContent = t('a_formErr'); return; }
  const path = f.id === 'addItem' ? '/api/admin/menu/items' : '/api/admin/menu/categories';
  if (f.id === 'addItem') { data.price = Number(data.price); data.popular = f.popular.checked; }
  const r = await api(path, { method: 'POST', body: JSON.stringify(data) });
  if (r.error) { msg.textContent = t('a_formErr'); return; }
  await loadMenu();
});
$('#tab-menu').addEventListener('click', async (e) => {
  const b = e.target.closest('[data-delitem],[data-delcat]'); if (!b) return;
  if (!confirm(t('a_deleteConfirm', { n: b.dataset.name }))) return;
  const r = b.dataset.delitem
    ? await api('/api/admin/menu/items/' + b.dataset.delitem, { method: 'DELETE' })
    : await api('/api/admin/menu/categories/' + b.dataset.delcat, { method: 'DELETE' });
  if (r.error === 'not empty') alert(t('a_catNotEmpty'));
  await loadMenu();
});
$('#tab-menu').addEventListener('change', async (e) => {
  const id = e.target.dataset.avail || e.target.dataset.price; if (!id) return;
  const body = e.target.dataset.avail ? { available: e.target.checked } : { price: Number(e.target.value) };
  await api('/api/admin/menu/' + id, { method: 'PATCH', body: JSON.stringify(body) });
});

// ---------- changement de langue ----------
window.addEventListener('langchange', () => {
  updateAlarm(); render();
  if (!$('#app').classList.contains('hidden')) {
    $('#openLbl').textContent = openLabel();
    $('#live').textContent = $('#live').classList.contains('closed') ? t('a_offline') : t('a_live');
    loadStats();
    if (!$('#tab-menu').classList.contains('hidden')) loadMenu();
  }
});
document.title = t('a_title');
