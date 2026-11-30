// snaXly — application du livreur : en ligne / hors ligne, sonnerie des commandes (45 s pour accepter),
// livraisons en cours, et le compte du jour (sa part + l'argent à rendre au magasin).
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const dz = (n) => Number(n || 0).toLocaleString('fr-DZ') + ' دج';
// claviers arabes : ٠١٢٣ → 0123
const digits = (s) => String(s).replace(/[٠-٩]/g, (d) => d.charCodeAt(0) - 0x0660).replace(/[۰-۹]/g, (d) => d.charCodeAt(0) - 0x06F0).trim();

let AUTH = null;
try { AUTH = JSON.parse(localStorage.getItem('snaxly-driver') || 'null'); } catch {}
let STATE = null, pollTimer = null, offerShown = null;

async function api(path, opts = {}) {
  const r = await fetch(API + path, { ...opts, headers: { 'Content-Type': 'application/json', 'x-driver': AUTH ? AUTH.id + ':' + AUTH.pin : '', ...(opts.headers || {}) } });
  const body = await r.json().catch(() => ({}));
  if (r.status === 401 && path !== '/api/driver/login') { logout(); throw new Error('auth'); }
  if (!r.ok) throw Object.assign(new Error(body.error || 'error'), { status: r.status });
  return body;
}

// ---------- connexion ----------
$('#loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const phone = digits($('#phone').value), pin = digits($('#dpin').value), err = $('#loginErr');
  err.textContent = '';
  try {
    const r = await fetch(API + '/api/driver/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ phone, pin }) });
    const b = await r.json();
    if (!r.ok) { err.textContent = b.error || 'غلطة'; return; }
    AUTH = { id: b.id, pin, name: b.name };
    try { localStorage.setItem('snaxly-driver', JSON.stringify(AUTH)); } catch {}
    unlockAudio(); start();
  } catch { err.textContent = 'ما كاينش الأنترنت'; }
});
function logout() {
  AUTH = null; try { localStorage.removeItem('snaxly-driver'); } catch {}
  clearInterval(pollTimer); stopRing();
  $('#app').classList.add('hidden'); $('#offer').classList.add('hidden'); $('#login').classList.remove('hidden');
}
$('#logoutBtn').onclick = async () => {
  if (!confirm('تخرج؟ ما توصلكش الطلبيات.')) return;
  await api('/api/driver/me', { method: 'PATCH', body: JSON.stringify({ online: false }) }).catch(() => {});
  logout();
};

// ---------- sonnerie (Web Audio, débloquée au premier toucher) ----------
let actx = null, ringTimer = null;
function unlockAudio() { try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); actx.resume(); } catch {} }
document.addEventListener('click', unlockAudio);
function ringOnce() {
  navigator.vibrate?.([500, 150, 500]);
  if (!actx) return;
  const t = actx.currentTime;
  [0, .2, .4, .8, 1, 1.2].forEach((d, i) => {
    const o = actx.createOscillator(), g = actx.createGain();
    o.type = 'square'; o.frequency.value = i % 3 === 2 ? 1400 : 950;
    g.gain.setValueAtTime(.0001, t + d); g.gain.exponentialRampToValueAtTime(.35, t + d + .02); g.gain.exponentialRampToValueAtTime(.0001, t + d + .17);
    o.connect(g).connect(actx.destination); o.start(t + d); o.stop(t + d + .18);
  });
}
function startRing() { if (!ringTimer) { ringOnce(); ringTimer = setInterval(ringOnce, 2200); } }
function stopRing() { clearInterval(ringTimer); ringTimer = null; navigator.vibrate?.(0); }

// ---------- écran allumé pendant le service ----------
let wakeLock = null;
async function keepAwake(on) {
  try {
    if (on && !wakeLock && document.visibilityState === 'visible' && navigator.wakeLock) {
      wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener('release', () => (wakeLock = null));
    }
    if (!on && wakeLock) { await wakeLock.release(); wakeLock = null; }
  } catch {}
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && STATE) { poll(); keepAwake(STATE.driver.online); } });

// ---------- notifications push (sonne même application fermée) ----------
const b64ToBytes = (s) => { const b = atob((s + '='.repeat((4 - s.length % 4) % 4)).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(b, (c) => c.charCodeAt(0)); };
const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const UA = navigator.userAgent;
const isIOS = /iPhone|iPad|iPod/.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1);
const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
function renderPushCard() {
  const card = $('#pushCard');
  if (!STATE) return;
  const ok = STATE.driver.push && 'Notification' in window && Notification.permission === 'granted';
  card.classList.toggle('ok', !!ok);
  $('#testBtn').classList.toggle('hidden', !ok);
  if (ok) {
    $('#pushTitle').textContent = '🔔 الرنّة مفعّلة';
    $('#pushHelp').textContent = STATE.driver.pushError ? '⚠️ آخر رنّة ما وصلتش: ' + STATE.driver.pushError : 'توصلك الطلبيات حتى والتطبيق مسكّر.';
    $('#pushBtn').classList.add('hidden'); return;
  }
  $('#pushTitle').textContent = '⚠️ الرنّة مش مفعّلة';
  if (!pushSupported()) {
    $('#pushHelp').textContent = isIOS && !standalone
      ? 'في iPhone: اضغط على زر المشاركة ⬆️ ثم «Sur l’écran d’accueil»، وحلّ التطبيق من الأيقونة الجديدة، ثم فعّل الرنّة.'
      : 'التيليفون هذا ما يقبلش الرنّة والتطبيق مسكّر: خلّي التطبيق محلول والشاشة مشعولة. (حسن: Chrome في Android)';
    $('#pushBtn').classList.add('hidden'); return;
  }
  if (Notification.permission === 'denied') {
    $('#pushHelp').textContent = 'الإشعارات ممنوعة لهذا الموقع. اضغط على 🔒 فوق جنب الرابط ← Notifications ← Autoriser، ومن بعد عاود حلّ الصفحة.';
    $('#pushBtn').classList.add('hidden'); return;
  }
  $('#pushHelp').textContent = 'بلا الرنّة ما توصلكش الطلبيات كي يكون التيليفون مسكّر. اضغط وقول «Autoriser».';
  $('#pushBtn').classList.remove('hidden');
}
// Abonnement push. requestPermission() doit être appelé tout de suite dans le clic (sinon iPhone refuse).
async function enablePush(fromClick = true) {
  try {
    const perm = fromClick ? await Notification.requestPermission() : Notification.permission;
    if (perm !== 'granted') {
      renderPushCard();
      // Chrome Android affiche parfois juste une petite icône 🔔 barrée au lieu de la question
      if (perm === 'default') $('#pushHelp').innerHTML = 'ما خرجلكش السؤال؟ اضغط على <b>🔒</b> (ولا 🔔 المشطّبة) جنب الرابط الفوق ← <b>Autorisations</b> ← <b>Notifications</b> ← <b>Autoriser</b>، ومن بعد عاود اضغط «فعّل الرنّة».';
      return false;
    }
    const reg = await navigator.serviceWorker.register('/sw.js');
    await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(STATE.vapid) });
    STATE = await api('/api/driver/me', { method: 'PATCH', body: JSON.stringify({ push: sub.toJSON() }) });
    render(); return true;
  } catch (e) { $('#pushHelp').textContent = '❌ ما نجحتش: ' + e.message; return false; }
}
// à chaque ouverture : si la permission est déjà donnée, on renvoie l'abonnement au serveur (il peut changer)
let pushSynced = false;
async function syncPush() {
  if (pushSynced || !STATE || !pushSupported() || Notification.permission !== 'granted') return;
  pushSynced = true; await enablePush(false);
}
$('#testBtn').onclick = async () => {
  $('#testBtn').disabled = true;
  try {
    const r = await api('/api/driver/test-push', { method: 'POST' });
    alert(r.result === 'ok' ? '✅ تبعثت. لازم يرنّ التيليفون دروك (حتى إذا سكّرت التطبيق).' : '❌ ما وصلتش: ' + r.result);
  } finally { $('#testBtn').disabled = false; poll(); }
};
$('#pushBtn').onclick = enablePush;

// ---------- en ligne ----------
$('#onlineToggle').onchange = async (e) => {
  unlockAudio();
  const on = e.target.checked;
  // pas de « en ligne » sans sonnerie (si le téléphone la permet)
  if (on && pushSupported() && !(STATE.driver.push && Notification.permission === 'granted')) {
    if (!(await enablePush(true))) { e.target.checked = false; alert('⚠️ لازم تفعّل الرنّة باش تولّي متصل. اضغط «Autoriser» كي يسقسيك.'); return; }
  }
  try {
    STATE = await api('/api/driver/me', { method: 'PATCH', body: JSON.stringify({ online: on, noPush: !pushSupported() }) });
    keepAwake(on); render();
  } catch (err) { e.target.checked = !on; alert(err.message); }
};

// ---------- rafraîchissement ----------
async function poll() {
  try { STATE = await api('/api/driver/me'); $('#netMsg').textContent = ''; render(); syncPush(); }
  catch (e) { if (e.message !== 'auth') $('#netMsg').textContent = '⚠️ ما كاينش الأنترنت…'; }
}
function start() {
  $('#login').classList.add('hidden'); $('#app').classList.remove('hidden');
  $('#hello').textContent = '👋 ' + (AUTH.name || '');
  poll(); clearInterval(pollTimer); pollTimer = setInterval(poll, 4000);
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
}

// ---------- rendu ----------
const mapLink = (a, z) => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent((z ? z + ', ' : '') + a + ', Constantine');
const itemsList = (o) => `<ul>${o.items.map((l) => `<li>${l.qty}× ${esc(l.name)}${l.options?.length ? ' (' + esc(l.options.join('، ')) + ')' : ''}</li>`).join('')}</ul>`;
function render() {
  const s = STATE; if (!s) return;
  const on = s.driver.online;
  $('#onlineToggle').checked = on;
  $('#onlineCard').classList.toggle('on', on);
  $('#onlineLbl').textContent = on ? '🟢 متصل' : '⚪ مش متصل';
  $('#onlineHelp').textContent = on ? 'الطلبيات توصلك. طفّي كي تكمّل الخدمة.' : 'شعّل باش توصلك الطلبيات';
  $('#tCount').textContent = s.today.count; $('#tFees').textContent = dz(s.today.fees); $('#tShop').textContent = dz(s.today.toShop);
  renderPushCard();

  $('#active').innerHTML = s.active.map((o) => `
    <div class="card del">
      <h3>#${o.number} <span class="pill">${o.status === 'out' ? '🛵 في الطريق' : '👨‍🍳 تتحضّر في المحل'}</span></h3>
      <div>👤 ${esc(o.name)} — <a href="tel:${esc(o.phone)}" dir="ltr">📞 ${esc(o.phone)}</a></div>
      <div class="addr">📍 ${o.zone ? `<span class="pill">${esc(o.zone)}</span> ` : ''}${esc(o.address)}</div>
      <a class="btn block" target="_blank" rel="noopener" href="${mapLink(o.address, o.zone)}">🗺️ افتح في الخريطة</a>
      ${itemsList(o)}${o.note ? `<div>📝 ${esc(o.note)}</div>` : ''}
      <div class="collect"><span>💵 تخلّص من الزبون</span><span>${dz(o.total)}</span></div>
      <div class="acts">
        ${o.status !== 'out' ? `<button class="btn primary" data-act="pickup" data-n="${o.number}" style="grid-column:1/-1">📦 استلمتها من المحل</button>`
          : `<button class="btn okb" data-act="delivered" data-n="${o.number}" style="grid-column:1/-1">✅ وصّلتها وخلّصني</button>`}
      </div>
    </div>`).join('') || '<p class="empty">ما عندك حتى طلبية دروك</p>';

  // sonnerie plein écran
  const of = s.offer;
  if (of) {
    if (offerShown !== of.number) {
      offerShown = of.number;
      $('#offerBody').innerHTML = `<div class="addr">📍 ${of.zone ? esc(of.zone) + ' — ' : ''}${esc(of.address)}</div>
        <div class="collect"><span>💵 تخلّص من الزبون</span><span>${dz(of.total)}</span></div>
        <div class="collect" style="border-color:var(--ok);background:rgba(62,207,122,.1)"><span>🛵 حقّك</span><span>${dz(of.fee)}</span></div>
        <div class="muted">${of.items.reduce((n, l) => n + l.qty, 0)} منتجات · طلبية #${of.number}</div>`;
      $('#offer').classList.remove('hidden'); startRing();
    }
    offerDeadline = Date.now() + (of.until - s.now);   // horloge du téléphone ≠ serveur : on se cale sur l'écart
  } else hideOffer();
}
let offerDeadline = 0;
function hideOffer() { if (offerShown !== null) { offerShown = null; $('#offer').classList.add('hidden'); stopRing(); } }
setInterval(() => {
  if (offerShown === null) return;
  const left = Math.max(0, Math.ceil((offerDeadline - Date.now()) / 1000));
  $('#ringSec').textContent = left;
  $('#ringArc').setAttribute('stroke-dashoffset', String(364.4 * (1 - left / 45)));
  if (left <= 0) { hideOffer(); poll(); }
}, 250);

async function offerAction(act) {
  const n = offerShown; if (n === null) return;
  stopRing();
  $('#acceptBtn').disabled = $('#declineBtn').disabled = true;
  try { STATE = await api(`/api/driver/orders/${n}/${act}`, { method: 'POST' }); hideOffer(); render(); }
  catch (e) { alert(e.message); hideOffer(); poll(); }
  finally { $('#acceptBtn').disabled = $('#declineBtn').disabled = false; }
}
$('#acceptBtn').onclick = () => offerAction('accept');
$('#declineBtn').onclick = () => offerAction('decline');

$('#active').addEventListener('click', async (e) => {
  const b = e.target.closest('[data-act]'); if (!b) return;
  if (b.dataset.act === 'delivered' && !confirm('وصّلت الطلبية #' + b.dataset.n + ' وخلّصك الزبون؟')) return;
  b.disabled = true;
  try { STATE = await api(`/api/driver/orders/${b.dataset.n}/${b.dataset.act}`, { method: 'POST' }); render(); }
  catch (err) { alert(err.message); poll(); }
});

// ---------- installation de l'application ----------
const isAndroid = /Android/.test(UA);
const iosVersion = (() => { const m = UA.match(/OS (\d+)_(\d+)/); return m ? +m[1] + +m[2] / 100 : 99; })();
// navigateurs intégrés (WhatsApp, Instagram, Facebook, TikTok…) ou autres que Safari : impossible d'ajouter à l'écran d'accueil
const notSafari = isIOS && (/CriOS|FxiOS|EdgiOS|OPiOS|GSA|FBAN|FBAV|Instagram|Line|WhatsApp|TikTok|Snapchat|musical_ly/.test(UA) || !/Safari/.test(UA));
let deferredInstall = null;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferredInstall = e; $('#installBtn').classList.remove('hidden'); });
window.addEventListener('appinstalled', () => { $('#instAndroidHelp').textContent = '✅ تنزّل! حلّو من الأيقونة snaXly 🛵 في الشاشة تاعك.'; });
const skipped = () => { try { return localStorage.getItem('snaxly-skip-install') === '1'; } catch { return false; } };
function showInstall() {
  $('#install').classList.remove('hidden'); $('#login').classList.add('hidden'); $('#app').classList.add('hidden');
  if (isIOS) {
    $('#instNotSafari').classList.toggle('hidden', !notSafari);
    $('#instOld').classList.toggle('hidden', iosVersion >= 16.4);
    $('#instSteps').classList.toggle('hidden', notSafari);
    $('#instArrow').classList.toggle('hidden', notSafari);
  } else {
    $('#instWhy').textContent = 'نزّل التطبيق باش يتحلّ بسرعة وترنّ عندك الطلبيات حتى والتيليفون مسكّر.';
    $('#instSteps').classList.add('hidden'); $('#instArrow').classList.add('hidden');
    $('#instAndroid').classList.remove('hidden');
    $('#installBtn').classList.toggle('hidden', !deferredInstall);
    $('#skipWarn').textContent = 'في Android الرنّة تخدم حتى بلا تطبيق، بصح التطبيق أحسن.';
  }
}
$('#installBtn').onclick = async () => { if (!deferredInstall) return; deferredInstall.prompt(); await deferredInstall.userChoice; deferredInstall = null; $('#installBtn').classList.add('hidden'); };
$('#copyLink').onclick = async () => {
  const url = location.origin + '/livreur';
  try { await navigator.clipboard.writeText(url); $('#copyLink').textContent = '✅ تنسخ: ' + url; }
  catch { prompt('انسخ الرابط:', url); }
};
$('#skipInstall').onclick = () => {
  if (isIOS && !confirm('بلا تطبيق، الطلبيات ما ترنّش عندك كي يكون التيليفون مسكّر ولا الشاشة طافية. تكمّل؟')) return;
  try { localStorage.setItem('snaxly-skip-install', '1'); sessionStorage.setItem('snaxly-skip-now', '1'); } catch {}
  $('#install').classList.add('hidden'); AUTH ? start() : $('#login').classList.remove('hidden');
};

// Au démarrage : hors application installée → écran d'installation (iPhone : toujours ; Android : une fois)
if (!standalone && (isIOS ? true : (isAndroid && !skipped())) && !(isIOS && skipped() && sessionStorage.getItem('snaxly-skip-now'))) showInstall();
else if (AUTH) start();
else $('#login').classList.remove('hidden');
