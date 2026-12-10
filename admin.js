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
let PIN = localStorage.getItem('snakly-pin') || sessionStorage.getItem('snakly-pin') || '';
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
    localStorage.setItem('snakly-pin', PIN);
    unlockAudio(); start();
  } catch {
    clearTimeout(slow);
    err.textContent = t('a_noNet');
  } finally { btn.disabled = false; }
});
function logout() {
  sessionStorage.removeItem('snakly-pin'); localStorage.removeItem('snakly-pin'); clearInterval(pollTimer);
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
    if (r.now) { lastSync = r.now - 2000; clockSkew = r.now - Date.now(); }   // petit chevauchement : on ne rate rien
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
      if (!PUSH.on && window.Notification?.permission === 'granted') try { new Notification(t('a_newNotif', { n: o.number }), { body: `${o.name} — ${da(o.total)}`, icon: '/icons/snaxly-icon-v2-192.png' }); } catch {}
    booted = true; setLive(true);
  } catch (e) { if (e.message !== 'PIN') setLive(false); }
}
async function start() {
  $('#login').classList.add('hidden'); $('#app').classList.remove('hidden');
  MENU = await api('/api/admin/menu').catch(() => null);
  orders = new Map(); fresh = new Set(); lastSync = 0; booted = false;
  await loadDrivers(); await poll(); loadSettings(); checkPush();
  setInterval(loadDrivers, 15000);
  clearInterval(pollTimer); pollTimer = setInterval(poll, 3000);
}
if (PIN) fetch(API + '/api/admin/login', { headers: { 'x-admin-pin': PIN } }).then((r) => r.ok ? start() : logout());

// ---------- notifications push : le téléphone sonne à chaque commande, même appli fermée ----------
// iPhone : seulement si l'appli est ajoutée à l'écran d'accueil (iOS 16.4+). Android : Chrome, installée ou non.
const PUSH = { on: false, count: 0, error: null, reg: null };
const b64ToBytes = (s) => { const b = atob((s + '='.repeat((4 - s.length % 4) % 4)).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(b, (c) => c.charCodeAt(0)); };
const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const UA = navigator.userAgent;
const isIOS = /iPhone|iPad|iPod/.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1);
const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const swReg = () => PUSH.reg ||= navigator.serviceWorker.register('/sw-admin.js', { scope: '/admin' });
let installPrompt = null;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installPrompt = e; renderPush(); });
function renderPush() {
  const ok = PUSH.on && window.Notification?.permission === 'granted';
  const show = (id, on) => $(id).classList.toggle('hidden', !on);
  $('#pushCard').style.borderColor = ok ? 'var(--ok, #2ecc71)' : 'var(--brand)';
  show('#pushTest', ok); show('#pushOff', ok);
  let title = t('p_offTitle'), help = t('p_help'), canEnable = false;
  if (ok) { title = t('p_on'); help = PUSH.error ? t('p_lastErr') + PUSH.error : t('p_onHelp', { n: PUSH.count }); }
  else if (!pushSupported()) help = isIOS && !standalone ? t('p_ios') : t('p_unsupported');
  else if (Notification.permission === 'denied') help = t('p_denied');
  else canEnable = true;
  if (!ok && !standalone && !isIOS && pushSupported()) help += ' ' + t('p_install');
  $('#pushTitle').textContent = title; $('#pushHelp').textContent = help;
  show('#pushBtn', canEnable);
  // bouton rouge dans la barre tant que ce téléphone ne reçoit pas les commandes
  show('#pushBar', !ok);
  $('#pushBar').textContent = installPrompt ? t('p_installBtn') : t('p_enableShort');
}
async function checkPush() {
  if (!pushSupported()) { PUSH.on = false; return renderPush(); }
  try {
    const reg = await swReg();
    const sub = await reg.pushManager.getSubscription();
    const r = await api('/api/admin/push' + (sub ? '?endpoint=' + encodeURIComponent(sub.endpoint) : ''));
    PUSH.vapid = r.vapid; PUSH.count = r.count; PUSH.error = r.error; PUSH.on = !!sub && r.subscribed;
    // permission déjà donnée mais abonnement perdu/changé → on le renvoie en silence
    if (!PUSH.on && Notification.permission === 'granted') await enablePush(false);
  } catch {}
  renderPush();
}
// requestPermission() doit partir directement du clic (sinon iPhone refuse)
async function enablePush(fromClick = true) {
  try {
    const perm = fromClick ? await Notification.requestPermission() : Notification.permission;
    if (perm !== 'granted') { renderPush(); if (perm === 'default') $('#pushHelp').textContent = t('p_noPrompt'); return false; }
    const reg = await swReg(); await navigator.serviceWorker.ready;
    if (!PUSH.vapid) PUSH.vapid = (await api('/api/admin/push')).vapid;
    let sub = await reg.pushManager.getSubscription();
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(PUSH.vapid) });
    const label = (isIOS ? 'iPhone' : /Android/.test(UA) ? 'Android' : 'PC') + (standalone ? ' (app)' : '');
    const r = await api('/api/admin/push', { method: 'POST', body: JSON.stringify({ sub: sub.toJSON(), label }) });
    if (!r.ok) throw new Error(r.error || 'server');
    PUSH.on = true; PUSH.count = r.count; PUSH.error = null; renderPush(); return true;
  } catch (e) { renderPush(); $('#pushHelp').textContent = t('p_fail') + e.message; return false; }
}
$('#pushBtn').onclick = () => enablePush(true);
$('#pushBar').onclick = async () => {
  if (installPrompt) { installPrompt.prompt(); await installPrompt.userChoice.catch(() => {}); installPrompt = null; return renderPush(); }
  if (pushSupported() && Notification.permission !== 'denied') { if (await enablePush(true)) return; }
  document.querySelector('[data-tab="settings"]').click(); $('#pushCard').scrollIntoView({ behavior: 'smooth' });
};
$('#pushTest').onclick = async () => {
  $('#pushTest').disabled = true;
  try {
    const r = await api('/api/admin/push/test', { method: 'POST' });
    const bad = (r.results || []).filter((x) => x !== 'ok');
    alert(r.results?.length && !bad.length ? t('p_sent') : t('p_fail') + (bad.join(', ') || 'no device'));
  } finally { $('#pushTest').disabled = false; checkPush(); }
};
$('#pushOff').onclick = async () => {
  try {
    const sub = await (await swReg()).pushManager.getSubscription();
    if (sub) { await api('/api/admin/push', { method: 'DELETE', body: JSON.stringify({ endpoint: sub.endpoint }) }); await sub.unsubscribe(); }
  } catch {}
  PUSH.on = false; checkPush();
};
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && !$('#app').classList.contains('hidden')) checkPush(); });
window.addEventListener('langchange', () => { if ($('#pushCard')) renderPush(); });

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
    <div class="cust">👤 ${esc(o.name)} — <a href="tel:${esc(o.phone)}">${esc(o.phone)}</a>${o.address ? `<br>📍 ${o.zone ? `<b>${esc(L(o.zone, 'name'))}</b> — ` : ''}${esc(o.address)}` : ''}</div>
    ${deliveryLine(o)}
    <div class="actions">
      ${nextActions(o).map(([s, label, cls]) => `<button class="btn ${cls}" data-num="${o.number}" data-status="${s}">${label}</button>`).join('')}
      <a class="btn wa" target="_blank" rel="noopener" href="https://wa.me/${esc(intl(o.phone))}?text=${waMsg}">${esc(t('a_whatsapp'))}</a>
      <button class="btn" data-print="${o.number}">🖨️</button>
    </div></article>`;
}
// ---------- livreurs ----------
let DRIVERS = [];
async function loadDrivers() { DRIVERS = await api('/api/admin/drivers').catch(() => DRIVERS); }
function deliveryLine(o) {
  if (o.type !== 'delivery' || ['done', 'cancelled'].includes(o.status)) return '';
  const d = o.delivery;
  let txt = '', cls = '', retry = false;
  if (!d) return '';
  if (d.state === 'assigned') txt = t('d_assigned', { n: d.driverName });
  else if (d.state === 'nobody') { txt = t('d_nobody'); cls = 'bad'; retry = true; }
  else if (d.offer && d.offer.until > serverNow()) txt = t('d_ringing', { n: d.offer.name, s: Math.max(0, Math.ceil((d.offer.until - serverNow()) / 1000)) });
  else if (d.noDriver) { txt = t('d_noDriver'); cls = 'bad'; }
  else txt = t('d_searching');
  const opts = DRIVERS.filter((x) => x.enabled).map((x) => `<option value="${esc(x.id)}">${x.online ? '🟢' : '⚪'} ${esc(x.name)}</option>`).join('');
  return `<div class="dline ${cls}">${esc(txt)}
    <div class="row" style="gap:6px;margin-top:6px">${retry ? `<button class="btn" data-retry="${o.number}">${esc(t('d_retry'))}</button>` : ''}
    ${opts ? `<select class="sel" data-assign="${o.number}" style="flex:1;padding:8px"><option value="">${esc(t('d_give'))}… </option>${opts}</select>` : ''}</div></div>`;
}
let clockSkew = 0;  // écart horloge serveur / tablette
const serverNow = () => Date.now() + clockSkew;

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
  $('#c-done').innerHTML = by.done.map((o) => `<div class="mrow"><b>#${o.number}</b><span class="nm">${esc(o.name)} · ${o.status === 'cancelled' ? esc(t('a_cancelled')) : '✔'}${o.review ? ' ' + starsHtml(o.review.stars) : ''}${o.receivedAt ? ' 👍' : ''}</span><span class="price">${da(o.total)}</span></div>`).join('') || '<p class="empty">—</p>';
}
setInterval(render, 60000); // rafraîchir les "قبل x د"
setInterval(() => { if ([...orders.values()].some((o) => o.delivery?.offer)) render(); }, 1000);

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
  const rt = e.target.closest('[data-retry]');
  if (rt) { rt.disabled = true; const o = await api(`/api/admin/orders/${rt.dataset.retry}/driver`, { method: 'POST', body: '{}' }); orders.set(o.number, o); render(); }
});
$('#tab-orders').addEventListener('change', async (e) => {
  const s = e.target.closest('[data-assign]'); if (!s || !s.value) return;
  const o = await api(`/api/admin/orders/${s.dataset.assign}/driver`, { method: 'POST', body: JSON.stringify({ driverId: s.value }) });
  if (o.number) orders.set(o.number, o);
  render();
});

const starsHtml = (n) => `<span class="rstars">${[1, 2, 3, 4, 5].map((i) => i <= n ? '★' : '<span class="off">★</span>').join('')}</span>`;
async function renderReviews() {
  const r = await api('/api/admin/reviews');
  const max = Math.max(1, ...r.dist);
  $('#tab-reviews').innerHTML = `<div class="card" style="display:flex;gap:18px;align-items:center;flex-wrap:wrap">
      <div style="text-align:center;min-width:110px"><div style="font-size:2.4rem;font-weight:900">${r.count ? r.avg.toFixed(1) : '—'}</div>
        ${starsHtml(Math.round(r.avg))}<div class="muted">${esc(t('r_count', { n: r.count }))}</div></div>
      <div style="flex:1;min-width:180px;display:grid;gap:4px">${[5, 4, 3, 2, 1].map((n) => `<div class="rbar"><span>${n}★</span><i><b style="width:${(r.dist[n - 1] / max) * 100}%"></b></i><span>${r.dist[n - 1]}</span></div>`).join('')}</div>
    </div>` +
    (r.reviews.map((v) => `<div class="card">
      <div class="row"><span>${starsHtml(v.stars)} <b>#${v.number}</b> · ${esc(v.name)}</span><span class="muted">${new Date(v.at).toLocaleDateString('fr-DZ')}</span></div>
      ${v.comment ? `<p style="margin:8px 0;font-size:1.05rem">« ${esc(v.comment)} »</p>` : ''}
      <div class="muted" style="font-size:.85rem">${v.items.map((l) => `${l.qty}× ${esc(LANG === 'fr' ? l.name_fr || l.name : l.name)}`).join(' · ')}
        ${v.zone ? ' · 📍 ' + esc(v.zone) : ''}${v.driver ? ' · 🛵 ' + esc(v.driver) : ''}</div></div>`).join('') || `<p class="empty">${esc(t('r_none'))}</p>`);
}
async function renderDrivers() {
  await loadDrivers();
  const url = location.origin + '/livreur';
  $('#tab-drivers').innerHTML = `<p class="muted">${esc(t('d_help', { url }))}</p>
    <div class="card" style="display:flex;gap:14px;align-items:center;flex-wrap:wrap">
      <img src="/icons/qr-livreur.png" alt="QR" style="width:150px;height:150px;border-radius:12px;background:#fff">
      <div style="flex:1;min-width:200px"><b>${esc(t('d_qrTitle'))}</b><p class="muted" style="margin:6px 0">${esc(t('d_qrHelp'))}</p>
        <a class="btn" href="/livreur" target="_blank" rel="noopener" dir="ltr">🛵 ${esc(url)}</a></div>
    </div>
    <details class="card"><summary><b>${esc(t('d_add'))}</b></summary>
      <form id="addDriver">
        <label class="field"><span>${esc(t('d_name'))}</span><input name="name" maxlength="40" required></label>
        <label class="field"><span>${esc(t('d_phone'))}</span><input name="phone" inputmode="tel" dir="ltr" required></label>
        <label class="field"><span>${esc(t('d_pin'))}</span><input name="pin" inputmode="numeric" dir="ltr" required></label>
        <button class="btn primary block">${esc(t('a_add'))}</button><p class="err" data-msg></p>
      </form></details>` +
    (DRIVERS.map((d) => `<div class="card drv">
      <div class="row"><b>${d.online ? '🟢' : '⚪'} ${esc(d.name)}</b><a href="tel:${esc(d.phone)}" dir="ltr">${esc(d.phone)}</a></div>
      <div class="muted">${esc(d.online ? t('d_online') : t('d_offline'))}${d.push ? '' : ' · <b style="color:var(--danger)">' + esc(t('d_noPush')) + '</b>'} · ${esc(t('d_active'))}: ${d.active}</div>
      ${d.pushError ? `<div class="err" style="font-size:.85rem">⚠️ ${esc(d.pushError)}</div>` : ''}
      <div class="row" style="margin:8px 0"><span>${esc(t('d_today'))}: <b>${d.today.count}</b></span><span>${esc(t('d_fees'))}: <b class="price">${da(d.today.fees)}</b></span><span>${esc(t('d_toShop'))}: <b class="price">${da(d.today.toShop)}</b></span></div>
      <div class="row" style="gap:6px;flex-wrap:wrap;justify-content:flex-start">
        <label class="row" style="gap:6px"><span class="switch"><input type="checkbox" data-den="${esc(d.id)}" ${d.enabled ? 'checked' : ''}><span></span></span>${esc(t('d_enabled'))}</label>
        ${d.online ? `<button class="btn" data-doff="${esc(d.id)}">${esc(t('d_forceOff'))}</button>` : ''}
        <button class="btn" data-dpin="${esc(d.id)}">${esc(t('d_setPin'))}</button>
        ${d.push ? `<button class="btn" data-dtest="${esc(d.id)}">🔔 ${esc(t('d_test'))}</button>` : ''}
        <button class="btn danger" data-ddel="${esc(d.id)}" data-name="${esc(d.name)}">🗑</button>
      </div></div>`).join('') || `<p class="empty">${esc(t('d_none'))}</p>`);
}
$('#tab-drivers').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target, data = Object.fromEntries(new FormData(f));
  data.pin = normalizePin(data.pin); data.phone = normalizePin(data.phone);
  const r = await api('/api/admin/drivers', { method: 'POST', body: JSON.stringify(data) });
  if (r.error) { f.querySelector('[data-msg]').textContent = t('d_err'); return; }
  renderDrivers();
});
$('#tab-drivers').addEventListener('click', async (e) => {
  const tb = e.target.closest('[data-dtest]');
  if (tb) { const r = await api(`/api/admin/drivers/${tb.dataset.dtest}/test`, { method: 'POST' }); alert(r.result === 'ok' ? '✅ ' + t('d_testOk') : '❌ ' + r.result); renderDrivers(); return; }
  const b = e.target.closest('[data-doff],[data-dpin],[data-ddel]'); if (!b) return;
  const id = b.dataset.doff || b.dataset.dpin || b.dataset.ddel;
  if (b.dataset.ddel) {
    if (!confirm(t('d_delConfirm', { n: b.dataset.name }))) return;
    await api('/api/admin/drivers/' + id, { method: 'DELETE' });
  } else if (b.dataset.dpin) {
    const pin = normalizePin(prompt(t('d_newPin')) || ''); if (!pin) return;
    const r = await api('/api/admin/drivers/' + id, { method: 'PATCH', body: JSON.stringify({ pin }) });
    if (r.error) { alert(t('d_err')); return; }
    alert(t('a_saved'));
  } else await api('/api/admin/drivers/' + id, { method: 'PATCH', body: JSON.stringify({ online: false }) });
  renderDrivers();
});
$('#tab-drivers').addEventListener('change', async (e) => {
  const id = e.target.dataset.den; if (!id) return;
  await api('/api/admin/drivers/' + id, { method: 'PATCH', body: JSON.stringify({ enabled: e.target.checked }) });
  renderDrivers();
});

function printTicket(o) {
  $('#printArea').innerHTML = `<h1>SNAXLY #${o.number}</h1>
    <div>${esc(t(o.type === 'delivery' ? 'a_deliveryPlain' : 'a_pickupPlain'))} — ${new Date(o.createdAt).toLocaleString('fr-DZ')}</div><hr>
    ${o.items.map((l) => `<div><b>${l.qty}×</b> ${esc(lineName(l))}${lineOpts(l).length ? ' (' + esc(lineOpts(l).join(t('sep'))) + ')' : ''}${l.note ? ' — ' + esc(l.note) : ''}</div>`).join('')}
    <hr>${o.note ? `<div>${esc(t('a_noteLbl'))} ${esc(o.note)}</div>` : ''}
    <div><b>${esc(t('total'))}: ${da(o.total)}</b></div><div>${esc(o.name)} — ${esc(o.phone)}</div>${o.address ? `<div>${o.zone ? esc(L(o.zone, 'name')) + ' — ' : ''}${esc(o.address)}</div>` : ''}`;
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
  renderZones(SETTINGS.zones || []);
}
function renderZones(zones) {
  $('#zonesBox').innerHTML = `<h3 style="margin-top:0">${esc(t('z_title'))}</h3><p class="muted">${esc(t('z_help'))}</p>
    ${zones.map((z) => `<div class="zrow"><span class="nm">${esc(z.name)}${z.name_fr ? ` <small class="muted" dir="ltr">${esc(z.name_fr)}</small>` : ''}</span>
      <input type="number" min="0" value="${z.fee}" data-zfee="${esc(z.id)}"> ${esc(t('cur'))}
      <label class="switch"><input type="checkbox" data-zon="${esc(z.id)}" ${z.on !== false ? 'checked' : ''}><span></span></label>
      <button class="btn danger" data-zdel="${esc(z.id)}" data-name="${esc(z.name)}">🗑</button></div>`).join('') || `<p class="empty">${esc(t('z_none'))}</p>`}
    <form id="addZone" class="row" style="gap:8px;flex-wrap:wrap;margin-top:12px;align-items:flex-end">
      <label class="field" style="flex:2;min-width:140px;margin:0"><span>${esc(t('z_name'))}</span><input name="name" maxlength="50" required placeholder="UV 17"></label>
      <label class="field" style="flex:2;min-width:140px;margin:0"><span>${esc(t('z_nameFr'))}</span><input name="name_fr" maxlength="50" dir="ltr"></label>
      <label class="field" style="flex:1;min-width:90px;margin:0"><span>${esc(t('z_fee'))}</span><input name="fee" type="number" min="0" required></label>
      <button class="btn primary">${esc(t('a_add'))}</button>
    </form><p class="err" id="zoneMsg"></p>`;
}
$('#zonesBox').addEventListener('submit', async (e) => {
  e.preventDefault();
  const d = Object.fromEntries(new FormData(e.target)); d.fee = Number(d.fee);
  const r = await api('/api/admin/zones', { method: 'POST', body: JSON.stringify(d) });
  if (r.error) { $('#zoneMsg').textContent = t('a_formErr'); return; }
  SETTINGS.zones = r; renderZones(r);
});
$('#zonesBox').addEventListener('change', async (e) => {
  const id = e.target.dataset.zfee || e.target.dataset.zon; if (!id) return;
  const body = e.target.dataset.zon ? { on: e.target.checked } : { fee: Number(e.target.value) };
  SETTINGS.zones = await api('/api/admin/zones/' + id, { method: 'PATCH', body: JSON.stringify(body) });
});
$('#zonesBox').addEventListener('click', async (e) => {
  const b = e.target.closest('[data-zdel]'); if (!b) return;
  if (!confirm(t('a_deleteConfirm', { n: b.dataset.name }))) return;
  SETTINGS.zones = await api('/api/admin/zones/' + b.dataset.zdel, { method: 'DELETE' }); renderZones(SETTINGS.zones);
});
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
  for (const t of ['orders', 'menu', 'drivers', 'reviews', 'settings']) $('#tab-' + t).classList.toggle('hidden', t !== b.dataset.tab);
  if (b.dataset.tab === 'reviews') renderReviews();
  if (b.dataset.tab === 'menu') loadMenu();
  if (b.dataset.tab === 'drivers') renderDrivers();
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
    if (!$('#tab-drivers').classList.contains('hidden')) renderDrivers();
    if (!$('#tab-reviews').classList.contains('hidden')) renderReviews();
  }
});
document.title = t('a_title');
