import { createStore, newId } from './store.js';
import { computeBalances, settle, toPLN, round2, totalWeight, memberWeight } from './calc.js';
import { COUNTRIES, CURRENCIES, DEFAULT_RATES, DEFAULT_CATEGORIES, allCategories, sym, countryName, countryCurrency, iconKey, iconSvg, iconBg, iconColor, setIconMode } from './data.js';
import { isNative, Updater, nativeLevel, deviceInfo, updateWidget, clearWidget, setWidgetPhoto, consumeWidgetAction, onBackButton, onResume, onPause, exitApp, setBarsTheme, setWidgetLead, removeWidgetTrip, takeWidgetQueue } from './native.js';
import { APP_BUILD } from './version.js';
import { firebaseConfig } from './config.js';
import { artSvg, tripPhoto, findPhoto, creditHtml, fileToCoverData } from './cover.js';
import { sceneHtml, globeLogo, showIntro } from './scene.js';
import { readReceipt } from './ocr.js';

const GITHUB_REPO = 'jarex-pl/wyjazdy';
const APK_URL = `https://github.com/${GITHUB_REPO}/releases/latest/download/Wyjazdy.apk`;
const WEB_URL = 'https://jarex-pl.github.io/wyjazdy/';

// ============================================================ narzędzia
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const NF = new Intl.NumberFormat('pl-PL', { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: true });
const NB = '\u00A0';
const grp = (int) => String(int).replace(/\B(?=(\d{3})+(?!\d))/g, NB);
const fmt = (n) => { const v = round2(n || 0); const [i, d] = Math.abs(v).toFixed(2).split('.'); return (v < 0 ? '-' : '') + grp(i) + ',' + d; };
const fmt0 = (n) => { const v = Math.round(n || 0); return (v < 0 ? '-' : '') + grp(Math.abs(v)); };
const money = (n, cur) => `${fmt(n)}${NB}${sym(cur)}`;
const signed = (n) => (n > 0.009 ? '+' : n < -0.009 ? '−' : '') + fmt(Math.abs(n));
const fmtRate = (r) => (r >= 0.1 ? r.toLocaleString('pl-PL', { minimumFractionDigits: 2, maximumFractionDigits: 4 }) : r.toLocaleString('pl-PL', { maximumSignificantDigits: 4 }));
const todayISO = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
const fmtDay = (iso) => new Date(iso + 'T12:00:00').toLocaleDateString('pl-PL', { day: '2-digit', month: '2-digit' });
const fmtDate = (iso) => (iso || '').split('-').reverse().join('.');
const ls = {
  get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
};
const flagImg = (cc) => `<img class="flag" src="https://flagcdn.com/w80/${esc(cc || 'eu')}.png" alt="">`;
const svg = (d, size = 22, sw = 2) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ico = {
  back: svg('<path d="M15 18l-6-6 6-6"/>', 24, 2.2),
  chev: svg('<path d="M9 6l6 6-6 6"/>', 20, 2.2),
  plus: svg('<path d="M12 5v14M5 12h14"/>', 22, 2.4),
  close: svg('<path d="M6 6l12 12M18 6L6 18"/>', 22, 2.2),
  edit: svg('<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>', 22),
  trash: svg('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>', 22),
  home: svg('<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>', 24),
  chart: svg('<path d="M5 20V10M12 20V4M19 20v-7"/>', 24, 2.4),
  gear: svg('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>', 24),
  cal: svg('<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>', 16),
  users: svg('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5"/><circle cx="17" cy="9" r="2.5"/><path d="M17 14.5c2.4 0 4 1.6 4.5 4.5"/>', 16),
  wallet: svg('<path d="M3 7a2 2 0 0 1 2-2h12v4M3 7v11a2 2 0 0 0 2 2h15V9H5a2 2 0 0 1-2-2z"/><circle cx="16" cy="14.5" r="1.2"/>', 22),
  user: svg('<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4.2-6 8-6s7 2 8 6"/>', 22),
  swap: svg('<path d="M7 7h13l-4-4"/><path d="M17 17H4l4 4"/>', 22),
  pdf: svg('<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M9 14h6M9 17h4"/>', 22),
  share: svg('<path d="M12 15V3M7 8l5-5 5 5"/><path d="M5 13v7h14v-7"/>', 22),
  check: svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>', 24, 2.8),
  sun: svg('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>', 22),
  moon: svg('<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>', 22),
  widget: svg('<rect x="3" y="3" width="8" height="8" rx="2"/><rect x="13" y="3" width="8" height="8" rx="2"/><rect x="3" y="13" width="18" height="8" rx="2"/>', 22),
  info: svg('<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>', 22),
  bksp: svg('<path d="M9 5h11v14H9l-6-7z"/><path d="M12.5 9.5l5 5M17.5 9.5l-5 5"/>', 28, 2),
  pin: svg('<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>', 22),
  photo: svg('<rect x="3" y="5" width="18" height="14" rx="3"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 8"/>', 22),
  brush: svg('<path d="M3 17c3 0 4-2 6-2s3 2 6 2 4-2 6-2M3 11c3 0 4-2 6-2s3 2 6 2 4-2 6-2"/>', 22),
  split: svg('<circle cx="12" cy="12" r="9"/><path d="M12 3v18"/>', 22),
  list: svg('<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>', 22),
  key: svg('<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M17 6l3 3"/>', 22),
  globe: svg('<circle cx="12" cy="12" r="9"/><path d="M3.6 9h16.8M3.6 15h16.8M12 3c2.5 2.5 3.5 5.5 3.5 9s-1 6.5-3.5 9c-2.5-2.5-3.5-5.5-3.5-9s1-6.5 3.5-9z"/>', 23, 1.7),
  pie: svg('<path d="M21 12A9 9 0 1 1 12 3v9z"/><path d="M15 3.5A9 9 0 0 1 20.5 9H15z"/>', 23, 1.7),
  rows: svg('<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>', 23, 1.7),
  swap2: svg('<path d="M4 8h15l-4-4M20 16H5l4 4"/>', 23, 1.7),
  users2: svg('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5"/><circle cx="17" cy="9" r="2.5"/><path d="M17 14.5c2.4 0 4 1.6 4.5 4.5"/>', 23, 1.7),
  cam: svg('<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>', 20),
  dots: '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg>',
  logo: '<img src="icons/icon-192.png" alt="" width="40" height="40" style="border-radius:11px;display:block">'
};

// ============================================================ motyw
function themeSetting() { return ls.get('theme', 'dark'); }
function resolvedTheme() {
  const t = themeSetting();
  if (t === 'light' || t === 'dark') return t;
  return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}
function applyTheme() {
  const t = resolvedTheme();
  document.documentElement.dataset.theme = t;
  const m = document.querySelector('meta[name="theme-color"]');
  if (m) m.setAttribute('content', t === 'dark' ? '#0F1115' : '#EEF3FC');
  setBarsTheme(t === 'dark');
}
applyTheme();
document.documentElement.classList.toggle('noanim', ls.get('anim', true) === false);
function applyIcons() { const m = ls.get('icons', 'flat'); setIconMode(m); document.documentElement.classList.toggle('emoji', m === 'emoji'); }
applyIcons();
matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', () => { if (themeSetting() === 'system') { applyTheme(); scheduleRender(); } });

let toastTimer = null;
function toast(msg, ms = 2600) {
  const el = $('#toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), ms);
}
async function copyText(t, msg) {
  try { await navigator.clipboard.writeText(t); toast(msg || 'Skopiowano'); }
  catch (e) { window.prompt('Skopiuj:', t); }
}
function fail(e) {
  console.error(e);
  const m = String(e && (e.code || e.message) || e);
  toast(m.includes('permission') ? 'Brak uprawnień (wyjazd rozliczony albo nie jesteś organizatorem)' : 'Coś poszło nie tak: ' + m, 4000);
}

// ============================================================ stan
const store = createStore();
const S = {
  uid: null, route: { name: 'home' }, trip: null, expenses: [], meta: { pending: false }, tripMeta: null,
  unsub: [], watching: null, filter: 'all', settleMode: 'split', repTab: 0, newTrip: null, adminKey: null, online: navigator.onLine,
  add: null, picker: null, showAdminKey: false, joinOpen: false
};
const isMasterOn = () => ls.get('masterOn', false) === true;
const isAdmin = () => !!(S.trip && ((S.trip.admins || []).includes(S.uid) || isMasterOn()));
const isRealAdmin = () => !!(S.trip && (S.trip.admins || []).includes(S.uid));
const isOpen = () => !!(S.trip && S.trip.status !== 'closed');
const meId = () => (S.trip ? ls.get('me:' + S.trip.id, null) : null);
const member = (id) => (S.trip?.members || []).find((m) => m.id === id);
const mName = (id) => member(id)?.name || '?'; // zawsze imiona (czytelniej niż „Ty”)
const mNameFull = (id) => member(id)?.name || '?';
const foreign = () => S.trip?.currency || 'EUR';
const HUES = { food: '#F97316', coffee: '#D97706', cart: '#8B5CF6', fuel: '#EF4444', bed: '#3B82F6', ticket: '#EC4899', star: '#CA8A04', plane: '#0EA5E9', bus: '#14B8A6', car: '#6366F1', parking: '#0D9488', other: '#64748B', loan: '#F59E0B', transfer: '#16A34A' };
const hue = (k) => HUES[k] || iconColor(k);
function peopleLabel(t) {
  const ms = t.members || [];
  const pairs = ms.filter((m) => memberWeight(m) === 2).length;
  const singles = ms.filter((m) => memberWeight(m) === 1);
  const big = ms.filter((m) => memberWeight(m) > 2);
  if (!pairs && !big.length) { const n = singles.length; return n + (n === 1 ? ' osoba' : n < 5 ? ' osoby' : ' osób'); }
  const parts = [];
  if (pairs) parts.push(pairs === 1 ? '1 para' : pairs + (pairs < 5 ? ' pary' : ' par'));
  big.forEach((m) => parts.push(m.name + ' (' + memberWeight(m) + ' os.)'));
  if (singles.length) parts.push(singles.length <= 2 ? singles.map((m) => m.name).join(', ') : singles.length + ' os.');
  return parts.join(' + ');
}
const unitLabel = (w) => (w === 2 ? 'Na parę' : w === 1 ? 'Na osobę' : `Na ${w} os.`);
function shareCells(t, total) {
  const top = [...new Set((t.members || []).map(memberWeight))].sort((a, c) => c - a).find((w) => w > 1);
  const ws = top ? [top, 1] : [1]; // np. „Na parę” i zawsze „Na osobę”
  const per = total / (totalWeight(t) || 1);
  return ws.map((w) => `<div><span>${unitLabel(w)}</span><b>${fmt0(per * w)} zł</b></div>`).join('');
}
function memberTag(m) { const w = memberWeight(m); return w === 2 ? '<span class="tag">PARA</span>' : w > 2 ? `<span class="tag">${w} OS.</span>` : ''; }
const paidVerb = (m) => (memberWeight(m) > 1 ? 'zapłacili' : 'zapłacił(a)');

const leadCode = () => ls.get('leadTrip', null);
/** Zdjęcie w widżecie: 'lead' – tylko wiodący (★), 'all' – wszystkie, 'none' – bez zdjęć. */
function wpMode() { const v = ls.get('wphoto', 'lead'); return v === true ? 'all' : v === false ? 'none' : v; }
const wpAllowed = (code) => { const m = wpMode(); return m === 'all' || (m === 'lead' && (!leadCode() || leadCode() === code)); };
function refreshWidgetPhotos() {
  ls.get('history', []).forEach((h) => { try { localStorage.removeItem('wphs:' + h.code); } catch (e) {} });
  Object.keys(PH.res).filter((k) => k.startsWith('hist:')).forEach((k) => histWidgetPhoto(k.split(':')[1], PH.res[k]));
  scheduleWidget();
}
function forgetTrip(code) {
  removeWidgetTrip(code);
  if (leadCode() === code) ls.set('leadTrip', null);
  ls.set('history', ls.get('history', []).filter((x) => x.code !== code));
  ['me:', 'thumb:', 'thumbSig:', 'lastCur:', 'myCover:', 'myThumb:', 'snap:', 'wph:', 'wphs:'].forEach((k) => { try { localStorage.removeItem(k + code); } catch (e) {} });
  if (ls.get('lastTrip', null) === code) { const h = ls.get('history', []); ls.set('lastTrip', h[0] ? h[0].code : null); }
  delete PH.res['hist:' + code];
}
/** Czy można dodawać wydatki: wyjazd otwarty i jeszcze nie rozliczony (albo ktoś świadomie odblokował). */
function settledNow() { return !!(S.trip && isSettled(S.trip, S.expenses)); }
function canAdd() { return isOpen() && (!settledNow() || S.addUnlocked === (S.trip && S.trip.id)); }
/** Wszyscy oddali, co mieli oddać (w zł albo osobno w każdej walucie). */
function isSettled(t, exps) {
  if (!exps.some((e) => (e.type || 'shared') !== 'transfer')) return false;
  if (!settle(computeBalances(t, exps).balance).length) return true;
  const f = t.currency || 'EUR';
  return f !== 'PLN' && !settle(computeBalances(t, exps, { currency: f }).balance).length && !settle(computeBalances(t, exps, { currency: 'PLN' }).balance).length;
}
/** Był już zwrot pieniędzy, ale potem doszły wydatki i trzeba oddać różnicę → „Nierozliczony”. */
function isReopened(t, exps) { return exps.some((e) => e.type === 'transfer') && !isSettled(t, exps); }
function reopenedNow() { return !!(S.trip && isReopened(S.trip, S.expenses)); }
function rememberTrip(t) {
  const h = ls.get('history', []);
  const old = h.find((x) => x.code === t.id) || {};
  const exps = S.watching === t.id ? S.expenses : null;
  const c = t.cover || {};
  const entry = {
    ...old, code: t.id, title: t.title, country: t.country, status: t.status || 'open',
    cover: c.type === 'photo' ? { type: 'photo' } : c, people: totalWeight(t), label: peopleLabel(t),
    admin: isAdmin(), currency: t.currency || 'EUR'
  };
  if (exps) {
    const bb = computeBalances(t, exps);
    entry.total = bb.total;
    const me = ls.get('me:' + t.id, null);
    entry.my = me && bb.balance[me] != null ? round2(bb.balance[me]) : null;
    entry.settled = isSettled(t, exps);
    entry.reopened = isReopened(t, exps);
    const d = exps.map((e) => e.date).filter(Boolean).sort();
    entry.from = d[0] || null; entry.to = d[d.length - 1] || null;
    entry.count = exps.filter((e) => (e.type || 'shared') !== 'transfer').length;
  }
  const rest = h.filter((x) => x.code !== t.id);
  const isFirst = h[0] && h[0].code === t.id;
  ls.set('history', (isFirst || !old.code ? [entry, ...rest] : h.map((x) => (x.code === t.id ? entry : x))).slice(0, 30));
  ls.set('lastTrip', t.id);
  if (c.type === 'photo' && c.data) {
    const sig = c.data.length;
    if (ls.get('thumbSig:' + t.id, 0) !== sig) makeThumb(c.data, 420).then((th) => { if (th) { ls.set('thumb:' + t.id, th); ls.set('thumbSig:' + t.id, sig); } });
  }
}

// ============================================================ routing
function parseHash() {
  const p = location.hash.replace(/^#\/?/, '').split('/');
  if (p[0] === 't' && p[1]) return { name: 'trip', code: decodeURIComponent(p[1]).toUpperCase(), sub: p[2] || '' };
  if (p[0] === 'reports') { const code = S.repCode || ls.get('leadTrip', null) || ls.get('lastTrip', null); return { name: 'reports', code }; }
  if (p[0] === 'settings') return { name: 'settings' };
  if (p[0] === 'admin') return { name: 'admin' };
  if (p[0] === 'new') return { name: 'new' };
  return { name: 'home' };
}
function go(hash) { if (location.hash !== hash) location.hash = hash; else onRoute(); }
function stopWatching() { S.unsub.forEach((f) => { try { f(); } catch (e) {} }); S.unsub = []; S.watching = null; }

function onRoute() {
  if (S.msheet) { S.msheet = null; closePicker(); }
  const r = parseHash();
  S.route = r;
  if (r.code !== S.watching) {
    stopWatching();
    closeAdd(); closePicker(); S.msheet = null; S.q = null;
    S.trip = null; S.tripDenied = false; S.expenses = []; S.adminKey = null; S.showAdminKey = false; S.filter = 'all';
    if (r.code) watch(r.code);
  }
  if (r.name === 'new' && !S.newTrip) startNewTrip();
  render();
  window.scrollTo(0, 0);
}

/* Strona: ostatnio pobrane dane wyjazdu w pamięci telefonu – widać je od razu (i bez internetu),
   a po chwili zastępują je świeże z serwera. */
function saveSnap(code) {
  if (isNative || store.mode !== 'firebase' || !S.trip || S.watching !== code) return;
  try {
    const c = S.trip.cover || {};
    const trip = { ...S.trip, cover: c.type === 'photo' ? { type: 'photo' } : c };
    localStorage.setItem('snap:' + code, JSON.stringify({ at: Date.now(), trip, exps: S.expenses.map(({ rcpt, ...e }) => e) }));
  } catch (e) {}
}
let staleTimer = null;
function watch(code) {
  S.watching = code;
  S.loading = true;
  if (!isNative && store.mode === 'firebase' && (!S.trip || S.trip.id !== code)) {
    try { const sn = JSON.parse(localStorage.getItem('snap:' + code) || 'null'); if (sn && sn.trip) { S.trip = sn.trip; S.expenses = sn.exps || []; S.meta = { cache: true }; S.loading = false; } } catch (e) {}
  }
  // Gdy po 12 s dalej nie ma potwierdzenia z serwera, a internet jest – połącz jeszcze raz.
  clearTimeout(staleTimer);
  staleTimer = setTimeout(() => { if (S.watching === code && S.meta && S.meta.cache && navigator.onLine) { lastRewatch = 0; rewatch(); } }, 12000);
  S.unsub.push(store.watchTrip(code, (trip, meta) => {
    S.loading = false;
    S.trip = trip;
    S.tripMeta = meta;
    if (trip) { rememberTrip(trip); autoClaimOrg(trip); }
    scheduleRender();
    if (S.pendingAdd && trip) { const c = S.pendingAdd; S.pendingAdd = null; quickCur(c); }
    if (S.pendingCat && trip) { const c = S.pendingCat; S.pendingCat = null; setTimeout(() => addWithCat(c), 50); }
  }, (e) => { S.loading = false; S.trip = null; S.tripDenied = String(e && (e.code || e.message)).includes('permission'); if (!S.tripDenied) fail(e); scheduleRender(); }));
  S.unsub.push(store.watchExpenses(code, (list, meta) => {
    S.expenses = list;
    S.meta = meta;
    if (S.trip) rememberTrip(S.trip);
    if (!meta.cache) saveSnap(code);
    scheduleRender();
  }, fail));
}

// ============================================================ render (zbiorczo, raz na klatkę)
let renderQueued = false;
function scheduleRender() {
  if (renderQueued) return;
  renderQueued = true;
  requestAnimationFrame(() => { renderQueued = false; render(); });
}
function render() {
  const app = $('#app');
  const r = S.route;
  let html = '';
  if (r.name === 'home') html = viewHome();
  else if (r.name === 'new') html = viewNewTrip();
  else if (r.name === 'settings') html = viewSettings();
  else if (r.name === 'admin') html = viewAdmin();
  else if (r.name === 'reports') html = viewReportsNav();
  else if (r.name === 'trip') html = viewTripRoute();
  const act = document.activeElement;
  const keep = act && act.id && app.contains(act) ? { id: act.id, v: act.value, s: act.selectionStart } : null;
  if (keep && act.tagName === 'INPUT' && S.lastHtml === html) return;
  S.lastHtml = html;
  app.innerHTML = html;
  if (keep) {
    const el = document.getElementById(keep.id);
    if (el) { el.value = keep.v; el.focus(); try { el.setSelectionRange(keep.s, keep.s); } catch (e) {} }
  }
  if (r.name === 'trip' && r.sub === 'access') drawQr();
  if (r.name === 'trip' && S.trip) { touchJoined(); syncSettled(); }
  drawQrs();
  if (S.msheet) renderMemberSheet();
  if (S.trip) scheduleWidget();
  hydratePhotos();
  renderUpdBar();
}
function renderUpdBar() {
  let bar = document.getElementById('updbar');
  const show = (S.update || S.webUpdate || (S.updateReady && S.updateReady.ask)) && S.route.name !== 'home' && !S.updDismissed;
  if (!show) { if (bar) bar.remove(); return; }
  if (!bar) { bar = document.createElement('div'); bar.id = 'updbar'; document.body.appendChild(bar); }
  bar.innerHTML = S.webUpdate
    ? `<span class="grow"><b>Nowa wersja 1.${esc(String(S.webUpdate))}</b></span><button class="btn primary sm" data-act="web-reload">Odśwież</button><button class="ibtn plain" data-act="upd-dismiss" aria-label="Zamknij">${ico.close}</button>`
    : S.updateReady
    ? `<span class="grow"><b>Nowa wersja ${esc(S.updateReady.v)}</b></span><button class="btn primary sm" data-act="apply-update">Zainstaluj</button><button class="ibtn plain" data-act="upd-dismiss" aria-label="Zamknij">${ico.close}</button>`
    : `<span class="grow"><b>Nowa wersja ${esc(S.update)}</b> – pobierz APK</span><a class="btn primary sm" href="${APK_URL}" target="_blank" rel="noopener">Pobierz</a><button class="ibtn plain" data-act="upd-dismiss" aria-label="Zamknij">${ico.close}</button>`;
}

// ------------------------------------------------------------ zdjęcia (bez przerysowywania całego ekranu)
const PH = { res: {}, loaded: {} };
function photoBox(key, country, cls = '', extra = '') {
  const r = PH.res[key];
  const img = r && r.src ? `<img class="ph ${PH.loaded[r.src] ? 'ok' : ''}" src="${esc(r.src)}" alt="" decoding="async" onload="this.classList.add('ok')">` : '';
  const cr = r && r.src && /hero|coverbox/.test(cls) ? creditHtml(r, esc) : '';
  return `<div class="photo ${cls}" data-photo="${esc(key)}" data-country="${esc(country || 'eu')}">${artSvg(country || 'eu', true)}${img}${cr}${extra}`;
}
async function hydratePhotos() {
  for (const el of document.querySelectorAll('[data-photo]')) {
    const key = el.dataset.photo;
    if (PH.res[key] !== undefined) continue;
    PH.res[key] = null;
    let p = null;
    try {
      if (key.startsWith('trip:') && S.trip && myCover(S.trip.id)) p = { src: myCover(S.trip.id), own: true };
      else if (key.startsWith('trip:') && S.trip) p = await tripPhoto(S.trip, 960);
      else if (key.startsWith('hist:') && ls.get('myThumb:' + key.split(':')[1], null)) p = { src: ls.get('myThumb:' + key.split(':')[1], null), own: true };
      else if (key.startsWith('hist:')) {
        const code = key.split(':')[1];
        const h = ls.get('history', []).find((x) => x.code === code);
        const thumb = ls.get('thumb:' + code, null);
        if (thumb) p = { src: thumb, own: true };
        else if (h) p = await tripPhoto({ country: h.country, cover: h.cover || {} }, 500);
      } else if (key === 'welcome') p = await findPhoto('Positano', { size: 1280, langs: ['en'] });
    } catch (e) {}
    PH.res[key] = p;
    if (key.startsWith('trip:')) scheduleWidget();
    if (key.startsWith('hist:')) histWidgetPhoto(key.split(':')[1], p);
    if (p && p.src) {
      document.querySelectorAll(`[data-photo="${CSS.escape(key)}"]`).forEach((box) => {
        if (box.querySelector('img.ph')) return;
        const img = document.createElement('img');
        img.className = 'ph'; img.alt = ''; img.decoding = 'async';
        img.onload = () => { img.classList.add('ok'); PH.loaded[p.src] = true; };
        img.src = p.src;
        box.appendChild(img);
        const cr = creditHtml(p, esc);
        if (cr && /hero|coverbox/.test(box.className)) box.insertAdjacentHTML('beforeend', cr);
      });
    }
  }
}
const myCover = (id) => ls.get('myCover:' + id, null);
const coverSig = (t) => { const c = t.cover || {}; const m = myCover(t.id); return (c.type || 'auto') + ':' + (c.query || '') + ':' + (c.data ? c.data.length : 0) + (m ? ':my' + m.length : ''); };
function makeThumb(dataUrl, w) {
  return new Promise((res) => {
    const img = new Image();
    img.onload = () => {
      const h = Math.round(img.height * (w / img.width));
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
      cv.getContext('2d').drawImage(img, 0, 0, w, h);
      res(cv.toDataURL('image/jpeg', 0.72));
    };
    img.onerror = () => res(null);
    img.src = dataUrl;
  });
}

// ------------------------------------------------------------ awatary
const initials = (n) => String(n || '?').split(/\s+i\s+|\s+/).filter(Boolean).map((p) => p[0]).join('').slice(0, 2).toUpperCase();
function avatar(id, cls = '') {
  const ms = S.trip?.members || [];
  const i = Math.max(0, ms.findIndex((m) => m.id === id));
  const m = member(id);
  return `<span class="av c${i % 6} ${cls}" aria-hidden="true">${m && m.photo ? `<img src="${esc(m.photo)}" alt="">` : esc(initials(m?.name))}</span>`;
}

// ------------------------------------------------------------ paski
function navbar(active) {
  const it = (k, href, label, icon) => `<a href="${href}" class="${active === k ? 'on' : ''}" ${active === k ? 'aria-current="page"' : ''}>${icon}<span>${label}</span></a>`;
  return `<nav class="navbar" aria-label="Menu">${it('home', '#/', 'Wyjazdy', ico.globe)}${it('reports', '#/reports', 'Raporty', ico.pie)}${it('settings', '#/settings', 'Ustawienia', ico.gear)}${isMasterOn() ? it('admin', '#/admin', 'Administracja', ico.key) : ''}</nav>`;
}
const TRIP_TABS = ['', 'expenses', 'settle', 'people'];
function tripTabs(active) {
  const c = '#/t/' + esc(S.trip.id);
  const it = (k, label, icon) => `<a href="${c}${k ? '/' + k : ''}" class="${active === k ? 'on' : ''}" ${active === k ? 'aria-current="page"' : ''}>${icon}<span>${label}</span></a>`;
  return `<nav class="navbar" aria-label="Wyjazd">${it('', 'Dodaj', ico.plus)}${it('expenses', 'Lista', ico.rows)}${it('settle', 'Rozliczenie', ico.swap2)}${it('people', 'Osoby', ico.users2)}${it('access', 'Dostęp', ico.key)}</nav>`;
}
function pageHead(title, right = '') {
  return `<header class="topbar"><a class="ibtn" href="#/t/${esc(S.trip.id)}" aria-label="Wróć">${ico.back}</a><span class="grow"></span>${right}</header>
    ${title ? `<div class="phead"><h1><span class="sub">${esc(S.trip.title)}</span>${title}</h1></div>` : `<div class="phead"><span class="sub" style="font-size:13px;font-weight:700;letter-spacing:.18em;text-transform:uppercase;color:var(--muted)">${esc(S.trip.title)} · Rozliczenie</span></div>`}`;
}
function quickAdd(compact) {
  if (!canAdd()) return '';
  const f = foreign();
  if (f === 'PLN') return `<button class="btn gold big" data-act="add" data-cur="PLN"><span class="pl">+</span> Dodaj wydatek</button>`;
  return `<div class="quick2 ${compact ? 'sm' : ''}"><button class="btn gold" data-act="add" data-cur="foreign"><span class="pl">+</span> ${f === 'EUR' ? 'Euro' : esc(f)}</button><button class="btn outline" data-act="add" data-cur="PLN"><span class="pl">+</span> Złotówki</button></div>`;
}
function liveChip() {
  if (store.mode === 'demo') return '<span class="live demo"><i></i>Demo</span>';
  if (!S.online) return '<span class="live off"><i></i>Offline</span>';
  if (S.meta.pending || S.tripMeta?.pending) return '<span class="live busy"><i></i>Wysyłanie</span>';
  if (S.meta.cache) return '<span class="live busy"><i></i>Łączenie…</span>';
  return '<span class="live"><i></i>Na żywo</span>';
}
function subTop(title, extra = '') {
  return `<header class="topbar"><a class="ibtn" href="#/t/${esc(S.trip.id)}/people" aria-label="Wróć">${ico.back}</a><h1>${title}</h1>${extra || '<span style="width:44px"></span>'}</header>`;
}

// ============================================================ ekrany
function homeDates(h) { return h.from ? fmtDay(h.from) + (h.to && h.to !== h.from ? ' – ' + fmtDate(h.to) : '') : ''; }
function homePeople(h) { return h.label || (h.people ? h.people + ' os.' : ''); }
const isDone = (h) => h.status === 'closed' || !!h.settled;
/** Etap wyjazdu: W planie (brak wydatków) → W trakcie (wydatki z ostatnich 2 dni) → Do rozliczenia (2 dni bez nowych wydatków, ktoś jeszcze musi oddać) → Rozliczony / Zakończony. */
const STAGE_DAYS = 2;
function stageOf(h) {
  if (h.status === 'closed') return 'closed';
  if (h.settled) return 'settled';
  if (h.reopened) return 'reopened';
  const has = h.count != null ? h.count > 0 : (h.total || 0) > 0 || h.count === undefined;
  if (!has) return 'plan';
  if (h.to && Date.now() - new Date(h.to + 'T23:59:59').getTime() > STAGE_DAYS * 86400000) return 'settle';
  return 'trip';
}
const STAGE_TXT = { plan: 'W planie', trip: 'W trakcie', settle: 'Do rozliczenia', reopened: 'Nierozliczony', settled: 'Rozliczony', closed: 'Zakończony' };
function statusPill(h) {
  const ok = svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>', 14, 3);
  const st = stageOf(h);
  return st === 'closed' || st === 'settled' ? `<span class="pill ok">${ok} ${STAGE_TXT[st]}</span>`
    : st === 'settle' || st === 'reopened' ? `<span class="pill warn">${STAGE_TXT[st]}</span>`
    : st === 'plan' ? `<span class="pill plan">${STAGE_TXT[st]}</span>` : `<span class="pill blue">${STAGE_TXT[st]}</span>`;
}
function curStage() {
  const t = S.trip; if (!t) return 'trip';
  const ex = S.expenses || [], d = ex.map((e) => e.date).filter(Boolean).sort();
  return stageOf({ status: t.status, settled: settledNow(), reopened: reopenedNow(), count: ex.filter((e) => (e.type || 'shared') !== 'transfer').length, to: d[d.length - 1] || null });
}
function tripCard(h, i) {
  const meta = [homeDates(h), homePeople(h)].filter(Boolean);
  return `
  <div class="tcard" style="animation-delay:${Math.min(i, 6) * 60}ms">
    <a class="tc-link" href="#/t/${esc(h.code)}">
      ${photoBox('hist:' + h.code, h.country, 'tc-ph')}<div class="tc-shade"></div>
        ${h.code === leadCode() ? '<span class="tc-lead">★ Wiodący</span>' : ''}
        <span class="tc-pill">${statusPill(h)}</span>
      </div>
      <span class="tc-body">
        <span class="tc-name">${flagImg(h.country)}<b>${esc(h.title)}</b></span>
        <span class="tc-row">
          <span class="tc-meta">${meta.length ? `${ico.cal}${esc(meta.join(' · '))}` : ''}</span>
          <b class="tc-amt">${h.total != null ? fmt(h.total) + NB + 'zł' : '—'}</b>
        </span>
      </span>
    </a>
    <button class="tc-more" data-act="trip-menu" data-code="${esc(h.code)}" aria-label="Opcje wyjazdu ${esc(h.title)}">${ico.dots}</button>
  </div>`;
}
/** Podpowiedź o nowych widżetach pokazujemy na starcie tylko raz – potem jest w Ustawieniach. */
function markHintShown() {
  const lv = S.apkHint.level;
  if (S.hintShownNow === lv) return true;
  if (ls.get('apkHintShown', 0) >= lv) return false;
  ls.set('apkHintShown', lv); S.hintShownNow = lv; return true;
}
function viewHome() {
  const hist = ls.get('history', []);
  if (!hist.length) return viewWelcome();
  const upd = S.update;
  const f = S.homeFilter || ls.get('homeFilter', 'all');
  const cur = hist.find((h) => h.code === leadCode()) || hist[0];
  const list = hist.filter((h) => f === 'all' || (f === 'open' ? !isDone(h) : isDone(h)));
  const tab = (k, label) => `<button class="${f === k ? 'on' : ''}" data-act="home-filter" data-v="${k}" aria-pressed="${f === k}">${label}</button>`;
  return `
  <main class="page home nav-pad">
    <header class="topbar hhead"><span class="brand">${globeLogo(38)}<b>Wyjazdy</b>${isMasterOn() ? '<a class="adm-badge" href="#/admin">ADMINISTRATOR</a>' : ''}</span><span class="grow"></span>
      <a class="ibtn" href="#/new" aria-label="Nowy wyjazd">${ico.plus}</a></header>
    ${S.updateReady && S.updateReady.ask ? `<div class="banner info"><span class="grow"><b>Nowa wersja ${esc(S.updateReady.v)}</b><br>Gotowa do instalacji – zajmie sekundę, dane zostaną.</span><button class="btn primary sm" data-act="apply-update">Zainstaluj</button></div>`
      : upd ? `<div class="banner info"><span class="grow"><b>Nowa wersja ${esc(upd)}</b><br>Pobierz i zainstaluj na obecnej – dane zostaną.</span><a class="btn primary sm" href="${APK_URL}" target="_blank" rel="noopener">Pobierz</a></div>`
      : S.webUpdate ? `<div class="banner info"><span class="grow"><b>Nowa wersja 1.${esc(String(S.webUpdate))}</b><br>Odśwież, aby ją włączyć.</span><button class="btn primary sm" data-act="web-reload">Odśwież</button></div>`
      : S.apkHint && ls.get('apkHintSeen', 0) < S.apkHint.level && markHintShown() ? `<div class="banner info"><span class="grow"><b>Aplikacja jest aktualna ✓</b><br>Opcjonalnie: nowsze widżety są w APK ${esc(S.apkHint.tag)}. Możesz je zainstalować na obecną – dane zostaną.</span><a class="btn primary sm" href="${APK_URL}" target="_blank" rel="noopener" data-apkseen="1">Pobierz</a><button class="ibtn plain" data-act="apk-hint-seen" aria-label="Zamknij">${ico.close}</button></div>` : ''}
    ${store.mode === 'demo' ? `<div class="banner warn">Tryb demo – dane tylko na tym urządzeniu.</div>` : ''}
    <section class="feat">
      <a class="feat-top" href="#/t/${esc(cur.code)}">
        ${photoBox('hist:' + cur.code, cur.country, 'feat-ph')}<div class="shade"></div>
          <span class="feat-tag">${cur.code === leadCode() ? '★ Wiodący wyjazd' : cur.status === 'closed' ? 'Ostatni wyjazd' : 'Bieżący wyjazd'}</span>
          <span class="feat-status">${statusPill(cur)}</span>
          <svg class="feat-plane" width="26" height="26" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5Z" fill="#fff" transform="rotate(90 12 12)"/></svg>
          <span class="feat-in"><span class="feat-name">${flagImg(cur.country)}<b>${esc(cur.title)}</b></span>
            <span class="feat-sub">${esc([countryName(cur.country), homeDates(cur), homePeople(cur)].filter(Boolean).join(' · '))}</span></span>
        </div>
      </a>
      <a class="feat-stats" href="#/t/${esc(cur.code)}/settle">
        <span><small>Twój bilans</small><b class="${cur.my > 0.009 ? 'pos-t' : cur.my < -0.009 ? 'neg-t' : ''}">${cur.my != null ? (cur.my > 0.5 ? '+' : cur.my < -0.5 ? '−' : '') + fmt0(Math.abs(cur.my)) + ' zł' : '—'}</b></span>
        <span><small>Wydatki</small><b>${cur.total != null ? fmt0(cur.total) + ' zł' : '—'}</b></span>
        <span><small>Na osobę</small><b>${cur.total != null && cur.people ? fmt0(cur.total / cur.people) + ' zł' : '—'}</b></span>
      </a>
      <a class="btn primary big" href="#/t/${esc(cur.code)}">${isDone(cur) ? 'Otwórz wyjazd' : `${ico.plus} Dodaj wydatek`}</a>
    </section>
    <div class="sec-title">Moje wyjazdy <span class="muted small">${hist.length}</span></div>
    <div class="seg" role="group" aria-label="Filtr wyjazdów">${tab('all', 'Wszystkie')}${tab('open', 'Aktywne')}${tab('closed', 'Rozliczone')}</div>
    <div class="tcards">${list.length ? list.map(tripCard).join('') : '<div class="empty">Brak wyjazdów w tej grupie.</div>'}</div>
    <p class="hint">„⋯” na zdjęciu: wiodący wyjazd albo usuwanie</p>
    <a class="btn outline" href="#/new">${ico.plus} Nowy wyjazd</a>
    <section class="card">
      <label class="field-label" for="join-code" style="margin:0">Dołącz do wyjazdu znajomego</label>
      <div class="row"><input id="join-code" class="input code" placeholder="Kod lub link" autocomplete="off" autocapitalize="characters" enterkeyhint="go">
        <button class="btn primary" style="flex:none" data-act="join">Dołącz</button></div>
    </section>
  </main>${navbar('home')}`;
}
function renderTripMenu(code) {
  const h = ls.get('history', []).find((x) => x.code === code);
  if (!h) return;
  $('#picker-root').innerHTML = `<div class="overlay" data-act="tm-close"></div>
  <div class="picker tmenu" role="dialog" aria-modal="true" aria-label="${esc(h.title)}"><div class="grip"></div>
    <div class="tm-head">${photoBox('hist:' + h.code, h.country, 'tm-ph')}</div><span class="grow"><b>${esc(h.title)}</b><span>${esc([countryName(h.country), homeDates(h)].filter(Boolean).join(' · '))}</span></span></div>
    <a class="opt" href="#/t/${esc(h.code)}" data-act="tm-close-nav">${ico.chev}<span class="grow"><b>Otwórz wyjazd</b><span>Wydatki, rozliczenie, osoby</span></span></a>
    ${h.code === leadCode() ? `<div class="opt on"><span class="star">★</span><span class="grow"><b>To jest wiodący wyjazd</b><span>Pokazywany na górze i w widżetach</span></span></div>`
      : `<button class="opt" data-act="set-lead" data-code="${esc(h.code)}"><span class="star">☆</span><span class="grow"><b>Ustaw jako wiodący</b><span>Na górze ekranu głównego i w widżetach</span></span></button>`}
    <button class="opt" data-act="forget" data-code="${esc(h.code)}">${ico.close}<span class="grow"><b>Usuń z mojej listy</b><span>Znika tylko u Ciebie – inni dalej go widzą</span></span></button>
    ${h.admin !== false ? `<button class="opt danger" data-act="delete-trip-home" data-code="${esc(h.code)}">${ico.trash}<span class="grow"><b>Usuń cały wyjazd</b><span>U wszystkich uczestników, razem z wydatkami</span></span></button>` : ''}
    <button class="btn" data-act="tm-close">Anuluj</button>
  </div>`;
  hydratePhotos();
}

function viewWelcome() {
  return `
  <main class="welcome">
    ${sceneHtml()}
    <div class="inner">
      ${globeLogo(124)}
      <h1>Wy<span>jazdy</span></h1>
      <p>Wspólne wyjazdy,<br>proste rozliczenia</p>
      <div style="flex:1"></div>
      ${store.mode === 'demo' ? `<div class="banner warn">Tryb demo – dane tylko na tym urządzeniu.</div>` : ''}
      ${S.joinOpen ? `<div class="row"><input id="join-code" class="input code" placeholder="Kod lub link" autocomplete="off" autocapitalize="characters" enterkeyhint="go"><button class="btn primary" style="flex:none" data-act="join">OK</button></div>` : ''}
      <a class="btn primary big" href="#/new">Rozpocznij nowy wyjazd</a>
      <button class="btn outline big" data-act="join-open">Mam kod wyjazdu</button>
      <button class="btn ghost small-link" data-act="access-help">Nowa instalacja? Odzyskaj swoje wyjazdy</button>
      <button class="btn ghost small-link" data-act="master-login">🛡 Zaloguj jako administrator</button>
    </div>
  </main>`;
}

// ------------------------------------------------------------ nowy wyjazd
function startNewTrip() {
  const cc = 'it';
  S.newTrip = { title: '', country: cc, currency: countryCurrency(cc), members: [], meId: null, pair: false, place: '' };
}
function viewNewTrip() {
  const n = S.newTrip;
  return `
  <main class="page">
    <header class="topbar"><a class="ibtn" href="#/" aria-label="Wróć">${ico.back}</a><h1>Nowy wyjazd</h1><span style="width:44px"></span></header>
    <section class="card">
      <label class="field-label" for="nt-title">Nazwa wyjazdu</label>
      <input id="nt-title" class="input" placeholder="np. Włochy 2026" value="${esc(n.title)}" data-change="nt-title">
      <div class="grid2">
        <div class="stack" style="gap:10px"><label class="field-label" for="nt-country">Kraj</label>
          <select id="nt-country" class="input" data-change="nt-country">${countryOptions(n.country)}</select></div>
        <div class="stack" style="gap:10px"><label class="field-label" for="nt-currency">Waluta</label>
          <select id="nt-currency" class="input" data-change="nt-currency">${CURRENCIES.map((c) => `<option ${c === n.currency ? 'selected' : ''}>${c}</option>`).join('')}</select></div>
      </div>
      <label class="field-label" for="nt-place">Miejsce na zdjęcie (opcjonalnie)</label>
      <input id="nt-place" class="input" placeholder="np. Rimini, Dubrownik, Zakopane" value="${esc(n.place || '')}" data-change="nt-place">
    </section>
    <section class="card">
      <b style="font-size:17px">Kto jedzie?</b>
      <p class="muted small">Para to jeden wspólny portfel – liczona za 2 osoby. Kółkiem zaznacz siebie.</p>
      ${n.members.length ? `<div class="list" style="box-shadow:none;padding:0;border:0">${n.members.map((m) => `
        <div class="member"><div class="r1">
          <button class="radio ${n.meId === m.id ? 'on' : ''}" data-act="nt-me" data-id="${m.id}" aria-label="To ja: ${esc(m.name)}"></button>
          <span class="grow"><b>${esc(m.name)}</b><br><span class="muted small">${memberWeight(m) > 1 ? 'para · ' + memberWeight(m) + ' os.' : '1 os.'}${n.meId === m.id ? ' · to Ty' : ''}</span></span>
          <button class="link danger" data-act="nt-remove" data-id="${m.id}">Usuń</button>
        </div></div>`).join('')}</div>` : ''}
      ${addMemberForm('nt')}
    </section>
    <button class="btn primary big" data-act="nt-create" ${n.members.length < 2 ? 'disabled' : ''}>Utwórz wyjazd</button>
    ${n.members.length < 2 ? '<p class="muted small center">Dodaj co najmniej 2 osoby lub pary.</p>' : ''}
  </main>`;
}
function countryOptions(sel) { return COUNTRIES.map(([c, name]) => `<option value="${c}" ${c === sel ? 'selected' : ''}>${esc(name)}</option>`).join(''); }
function addMemberForm(prefix) {
  const pair = prefix === 'nt' ? S.newTrip.pair : S.pairForm;
  return `
    <div class="stack" style="gap:10px">
      <div class="seg">
        <button class="${!pair ? 'on' : ''}" data-act="${prefix}-pair" data-v="0">Osoba</button>
        <button class="${pair ? 'on' : ''}" data-act="${prefix}-pair" data-v="1">Para</button>
      </div>
      <div class="row">
        <input id="${prefix}-n1" class="input" placeholder="${pair ? 'Imię 1' : 'Imię'}" enterkeyhint="done" data-enter="${prefix}-add">
        ${pair ? `<span class="muted">i</span><input id="${prefix}-n2" class="input" placeholder="Imię 2" enterkeyhint="done" data-enter="${prefix}-add">` : ''}
        <button class="btn primary" style="flex:none;width:52px;padding:0" data-act="${prefix}-add" aria-label="Dodaj">${ico.plus}</button>
      </div>
    </div>`;
}
function readMemberForm(prefix, pair) {
  const n1 = ($('#' + prefix + '-n1')?.value || '').trim();
  const n2 = ($('#' + prefix + '-n2')?.value || '').trim();
  if (!n1 || (pair && !n2)) { toast(pair ? 'Wpisz oba imiona' : 'Wpisz imię'); return null; }
  return { id: newId(), name: pair ? `${n1} i ${n2}` : n1, weight: pair ? 2 : 1 };
}

// ------------------------------------------------------------ wyjazd
function viewTripRoute() {
  if (S.loading && !S.trip) return `<main class="page center-page"><div class="spinner"></div><p class="muted">Łączenie…</p></main>`;
  if (!S.trip && S.tripDenied) return `
    <main class="page center-page">
      <h2>Brak dostępu</h2>
      <p class="muted">Organizator wyłączył Ci dostęp do wyjazdu ${esc(S.route.code)}. Jeśli to pomyłka, poproś go o ponowne włączenie (zakładka Dostęp).</p>
      <button class="btn" data-act="forget" data-code="${esc(S.route.code)}">Usuń z mojej listy</button>
      <a class="btn primary" href="#/">Wróć</a>
    </main>`;
  if (!S.trip) return `
    <main class="page center-page">
      <h2>Nie znaleziono wyjazdu</h2>
      <p class="muted">Kod ${esc(S.route.code)} nie istnieje albo wyjazd został usunięty.</p>
      <button class="btn" data-act="forget" data-code="${esc(S.route.code)}">Usuń z mojej listy</button>
      <a class="btn primary" href="#/">Wróć</a>
    </main>`;
  if (!meId() && !S.skipMe) return viewPickMe();
  const sub = S.route.sub;
  if (sub === 'expenses') return viewExpenses();
  if (sub === 'settle') return viewSettle();
  if (sub === 'report') return `<main class="page tab-pad">${pageHead('Raport')}${reportBody()}</main>${tripTabs('settle')}`;
  if (sub === 'edit') return viewEdit();
  if (sub === 'people') return viewPeople();
  if (sub === 'access') return viewAccess();
  if (sub === 'dash') return viewDashboard();
  return viewQuick();
}
function viewPickMe() {
  const t = S.trip;
  return `
  <main class="page">
    <header class="topbar"><a class="ibtn" href="#/" aria-label="Wróć">${ico.back}</a><h1>${esc(t.title)}</h1><span style="width:44px"></span></header>
    <h2 style="font-size:26px;font-weight:800">Kim jesteś?</h2>
    <p class="muted">Dzięki temu pokażę Twój bilans i ustawię Cię jako płacącego.</p>
    <div class="stack">
      ${(t.members || []).map((m) => `<button class="opt" data-act="pick-me" data-id="${m.id}">${avatar(m.id)}<span class="grow"><b>${esc(m.name)}</b><span>${memberWeight(m) > 1 ? 'para · ' + memberWeight(m) + ' os.' : '1 os.'}</span></span>${ico.chev}</button>`).join('')}
    </div>
    <button class="btn ghost" data-act="skip-me">Tylko podgląd</button>
  </main>`;
}

function tripDates() {
  const d = S.expenses.map((e) => e.date).filter(Boolean).sort();
  if (!d.length) return '';
  return d[0] === d[d.length - 1] ? fmtDate(d[0]) : fmtDay(d[0]) + ' – ' + fmtDate(d[d.length - 1]);
}
// ------------------------------------------------------------ szybkie dodawanie
function qState() {
  const t = S.trip;
  if (!S.q || S.q.trip !== t.id) S.q = { trip: t.id, amount: '', currency: ls.get('lastCur:' + t.id, foreign()), payer: null };
  const q = S.q;
  if (!q.payer || !member(q.payer)) q.payer = meId() && member(meId()) ? meId() : t.members[0]?.id;
  if (foreign() === 'PLN') q.currency = 'PLN';
  else if (q.currency !== 'PLN' && q.currency !== foreign()) q.currency = foreign();
  return q;
}
function qText(q) {
  const raw = q.amount || '0';
  const [i, d] = raw.split(',');
  const int = grp(Number(i || 0));
  return d !== undefined ? int + ',' + d : int;
}
const qValue = (q) => { const v = parseFloat((q.amount || '0').replace(',', '.')); return isNaN(v) ? 0 : v; };
function qConv(q) {
  if (foreign() === 'PLN') return '&nbsp;';
  if (q.currency === 'PLN') return qValue(q) ? `≈ ${money(qValue(q) / S.trip.rate, foreign())}` : `kurs ${fmtRate(S.trip.rate)} zł`;
  return `≈ ${money(qValue(q) * S.trip.rate, 'PLN')} · kurs ${fmtRate(S.trip.rate)}`;
}
function qClass(q) { const n = qText(q).length; return (n > 9 ? 'xlong' : n > 6 ? 'long' : '') + (q.amount ? '' : ' zero'); }
function qDateChip(q) {
  const d = q.date || todayISO(), today = d === todayISO();
  return `<label class="datechip qd ${today ? '' : 'past'}">${ico.cal}<span id="q-date-txt">${today ? 'Dziś' : dayShort(d)}</span><input id="q-date" type="date" value="${esc(d)}" max="${todayISO()}" data-change="q-date" aria-label="Data wydatku"></label>`;
}
function dayShort(iso) {
  const d = new Date(iso + 'T12:00:00');
  const y = new Date(); y.setDate(y.getDate() - 1);
  if (iso === new Date(y.getTime() - y.getTimezoneOffset() * 60000).toISOString().slice(0, 10)) return 'Wczoraj';
  return d.toLocaleDateString('pl-PL', { weekday: 'short' }).replace('.', '') + ' ' + fmtDay(iso);
}
function qUpdate() {
  const q = S.q, el = $('#q-amount');
  if (!q || !el) return;
  el.className = 'v ' + qClass(q);
  el.innerHTML = `${qText(q)}<small>${esc(sym(q.currency))}</small>`;
  const c = $('#q-conv'); if (c) c.innerHTML = qConv(q);
}
function qKey(k) {
  const q = S.q;
  let s = q.amount || '';
  if (k === 'del') s = s.slice(0, -1);
  else if (k === ',') { if (!s.includes(',')) s = (s || '0') + ','; }
  else {
    const [i, d] = s.split(',');
    if (d !== undefined && d.length >= 2) return;
    if (d === undefined && (i || '').replace(/^0+/, '').length >= 7) return;
    s = s === '0' ? k : s + k;
  }
  q.amount = s;
  if (navigator.vibrate) navigator.vibrate(8);
  qUpdate();
}
function quickTiles(t) {
  const cats = (t.categories && t.categories.length ? t.categories : DEFAULT_CATEGORIES).filter((c) => !/^inne$/i.test(c));
  return cats.slice(0, 7);
}
function viewQuick() {
  const t = S.trip, me = meId();
  const b = computeBalances(t, S.expenses);
  const my = me ? round2(b.balance[me] || 0) : null;
  const head = `<header class="qtop"><a class="ibtn plain" href="#/" aria-label="Start">${ico.back}</a>
      <div class="grow"><b class="qtitle">${flagImg(t.country)} ${esc(t.title)}</b>
        <span class="qsub">${esc(peopleLabel(t))}${me ? ` · <a href="#/t/${esc(t.id)}/settle">Twój bilans <b class="${my > 0.009 ? 'pos-t' : my < -0.009 ? 'neg-t' : ''}">${signed(my)}${NB}zł</b></a>` : ''}</span></div>${reopenedNow() ? `<a class="reo-chip" href="#/t/${esc(t.id)}/settle">Nierozliczone</a>` : ''}</header>`;
  if (!isOpen()) return `<main class="page qa tab-pad">${head}<div class="banner ok">${ico.check}<span><b>Wyjazd zakończony.</b> Nie można już dodawać wydatków.</span></div>
    <div class="closed-note"><a class="btn primary" href="#/t/${esc(t.id)}/settle">Zobacz rozliczenie</a></div></main>${tripTabs('')}`;
  if (!canAdd()) return `<main class="page qa tab-pad">${head}${lockedBanner(true)}</main>${tripTabs('')}`;
  const q = qState();
  return `
  <main class="page qa tab-pad">
    ${head}
    ${foreign() !== 'PLN' ? `<div class="seg">
      <button class="${q.currency === foreign() ? 'on' : ''}" data-act="qcur" data-v="${esc(foreign())}">${esc(sym(foreign()))}&nbsp; ${esc(foreign() === 'EUR' ? 'Euro' : foreign())}</button>
      <button class="${q.currency === 'PLN' ? 'on' : ''}" data-act="qcur" data-v="PLN">zł&nbsp; Złotówki</button></div>` : ''}
    <div class="qamt"><div class="v ${qClass(q)}" id="q-amount">${qText(q)}<small>${esc(sym(q.currency))}</small></div><div class="crow"><span class="c" id="q-conv">${qConv(q)}</span>${qDateChip(q)}</div>
      <label class="qscan">🧾 Skanuj paragon<span class="qs-more"> – kwota wpisze się sama</span><input type="file" accept="image/*" capture="environment" data-change="q-scan" hidden></label>
      ${q.rc ? `<div class="qrc"><span class="grow">📎 Paragon dołączony${q.rcAmt ? ` · odczytano <b>${esc(money(q.rcAmt.amount, q.currency))}</b>` : ''}</span><button data-act="q-rc-view">Podgląd</button><button data-act="q-rc-del" aria-label="Usuń paragon">✕</button></div>` : ''}</div>
    <div class="qwho" role="group" aria-label="Kto płaci">${t.members.map((m) => `<button class="${q.payer === m.id ? 'on' : ''}" data-act="qpayer" data-id="${m.id}">${avatar(m.id)}<span>${esc(m.name)}</span></button>`).join('')}</div>
    <div class="keypad q">${['1', '2', '3', '4', '5', '6', '7', '8', '9', ',', '0'].map((x) => `<button data-act="qkey" data-k="${x}">${x}</button>`).join('')}<button data-act="qkey" data-k="del" aria-label="Usuń cyfrę">${ico.bksp}</button></div>
    <div class="qcats">${quickTiles(t).map((c) => { const k = iconKey({ category: c }); return `<button class="qcat ${S.qPicked && S.qPicked.cat === c && Date.now() < S.qPicked.until ? 'picked' : ''}" data-act="qcat" data-v="${esc(c)}" style="--h:${hue(k)}">${iconSvg(k, 24, 'currentColor')}<span>${esc(c)}</span></button>`; }).join('')}
      <button class="qcat" data-act="qmore" style="--h:${hue('other')}">${ico.dots}<span>Więcej…</span></button></div>
    <p class="qhint">Kwota → kategoria = zapisane</p>
  </main>${tripTabs('')}`;
}
let utTimer = null;
function hideUndoToast() { clearTimeout(utTimer); $('#utoast')?.classList.remove('show'); }
// Po powrocie z aparatu / galerii (także po „Anuluj”) powiadomienie znika samo.
function utoastAfterReturn() { const el = $('#utoast'); if (el && el.classList.contains('show')) { clearTimeout(utTimer); utTimer = setTimeout(hideUndoToast, 2500); } }
window.addEventListener('focus', utoastAfterReturn);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') utoastAfterReturn(); });
function undoToast(title, sub, id, opts) {
  let el = $('#utoast');
  if (!el) { el = document.createElement('div'); el.id = 'utoast'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
  const more = id && opts && opts.describe;
  el.classList.toggle('two', !!more);
  el.onclick = (e) => { if (!e.target.closest('button, label')) hideUndoToast(); };   // stuknięcie w tekst zamyka
  el.innerHTML = `<div class="ut-top"><span class="ck">${opts && opts.icon ? `<span class="ut-ic">${opts.icon}</span>` : ico.check}</span><span class="grow"><b>${esc(title)}</b><span>${esc(sub)}</span></span>${!more && id ? `<button data-act="undo" data-id="${esc(id)}">Cofnij</button>` : ''}</div>
    ${more ? `<div class="ut-btns"><button class="ut-desc" data-act="q-desc" data-id="${esc(id)}">✎ Opis</button>
      <label class="ut-cam" onclick="clearTimeout(window.__utT)">📷 Paragon<input type="file" accept="image/*" capture="environment" hidden data-change="q-rcpt-file" data-id="${esc(id)}"></label>
      <button data-act="undo" data-id="${esc(id)}">Cofnij</button></div>` : ''}`;
  requestAnimationFrame(() => el.classList.add('show'));
  clearTimeout(utTimer);
  utTimer = setTimeout(() => el.classList.remove('show'), opts && opts.describe ? 8000 : 5000);
  window.__utT = utTimer;
}
function quickSave(cat) {
  const q = S.q, t = S.trip;
  const amount = round2(qValue(q));
  if (!(amount > 0)) { toast('Najpierw wpisz kwotę'); return; }
  const id = newId();
  store.addExpense(t.id, { id, amount, currency: q.currency, type: 'shared', payer: q.payer, recipient: null, splitAmong: null, shares: null,
    category: cat, desc: cat, note: '', date: q.date || todayISO(), createdAt: Date.now(), createdBy: S.uid,
    ...(q.rc ? { rcpt: q.rc, receipt: true } : {}) }).catch(fail);
  const hadRc = !!q.rc;
  $('#toast')?.classList.remove('show');
  q.rc = null; q.rcAmt = null;
  ls.set('lastCur:' + t.id, q.currency);
  q.amount = ''; qUpdate();
  if (navigator.vibrate) navigator.vibrate(20);
  undoToast(`${cat} · ${money(amount, q.currency)}${hadRc ? ' 📎' : ''}`, `Za co: ${cat} · ${mName(q.payer)} · po równo${q.date && q.date !== todayISO() ? ' · ' + fmtDate(q.date) : ''}`, id, { describe: true, cat, icon: iconSvg(iconKey({ category: cat }), 20, 'currentColor') });
}
function addWithCat(cat) {
  if (!S.trip || !isOpen()) return;
  closeAdd();
  openAdd('foreign');
  if (S.add) { S.add.category = cat; S.add.desc = ''; renderAdd(); }
}
function quickCur(c) {
  if (!S.trip) return;
  qState();
  S.q.currency = c === 'PLN' || foreign() === 'PLN' ? 'PLN' : foreign();
  if (S.route.sub) go('#/t/' + S.trip.id); else render();
}

function viewDashboard() {
  const t = S.trip, me = meId();
  const b = computeBalances(t, S.expenses);
  const myBal = me ? round2(b.balance[me] || 0) : 0;
  const tr = settle(b.balance);
  let note = '';
  if (me) {
    if (myBal > 0.009) note = 'Oddadzą Ci: ' + tr.filter((x) => x.to === me).map((x) => `${esc(mNameFull(x.from))} <b>${money(x.amount, 'PLN')}</b>`).join(', ');
    else if (myBal < -0.009) note = 'Oddajesz: ' + tr.filter((x) => x.from === me).map((x) => `${esc(mNameFull(x.to))} <b>${money(x.amount, 'PLN')}</b>`).join(', ');
    else note = 'Jesteś na zero — nikt nikomu nic.';
  }
  const f = foreign();
  const sumF = S.expenses.filter((e) => (e.type || 'shared') === 'shared' && e.currency === f).reduce((s, e) => s + Number(e.amount || 0), 0);
  const recent = sortedExp(S.expenses).slice(0, 6);
  const key = 'trip:' + t.id + ':' + coverSig(t);
  const dates = tripDates();
  const people = totalWeight(t);
  return `
  <main class="page flush tab-pad">
    ${photoBox(key, t.country, 'hero', '')}
      <div class="shade"></div>
      <div class="bar"><a class="ibtn onphoto" href="#/" aria-label="Wszystkie wyjazdy">${ico.back}</a><span class="sp"></span>${liveChip()}
        <button class="ibtn onphoto" data-act="toggle-theme" aria-label="Jasny lub ciemny motyw">${resolvedTheme() === 'dark' ? ico.sun : ico.moon}</button>
        <a class="ibtn onphoto" href="#/t/${esc(t.id)}/edit" aria-label="Osoby i ustawienia wyjazdu">${ico.dots}</a></div>
      <div class="title">
        <div class="eyebrow">${esc(countryName(t.country) || '')}${dates ? ' · ' + esc(dates) : ''}</div>
        <h2>${esc(t.title)}</h2>
        <div class="meta"><span>${people} ${people < 5 && people > 1 ? 'osoby' : people === 1 ? 'osoba' : 'osób'}</span><a class="faces" href="#/t/${esc(t.id)}/edit" aria-label="Osoby">${(t.members || []).slice(0, 5).map((m) => avatar(m.id, 'sm')).join('')}</a></div>
      </div>
    </div>
    ${!isOpen() ? `<div class="banner ok">${ico.check}<span><b>Wyjazd zakończony.</b> Tylko do odczytu.</span></div>` : !canAdd() ? lockedBanner() : reopenedNow() ? reopenedBanner() : ''}
    ${me ? `<a class="bal" href="#/t/${esc(t.id)}/settle">
      <span class="lbl">Twój bilans <span>Rozliczenie ›</span></span>
      <div class="big ${myBal < -0.009 ? 'neg' : 'pos'}">${signed(myBal)}<small>zł</small></div>
      <div class="note">${note}</div></a>` : `<button class="btn outline" data-act="skip-me-off">Wybierz, kim jesteś</button>`}
    ${quickAdd()}
    <div class="stats">
      <div><span>Wydatki</span><b>${fmt0(b.total)} zł</b></div>
      <div><span>Na osobę</span><b>${fmt0(b.total / (people || 1))} zł</b></div>
      ${f !== 'PLN' ? `<div><span>W ${f === 'EUR' ? 'euro' : esc(f)}</span><b>${fmt0(sumF)} ${esc(sym(f))}</b></div>` : `<div><span>Pozycji</span><b>${S.expenses.length}</b></div>`}
    </div>
    ${recent.length ? `<div class="sec-title">Ostatnie <a href="#/t/${esc(t.id)}/expenses">Wszystkie ›</a></div>
      ${groupByDay(recent)}
      <p class="hint">Stuknij wydatek, aby go poprawić lub usunąć</p>` : `<div class="empty">Brak wydatków.<br>Stuknij „+ ${f === 'PLN' ? 'Dodaj wydatek' : f === 'EUR' ? 'Euro' : esc(f)}”, żeby dodać pierwszy.</div>`}
  </main>${tripTabs('')}`;
}
function sortedExp(list) { return [...list].sort((a, c) => (c.date || '').localeCompare(a.date || '') || (c.createdAt || 0) - (a.createdAt || 0)); }
function groupByDay(list) {
  const groups = [];
  for (const e of list) { const g = groups[groups.length - 1]; if (g && g.date === e.date) g.items.push(e); else groups.push({ date: e.date, items: [e] }); }
  return groups.map((g) => {
    const sum = g.items.filter((e) => (e.type || 'shared') !== 'transfer').reduce((s, e) => s + toPLN(e, S.trip.rate), 0);
    return `<div class="day"><span>${esc(dayLabel(g.date || todayISO()))}</span>${sum ? `<b>${fmt0(sum)} zł</b>` : ''}</div><div class="xlist">${g.items.map(expenseRow).join('')}</div>`;
  }).join('');
}

function expenseSub(e) {
  const type = e.type || 'shared';
  if (type === 'loan') return `Pożyczka: ${esc(mName(e.payer))} → ${esc(mName(e.recipient))}`;
  if (type === 'transfer') return `<span class="to-name">${esc(mName(e.recipient))}</span>`;
  if (e.shares) return `${esc(mName(e.payer))} · indywidualnie`;
  const all = (S.trip.members || []).length;
  const n = Array.isArray(e.splitAmong) && e.splitAmong.length ? e.splitAmong.length : all;
  return `${esc(mName(e.payer))} · ${n === all ? 'po równo' : 'dla ' + n + ' z ' + all}`;
}
/** Kwota na 1 osobę przy wspólnym wydatku dzielonym po równo (para liczy się jako 2 osoby). */
function perPerson(e) {
  if ((e.type || 'shared') !== 'shared' || e.shares) return null;
  const ms = S.trip.members || [];
  const ids = Array.isArray(e.splitAmong) && e.splitAmong.length ? e.splitAmong : ms.map((m) => m.id);
  const W = ms.filter((m) => ids.includes(m.id)).reduce((a, m) => a + memberWeight(m), 0);
  return W > 1 ? e.amount / W : null;
}
const PAYER_COLORS = ['#3B82F6', '#EC4899', '#F59E0B', '#22C55E', '#8B5CF6', '#14B8A6'];
const payerColor = (id) => { const i = (S.trip.members || []).findIndex((m) => m.id === id); return i < 0 ? 'transparent' : PAYER_COLORS[i % PAYER_COLORS.length]; };
function payerLegend() {
  const ms = S.trip.members || [];
  if (ms.length < 2) return '';
  return `<div class="payer-legend">${ms.map((m) => `<span><i style="background:${payerColor(m.id)}"></i>${esc(m.name)}</span>`).join('')}<em>– kto zapłacił</em></div>`;
}
function expenseRow(e) {
  const k = iconKey(e);
  const badge = e.type === 'loan' ? '<span class="badge loan">POŻYCZKA</span>' : '';
  const title = e.type === 'transfer' ? `${esc(mName(e.payer))} <span class="arr">→</span>` : esc(e.desc || e.category || 'Wydatek');
  return `
  <button class="exp" data-act="edit" data-id="${esc(e.id)}" style="--pc:${payerColor(e.payer)}">
    <span class="ei" style="--h:${hue(k)}">${iconSvg(k, 21, 'currentColor')}</span>
    <span class="grow"><span class="t">${title} ${badge}${e.receipt ? '<span class="clip" title="Paragon">📎</span>' : ''}</span><span class="s">${expenseSub(e)}${e.note ? ' · ' + esc(e.note) : ''}</span></span>
    <span class="a"><b>${money(e.amount, e.currency)}</b>${e.currency !== 'PLN' ? `<span>${money(toPLN(e, S.trip.rate), 'PLN')}</span>` : ''}${perPerson(e) != null ? `<span class="pp">${money(perPerson(e), e.currency)}<i>/os.</i></span>` : ''}${e.type === 'transfer' ? `<em class="badge settle">${memberWeight(member(e.payer)) > 1 ? 'ODDALI' : 'ODDAŁ'}</em>` : ''}</span>
  </button>`;
}
function viewExpenses() {
  const me = meId();
  let list = [...S.expenses];
  if (S.filter === 'mine' && me) list = list.filter((e) => e.payer === me || e.recipient === me || ((e.type || 'shared') === 'shared' && (!e.splitAmong?.length || e.splitAmong.includes(me)) && (!e.shares || e.shares[me])));
  list = sortedExp(list);
  return `
  <main class="page tab-pad">
    ${pageHead('Lista wydatków')}
    <div class="sum3"><div><span>Razem</span><b>${fmt0(computeBalances(S.trip, S.expenses).total)} zł</b></div>${shareCells(S.trip, computeBalances(S.trip, S.expenses).total)}</div>
    ${me ? `<div class="seg"><button class="${S.filter === 'all' ? 'on' : ''}" data-act="filter" data-v="all">Wszystkie</button><button class="${S.filter === 'mine' ? 'on' : ''}" data-act="filter" data-v="mine">Dotyczące mnie</button></div>` : ''}
    ${list.length ? payerLegend() + groupByDay(list) + '<p class="hint">Stuknij wydatek, aby go poprawić lub usunąć</p>' : `<div class="empty">Brak wydatków.<br><a href="#/t/${esc(S.trip.id)}">Dodaj pierwszy ›</a></div>`}
  </main>${tripTabs('expenses')}`;
}
function dayLabel(iso) {
  const d = new Date(iso + 'T12:00:00');
  const nice = d.toLocaleDateString('pl-PL', { weekday: 'long', day: 'numeric', month: 'long' });
  if (iso === todayISO()) return 'Dziś · ' + nice;
  const y = new Date(); y.setDate(y.getDate() - 1);
  const yi = new Date(y.getTime() - y.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  if (iso === yi) return 'Wczoraj · ' + nice;
  return nice;
}

// ------------------------------------------------------------ rozliczenie
const ARROW = '<svg class="xf-arr" width="46" height="20" viewBox="0 0 46 20" fill="none" aria-hidden="true"><path d="M2 10h38M33 3l7 7-7 7" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
function meTag(id) { return id === meId() ? ' <em>(Ty)</em>' : ''; }
/** Karta jednego przelewu: kto → komu, kwota w walucie, pod spodem mniejsza kwota w zł. */
const fmtIban = (v) => {
  const c = String(v || '').replace(/\s+/g, '').toUpperCase();
  return /^\d{26}$/.test(c) ? c.slice(0, 2) + ' ' + c.slice(2).replace(/(.{4})/g, '$1 ').trim() : c.replace(/(.{4})/g, '$1 ').trim();
};
const fmtPhone = (v) => String(v || '').replace(/\D/g, '').replace(/^(48)?(\d{3})(\d{3})(\d{3})$/, (m, c, a, b, d) => `${c ? '+48 ' : ''}${a} ${b} ${d}`);
function payBox(toId) {
  const m = member(toId) || {};
  if (!m.bank && !m.blik) {
    return isAdmin() && isOpen() ? `<button class="pay-add" data-act="pay-edit" data-id="${esc(toId)}">${ico.plus} Dodaj dane do przelewu – ${esc(m.name || '')}</button>` : '';
  }
  return `<div class="paybox">
    <div class="pb-h"><span>Dane do przelewu – ${esc(m.name)}</span>${isAdmin() && isOpen() ? `<button data-act="pay-edit" data-id="${esc(toId)}">Zmień</button>` : ''}</div>
    ${m.bank ? `<button class="pb-row" data-act="copy-pay" data-v="${esc(String(m.bank).replace(/\s+/g, ''))}" data-what="numer konta"><span class="pb-ic">🏦</span><span class="grow">${esc(fmtIban(m.bank))}</span><span class="pb-cp">Kopiuj</span></button>` : ''}
    ${m.blik ? `<button class="pb-row" data-act="copy-pay" data-v="${esc(String(m.blik).replace(/\D/g, ''))}" data-what="numer telefonu"><span class="pb-ic">📱</span><span class="grow">BLIK na telefon: ${esc(fmtPhone(m.blik))}</span><span class="pb-cp">Kopiuj</span></button>` : ''}
  </div>`;
}
function requestText(x, unit) {
  const t = S.trip, to = member(x.to) || {};
  const amt = money(x.amount, unit) + (unit === 'PLN' ? '' : ` (≈ ${money(x.amount * t.rate, 'PLN')})`);
  return [`Cześć! 👋 Rozliczenie wyjazdu „${t.title}”:`, `${mNameFull(x.from)} → ${mNameFull(x.to)}: ${amt}`,
    to.bank ? `Konto: ${fmtIban(to.bank)}` : '', to.blik ? `BLIK na telefon: ${fmtPhone(to.blik)}` : '', 'Szczegóły w aplikacji Wyjazdy.'].filter(Boolean).join('\n');
}
function xferCard(x, unit, i) {
  const t = S.trip;
  const sub = unit === 'PLN' ? '' : `≈ ${money(x.amount * t.rate, 'PLN')}`;
  return `
  <section class="xfer" style="animation-delay:${i * 70}ms">
    <div class="xf-who"><span class="xf-p">${avatar(x.from, 'sm')}<b>${esc(mNameFull(x.from))}${meTag(x.from)}</b></span><span class="xf-to">${svg('<path d="M5 12h13M13 6l6 6-6 6"/>', 16, 2.6)}</span><span class="xf-p">${avatar(x.to, 'sm')}<b>${esc(mNameFull(x.to))}${meTag(x.to)}</b></span></div>
    <div class="xf-line">
      <span class="xf-amt">${money(x.amount, unit)}${sub ? `<small>${sub}</small>` : ''}</span>
      <span class="xf-btns"><button class="xf-copy" data-act="copy-amt" data-v="${esc(fmt(x.amount))}" aria-label="Kopiuj kwotę">${svg('<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1"/>', 18)}</button>
      ${isOpen() ? `<button class="xf-ok2" data-act="mark-paid" data-from="${x.from}" data-to="${x.to}" data-amt="${x.amount}" data-cur="${unit}">${svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>', 16, 3)} Oddane</button>` : ''}</span>
    </div>
    ${payBox(x.to)}
    <button class="xf-req" data-act="pay-request" data-from="${x.from}" data-to="${x.to}" data-amt="${x.amount}" data-cur="${unit}">💬 Wyślij prośbę o zwrot</button>
  </section>`;
}
/** Karta osoby: imię w jednej linii, kwoty pod spodem. lines = [{v, cur}], total = bilans w zł (mały) */
function balCard(m, lines, paid, share, totalPLN) {
  const main = lines.find((l) => Math.abs(l.v) > 0.009) || lines[0];
  const sumPLN = totalPLN != null ? totalPLN : main.v;
  const cls = sumPLN > 0.009 ? 'pos' : sumPLN < -0.009 ? 'neg' : 'zero';
  const word = sumPLN > 0.009 ? 'otrzyma' : sumPLN < -0.009 ? 'odda' : 'na zero';
  const row = (label, v, cur, k = '') => `<div class="bc-l ${k} ${v > 0.009 ? 'pos' : v < -0.009 ? 'neg' : ''}"><span>${label}</span><b>${Math.abs(v) > 0.009 ? signed(v) : '0,00'}${NB}${esc(sym(cur))}</b></div>`;
  return `<div class="balcard ${cls}">
    <div class="bc-top">${avatar(m.id, 'sm')}<span class="bc-name"><b>${esc(m.name)}${meTag(m.id)}</b></span><span class="bc-word">${word}</span></div>
    <div class="bc-lines">
      ${lines.map((l) => row(l.cur === 'PLN' ? 'w złotówkach' : 'w ' + (l.cur === 'EUR' ? 'euro' : esc(l.cur)), l.v, l.cur)).join('')}
      ${totalPLN != null ? row('razem w zł', totalPLN, 'PLN', 'sum') : ''}
    </div>
    <div class="bc-foot"><span><small>Zapłacili</small><b>${money(paid, 'PLN')}</b></span><span><small>Udział w kosztach</small><b>${money(share, 'PLN')}</b></span></div>
  </div>`;
}
function viewSettle() {
  const t = S.trip;
  const f = foreign();
  const hasF = f !== 'PLN';
  const mode = hasF ? (S.settleMode === 'pln' ? 'pln' : 'split') : 'pln';
  const bAll = computeBalances(t, S.expenses);
  const done = S.expenses.filter((e) => e.type === 'transfer').sort((a, c) => (c.createdAt || 0) - (a.createdAt || 0));
  const allTr = settle(bAll.balance).length;
  const settled = isSettled(t, S.expenses) ? '' : `<section class="xfer done"><div class="xf-ok">${ico.check}</div><b>Wszyscy są rozliczeni</b><span>Nikt nikomu nic nie oddaje.</span></section>`;
  let body = '';
  if (mode === 'split') {
    const bF = computeBalances(t, S.expenses, { currency: f }), trF = settle(bF.balance);
    const bP = computeBalances(t, S.expenses, { currency: 'PLN' }), trP = settle(bP.balance);
    const trAll = settle(bAll.balance);
    body = `
    <p class="settle-note">Co płacone w ${f === 'EUR' ? 'euro' : esc(f)} – oddajecie w ${f === 'EUR' ? 'euro' : esc(f)}. Co w złotówkach – w złotówkach.</p>
    ${!trF.length && !trP.length ? settled : ''}
    ${trF.length ? `<div class="cur-head"><span class="cur-badge">${esc(sym(f))}</span><b>Do oddania w ${f === 'EUR' ? 'euro' : esc(f)}</b></div>${trF.map((x, i) => xferCard(x, f, i)).join('')}` : ''}
    ${trP.length ? `<div class="cur-head"><span class="cur-badge pl">zł</span><b>Do oddania w zł</b></div>${trP.map((x, i) => xferCard(x, 'PLN', i)).join('')}` : ''}
    <section class="sumpln">
      <div class="sp-h">Podsumowanie w złotówkach</div>
      ${trAll.length ? trAll.map((x) => `<div class="sp-r"><span>${esc(mNameFull(x.from))} → ${esc(mNameFull(x.to))}</span><b>${money(x.amount, 'PLN')}</b></div>`).join('') : '<div class="sp-r"><span>Wszyscy na zero</span><b>0,00 zł</b></div>'}
      <div class="sp-r tot"><span>Wydatki razem</span><b>${money(bAll.total, 'PLN')}</b></div>
      <div class="sp-k">kurs 1 ${esc(f)} = ${fmtRate(t.rate)} zł</div>
    </section>
    <div class="sec-title">Bilans uczestników</div>
    <div class="balcards">${(t.members || []).map((m) => balCard(m,
      [{ v: round2(bF.balance[m.id] || 0), cur: f }, { v: round2(bP.balance[m.id] || 0), cur: 'PLN' }],
      bAll.paid[m.id] || 0, bAll.share[m.id] || 0, round2(bAll.balance[m.id] || 0))).join('')}</div>`;
  } else {
    const tr = settle(bAll.balance);
    body = `
    ${tr.length ? `<div class="cur-head"><span class="cur-badge pl">zł</span><b>Kto komu oddaje</b></div>${tr.map((x, i) => xferCard(x, 'PLN', i)).join('')}` : settled}
    <div class="sec-title">Bilans uczestników</div>
    <div class="balcards">${(t.members || []).map((m) => balCard(m, [{ v: round2(bAll.balance[m.id] || 0), cur: 'PLN' }], bAll.paid[m.id] || 0, bAll.share[m.id] || 0, null)).join('')}
      <div class="bc-total"><span>Wydatki razem</span><b>${money(bAll.total, 'PLN')}</b></div></div>`;
  }
  return `
  <main class="page tab-pad settle">
    ${pageHead('Rozliczenie')}
    ${hasF ? `<div class="seg">
      <button class="${mode === 'split' ? 'on' : ''}" data-act="settle-mode" data-v="split">Osobno ${esc(sym(f))} i zł</button>
      <button class="${mode === 'pln' ? 'on' : ''}" data-act="settle-mode" data-v="pln">Wszystko w zł</button>
    </div>` : ''}
    ${isSettled(t, S.expenses) ? `<div class="banner ok settled-banner"><span class="okc">${ico.check}</span><span class="grow"><b>Wyjazd rozliczony</b><br>Wszystko spłacone – nikt nikomu nic nie jest winien.${isOpen() && isAdmin() ? ' Możesz go zakończyć niżej.' : ''}</span></div>`
      : isReopened(t, S.expenses) ? `<div class="banner warn"><span class="grow"><b>Nierozliczony</b><br>Po rozliczeniu doszły nowe wydatki. Poniżej, kto komu oddaje różnicę.</span></div>` : ''}
    ${body}
    ${done.length ? `<div class="sec-title">Już oddane</div><div class="xlist">${done.map((e) => `
      <div class="paid-row">${avatar(e.payer, 'sm')}<span class="grow"><b>${esc(mNameFull(e.payer))} → ${esc(mNameFull(e.recipient))}</b><span>${fmtDate(e.date)}</span></span>
        <span class="v">${money(e.amount, e.currency)}</span>${isOpen() ? `<button class="link danger" data-act="undo-paid" data-id="${esc(e.id)}">Cofnij</button>` : ''}</div>`).join('')}</div>` : ''}
    <div class="btnrow">
      <button class="btn primary" data-act="share-result">${ico.share} Wyślij</button>
      <button class="btn" data-act="pdf">${ico.pdf} PDF</button>
      <a class="btn" href="#/t/${esc(t.id)}/report">${ico.pie} Raport</a>
    </div>
    ${isOpen() && isAdmin() ? `<button class="btn" data-act="close-trip" data-remaining="${allTr}">${ico.check} Zakończ wyjazd (rozliczony)</button>` : !isOpen() && isAdmin() ? `<button class="btn" data-act="reopen">Otwórz wyjazd ponownie</button>` : ''}
  </main>${tripTabs('settle')}`;
}

// ------------------------------------------------------------ raport
function reportData() {
  const t = S.trip;
  const b = computeBalances(t, S.expenses);
  const cats = {};
  S.expenses.filter((e) => (e.type || 'shared') === 'shared').forEach((e) => {
    const k = e.category || 'Inne';
    if (!cats[k]) cats[k] = { name: k, sum: 0, n: 0, key: iconKey({ category: k, desc: e.desc }) };
    cats[k].sum += toPLN(e, t.rate); cats[k].n++;
  });
  const list = Object.values(cats).sort((a, c) => c.sum - a.sum);
  const palette = ['#3B82F6', '#F97316', '#EC4899', '#8B5CF6', '#14B8A6', '#EAB308', '#EF4444', '#22C55E', '#0EA5E9', '#64748B'];
  list.forEach((c, i) => { c.color = palette[i % palette.length]; });
  return { b, list };
}
function donut(list, total) {
  const R = 60, C = 2 * Math.PI * R;
  let off = 0;
  const segs = list.map((c) => {
    const len = total ? (c.sum / total) * C : 0;
    const s = `<circle cx="80" cy="80" r="${R}" fill="none" stroke="${c.color}" stroke-width="22" stroke-dasharray="${Math.max(0, len - 1.5)} ${C}" stroke-dashoffset="${-off}"/>`;
    off += len;
    return s;
  }).join('');
  return `<div class="donut"><svg viewBox="0 0 160 160" aria-hidden="true"><circle cx="80" cy="80" r="${R}" fill="none" stroke="var(--card2)" stroke-width="22"/>${segs}</svg>
    <div class="c"><b>${fmt0(total)} zł</b><span>Razem</span></div></div>`;
}
function reportBody() {
  const t = S.trip;
  const { b, list } = reportData();
  const tabs = ['Podsumowanie', 'Kategorie', 'Osoby'];
  let body = '';
  if (S.repTab === 0) {
    body = `
      <section class="card">
        ${list.length ? `<div class="donut-wrap">${donut(list, b.total)}
          <div class="legend">${list.slice(0, 7).map((c) => `<div><i style="background:${c.color}"></i><span>${esc(c.name)}</span><em>${b.total ? Math.round((c.sum / b.total) * 1000) / 10 : 0}%</em></div>`).join('')}</div></div>` : '<div class="empty">Brak wydatków do pokazania.</div>'}
      </section>
      <div class="sec-title">Wydatki na osobę</div>
      <section class="card"><div class="perperson">${(t.members || []).map((m) => `<div>${avatar(m.id, 'lg')}<span>${esc(m.name)}</span><b>${fmt(b.share[m.id] || 0)} zł</b></div>`).join('')}</div></section>`;
  } else if (S.repTab === 1) {
    const max = Math.max(1, ...list.map((c) => c.sum));
    body = list.length ? `<div class="list bars">${list.map((c) => `
      <div><span class="row" style="gap:10px"><span class="ei" style="width:36px;height:36px;display:flex;align-items:center;justify-content:center">${iconSvg(c.key, 18, 'currentColor')}</span><b>${esc(c.name)}</b><span class="muted small">${c.n}×</span></span>
        <b class="nowrap">${fmt(c.sum)} zł</b><span class="bar"><i style="width:${(c.sum / max) * 100}%;background:${c.color}"></i></span></div>`).join('')}</div>` : '<div class="empty">Brak wydatków.</div>';
  } else {
    body = `<div class="balcards">${(t.members || []).map((m) => balCard(m, [{ v: round2(b.balance[m.id] || 0), cur: 'PLN' }], b.paid[m.id] || 0, b.share[m.id] || 0, null)).join('')}</div>`;
  }
  return `
    <div class="seg swipe-tabs">${tabs.map((x, i) => `<button class="${S.repTab === i ? 'on' : ''}" data-act="rep-tab" data-v="${i}">${x}</button>`).join('')}</div>
    <div class="swipe-area stack">${body}</div>
    <button class="btn" data-act="pdf">${ico.pdf} Eksportuj raport PDF</button>`;
}
function viewReportsNav() {
  if (!S.route.code) return `<main class="page nav-pad"><header class="topbar left"><h1>Raporty</h1></header><div class="empty">Najpierw utwórz albo otwórz wyjazd.</div></main>${navbar('reports')}`;
  if (S.loading && !S.trip) return `<main class="page nav-pad center-page"><div class="spinner"></div></main>${navbar('reports')}`;
  if (!S.trip) return `<main class="page nav-pad"><header class="topbar left"><h1>Raporty</h1></header><div class="empty">Nie udało się wczytać wyjazdu.</div></main>${navbar('reports')}`;
  const hist = ls.get('history', []);
  return `
  <main class="page nav-pad">
    <header class="topbar left"><h1>Raport</h1></header>
    ${hist.length > 1 ? `<div class="rep-trips" role="group" aria-label="Wybierz wyjazd">${[...hist].sort((a, b) => (b.code === leadCode()) - (a.code === leadCode())).map((h) => `<button class="${h.code === S.trip.id ? 'on' : ''}" data-act="rep-pick" data-code="${esc(h.code)}">${h.code === leadCode() ? '<i>★</i>' : ''}${flagImg(h.country)}<span>${esc(h.title)}</span></button>`).join('')}</div>` : `<div class="label">${esc(S.trip.title)}</div>`}
    ${reportBody()}
  </main>${navbar('reports')}`;
}

// ------------------------------------------------------------ ustawienia (globalne)
const WSTYLES = [['navy', 'Ciemny'], ['dark', 'Grafit'], ['light', 'Jasny'], ['clear', 'Szkło'], ['blue', 'Niebieski'], ['violet', 'Fiolet'], ['teal', 'Morski'], ['sunset', 'Zachód']];
function viewSettings() {
  const th = themeSetting();
  const ws = ls.get('wstyle', 'navy');
  const last = ls.get('lastTrip', null);
  return `
  <main class="page nav-pad">
    <header class="topbar left"><h1>Ustawienia</h1></header>
    <div class="label">Pobierz aplikację – zeskanuj aparatem</div>
    <section class="card qrcard">
      <div class="qr2">
        <div class="qrt"><div class="qr" data-qr="${esc(APK_URL)}" role="img" aria-label="Kod QR – aplikacja na Androida"></div>
          <b>Android</b><span>plik APK do instalacji</span>
          <button class="btn sm" data-act="share-url" data-url="${esc(APK_URL)}" data-title="Wyjazdy – Android">${ico.share} Wyślij</button></div>
        <div class="qrt"><div class="qr" data-qr="${esc(WEB_URL)}" role="img" aria-label="Kod QR – strona dla iPhone"></div>
          <b>iPhone</b><span>otwórz w Safari i dodaj do ekranu</span>
          <button class="btn sm" data-act="share-url" data-url="${esc(WEB_URL)}" data-title="Wyjazdy – iPhone">${ico.share} Wyślij</button></div>
      </div>
    </section>
    <div class="label">Animacje (samolot, chmury)</div>
    <div class="seg">
      <button class="${ls.get('anim', true) !== false ? 'on' : ''}" data-act="anim" data-v="1">Włączone</button>
      <button class="${ls.get('anim', true) === false ? 'on' : ''}" data-act="anim" data-v="0">Wyłączone</button>
    </div>
    ${isNative ? `<div class="label">Aktualizacje</div>
    <div class="seg">
      <button class="${autoUpd() ? 'on' : ''}" data-act="auto-upd" data-v="1">Automatycznie</button>
      <button class="${autoUpd() ? '' : 'on'}" data-act="auto-upd" data-v="0">Pytaj mnie</button>
    </div>
    <p class="muted small seg-note">${autoUpd() ? 'Nowa wersja instaluje się sama, gdy aplikacja jest w tle – bez mrugania ekranu.' : 'Gdy pojawi się nowa wersja, zobaczysz przycisk „Zainstaluj”.'}</p>` : ''}
    <div class="label">Ikony wydatków</div>
    <div class="seg">
      <button class="${ls.get('icons', 'flat') !== 'emoji' ? 'on' : ''}" data-act="icons" data-v="flat">Proste</button>
      <button class="${ls.get('icons', 'flat') === 'emoji' ? 'on' : ''}" data-act="icons" data-v="emoji">Realistyczne 🚕☕</button>
    </div>
    <div class="label">Motyw aplikacji</div>
    <div class="seg">
      <button class="${th === 'system' ? 'on' : ''}" data-act="theme" data-v="system">Systemowy</button>
      <button class="${th === 'light' ? 'on' : ''}" data-act="theme" data-v="light">Jasny</button>
      <button class="${th === 'dark' ? 'on' : ''}" data-act="theme" data-v="dark">Ciemny</button>
    </div>
    ${isNative ? `<div class="label">Zdjęcie wyjazdu w widżecie</div>
    <div class="seg">
      <button class="${wpMode() === 'lead' ? 'on' : ''}" data-act="wphoto" data-v="lead">★ Wiodący</button>
      <button class="${wpMode() === 'all' ? 'on' : ''}" data-act="wphoto" data-v="all">Wszystkie</button>
      <button class="${wpMode() === 'none' ? 'on' : ''}" data-act="wphoto" data-v="none">Bez zdjęć</button>
    </div>
    <p class="muted small seg-note">${wpMode() === 'lead' ? 'Wiodący wyjazd (★) jest w widżecie pierwszy i ze zdjęciem, pozostałe na ciemnym tle.' : wpMode() === 'all' ? 'Każdy wyjazd w widżecie ma swoje zdjęcie.' : 'Wszystkie wyjazdy na ciemnym tle.'}</p>` : ''}
    <div class="label">Wygląd widżetów${isNative ? '' : ' (aplikacja Android)'}</div>
    <section class="card"><div class="swatches">${WSTYLES.map(([k, n]) => `<button class="sw ${ws === k ? 'on' : ''}" data-act="wstyle" data-v="${k}"><i class="w-${k}"></i>${n}</button>`).join('')}</div>
      <p class="muted small">Widżety dodasz, przytrzymując palec na ekranie głównym → Widżety → Wyjazdy.</p></section>
    <div class="label">Dostęp</div>
    <div class="list">
      <button class="setrow" data-act="access-help"><span class="si">${ico.users}</span><span class="grow">Odzyskaj wyjazdy<span class="sub">Po nowej instalacji lub zmianie telefonu</span></span>${ico.chev}</button>
      ${isMasterOn() ? `<a class="setrow" href="#/admin"><span class="si">${ico.key}</span><span class="grow">Administracja<span class="sub">Wszystkie wyjazdy, osoby i uprawnienia</span></span>${ico.chev}</a>`
      : `<button class="setrow" data-act="master-login"><span class="si">${ico.key}</span><span class="grow">Zaloguj jako administrator<span class="sub">Login i hasło właściciela aplikacji</span></span>${ico.chev}</button>`}
    </div>
    <div class="label">Aplikacja</div>
    <div class="list">
      <div class="setrow"><span class="si">${ico.info}</span><span class="grow">Wersja</span><span class="v">1.${APP_BUILD} · ${store.mode === 'demo' ? 'demo' : 'Firebase'}</span></div>
      ${isNative ? `<button class="setrow" data-act="check-update"><span class="si">${svg('<path d="M21 12a9 9 0 1 1-3-6.7L21 8M21 3v5h-5"/>', 20)}</span><span class="grow">Sprawdź aktualizację<span class="sub">${S.update ? `Dostępna wersja ${esc(S.update)} – pobierz APK` : S.apkHint ? `Aktualna ✓ · opcjonalnie nowsze widżety (APK ${esc(S.apkHint.tag)})` : S.updateReady ? (S.updateReady.ask ? `Wersja ${esc(S.updateReady.v)} gotowa – stuknij, aby zainstalować` : `Wersja ${esc(S.updateReady.v)} pobrana – włączy się sama`) : 'Nowe wersje instalują się same, bez ponownej instalacji'}</span></span>${ico.chev}</button>` : ''}
      ${isNative ? `<a class="setrow" href="${APK_URL}" target="_blank" rel="noopener"><span class="si">${ico.share}</span><span class="grow">Pobierz najnowszą wersję</span>${ico.chev}</a>` : `<a class="setrow" href="${APK_URL}" target="_blank" rel="noopener"><span class="si">${ico.share}</span><span class="grow">Aplikacja na Androida (APK)</span>${ico.chev}</a>`}
      <button class="setrow danger-row" data-act="app-logout"><span class="si">${ico.close}</span><span class="grow">Wyloguj<span class="sub">Czyści listę wyjazdów i uprawnienia na tym telefonie</span></span>${ico.chev}</button>
    </div>
  </main>${navbar('settings')}`;
}

// ------------------------------------------------------------ osoby
function usedMembers() {
  const used = new Set();
  S.expenses.forEach((e) => { used.add(e.payer); if (e.recipient) used.add(e.recipient); (e.splitAmong || []).forEach((x) => used.add(x)); Object.keys(e.shares || {}).forEach((x) => used.add(x)); });
  return used;
}
function inviteCard(t) {
  return `<section class="card">
      <div class="invite">
        <div id="qr" class="qr" role="img" aria-label="Kod QR zaproszenia"></div>
        <div class="grow stack" style="gap:8px">
          <span class="label">Kod wyjazdu</span>
          <span class="code-big">${esc(t.id)}</span>
          <div class="row" style="flex-wrap:wrap"><button class="btn primary sm" data-act="share-link">${ico.share} Wyślij link</button><button class="btn sm" data-act="copy-code">Kopiuj</button></div>
        </div>
      </div>
      <p class="muted small" style="margin:10px 0 0">Uczestnik otwiera link lub skanuje kod – dołącza i może dodawać wydatki.</p>
    </section>`;
}
const agoTxt = (ms) => {
  if (!ms) return '';
  const d = (Date.now() - ms) / 60000;
  if (d < 2) return 'teraz';
  if (d < 60) return Math.round(d) + ' min temu';
  const dt = new Date(ms), now = new Date();
  if (dt.toDateString() === now.toDateString()) return 'dziś ' + hhmm(ms);
  return dt.toLocaleDateString('pl-PL', { day: 'numeric', month: 'short' }) + ' ' + hhmm(ms);
};
// zwijane sekcje pamiętają, czy są rozwinięte – inaczej każde odświeżenie ekranu je zamyka
const detOpen = {};
document.addEventListener('toggle', (e) => { const d = e.target; if (d && d.tagName === 'DETAILS' && d.dataset.key) detOpen[d.dataset.key] = d.open; }, true);
const detKey = (k) => `data-key="${esc(k)}"${detOpen[k] ? ' open' : ''}`;
/** Lista osób/telefonów wyjazdu z rolami – wspólna dla zakładki Dostęp i Administracji. */
function accListHtml(t, joined, compact) {
  const admins = t.admins || [];
  const tm = (id) => (t.members || []).find((m) => m.id === id);
  const seen = new Set(joined.map((j) => j.uid));
  const self = seen.has(S.uid) || !(ls.get('me:' + t.id, null) || (S.trip && S.trip.id === t.id)) ? [] : [{ uid: S.uid, member: ls.get('me:' + t.id, '') || '', person: myPerson(t.id), device: ls.get('devNameOwn', '') || ls.get('devName2', '') || 'ten telefon', app: isNative ? 'aplikacja' : 'strona', seen: Date.now() }];
  if (self.length) seen.add(S.uid);
  const list = [...self, ...joined, ...admins.filter((u) => !seen.has(u)).map((u) => ({ uid: u, old: true }))];
  const myDev = ls.get('devName2', '') || '';
  const nm = (j) => j.person || (tm(j.member) || {}).name || j.name || '';
  const newest = {};
  list.forEach((j) => { if (!j.device) return; const k = nm(j) + '|' + j.device; if (!newest[k] || j.uid === S.uid || (newest[k].uid !== S.uid && (j.seen || 0) > (newest[k].seen || 0))) newest[k] = j; });
  const isPrev = (j) => j.device && newest[nm(j) + '|' + j.device] && newest[nm(j) + '|' + j.device].uid !== j.uid;
  const inactive = (j) => j.uid !== S.uid && (j.old || isPrev(j) || !j.seen || Date.now() - j.seen > 30 * 86400000);
  list.sort((a, b) => ((b.uid === S.uid) - (a.uid === S.uid)) || nm(a).localeCompare(nm(b), 'pl') || ((b.seen || 0) - (a.seen || 0)));
  const row = (j) => {
    const me = j.uid === S.uid, m = tm(j.member), role = roleOf(t, j.uid), prev = isPrev(j);
    const who = nm(j) || (j.old ? 'Organizator' : 'Nie wybrano osoby');
    const grp = j.person && m && m.name !== j.person ? m.name : '';
    const live = me || (!prev && j.seen && Date.now() - j.seen < 86400000);
    const sub = j.old ? 'nieznany telefon (sprzed aktualizacji)' : [j.label ? '„' + j.label + '”' : '', prettyDev(j.device), j.app, me ? 'ten telefon' : agoTxt(j.seen)].filter(Boolean).join(' · ');
    return `<div class="acc-row ${role === 'blocked' ? 'is-blocked' : ''}"><div class="acc-head"><span class="acc-dot ${live ? "on" : ""}" title="${live ? 'aktywny w ostatniej dobie' : 'nieaktywny'}"></span>
        <span class="grow" ${j.old || me ? '' : `data-act="acc-label" data-code="${esc(t.id)}" data-uid="${esc(j.uid)}" role="button"`}><b>${esc(who)}</b>${grp ? `<span class="acc-grp">${esc(grp)}</span>` : ''}${me ? '<i class="acc-tag me">TY</i>' : ''}${prev ? '<i class="acc-tag warn">POPRZEDNIA INSTALACJA</i>' : ''}<span class="sub">${esc(sub)}</span></span>
        ${me ? roleTag(role, role !== 'org' && isMasterOn() ? ' · ADMIN' : '') : ''}</div>
        ${me ? '' : `${roleSeg(t.id, j.uid, role)}<button class="acc-del" data-act="acc-remove" data-code="${esc(t.id)}" data-uid="${esc(j.uid)}">Usuń z listy</button>`}</div>`;
  };
  const act = list.filter((j) => !inactive(j)), ina = list.filter(inactive);
  return (act.length ? act.map(row).join('') : '<p class="muted small">Nikt jeszcze nie otworzył wyjazdu w nowej wersji.</p>')
    + (ina.length ? `<details class="acc-inactive" ${detKey('ina:' + t.id)}><summary>Nieaktywne i stare (${ina.length})</summary>${ina.map(row).join('')}</details>` : '');
}
function viewAccess() {
  const t = S.trip, admin = isAdmin(), real = isRealAdmin();
  if (admin) { ensureAdminKey(); loadJoined(); }
  const admins = t.admins || [];
  const joined = S.joined && S.joined.code === t.id ? S.joined.list : null;
  const rows = admin && joined ? accListHtml(t, joined) : '';
  return `
  <main class="page tab-pad">
    ${pageHead('Dostęp')}
    <section class="card me-card">${meId() ? avatar(meId(), 'md') : `<span class="acc-ph">${ico.user}</span>`}<span class="grow"><span class="muted small">Na tym telefonie</span><b>${esc(myPerson(t.id) || (member(meId()) || {}).name || 'nie wybrano osoby')}</b>${myPerson(t.id) && member(meId()) ? `<span class="muted small">${esc(member(meId()).name)}</span>` : ''}</span><button class="btn sm" data-act="who-change">Zmień</button></section>
    <button class="me-dev" data-act="dev-rename">📱 ${esc(prettyDev(ls.get('devNameOwn', '') || ls.get('devName2', '') || 'ten telefon'))} · ${isNative ? 'aplikacja' : 'strona'}<span>Zmień nazwę telefonu</span></button>
    <div class="sec-title">1. Zaproś uczestników</div>
    ${inviteCard(t)}
    ${admin ? `
    <div class="sec-title">2. Osoby z dostępem</div>
    <section class="card acc-list">
      ${ROLE_LEGEND}
      ${isMasterOn() && !real ? `<div class="banner info sos-banner">🛡 Jako administrator aplikacji masz tu uprawnienia organizatora.</div>` : ''}
      ${joined ? (rows || '<p class="muted small">Nikt jeszcze nie dołączył.</p>') : '<p class="muted small">Wczytywanie…</p>'}
      ${S.joined && S.joined.code === t.id && S.joined.err ? '<p class="banner warn small">Nie udało się wczytać listy urządzeń. Administrator musi opublikować aktualne reguły w Firebase.</p>' : ''}
      <p class="muted small" style="margin:10px 0 0">Telefon pojawia się tu sam, gdy ktoś otworzy wyjazd. Stuknij nazwę, żeby ją podpisać (np. „telefon Agi”). Po odebraniu roli organizatora kod organizatora zmienia się na nowy.</p>
    </section>
    <div class="sec-title">3. Kod organizatora</div>
    <section class="card org-card">
      <p class="muted small" style="margin-top:0"><b style="color:var(--warn)">Zapisz go.</b> Przywraca uprawnienia po zmianie telefonu lub ponownej instalacji. Możesz też wysłać go osobie, która ma zostać organizatorem.</p>
      <div class="code-big center">${esc(S.adminKey || '…')}</div>
      <div class="org-btns">
        <button class="btn" data-act="copy-admin-key">📋 Kopiuj kod</button>
        <button class="btn" data-act="share-admin">📤 Wyślij kod</button>
      </div>
    </section>` : `
    <div class="sec-title">2. Uprawnienia organizatora</div>
    <section class="card org-card">
      <label for="admin-key"><b>🔒 Nie jesteś organizatorem</b></label>
      <p class="muted small">Ustawienia, osoby i rozliczenie zmienia organizator. Może Ci nadać uprawnienia w zakładce Dostęp albo wysłać kod organizatora – wpisz go lub wklej całą wiadomość:</p>
      <div class="row"><input id="admin-key" class="input code" placeholder="XXXX-XXXX" autocapitalize="characters" autocomplete="off"><button class="btn primary" style="flex:none" data-act="claim-admin">OK</button></div>
      <button class="btn outline" data-act="org-request">🙋 Poproś o uprawnienia</button>
    </section>`}
  </main>${tripTabs('access')}`;
}
let joinedLoading = false;
function loadJoined(force) {
  const code = S.trip && S.trip.id;
  if (!code || joinedLoading) return;
  if (!force && S.joined && S.joined.code === code && Date.now() - S.joined.at < 30000) return;
  joinedLoading = true;
  store.listJoined(code).then((list) => { S.joined = { code, list, at: Date.now() }; }).catch(() => { S.joined = { code, list: [], at: Date.now(), err: true }; })
    .finally(() => { joinedLoading = false; scheduleRender(); });
}
// kody modeli Samsunga → nazwy handlowe (przeglądarka podaje tylko kod, np. SM-S931B)
const GALAXY = { S931: 'S25', S936: 'S25+', S938: 'S25 Ultra', S937: 'S25 Edge', S731: 'S25 FE', S921: 'S24', S926: 'S24+', S928: 'S24 Ultra', S721: 'S24 FE',
  S911: 'S23', S916: 'S23+', S918: 'S23 Ultra', S711: 'S23 FE', S901: 'S22', S906: 'S22+', S908: 'S22 Ultra', G991: 'S21', G996: 'S21+', G998: 'S21 Ultra', G990: 'S21 FE',
  A566: 'A56', A556: 'A55', A546: 'A54', A536: 'A53', A528: 'A52s', A525: 'A52', A526: 'A52 5G', A515: 'A51', A366: 'A36', A356: 'A35', A346: 'A34', A336: 'A33', A326: 'A32', A256: 'A25', A266: 'A26', A245: 'A24', A236: 'A23', A166: 'A16', A165: 'A16', A156: 'A15', A155: 'A15', A146: 'A14', A145: 'A14', A135: 'A13', A137: 'A13',
  F966: 'Z Fold7', F956: 'Z Fold6', F946: 'Z Fold5', F936: 'Z Fold4', F766: 'Z Flip7', F741: 'Z Flip6', F731: 'Z Flip5', F721: 'Z Flip4', M556: 'M55', M346: 'M34', X710: 'Tab S9', X810: 'Tab S9+', X910: 'Tab S9 Ultra', X510: 'Tab S9 FE' };
function prettyDev(d) {
  if (!d) return d;
  return String(d).replace(/(?:Android |Samsung )?SM-([A-Z]\d{3})[A-Z0-9/]*/g, (m, code) => GALAXY[code] ? 'Galaxy ' + GALAXY[code] : m)
    .replace(/\(\s*Galaxy ([^)]+)\)/, (m, g, off, str) => (str.indexOf('Galaxy ' + g) < off ? '' : m)).replace(/\s+\(\s*\)/, '').trim();
}
async function deviceLabel() {
  const own = ls.get('devNameOwn', '');
  if (own) return own;
  let d = ls.get('devName2', null);
  if (d) return d;
  const cap = (x) => x ? x.charAt(0).toUpperCase() + x.slice(1) : '';
  const ua = navigator.userAgent;
  const os = /iPhone|iPad/.test(ua) ? 'iPhone' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows' : /Mac/.test(ua) ? 'Mac' : 'Komputer';
  const di = await deviceInfo();
  if (di && (di.name || di.model)) {
    const model = [cap(di.maker), di.model].filter(Boolean).join(' ');
    d = di.name && di.name !== di.model ? di.name + (model ? ' (' + model + ')' : '') : model;
  } else {
    let model = '';
    try { const h = await navigator.userAgentData?.getHighEntropyValues?.(['model']); model = (h && h.model) || ''; } catch (e) {}
    if (!model) { const m = ua.match(/Android [\d.]+; ([^;)]+?)(?: Build\/[^;)]*)?[;)]/); if (m && m[1].trim() !== 'K') model = m[1].trim(); }
    d = model ? os + ' ' + model : os;
  }
  ls.set('devName2', d);
  return d;
}
// rejestr: każde urządzenie zapisuje się w wyjeździe (kto, na czym, kiedy ostatnio) – raz dziennie albo po zmianie osoby
const personsOf = (m) => String((m && m.name) || '').split(/\s+i\s+|\s*,\s*|\s*&\s*|\s+oraz\s+/i).map((x) => x.trim()).filter(Boolean);
const myPerson = (code) => ls.get('who:' + code, '') || '';
/** „Kim jesteś?” – wybór osoby (także jednej z pary); zapisuje się w rejestrze urządzeń wyjazdu. */
async function whoDialog(onlyMember) {
  const t = S.trip; if (!t) return;
  const ms = onlyMember ? (t.members || []).filter((m) => m.id === onlyMember) : (t.members || []);
  const me = meId(), who = myPerson(t.id);
  const btns = ms.map((m) => {
    const ps = personsOf(m);
    return (ps.length > 1 ? ps : [m.name]).map((p) => `<button class="opt who-opt ${m.id === me && (ps.length < 2 || p === who) ? 'on' : ''}" data-act="who-pick" data-id="${esc(m.id)}" data-p="${esc(ps.length > 1 ? p : '')}">${avatar(m.id)}<span class="grow"><b>${esc(p)}</b>${ps.length > 1 ? `<span>${esc(m.name)}</span>` : ''}</span></button>`).join('');
  }).join('');
  await ask({ tone: 'info', icon: 'info', title: onlyMember ? 'Która to osoba?' : 'Kim jesteś?', cancel: onlyMember ? 'Pomiń' : 'Anuluj', noOk: true,
    html: `<p class="muted small" style="margin:0 0 10px">Organizator zobaczy w zakładce Dostęp, kto korzysta z tego telefonu. Możesz to zmienić w każdej chwili.</p><div class="who-list">${btns}</div>` });
}
const roleOf = (trip, uid) => (trip.admins || []).includes(uid) ? 'org' : (trip.blocked || []).includes(uid) ? 'blocked' : 'member';
const ROLE_TXT = { blocked: 'Bez dostępu', member: 'Uczestnik', org: 'Organizator' };
function roleSeg(code, uid, role) {
  return `<div class="role-seg" role="group" aria-label="Uprawnienia">${['blocked', 'member', 'org'].map((r) => `<button class="${r === role ? 'on r-' + r : ''}" data-act="set-role" data-code="${esc(code)}" data-uid="${esc(uid)}" data-r="${r}">${ROLE_TXT[r]}</button>`).join('')}</div>`;
}
const ROLE_LEGEND = `<div class="role-legend"><span><b>Uczestnik</b> widzi wyjazd i dodaje wydatki.</span><span><b>Organizator</b> – dodatkowo ustawienia, osoby, rozliczenie i usuwanie.</span><span><b>Bez dostępu</b> – nie widzi wyjazdu i nie dodaje wydatków.</span></div>`;
// organizator zapisuje w wyjeździe, czy wszystko jest oddane – Administracja widzi to bez wczytywania wydatków
let settledSyncing = false;
function syncSettled() {
  const t = S.trip;
  if (!t || settledSyncing || S.loading || !isAdmin() || !S.meta || S.meta.cache) return;
  const v = !!settledNow(), st = curStage();
  if (!!t.settled === v && t.stage === st) return;
  settledSyncing = true;
  store.updateTrip(t.id, { settled: v, stage: st }).catch(() => {}).finally(() => { settledSyncing = false; });
}
let touchBusy = false;
const touchedNow = new Set();
function touchJoined() {
  const t = S.trip;
  if (!t || !S.uid || !store.touchJoined) return;
  const me = ls.get('me:' + t.id, null), m = me && member(me), person = myPerson(t.id);
  const sig = (me || '') + '|' + person + '|' + new Date().toISOString().slice(0, 10) + '|' + (ls.get('devNameOwn', '') || ls.get('devName2', '') || '');
  if ((ls.get('jn:' + t.id, '') === sig && touchedNow.has(t.id)) || touchBusy) return;
  touchedNow.add(t.id); ls.set('jn:' + t.id, '');
  touchBusy = true;
  deviceLabel().then((device) => {
    const sig2 = (me || '') + '|' + person + '|' + new Date().toISOString().slice(0, 10) + '|' + device;
    if (ls.get('jn:' + t.id, '') === sig2) return;
    ls.set('jn:' + t.id, sig2);
    return store.touchJoined(t.id, { member: me || '', name: m ? m.name : '', person, device, app: isNative ? 'aplikacja' : 'strona' }).catch(() => ls.set('jn:' + t.id, ''));
  }).finally(() => { touchBusy = false; });
}
const hhmm = (ms) => new Date(ms).toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' });
function viewPeople() {
  const t = S.trip, me = meId(), admin = isAdmin();
  return `
  <main class="page tab-pad">
    ${pageHead('Osoby')}
    <div class="list">${(t.members || []).map((m) => `
      <button class="mrow" data-act="member" data-id="${m.id}">${avatar(m.id, 'md')}
        <span class="grow"><b>${esc(m.name)}${m.id === me ? ' (Ty)' : ''}</b>${memberTag(m)}<span>${memberWeight(m) === 1 ? '1 osoba' : 'liczona za ' + memberWeight(m) + ' osoby'}</span></span>${ico.chev}</button>`).join('')}</div>
    <p class="hint">Stuknij osobę: zdjęcie, imię, liczba osób</p>
    ${admin && isOpen() ? `<section class="card"><b style="font-size:16px">Dodaj osobę lub parę</b>${addMemberForm('pm')}</section>` : ''}
    <div class="list">
      <a class="setrow" href="#/t/${esc(t.id)}/access"><span class="si">${ico.key}</span><span class="grow">Zaproś i nadaj uprawnienia<br><span class="muted small">link, kod QR, organizatorzy, podłączone urządzenia</span></span>${ico.chev}</a>
      <a class="setrow" href="#/t/${esc(t.id)}/edit"><span class="si">${ico.gear}</span><span class="grow">Ustawienia wyjazdu<br><span class="muted small">nazwa, waluta, kurs, zdjęcie, kategorie</span></span>${ico.chev}</a>
      <a class="setrow" href="#/t/${esc(t.id)}/report"><span class="si">${ico.pie}</span><span class="grow">Raport wydatków</span>${ico.chev}</a>
    </div>
  </main>${tripTabs('people')}`;
}
function renderMemberSheet() {
  const id = S.msheet, m = id && S.trip ? member(id) : null;
  if (!m) { S.msheet = null; return; }
  const admin = isAdmin() && isOpen(), me = meId();
  const used = usedMembers();
  $('#picker-root').innerHTML = `<div class="overlay" data-act="msheet-close"></div>
  <div class="picker msheet" role="dialog" aria-modal="true" aria-label="${esc(m.name)}"><div class="grip"></div>
    ${avatar(m.id, 'xl')}
    <h3>${esc(m.name)}</h3><p class="muted">${memberWeight(m) === 1 ? '1 osoba' : 'para / grupa · ' + memberWeight(m) + ' osoby'}${m.id === me ? ' · to Ty' : ''}</p>
    <div class="acts">
      ${admin ? `<label class="act">${ico.cam} ${m.photo ? 'Zmień zdjęcie' : 'Dodaj zdjęcie'}<input type="file" accept="image/*" hidden data-change="member-photo" data-id="${m.id}"></label>
      ${m.photo ? `<button class="del" data-act="member-photo-del" data-id="${m.id}">${ico.trash} Usuń zdjęcie</button>` : ''}
      <button data-act="rename" data-id="${m.id}">${ico.edit} Zmień imię</button>
      <button data-act="pay-edit" data-id="${m.id}">🏦 Dane do przelewu${m.bank || m.blik ? ' ✓' : ''}</button>` : ''}
      ${m.id !== me ? `<button data-act="pick-me" data-id="${m.id}">${ico.user} To ja</button>` : ''}
    </div>
    ${admin ? `<div class="wgt"><span>Liczba osób</span><span class="stepper"><button data-act="weight" data-id="${m.id}" data-d="-1" aria-label="Mniej">−</button><b>${memberWeight(m)}</b><button data-act="weight" data-id="${m.id}" data-d="1" aria-label="Więcej">+</button></span></div>` : '<p class="muted small">Zdjęcie, imię i liczbę osób zmienia organizator wyjazdu.</p>'}
    ${admin && !used.has(m.id) ? `<button class="btn danger sm" style="align-self:center" data-act="remove-member" data-id="${m.id}">Usuń z wyjazdu</button>` : ''}
    <button class="btn" data-act="msheet-close">Gotowe</button>
  </div>`;
}

// ------------------------------------------------------------ edycja wyjazdu
function tripReady(code, k) {
  S.adminKey = k;
  ask({ tone: 'ok', icon: 'ok', title: 'Wyjazd utworzony', cancel: 'Gotowe', noOk: true,
    html: `<div class="ready">
      <div class="rd-step"><i>1</i><div><b>Zaproś uczestników</b><span>Wyślij link – każdy dołączy jednym stuknięciem.</span>
        <button class="btn primary" data-act="share-link">${ico.share} Wyślij zaproszenie</button></div></div>
      <div class="rd-step"><i>2</i><div><b>Zapisz kod organizatora</b><span>Przywróci Ci uprawnienia po zmianie telefonu.</span>
        <div class="code-big">${esc(k)}</div>
        <div class="org-btns"><button class="btn" data-act="copy-admin-key">Kopiuj kod</button><button class="btn" data-act="share-admin">Wyślij kod</button></div></div></div>
      <p class="muted small">Wszystko to znajdziesz później w zakładce <b>Dostęp</b>.</p></div>` });
}
/** Kod organizatora z zaproszenia (?org=) albo zapamiętany na telefonie → uprawnienia organizatora same wracają. */
let orgClaiming = false;
async function autoClaimOrg(trip) {
  if (orgClaiming || !trip || (trip.admins || []).includes(S.uid)) return;
  const key = ls.get('pendingOrg:' + trip.id, null) || ls.get('orgKey:' + trip.id, null);
  if (!key) return;
  orgClaiming = true;
  const ok = await store.claimAdmin(trip.id, key, trip).catch(() => false);
  orgClaiming = false;
  try { localStorage.removeItem('pendingOrg:' + trip.id); } catch (e) {}
  if (ok) { ls.set('orgKey:' + trip.id, key); toast('Jesteś organizatorem tego wyjazdu 🔑', 3500); }
  else { try { localStorage.removeItem('orgKey:' + trip.id); } catch (e) {} }
}
function ensureAdminKey() {
  if (!S.trip || !isAdmin() || S.adminKey || S.adminKeyLoading) return;
  S.adminKeyLoading = true;
  store.getAdminKey(S.trip.id).then((k) => { S.adminKey = k; if (k) ls.set('orgKey:' + S.trip.id, k); S.adminKeyLoading = false; scheduleRender(); }).catch(() => { S.adminKeyLoading = false; });
}
function viewEdit() {
  const t = S.trip, admin = isAdmin(), me = meId();
  const used = new Set();
  S.expenses.forEach((e) => { used.add(e.payer); if (e.recipient) used.add(e.recipient); (e.splitAmong || []).forEach((x) => used.add(x)); Object.keys(e.shares || {}).forEach((x) => used.add(x)); });
  const c = t.cover || {};
  const ckey = 'trip:' + t.id + ':' + coverSig(t);
  return `
  <main class="page">
    ${subTop('Ustawienia wyjazdu')}
    <div class="sec-title">Okładka</div>
    <section class="card">
      ${photoBox(ckey, t.country, 'coverbox')}</div>
      ${myCover(t.id) ? `<div class="banner info mycover"><span><b>Masz własne zdjęcie</b> – widzisz je tylko Ty, inni widzą wspólne.</span><button class="btn sm" data-act="cover-my-reset">Wróć do wspólnego zdjęcia</button></div>` : ''}
      <div class="cover-pick">
        ${admin ? `<button class="${!c.type || c.type === 'place' ? 'on' : ''}" data-act="cover-auto">${ico.pin}Zdjęcie miejsca</button>` : ''}
        <label class="${c.type === 'photo' || myCover(t.id) ? 'on' : ''}">${ico.photo}Własne<input type="file" accept="image/*" data-change="cover-file" hidden></label>
        ${admin ? `<button class="${c.type === 'art' ? 'on' : ''}" data-act="cover-art">${ico.brush}Rysunek</button>` : ''}
      </div>
      ${admin ? `<div class="row"><input id="cv-place" class="input" placeholder="Miejsce, np. Rimini" value="${esc(c.query || '')}" enterkeyhint="search" data-enter="cover-place"><button class="btn primary" style="flex:none" data-act="cover-place">Szukaj</button></div>
      <p class="muted small">Puste pole = typowe zdjęcie kraju. Zdjęcia z Wikipedii (Wikimedia Commons). Własne zdjęcie możesz wykadrować i ustawić dla wszystkich albo tylko u siebie.</p>`
      : '<p class="muted small">Własne zdjęcie ustawisz tylko u siebie – inni zostaną przy wspólnym.</p>'}
    </section>
    ${admin ? `
    <div class="sec-title">Ustawienia wyjazdu</div>
    <section class="card">
      <label class="field-label" for="st-title">Nazwa</label>
      <input id="st-title" class="input" value="${esc(t.title)}">
      <div class="grid2">
        <div class="stack" style="gap:10px"><label class="field-label" for="st-country">Kraj</label><select id="st-country" class="input">${countryOptions(t.country)}</select></div>
        <div class="stack" style="gap:10px"><label class="field-label" for="st-currency">Waluta</label><select id="st-currency" class="input">${CURRENCIES.map((x) => `<option ${x === t.currency ? 'selected' : ''}>${x}</option>`).join('')}</select></div>
      </div>
      <label class="field-label" for="st-rate">Kurs: 1 ${esc(foreign())} = ? zł</label>
      <div class="row"><input id="st-rate" class="input" type="number" step="any" inputmode="decimal" value="${t.rate}" ${isOpen() ? '' : 'disabled'}>${isOpen() ? '<button class="btn" style="flex:none" data-act="nbp">Kurs NBP</button>' : ''}</div>
      <p class="muted small">${t.rateDate ? 'Kurs z ' + esc(t.rateDate) + (t.rateSource ? ' (' + esc(t.rateSource) + ')' : '') : ''}</p>
      <label class="field-label" for="st-cats">Kategorie (jedna w linii)</label>
      <textarea id="st-cats" class="input" rows="5">${esc((t.categories || DEFAULT_CATEGORIES).join('\n'))}</textarea>
      <button class="btn primary" data-act="save-settings">Zapisz ustawienia</button>
    </section>
    <button class="btn danger" data-act="delete-trip">Usuń cały wyjazd</button>` : `
    <section class="card"><p class="muted small" style="margin:0">Nazwę, walutę, kurs i kategorie zmienia organizator. Uprawnienia: zakładka <a href="#/t/${esc(t.id)}/access">Dostęp</a>.</p></section>`}
    <button class="btn ghost" data-act="forget" data-code="${esc(t.id)}">Usuń wyjazd z mojej listy</button>
  </main>`;
}
function inviteUrl() { return (isNative ? WEB_URL : location.origin + location.pathname) + '?join=' + encodeURIComponent(S.trip.id); }
function drawQrs() {
  if (typeof window.qrcode !== 'function') return;
  document.querySelectorAll('[data-qr]').forEach((el) => {
    if (el.firstChild) return;
    try { const qr = window.qrcode(0, 'M'); qr.addData(el.dataset.qr); qr.make(); el.innerHTML = qr.createSvgTag({ cellSize: 3, margin: 0, scalable: true }); } catch (e) {}
  });
}
function drawQr() {
  const el = $('#qr');
  if (!el || typeof window.qrcode !== 'function') return;
  try { const qr = window.qrcode(0, 'M'); qr.addData(inviteUrl()); qr.make(); el.innerHTML = qr.createSvgTag({ cellSize: 3, margin: 0, scalable: true }); } catch (e) {}
}

// ============================================================ dodawanie wydatku
function reopenedBanner() {
  return `<a class="banner warn reopened" href="#/t/${esc(S.trip.id)}/settle"><span class="grow"><b>Nierozliczony</b><br>Po rozliczeniu doszły nowe wydatki – trzeba oddać różnicę.</span><span class="v">Zobacz ›</span></a>`;
}
function lockedBanner(big) {
  const t = S.trip;
  return `<section class="locked ${big ? 'big' : ''}">
    <span class="okc">${ico.check}</span>
    <b>Wyjazd rozliczony</b>
    <span>Wszystko spłacone – nikt nikomu nic nie jest winien. Dodawanie wydatków jest zablokowane.</span>
    ${big ? `<a class="btn primary" href="#/t/${esc(t.id)}/settle">Zobacz rozliczenie</a>` : ''}
    <button class="link" data-act="unlock-add">Zapomnieliście o wydatku? Dodaj mimo to</button>
  </section>`;
}
function openAdd(currency) {
  if (!S.trip || !isOpen()) return;
  if (!canAdd()) { toast('Wyjazd rozliczony – dodawanie zablokowane'); return; }
  const me = meId(), t = S.trip;
  const cur = currency === 'foreign' ? foreign() : currency || ls.get('lastCur:' + t.id, foreign());
  S.add = {
    mode: 'add', id: null, amount: '', currency: foreign() === 'PLN' ? 'PLN' : cur,
    category: null, desc: '', note: '', date: todayISO(),
    payer: me && member(me) ? me : t.members[0]?.id,
    split: 'equal', among: t.members.map((m) => m.id), shares: {}, recipient: null
  };
  renderAdd();
}
// ============================================================ okna potwierdzenia (zamiast systemowych)
const DLG_IC = {
  warn: svg('<path d="M12 3.5l9.5 16.5h-19z"/><path d="M12 10v4.5M12 17.4v.1"/>', 28, 2.2),
  danger: svg('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>', 28, 2),
  ok: svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>', 28, 2.8),
  info: svg('<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.6v.1"/>', 28, 2.2),
  edit: svg('<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>', 28, 2)
};
let dlgDone = null;
/** Ładne okno: ask({ tone, title, text, ok, cancel, input, confirmWord }) → true/false albo tekst (gdy input). */
function ask(o) {
  if (dlgDone) dlgDone(null);
  const tone = o.tone || 'info';
  let root = document.getElementById('dlg-root');
  if (!root) { root = document.createElement('div'); root.id = 'dlg-root'; document.body.appendChild(root); }
  const inp = o.input || o.confirmWord;
  root.innerHTML = `<div class="dlg-ov" data-dlg="0"></div>
    <div class="dlg tone-${tone}" role="alertdialog" aria-modal="true" aria-labelledby="dlg-t">
      <div class="dlg-ic">${DLG_IC[o.icon || tone] || DLG_IC.info}</div>
      <h3 id="dlg-t">${esc(o.title)}</h3>
      ${o.html || (o.text ? `<p>${esc(o.text)}</p>` : '')}
      ${inp ? `<input id="dlg-in" class="dlg-in" autocomplete="off" ${o.confirmWord ? `placeholder="Wpisz ${esc(o.confirmWord)}"` : `value="${esc(o.input.value || '')}" placeholder="${esc(o.input.placeholder || '')}"`}>` : ''}
      <div class="dlg-btns">
        <button class="btn dlg-cancel" data-dlg="0">${esc(o.cancel || 'Anuluj')}</button>
        ${o.noOk ? '' : `<button class="btn dlg-ok ${tone === 'danger' ? 'is-danger' : tone === 'warn' ? 'is-warn' : 'primary'}" data-dlg="1" ${o.confirmWord ? 'disabled' : ''}>${esc(o.ok || 'OK')}</button>`}
      </div>
    </div>`;
  requestAnimationFrame(() => root.classList.add('show'));
  const field = root.querySelector('#dlg-in'), okBtn = root.querySelector('.dlg-ok');
  if (field) {
    setTimeout(() => { field.focus(); if (!o.confirmWord) field.select(); }, 60);
    field.addEventListener('input', () => { if (o.confirmWord) okBtn.disabled = field.value.trim().toUpperCase() !== o.confirmWord.toUpperCase(); });
    field.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !okBtn.disabled) okBtn.click(); });
  }
  return new Promise((res) => {
    dlgDone = (v) => {
      dlgDone = null; root.classList.remove('show');
      setTimeout(() => { if (!dlgDone) root.innerHTML = ''; }, 180);
      res(v);
    };
    root.onclick = (e) => {
      const b = e.target.closest('[data-dlg]');
      if (!b || b.disabled) return;
      e.stopPropagation();
      if (b.dataset.dlg !== '1') return dlgDone && dlgDone(o.input ? null : false);
      dlgDone && dlgDone(o.input ? field.value.trim() : true);
    };
  });
}
const NIEROZ = 'Wyjazd dostanie status „Nierozliczony”, dopóki nie oddacie sobie różnicy.';

async function openEdit(id) {
  const e = S.expenses.find((x) => x.id === id);
  if (!e) return;
  if (!isOpen()) { toast('Wyjazd zakończony – tylko podgląd'); return; }
  if (settledNow() && S.addUnlocked !== S.trip.id) {
    if (!await ask({ tone: 'warn', icon: 'edit', title: 'Wyjazd jest rozliczony', text: 'Zmiana tego wydatku zmieni rozliczenie. ' + NIEROZ, ok: 'Edytuj mimo to' })) return;
    S.addUnlocked = S.trip.id;
  }
  const t = S.trip, type = e.type || 'shared';
  const among = Array.isArray(e.splitAmong) && e.splitAmong.length ? e.splitAmong : t.members.map((m) => m.id);
  S.add = {
    mode: 'edit', id, amount: String(e.amount).replace('.', ','), currency: e.currency,
    category: e.category || null, desc: e.desc || '', note: e.note || '', date: e.date || todayISO(), payer: e.payer,
    split: type === 'loan' ? 'loan' : type === 'transfer' ? 'transfer' : e.shares ? 'custom' : among.length === t.members.length ? 'equal' : 'some',
    among, shares: e.shares ? Object.fromEntries(Object.entries(e.shares).map(([k, v]) => [k, String(v).replace('.', ',')])) : {}, recipient: e.recipient || null,
    rc: e.receipt ? { state: 'existing' } : { state: 'none' }
  };
  S.add.orig = editSig(S.add);
  renderAdd();
  if (e.receipt) loadReceipt(e.id).then((d) => { if (d && S.add && S.add.id === e.id) renderAdd(); });
}
// ------------------------------------------------------------ paragony
const RC = {}; // pamięć zdjęć paragonów w tej sesji (id wydatku → zdjęcie)
async function loadReceipt(id) {
  const e = S.expenses.find((x) => x.id === id);
  if (e && e.rcpt) return e.rcpt;                              // zdjęcie zapisane przy wydatku (zawsze aktualne)
  if (e && !e.receipt) return null;
  if (RC[id]) return RC[id];
  try { const d = await store.getReceipt(S.trip.id, id); if (d) RC[id] = d; return d; } catch (err) { return null; }
}
function rcptBlock(a) {
  if (a.split === 'transfer') return '';
  const r = a.rc || { state: 'none' };
  const has = r.state === 'new' || r.state === 'existing';
  if (!has) return `<div class="rcpt none"><span class="rc-lab">Paragon</span>
    <label class="rc-btn">📷 Zrób zdjęcie<input type="file" accept="image/*" capture="environment" data-change="rcpt-file" hidden></label>
    <label class="rc-btn">🖼️ Z galerii<input type="file" accept="image/*" data-change="rcpt-file" hidden></label></div>`;
  const ex = S.expenses.find((x) => x.id === a.id);
  const src = r.state === 'new' ? r.data : (ex && ex.rcpt) || RC[a.id];
  return `<div class="rcpt"><button class="rc-thumb" data-act="rcpt-view" aria-label="Powiększ paragon">${src ? `<img id="rcpt-img" src="${src}" alt="Paragon">` : '<span class="rc-load">Wczytuję…</span>'}</button>
    <span class="grow"><b>Paragon 📎</b><span class="muted small">${r.state === 'new' ? 'zapisze się razem z wydatkiem' : 'zapisany · widoczny dla wszystkich'}</span></span>
    <span class="rc-acts"><button data-act="rcpt-view">Powiększ</button><button class="del" data-act="rcpt-del">Usuń</button></span></div>`;
}
/** Paragon: JPEG ok. 1000 px szerokości, ~100–180 KB – czytelny, a lekki. */
function shrinkReceipt(file, maxW, maxH) {
  return new Promise((resolve, reject) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      const sc = Math.min(1, maxW / img.width, maxH / img.height);
      const cv = document.createElement('canvas');
      cv.width = Math.round(img.width * sc); cv.height = Math.round(img.height * sc);
      const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(img, 0, 0, cv.width, cv.height);
      URL.revokeObjectURL(url);
      let q = 0.62, d = cv.toDataURL('image/jpeg', q);
      while (d.length > 240000 && q > 0.38) { q -= 0.08; d = cv.toDataURL('image/jpeg', q); }
      resolve(d);
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Nie udało się wczytać zdjęcia')); };
    img.src = url;
  });
}
/* ---- „Skan” paragonu: automatycznie znajduje jasną kartkę na zdjęciu, przycina i wybiela tło ---- */
function loadImage(src) { return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('Nie udało się wczytać zdjęcia')); i.src = src; }); }
function findPaper(img) {
  const W = 480, sc = Math.min(1, W / Math.max(img.width, img.height));
  const w = Math.max(8, Math.round(img.width * sc)), h = Math.max(8, Math.round(img.height * sc));
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const g = cv.getContext('2d'); g.drawImage(img, 0, 0, w, h);
  const px = g.getImageData(0, 0, w, h).data, n = w * h, lum = new Uint8Array(n), hist = new Array(256).fill(0);
  for (let i = 0; i < n; i++) { const v = (px[i * 4] * 0.299 + px[i * 4 + 1] * 0.587 + px[i * 4 + 2] * 0.114) | 0; lum[i] = v; hist[v]++; }
  let sum = 0; for (let i = 0; i < 256; i++) sum += i * hist[i];
  let sB = 0, wB = 0, best = 0, th = 128;
  for (let t = 0; t < 256; t++) { wB += hist[t]; if (!wB) continue; const wF = n - wB; if (!wF) break; sB += t * hist[t];
    const mB = sB / wB, mF = (sum - sB) / wF, v = wB * wF * (mB - mF) * (mB - mF); if (v > best) { best = v; th = t; } }
  const seen = new Uint8Array(n), stack = new Int32Array(n), lab = new Int32Array(n);
  let bestCnt = 0, bestBox = null, bestM = null, bestLab = 0, curLab = 0, bestScore = 0;
  for (let i = 0; i < n; i++) {
    if (seen[i] || lum[i] <= th) continue;
    curLab++;
    let sp = 0, cnt = 0, x0 = w, y0 = h, x1 = 0, y1 = 0, sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0; stack[sp++] = i; seen[i] = 1;
    while (sp) { const k = stack[--sp], x = k % w, y = (k / w) | 0; cnt++; lab[k] = curLab; sx += x; sy += y; sxx += x * x; syy += y * y; sxy += x * y;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      if (x > 0) { const q = k - 1; if (!seen[q] && lum[q] > th) { seen[q] = 1; stack[sp++] = q; } }
      if (x < w - 1) { const q = k + 1; if (!seen[q] && lum[q] > th) { seen[q] = 1; stack[sp++] = q; } }
      if (y > 0) { const q = k - w; if (!seen[q] && lum[q] > th) { seen[q] = 1; stack[sp++] = q; } }
      if (y < h - 1) { const q = k + w; if (!seen[q] && lum[q] > th) { seen[q] = 1; stack[sp++] = q; } } }
    // ocena „czy to paragon”: duży, jasny prostokąt, raczej w środku, nie dotyka brzegu zdjęcia, wydłużony
    if (cnt < n * 0.012) continue;
    const bw = x1 - x0 + 1, bh = y1 - y0 + 1, fill = cnt / (bw * bh);
    const cxn = (x0 + x1) / 2 / w - 0.5, cyn = (y0 + y1) / 2 / h - 0.5;
    const touches = (x0 <= 1) + (y0 <= 1) + (x1 >= w - 2) + (y1 >= h - 2);
    const ar = Math.max(bw, bh) / Math.min(bw, bh);
    let sc = cnt * (0.4 + fill) * (1.2 - Math.min(1, Math.hypot(cxn, cyn) * 1.4));
    if (touches >= 2) sc *= 0.25; else if (touches === 1) sc *= 0.6;
    if (ar > 8) sc *= 0.3;
    if (fill < 0.35) sc *= 0.4;
    if (sc > bestScore) { bestScore = sc; bestCnt = cnt; bestBox = [x0, y0, x1, y1]; bestM = [sx, sy, sxx, syy, sxy]; bestLab = curLab; }
  }
  if (!bestBox) return null;
  let [x0, y0, x1, y1] = bestBox;
  // ciasne kadrowanie: obcinamy brzegi, gdzie kartki jest mniej niż 40% (jasne kawałki tła doklejone do paragonu)
  const colF = (x) => { let c = 0; for (let y = y0; y <= y1; y++) if (lab[y * w + x] === bestLab) c++; return c / (y1 - y0 + 1); };
  const rowF = (y) => { let c = 0; for (let x = x0; x <= x1; x++) if (lab[y * w + x] === bestLab) c++; return c / (x1 - x0 + 1); };
  for (let k = 0; k < 3; k++) {
    while (x1 - x0 > 10 && colF(x0) < 0.4) x0++;
    while (x1 - x0 > 10 && colF(x1) < 0.4) x1--;
    while (y1 - y0 > 10 && rowF(y0) < 0.4) y0++;
    while (y1 - y0 > 10 && rowF(y1) < 0.4) y1--;
  }
  const area = (x1 - x0 + 1) * (y1 - y0 + 1);
  // pochylenie kartki (oś główna obszaru)
  const [sx, sy, sxx, syy, sxy] = bestM, mx = sx / bestCnt, my = sy / bestCnt;
  const cxx = sxx / bestCnt - mx * mx, cyy = syy / bestCnt - my * my, cxy = sxy / bestCnt - mx * my;
  let ang = 0.5 * Math.atan2(2 * cxy, cxx - cyy) * 180 / Math.PI;   // oś główna względem poziomu
  let tilt = ang - (Math.abs(ang) > 45 ? Math.sign(ang) * 90 : 0);    // odchylenie od pionu/poziomu
  if (Math.abs(cxx - cyy) < 0.15 * (cxx + cyy)) {
    // prawie kwadratowa kartka – kąt z najmniejszego prostokąta opisanego na brzegu
    const bx = [], by = [], [X0, Y0, X1, Y1] = bestBox;
    for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) {
      const k = y * w + x; if (lab[k] !== bestLab) continue;
      if (x === 0 || y === 0 || x === w - 1 || y === h - 1 || lab[k - 1] !== bestLab || lab[k + 1] !== bestLab || lab[k - w] !== bestLab || lab[k + w] !== bestLab) { bx.push(x - mx); by.push(y - my); }
    }
    let bestA = 0, bestArea = Infinity;
    for (let a = -25; a <= 25; a += 0.5) {
      const r = a * Math.PI / 180, c = Math.cos(r), sn = Math.sin(r);
      let ax0 = 1e9, ay0 = 1e9, ax1 = -1e9, ay1 = -1e9;
      for (let k = 0; k < bx.length; k++) { const X = bx[k] * c - by[k] * sn, Y = bx[k] * sn + by[k] * c; if (X < ax0) ax0 = X; if (X > ax1) ax1 = X; if (Y < ay0) ay0 = Y; if (Y > ay1) ay1 = Y; }
      const A = (ax1 - ax0) * (ay1 - ay0); if (A < bestArea) { bestArea = A; bestA = a; }
    }
    tilt = -bestA;
  }
  if (Math.abs(tilt) < 0.8 || Math.abs(tilt) > 25) tilt = 0;
  const full = area > n * 0.94;
  // wąska ramka tła wokół kartki – względem wielkości paragonu (zdjęcie z daleka nie zostawia dużo stołu)
  const mxw = 0.035 * (x1 - x0 + 1) / w, myh = 0.035 * (y1 - y0 + 1) / h;
  return { tilt, full, x: Math.max(0, x0 / w - mxw), y: Math.max(0, y0 / h - myh), w: Math.min(1, (x1 - x0 + 1) / w + 2 * mxw), h: Math.min(1, (y1 - y0 + 1) / h + 2 * myh) };
}
async function scanReceipt(file) {
  const url = URL.createObjectURL(file);
  try {
    let img = await loadImage(url);
    let box = findPaper(img), straightened = false;
    // 1) wyprostuj, jeśli kartka leży krzywo
    if (box && box.tilt) {
      const r = -box.tilt * Math.PI / 180, cs = Math.abs(Math.cos(r)), sn = Math.abs(Math.sin(r));
      const big = Math.min(1, 2200 / Math.max(img.width, img.height));
      const iw = img.width * big, ih = img.height * big;
      const rc = document.createElement('canvas'); rc.width = Math.round(iw * cs + ih * sn); rc.height = Math.round(iw * sn + ih * cs);
      const rg = rc.getContext('2d'); rg.fillStyle = '#26292F'; rg.fillRect(0, 0, rc.width, rc.height);
      rg.translate(rc.width / 2, rc.height / 2); rg.rotate(r); rg.drawImage(img, -iw / 2, -ih / 2, iw, ih);
      img = await loadImage(rc.toDataURL('image/jpeg', 0.92)); box = findPaper(img); straightened = true;
    }
    const crop = box && !box.full ? box : { x: 0, y: 0, w: 1, h: 1 };
    const sx = crop.x * img.width, sy = crop.y * img.height, sw = Math.min(img.width - sx, crop.w * img.width), sh = Math.min(img.height - sy, crop.h * img.height);
    const sc = Math.min(2.5, 1000 / sw, 1500 / sh);              // paragon z daleka – powiększamy do czytelnego rozmiaru
    const cv = document.createElement('canvas'); cv.width = Math.round(sw * sc); cv.height = Math.round(sh * sc);
    g0Smooth(cv);
    const g = cv.getContext('2d'); g.fillStyle = '#26292F'; g.fillRect(0, 0, cv.width, cv.height);
    g.drawImage(img, sx, sy, sw, sh, 0, 0, cv.width, cv.height);
    const orig = jpegUnder(cv);
    // kopia w pełnej rozdzielczości tylko do odczytu kwoty (wykadrowana, nie zapisywana)
    const s2 = Math.min(1, 2000 / sw), oc = document.createElement('canvas');
    oc.width = Math.round(sw * s2); oc.height = Math.round(sh * s2);
    oc.getContext('2d').drawImage(img, sx, sy, sw, sh, 0, 0, oc.width, oc.height);
    const ocr = oc.toDataURL('image/jpeg', 0.92);
    // 2) „skan”: wyrównanie bieli papieru i delikatny kontrast – naturalne kolory, bez sztucznej bieli
    const id = g.getImageData(0, 0, cv.width, cv.height), d = id.data, N = d.length / 4;
    const hs = [new Array(256).fill(0), new Array(256).fill(0), new Array(256).fill(0)];
    for (let i = 0; i < d.length; i += 4) { hs[0][d[i]]++; hs[1][d[i + 1]]++; hs[2][d[i + 2]]++; }
    const pct = (hh, p) => { let a = 0; for (let v = 0; v < 256; v++) { a += hh[v]; if (a >= N * p) return v; } return 255; };
    const white = hs.map((hh) => Math.max(120, pct(hh, 0.80)));          // kolor papieru
    const black = Math.min(pct(hs[0], 0.01), pct(hs[1], 0.01), pct(hs[2], 0.01));
    const lut = [0, 1, 2].map((c) => { const L = new Uint8ClampedArray(256), span = Math.max(40, white[c] - black);
      for (let v = 0; v < 256; v++) { let t = (v - black) / span; t = t < 0 ? 0 : t > 1 ? 1 : t; t = t < 0.5 ? 0.5 * Math.pow(2 * t, 1.25) : 1 - 0.5 * Math.pow(2 - 2 * t, 1.25); L[v] = 8 + t * 240; } return L; });
    // tło wokół kartki (połączone z brzegiem, ciemniejsze od papieru) → ciemny grafit z delikatnym cieniowaniem
    const Wc = cv.width, Hc = cv.height, Nc = Wc * Hc, L = new Uint8Array(Nc), lh = new Array(256).fill(0);
    for (let k = 0; k < Nc; k++) { const v = (d[k * 4] * 0.299 + d[k * 4 + 1] * 0.587 + d[k * 4 + 2] * 0.114) | 0; L[k] = v; lh[v]++; }
    let tot = 0; for (let v = 0; v < 256; v++) tot += v * lh[v];
    let b2 = 0, w2 = 0, bv = 0, thr = 128;
    for (let t = 0; t < 256; t++) { w2 += lh[t]; if (!w2) continue; const wf = Nc - w2; if (!wf) break; b2 += t * lh[t];
      const m1 = b2 / w2, m2 = (tot - b2) / wf, v = w2 * wf * (m1 - m2) * (m1 - m2); if (v > bv) { bv = v; thr = t; } }
    const bgm = new Uint8Array(Nc), st = new Int32Array(Nc); let sp = 0;
    const push = (k) => { if (!bgm[k] && L[k] <= thr) { bgm[k] = 1; st[sp++] = k; } };
    for (let x = 0; x < Wc; x++) { push(x); push((Hc - 1) * Wc + x); }
    for (let y = 0; y < Hc; y++) { push(y * Wc); push(y * Wc + Wc - 1); }
    while (sp) { const k = st[--sp], x = k % Wc; if (x > 0) push(k - 1); if (x < Wc - 1) push(k + 1); if (k >= Wc) push(k - Wc); if (k < Nc - Wc) push(k + Wc); }
    // biel papieru liczona tylko z kartki (bez tła)
    const ph = [new Array(256).fill(0), new Array(256).fill(0), new Array(256).fill(0)]; let pn = 0;
    for (let k = 0, i = 0; k < Nc; k++, i += 4) if (!bgm[k]) { ph[0][d[i]]++; ph[1][d[i + 1]]++; ph[2][d[i + 2]]++; pn++; }
    if (pn > Nc * 0.2) {
      const pp = (hh, p) => { let a = 0; for (let v = 0; v < 256; v++) { a += hh[v]; if (a >= pn * p) return v; } return 255; };
      const wh = ph.map((hh) => Math.max(120, pp(hh, 0.75))), bk = Math.min(pp(ph[0], 0.01), pp(ph[1], 0.01), pp(ph[2], 0.01));
      for (let c = 0; c < 3; c++) { const span = Math.max(40, wh[c] - bk);
        for (let v = 0; v < 256; v++) { let t = (v - bk) / span; t = t < 0 ? 0 : t > 1 ? 1 : t; t = t < 0.5 ? 0.5 * Math.pow(2 * t, 1.25) : 1 - 0.5 * Math.pow(2 - 2 * t, 1.25); lut[c][v] = 8 + t * 240; } }
    }
    const cx = Wc / 2, cy = Hc / 2, rr = Math.hypot(cx, cy);
    for (let k = 0, i = 0; k < Nc; k++, i += 4) {
      if (bgm[k]) {                                    // ciemne tło: lekki gradient + winieta
        const x = k % Wc, y = (k / Wc) | 0, vig = Math.hypot(x - cx, y - cy) / rr, base = 44 - 16 * (y / Hc) - 14 * vig;
        d[i] = base; d[i + 1] = base + 2; d[i + 2] = base + 7;
      } else { d[i] = lut[0][d[i]]; d[i + 1] = lut[1][d[i + 1]]; d[i + 2] = lut[2][d[i + 2]]; }
    }
    g.putImageData(id, 0, 0);
    return { scan: jpegUnder(cv), orig, ocr, cropped: !!(box && !box.full), straightened };
  } finally { URL.revokeObjectURL(url); }
}
function g0Smooth(cv) { const g = cv.getContext('2d'); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; }
function jpegUnder(cv, max = 240000) {
  let q = 0.7, d = cv.toDataURL('image/jpeg', q);
  while (d.length > max && q > 0.35) { q -= 0.08; d = cv.toDataURL('image/jpeg', q); }
  if (d.length > max) { const c2 = document.createElement('canvas'); c2.width = Math.round(cv.width * 0.8); c2.height = Math.round(cv.height * 0.8); c2.getContext('2d').drawImage(cv, 0, 0, c2.width, c2.height); return jpegUnder(c2, max); }
  return d;
}
/** Zdjęcie → automatyczny skan → podgląd z wyborem „Skan / Oryginał”. Zwraca wybrane zdjęcie albo null. */
async function pickReceipt(file) {
  toast('Skanuję paragon…', 1500);
  let r;
  try { r = await scanReceipt(file); } catch (e) { fail(e); return null; }
  let choice = 'scan';
  window.__rcPick = (v) => {
    choice = v;
    const im = document.getElementById('rc-prev'); if (im) im.src = v === 'scan' ? r.scan : r.orig;
    document.querySelectorAll('.rc-tg button').forEach((b) => b.classList.toggle('on', b.dataset.v === v));
  };
  const ok = await ask({ tone: 'ok', icon: 'ok', title: r.cropped ? (r.straightened ? 'Paragon wyprostowany i wykadrowany' : 'Paragon wykadrowany') : 'Paragon', ok: 'Zapisz paragon',
    html: `<div class="rc-tg"><button class="on" data-v="scan" onclick="__rcPick('scan')">📄 Skan</button><button data-v="orig" onclick="__rcPick('orig')">📷 Oryginał</button></div>
      <div class="rc-prev"><img id="rc-prev" src="${r.scan}" alt="Podgląd paragonu"></div>
      <p class="small">${r.cropped ? 'Brzegi kartki znalezione automatycznie.' : 'Nie znalazłem wyraźnych brzegów – zostaje całe zdjęcie.'} Wybierz wersję, która jest czytelniejsza.</p>` });
  lastScan = r.ocr || r.scan;
  return ok ? (choice === 'scan' ? r.scan : r.orig) : null;
}
let lastScan = null;
/** Odczytaj kwotę z ostatnio zeskanowanego paragonu (z komunikatami postępu). */
async function ocrAmount() {
  if (!lastScan) return null;
  let lastMsg = 0;
  const prog = (m) => {
    if (Date.now() - lastMsg < 400) return; lastMsg = Date.now();
    const pc = Math.round((m.progress || 0) * 100);
    if (/traineddata|core|initializ/i.test(m.status || '')) toast(`Pobieram moduł odczytu (raz)… ${pc}%`, 3000);
    else if (/recogniz/i.test(m.status || '')) toast(`Odczytuję kwotę… ${pc}%`, 3000);
  };
  toast('Odczytuję kwotę z paragonu…', 3000);
  try { return await readReceipt(lastScan, prog); }
  catch (e) { console.error(e); toast('Nie udało się odczytać kwoty (brak internetu?) – wpisz ją ręcznie', 4500); return undefined; }
}
/** Paragon na ekranie szybkiego dodawania: zdjęcie → skan + odczyt kwoty → okno z kwotą do poprawy → wybór „za co”. */
async function receiptQuickFlow(file) {
  const q = S.q;
  toast('Skanuję paragon…', 2500);
  let r;
  try { r = await scanReceipt(file); } catch (e) { fail(e); return; }
  lastScan = r.ocr || r.scan;
  const o = await ocrAmount();
  if (S.q !== q) return;
  clearTimeout(toastTimer); $('#toast')?.classList.remove('show');
  const fx = foreign();
  let cur = o && o.currency && (o.currency === 'PLN' || o.currency === fx) ? o.currency : q.currency;
  let img = 'scan';
  window.__rcPick = (v) => { img = v; const im = document.getElementById('rc-prev'); if (im) im.src = v === 'scan' ? r.scan : r.orig; document.querySelectorAll('.rc-tg button').forEach((b) => b.classList.toggle('on', b.dataset.v === v)); };
  window.__rcCur = (v) => { cur = v; document.querySelectorAll('.rc-cur button').forEach((b) => b.classList.toggle('on', b.dataset.v === v)); const s2 = document.getElementById('rc-sym'); if (s2) s2.textContent = sym(v); };
  const found = o && o.amount > 0;
  const otherCur = o && o.currency && o.currency !== 'PLN' && o.currency !== fx ? o.currency : null;
  const dlg = ask({ tone: found ? 'ok' : 'warn', icon: found ? 'ok' : 'edit', ok: 'Dalej – za co?',
    title: found ? 'Kwota z paragonu' : 'Nie odczytałem kwoty',
    html: `<div class="rc-amt"><input id="rc-amount" inputmode="decimal" autocomplete="off" value="${found ? esc(amtStr(o.amount)) : ''}" placeholder="0,00"><span id="rc-sym">${esc(sym(cur))}</span></div>
      ${fx !== 'PLN' ? `<div class="rc-cur"><button class="${cur === fx ? 'on' : ''}" data-v="${esc(fx)}" onclick="__rcCur('${esc(fx)}')">${esc(sym(fx))} ${fx === 'EUR' ? 'Euro' : esc(fx)}</button><button class="${cur === 'PLN' ? 'on' : ''}" data-v="PLN" onclick="__rcCur('PLN')">zł Złotówki</button></div>` : ''}
      <p class="small">${found ? (o.sure ? 'Znalazłem sumę na paragonie – sprawdź, czy się zgadza.' : 'Nie widzę słowa „SUMA”, wziąłem pogrubioną kwotę – sprawdź ją.') : o === null ? 'Nie widzę sumy na paragonie (same ceny pozycji) – wpisz kwotę ręcznie.' : 'Nie udało się odczytać paragonu – wpisz kwotę ręcznie.'}</p>
      ${otherCur ? `<p class="small" style="color:var(--warn)">Paragon jest w ${esc(otherCur)}, a wyjazd liczy w ${esc(fx)} i zł – przelicz kwotę.</p>` : ''}
      <div class="rc-tg"><button class="on" data-v="scan" onclick="__rcPick('scan')">📄 Skan</button><button data-v="orig" onclick="__rcPick('orig')">📷 Oryginał</button></div>
      <div class="rc-prev"><img id="rc-prev" src="${r.scan}" alt="Paragon"></div>` });
  // „Dalej” aktywne dopiero, gdy jest poprawna kwota
  const inp = $('#rc-amount'), okb = document.querySelector('#dlg-root .dlg-ok');
  const valid = () => parseFloat((inp.value || '').replace(/\s/g, '').replace(',', '.')) > 0;
  const sync = () => { okb.disabled = !valid(); okb.textContent = valid() ? 'Dalej – za co?' : 'Wpisz kwotę'; };
  if (inp && okb) { inp.addEventListener('input', sync); inp.addEventListener('keydown', (e) => { if (e.key === 'Enter' && valid()) okb.click(); }); sync(); if (!found) setTimeout(() => inp.focus(), 250); }
  const ok = await dlg;
  const typed = ($('#rc-amount')?.value || '').replace(/\s/g, '');
  if (!ok || S.q !== q) return;
  const v = parseFloat(typed.replace(',', '.'));
  q.rc = img === 'scan' ? r.scan : r.orig;
  q.currency = cur;
  q.rcAmt = v > 0 ? { amount: v } : null;
  if (v > 0) q.amount = amtStr(v);
  render();
  if (!(v > 0)) { toast('Wpisz kwotę i stuknij, za co – paragon jest dołączony', 4000); return; }
  openQuickCats();
}
/** Okno z ikonkami „za co” – stuknięcie zapisuje wydatek (z paragonem). */
function openQuickCats() {
  const t = S.trip, q = S.q;
  const cats = allCategories(t);
  $('#picker-root').innerHTML = `<div class="overlay" data-act="qpick-close"></div><div class="picker" role="dialog" aria-modal="true"><div class="grip"></div>
    <h3>Za co płacisz? <span class="muted">· ${esc(money(parseFloat(String(q.amount).replace(',', '.')) || 0, q.currency))}</span></h3>
    <div class="catgrid">${cats.map((c) => { const k = iconKey({ category: c }); return `<button data-act="qpick-cat" data-v="${esc(c)}"><span class="ci" style="--h:${hue(k)}">${iconSvg(k, 24, '#fff')}</span>${esc(c)}</button>`; }).join('')}</div></div>`;
}
const amtStr = (v) => (Math.round(v * 100) / 100).toFixed(2).replace('.', ',').replace(/,00$/, '');
function openReceiptViewer(src) {
  if (!src) { toast('Paragon jeszcze się wczytuje…'); return; }
  let v = document.getElementById('rviewer');
  if (!v) { v = document.createElement('div'); v.id = 'rviewer'; document.body.appendChild(v); }
  v.innerHTML = `<div class="rv-top"><b>Paragon</b><span class="muted small">rozsuń palce lub stuknij 2×</span><button class="ibtn" data-rv="close" aria-label="Zamknij">${ico.close}</button></div>
    <div class="rv-stage"><img src="${src}" alt="Paragon" draggable="false"></div>
    <div class="rv-bar"><button data-rv="out" aria-label="Pomniejsz">−</button><span id="rv-pct">100%</span><button data-rv="in" aria-label="Powiększ">+</button><button data-rv="fit">Dopasuj</button></div>`;
  v.classList.add('show');
  const stage = v.querySelector('.rv-stage'), img = stage.querySelector('img'), pct = v.querySelector('#rv-pct');
  // stan: skala + przesunięcie (piksele ekranu, środek obrazka względem środka sceny)
  let sc = 1, tx = 0, ty = 0;
  const MIN = 1, MAX = 6;
  const clamp = () => {
    const r = stage.getBoundingClientRect(), bw = img.offsetWidth * sc, bh = img.offsetHeight * sc;
    const mx = Math.max(0, (bw - r.width) / 2), my = Math.max(0, (bh - r.height) / 2);
    tx = Math.min(mx, Math.max(-mx, tx)); ty = Math.min(my, Math.max(-my, ty));
  };
  const apply = (anim) => {
    clamp();
    img.style.transition = anim ? 'transform .2s ease' : 'none';
    img.style.transform = `translate(${tx}px, ${ty}px) scale(${sc})`;
    pct.textContent = Math.round(sc * 100) + '%';
  };
  // przybliż wokół punktu (px, py) względem środka sceny
  const zoomAt = (ns, px, py, anim) => {
    ns = Math.min(MAX, Math.max(MIN, ns));
    const k = ns / sc;
    tx = px - (px - tx) * k; ty = py - (py - ty) * k; sc = ns;
    if (sc === 1) { tx = 0; ty = 0; }
    apply(anim);
  };
  const center = (cx, cy) => { const r = stage.getBoundingClientRect(); return [cx - (r.left + r.width / 2), cy - (r.top + r.height / 2)]; };
  const pts = new Map();
  let start = null, lastTap = 0;
  stage.addEventListener('pointerdown', (e) => {
    stage.setPointerCapture(e.pointerId);
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size === 2) {
      const [a, b] = [...pts.values()];
      start = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), sc, mid: center((a[0] + b[0]) / 2, (a[1] + b[1]) / 2), tx, ty };
    } else if (pts.size === 1) {
      start = { x: e.clientX, y: e.clientY, tx, ty, moved: false };
    }
  });
  stage.addEventListener('pointermove', (e) => {
    if (!pts.has(e.pointerId)) return;
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size >= 2 && start && start.d) {
      const [a, b] = [...pts.values()];
      const d = Math.hypot(a[0] - b[0], a[1] - b[1]), mid = center((a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
      const ns = Math.min(MAX, Math.max(MIN, start.sc * d / start.d)), k = ns / start.sc;
      sc = ns; tx = mid[0] - (start.mid[0] - start.tx) * k; ty = mid[1] - (start.mid[1] - start.ty) * k;
      apply(false);
    } else if (pts.size === 1 && start && start.x !== undefined) {
      const dx = e.clientX - start.x, dy = e.clientY - start.y;
      if (Math.abs(dx) + Math.abs(dy) > 6) start.moved = true;
      if (sc > 1) { tx = start.tx + dx; ty = start.ty + dy; apply(false); }
    }
  });
  const up = (e) => {
    if (!pts.has(e.pointerId)) return;
    pts.delete(e.pointerId);
    if (pts.size === 1) { const [p] = [...pts.values()]; start = { x: p[0], y: p[1], tx, ty, moved: true }; return; }
    if (pts.size === 0) {
      if (start && start.x !== undefined && !start.moved) {           // stuknięcie
        const now = Date.now();
        if (now - lastTap < 320) { const [px, py] = center(e.clientX, e.clientY); zoomAt(sc > 1.05 ? 1 : 2.5, px, py, true); lastTap = 0; }
        else lastTap = now;
      }
      start = null;
    }
  };
  stage.addEventListener('pointerup', up);
  stage.addEventListener('pointercancel', up);
  stage.addEventListener('wheel', (e) => { e.preventDefault(); const [px, py] = center(e.clientX, e.clientY); zoomAt(sc * (e.deltaY < 0 ? 1.15 : 1 / 1.15), px, py, false); }, { passive: false });
  v.onclick = (e) => {
    const k = e.target.closest('[data-rv]'); if (!k) return;
    const a = k.dataset.rv;
    if (a === 'close') closeReceiptViewer();
    else if (a === 'in') zoomAt(sc * 1.5, 0, 0, true);
    else if (a === 'out') zoomAt(sc / 1.5, 0, 0, true);
    else if (a === 'fit') zoomAt(1, 0, 0, true);
  };
  apply(false);
}
function closeReceiptViewer() { const v = document.getElementById('rviewer'); if (v) { v.classList.remove('show'); v.innerHTML = ''; } }
function closeAdd() { S.add = null; const r = $('#sheet-root'); if (r) r.innerHTML = ''; document.body.classList.remove('no-scroll'); }
const amountValue = () => { const v = parseFloat((S.add.amount || '0').replace(',', '.')); return isNaN(v) ? 0 : v; };
function amountText() {
  const raw = S.add.amount || '0';
  const [i, d] = raw.split(',');
  const int = grp(Number(i || 0));
  return d !== undefined ? int + ',' + d : int;
}
function amountClass() { const n = amountText().length; return n > 10 ? 'xlong' : n > 7 ? 'long' : ''; }
function convText() {
  const a = S.add;
  if (a.currency === 'PLN') return foreign() !== 'PLN' ? `≈ ${money(amountValue() / S.trip.rate, foreign())}` : '&nbsp;';
  return `≈ ${money(amountValue() * S.trip.rate, 'PLN')} · kurs ${fmtRate(S.trip.rate)}`;
}
function splitLabel() {
  const a = S.add;
  if (a.split === 'equal') return `Po równo · ${totalWeight(S.trip)} os.`;
  if (a.split === 'some') return 'Tylko: ' + (a.among.map(mNameFull).join(', ') || '—');
  if (a.split === 'custom') return 'Indywidualnie · ' + Object.values(a.shares).filter((v) => parseFloat(String(v).replace(',', '.')) > 0).length + ' os.';
  if (a.split === 'loan') return 'Pożyczka dla: ' + (a.recipient ? mNameFull(a.recipient) : 'wybierz…');
  if (a.split === 'transfer') return 'Zwrot dla: ' + (a.recipient ? mNameFull(a.recipient) : 'wybierz…');
  return '';
}
function saveLabel() {
  const a = S.add;
  const v = amountValue();
  if (!addDirty()) return 'Brak zmian';
  return `${ico.check} ${a.mode === 'add' ? 'Zapisz' : 'Zapisz zmiany'}${v > 0 ? ' ' + money(v, a.currency) : ''}`;
}
/** Odcisk danych wydatku – „Zapisz zmiany” aktywne dopiero, gdy coś się zmieni. */
function editSig(a) {
  const v = parseFloat(String(a.amount || '0').replace(',', '.')) || 0;
  return JSON.stringify([Math.round(v * 100), a.currency, a.payer, a.recipient || null, a.split, (a.among || []).slice().sort(), a.split === 'custom' ? a.shares : null,
    a.category || null, String(a.desc || '').trim(), String(a.note || '').trim(), a.date]);
}
const addDirty = () => !S.add || S.add.mode !== 'edit' || editSig(S.add) !== S.add.orig;
function refreshSave() {
  const sv = $('#add-save'); if (!sv || !S.add) return;
  sv.innerHTML = saveLabel(); sv.disabled = !addDirty(); sv.classList.toggle('idle', !addDirty());
}
function renderAdd() {
  const a = S.add;
  if (!a) return;
  const t = S.trip, me = meId();
  const all = allCategories(t);
  const cats = all.slice(0, 8);
  if (a.category && !cats.includes(a.category)) cats.unshift(a.category);
  const typing = document.activeElement && document.activeElement.id === 'add-desc';
  document.body.classList.add('no-scroll');
  $('#sheet-root').innerHTML = `
  <div class="add ${typing ? 'typing' : ''}" role="dialog" aria-modal="true" aria-label="${a.mode === 'add' ? 'Nowy wydatek' : 'Edytuj wydatek'}">
    <div class="scroll" id="add-scroll">
      <header class="topbar addtop">
        <button class="ibtn" data-act="add-close" aria-label="Zamknij">${ico.close}</button>
        ${foreign() !== 'PLN' ? `<div class="seg mini">
          <button class="${a.currency === foreign() ? 'on' : ''}" data-act="add-cur" data-v="${esc(foreign())}">${esc(sym(foreign()))} ${esc(foreign() === 'EUR' ? 'Euro' : foreign())}</button>
          <button class="${a.currency === 'PLN' ? 'on' : ''}" data-act="add-cur" data-v="PLN">zł</button>
        </div>` : `<h1>${a.mode === 'add' ? 'Nowy wydatek' : 'Edycja'}</h1>`}
        <label class="datechip">${ico.cal}<span id="add-date-txt">${a.date === todayISO() ? 'Dziś' : fmtDay(a.date)}</span><input id="add-date" type="date" value="${esc(a.date)}" data-change="add-date" aria-label="Data"></label>
      </header>
      <button class="amount-box" data-act="show-keys" aria-label="Kwota">
        <div class="amount ${amountClass()}" id="add-amount">${amountText()}<span class="caret"></span><small>${esc(sym(a.currency))}</small></div>
        <div class="conv" id="add-conv">${convText()}</div>
      </button>
      ${a.split !== 'transfer' ? `<div class="flabel zaco">Za co: <b>${esc(a.category || '— wybierz —')}</b></div><div class="cats">${cats.map((c) => `<button class="cat ${a.category === c ? 'on' : ''}" data-act="add-cat" data-v="${esc(c)}" style="--h:${hue(iconKey({ category: c }))}">${iconSvg(iconKey({ category: c }), 18, 'currentColor')}${esc(c)}</button>`).join('')}<button class="cat more" data-act="pick" data-v="cat">${ico.dots} Więcej (${all.length})</button></div>` : ''}
      <input id="add-desc" class="input" placeholder="${a.split === 'transfer' ? 'Opis (opcjonalnie)' : 'Opis, np. kolacja w trattorii'}" value="${esc(a.desc)}" data-change="add-desc" list="add-sugg" enterkeyhint="done" autocomplete="off">
      ${rcptBlock(a)}
      <datalist id="add-sugg">${Array.from(new Set(S.expenses.map((e) => e.desc).filter(Boolean))).slice(0, 40).map((d) => `<option value="${esc(d)}">`).join('')}</datalist>
      <div class="flabel">${a.split === 'transfer' ? 'Kto oddał?' : 'Kto zapłacił?'}</div>
      <div class="payers">${t.members.map((m) => `<button class="payer ${a.payer === m.id ? 'on' : ''}" data-act="add-payer" data-id="${m.id}">${avatar(m.id, 'sm')}<span>${esc(m.name)}</span></button>`).join('')}</div>
      <button class="splitline" data-act="pick" data-v="split"><span class="k">Podział</span><b>${esc(splitLabel())}</b><span class="more">Zmień</span></button>
      ${a.mode === 'edit' ? `<button class="btn danger sm del-exp" data-act="add-delete">${ico.trash} Usuń ten wydatek</button>` : ''}
    </div>
    <div class="keypad-wrap">
      <div class="keypad">${['1', '2', '3', '4', '5', '6', '7', '8', '9', ',', '0'].map((x) => `<button data-act="key" data-k="${x}">${x}</button>`).join('')}<button data-act="key" data-k="del" aria-label="Usuń cyfrę">${ico.bksp}</button></div>
      <button class="btn primary big" id="add-save" data-act="add-save">${saveLabel()}</button>
    </div>
  </div>`;
  if (typing) { const d = $('#add-desc'); if (d) { d.focus(); try { d.setSelectionRange(d.value.length, d.value.length); } catch (e) {} } }
  const di = $('#add-desc'); if (di) di.addEventListener('input', () => { if (S.add) { S.add.desc = di.value; refreshSave(); } });
  refreshSave();
}
function updateAmount() {
  const el = $('#add-amount');
  if (!el) return;
  el.className = 'amount ' + amountClass();
  el.innerHTML = `${amountText()}<span class="caret"></span><small>${esc(sym(S.add.currency))}</small>`;
  $('#add-conv').innerHTML = convText();
  refreshSave();
}
function keypress(k) {
  const a = S.add;
  let s = a.amount || '';
  if (k === 'del') s = s.slice(0, -1);
  else if (k === ',') { if (!s.includes(',')) s = (s || '0') + ','; }
  else {
    const [i, d] = s.split(',');
    if (d !== undefined && d.length >= 2) return;
    if (d === undefined && (i || '').replace(/^0+/, '').length >= 7) return;
    s = s === '0' ? k : s + k;
  }
  a.amount = s;
  if (navigator.vibrate) navigator.vibrate(8);
  updateAmount();
}
function readAddInputs() { const d = $('#add-desc'); if (d && S.add) S.add.desc = d.value; }
function saveAdd() {
  readAddInputs();
  const a = S.add, t = S.trip;
  if (!addDirty()) { closeAdd(); return; }
  const amount = round2(amountValue());
  if (!(amount > 0)) { toast('Wpisz kwotę'); return; }
  const type = a.split === 'loan' ? 'loan' : a.split === 'transfer' ? 'transfer' : 'shared';
  if ((type === 'loan' || type === 'transfer') && (!a.recipient || a.recipient === a.payer)) { toast('Wybierz w „Podział kosztów”, dla kogo'); openPicker('split'); return; }
  if (a.split === 'some' && !a.among.length) { toast('Zaznacz co najmniej jedną osobę'); openPicker('split'); return; }
  let shares = null;
  if (a.split === 'custom') {
    shares = {};
    for (const [id, v] of Object.entries(a.shares)) { const n = round2(parseFloat(String(v).replace(',', '.'))); if (n > 0) shares[id] = n; }
    const sum = round2(Object.values(shares).reduce((s, v) => s + v, 0));
    if (Math.abs(sum - amount) > 0.01) { toast(`Suma kwot osób (${fmt(sum)}) różni się od kwoty (${fmt(amount)})`, 4000); openPicker('split'); return; }
  }
  const data = {
    amount, currency: a.currency, type, payer: a.payer,
    recipient: type === 'shared' ? null : a.recipient,
    splitAmong: type === 'shared' && a.split === 'some' ? a.among : null,
    shares: type === 'shared' && shares ? shares : null,
    category: type === 'transfer' ? null : a.category || null,
    desc: (a.desc || '').trim() || (type === 'transfer' ? 'Zwrot' : a.category || (type === 'loan' ? 'Pożyczka' : 'Wydatek')),
    note: (a.note || '').trim(), date: a.date || todayISO()
  };
  const rc = a.rc || { state: 'none' };
  // Paragon zapisujemy razem z wydatkiem (mocno zmniejszony) – działa bez zmian w ustawieniach Firebase.
  if (rc.state === 'new') { data.receipt = true; data.rcpt = rc.data; }
  else if (rc.state === 'removed') { data.receipt = false; data.rcpt = null; }
  ls.set('lastCur:' + t.id, a.currency);
  S.lastAddId = newId();
  const p = a.mode === 'add'
    ? store.addExpense(t.id, { ...data, id: S.lastAddId, createdAt: Date.now(), createdBy: S.uid })
    : store.updateExpense(t.id, a.id, { ...data, updatedAt: Date.now() });
  p.catch(fail);
  const expId = a.mode === 'add' ? S.lastAddId : a.id;
  if (rc.state === 'new') RC[expId] = rc.data;
  else if (rc.state === 'removed') delete RC[expId];
  const mode = a.mode;
  closeAdd();
  if (navigator.vibrate) navigator.vibrate(20);
  if (mode === 'add') { if (S.q) { S.q.amount = ''; qUpdate(); } undoToast(`${data.desc} · ${money(amount, data.currency)}`, `Zapisano · ${mName(data.payer)} · ${type === 'loan' ? 'pożyczka' : type === 'transfer' ? 'oddane' : a.split === 'equal' ? 'po równo' : 'wybrany podział'}`, S.lastAddId); }
  else toast('Zapisano zmiany');
}

// ------------------------------------------------------------ arkusze wyboru
function openPicker(type) { readAddInputs(); S.picker = type; renderPicker(); }
function closePicker() { S.picker = null; const r = $('#picker-root'); if (r) r.innerHTML = ''; }
function renderPicker() {
  const a = S.add, t = S.trip;
  if (!S.picker || !a) { closePicker(); return; }
  const ms = t.members;
  let inner = '';
  if (S.picker === 'cat') {
    const cats = allCategories(t);
    inner = `<h3>Za co płacisz?</h3><div class="catgrid">${cats.map((c) => { const k = iconKey({ category: c }); return `<button class="${a.category === c ? 'on' : ''}" data-act="pk-cat" data-v="${esc(c)}"><span class="ci" style="--h:${hue(k)}">${iconSvg(k, 24, '#fff')}</span>${esc(c)}</button>`; }).join('')}</div>`;
  } else if (S.picker === 'payer') {
    inner = `<h3>Kto zapłacił?</h3>${ms.map((m) => `<button class="opt ${a.payer === m.id ? 'on' : ''}" data-act="pk-payer" data-id="${m.id}">${avatar(m.id)}<span class="grow"><b>${esc(m.name)}${m.id === meId() ? ' (Ty)' : ''}</b></span>${a.payer === m.id ? ico.check : ''}</button>`).join('')}`;
  } else if (S.picker === 'split') {
    const opt = (v, title, sub) => `<button class="opt ${a.split === v ? 'on' : ''}" data-act="pk-split" data-v="${v}"><span class="radio ${a.split === v ? 'on' : ''}"></span><span class="grow"><b>${title}</b><span>${sub}</span></span></button>`;
    const others = ms.filter((m) => m.id !== a.payer);
    let extra = '';
    if (a.split === 'some') extra = `<div class="list">${ms.map((m) => `<button class="exp" data-act="pk-among" data-id="${m.id}" style="min-height:56px"><span class="checkbox ${a.among.includes(m.id) ? 'on' : ''}">${a.among.includes(m.id) ? svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>', 16, 3) : ''}</span>${avatar(m.id, 'sm')}<span class="grow t">${esc(m.name)}</span></button>`).join('')}</div>`;
    if (a.split === 'custom') {
      const sum = round2(Object.values(a.shares).reduce((s, v) => s + (parseFloat(String(v).replace(',', '.')) || 0), 0));
      const left = round2(amountValue() - sum);
      extra = `<div class="list">${ms.map((m) => `<div class="share-row">${avatar(m.id, 'sm')}<span class="grow"><b>${esc(m.name)}</b></span><input class="input" inputmode="decimal" placeholder="0,00" value="${esc(a.shares[m.id] || '')}" data-change="pk-share" data-input="pk-share" data-id="${m.id}" aria-label="Kwota dla ${esc(m.name)}"><span class="muted">${esc(sym(a.currency))}</span></div>`).join('')}</div>
        <div class="banner ${Math.abs(left) < 0.01 ? 'ok' : 'warn'}" id="pk-left">${Math.abs(left) < 0.01 ? 'Suma się zgadza' : left > 0 ? `Zostało do rozdzielenia: ${money(left, a.currency)}` : `Za dużo o ${money(-left, a.currency)}`}</div>`;
    }
    if (a.split === 'loan' || a.split === 'transfer') extra = `<div class="field-label" style="margin:4px 0 0">${a.split === 'loan' ? 'Pożyczka dla:' : 'Komu oddano:'}</div>${others.map((m) => `<button class="opt ${a.recipient === m.id ? 'on' : ''}" data-act="pk-rec" data-id="${m.id}">${avatar(m.id)}<span class="grow"><b>${esc(m.name)}</b></span>${a.recipient === m.id ? ico.check : ''}</button>`).join('')}`;
    inner = `<h3>Podział kosztów <button class="btn primary sm" data-act="pk-done">Gotowe</button></h3>
      ${opt('equal', 'Po równo na wszystkich', `${totalWeight(t)} os. · para liczona za 2`)}
      ${opt('some', 'Tylko wybrane osoby', 'np. kawa tylko dla dwóch')}
      ${opt('custom', 'Indywidualnie', 'wpisz kwotę dla każdej osoby')}
      ${opt('loan', 'Pożyczka dla jednej osoby', 'zapłaciłeś za kogoś – odda całość')}
      ${opt('transfer', 'Zwrot pieniędzy', 'ktoś komuś oddał gotówkę lub BLIK')}
      ${extra}`;
  }
  $('#picker-root').innerHTML = `<div class="overlay" data-act="pk-close"></div><div class="picker" role="dialog" aria-modal="true"><div class="grip"></div>${inner}</div>`;
}
function updateSharesLeft() {
  const a = S.add, el = $('#pk-left');
  if (!el) return;
  const sum = round2(Object.values(a.shares).reduce((s, v) => s + (parseFloat(String(v).replace(',', '.')) || 0), 0));
  const left = round2(amountValue() - sum);
  el.className = 'banner ' + (Math.abs(left) < 0.01 ? 'ok' : 'warn');
  el.textContent = Math.abs(left) < 0.01 ? 'Suma się zgadza' : left > 0 ? `Zostało do rozdzielenia: ${money(left, a.currency)}` : `Za dużo o ${money(-left, a.currency)}`;
}

// ------------------------------------------------------------ widżety Androida
let widgetTimer = null;
function scheduleWidget() { if (!isNative) return; clearTimeout(widgetTimer); widgetTimer = setTimeout(pushWidget, 500); }
function widgetHint(me, bal) {
  const h = me ? (bal > 0.009 ? 'inni oddadzą Ci tę kwotę' : bal < -0.009 ? 'tyle musisz oddać' : 'jesteś na zero') : '';
  if (reopenedNow()) return 'Nierozliczone' + (h ? ' – ' + h : '');
  return h.charAt(0).toUpperCase() + h.slice(1);
}
function oweData(b, me) {
  if (!me) return { title: 'Rozliczenie', who: '', amount: '', extra: 'Wybierz w aplikacji, kim jesteś' };
  const tr = settle(b.balance);
  const toMe = tr.filter((x) => x.to === me), fromMe = tr.filter((x) => x.from === me);
  if (toMe.length) { const [a, ...r] = toMe; return { title: 'Do oddania Tobie', who: mNameFull(a.from), amount: money(a.amount, 'PLN'), sign: 'pos', extra: r.map((x) => '+ ' + money(x.amount, 'PLN') + ' · ' + mNameFull(x.from)).join('\n') }; }
  if (fromMe.length) { const [a, ...r] = fromMe; return { title: 'Ty oddajesz', who: mNameFull(a.to), amount: money(a.amount, 'PLN'), sign: 'neg', extra: r.map((x) => '+ ' + money(x.amount, 'PLN') + ' · ' + mNameFull(x.to)).join('\n') }; }
  return { title: 'Rozliczenie', who: settledNow() ? '✓ Rozliczone' : 'Wszyscy na zero', amount: '', sign: 'pos', extra: settledNow() ? 'Nikt nikomu nic nie jest winien' : '' };
}
function widgetPhoto(t) {
  if (!wpAllowed(t.id)) return {};                      // w ustawieniach: bez zdjęcia / tylko wiodący
  const r = widgetPhotoNow(t);
  if (r.photoKey) { if (!r.photoData) ls.set('wph:' + t.id, r); return r; }
  // Zdjęcie jeszcze się nie wczytało – pobierz je w tle i do tego czasu zostaw poprzednie (bez ciemnego tła).
  const key = 'trip:' + t.id + ':' + coverSig(t);
  if (PH.res[key] === undefined) {
    PH.res[key] = null;
    tripPhoto(t, 960).then((p) => { PH.res[key] = p; scheduleWidget(); }).catch(() => {});
  }
  return ls.get('wph:' + t.id, {});
}
/** Zdjęcie do widżetu dla wyjazdu z listy (nie tylko otwartego) – każdy wyjazd w widżecie ma swoje zdjęcie. */
function histWidgetPhoto(code, p) {
  if (!isNative) return;
  let data = {};
  if (wpAllowed(code) && p && p.src) {
    if (/^data:image/.test(p.src)) data = { photoKey: 'h:' + code + ':' + p.src.length, photoData: p.src.replace(/^data:image\/\w+;base64,/, '') };
    else if (/^https:/.test(p.src)) data = { photoKey: 'u2:' + p.src, photoUrl: p.src };   // adres jak z Wikipedii – zmiana rozmiaru bywała odrzucana
  }
  if (!data.photoKey && wpAllowed(code)) return;   // nic nie wiemy – nie kasuj
  const sig = data.photoKey || 'none';
  if (ls.get('wphs:' + code, '') === sig) return;
  setWidgetPhoto({ code, ...data }).then(() => ls.set('wphs:' + code, sig)).catch(() => {});   // starsze APK nie mają tej funkcji
}
function widgetPhotoNow(t) {
  const c = t.cover || {};
  const mt = ls.get('myThumb:' + t.id, null);
  if (mt) return { photoKey: 'my:' + t.id + ':' + mt.length, photoData: mt.replace(/^data:image\/\w+;base64,/, '') };
  if (c.type === 'photo') { const th = ls.get('thumb:' + t.id, null); return th ? { photoKey: 'own:' + t.id + ':' + (c.data ? c.data.length : 0), photoData: th.replace(/^data:image\/\w+;base64,/, '') } : {}; }
  const p = PH.res['trip:' + t.id + ':' + coverSig(t)];
  return p && p.src && /^https:/.test(p.src) ? { photoKey: 'u2:' + p.src, photoUrl: p.src } : {};
}
/** Wszystkie wydatki do przewijanego widżetu (najnowsze na górze). */
function allForWidget(t) {
  const list = S.expenses.slice().sort((a, c) => (c.date || '').localeCompare(a.date || '') || (c.createdAt || 0) - (a.createdAt || 0)).slice(0, 300);
  return list.map((e) => {
    const tr = e.type === 'transfer';
    return {
      t: tr ? `${mNameFull(e.payer)} →` : (e.desc || e.category || 'Wydatek'),
      s: tr ? `${mNameFull(e.recipient)} · oddane ${e.date ? fmtDate(e.date) : ''}`.trim() : [e.date ? fmtDate(e.date) : '', mNameFull(e.payer)].filter(Boolean).join(' · '),
      a: money(e.amount, e.currency), c: tr ? 'transfer' : (e.category || e.desc || ''), tr
    };
  });
}
function pushWidget() {
  const t = S.trip;
  if (!t) return;
  const me = meId();
  const b = computeBalances(t, S.expenses);
  const bal = me ? round2(b.balance[me] || 0) : null;
  const recent = [...S.expenses].filter((e) => e.type !== 'transfer')
    .sort((a, c) => (c.date || '').localeCompare(a.date || '') || (c.createdAt || 0) - (a.createdAt || 0)).slice(0, 5)
    .map((e) => ({ t: `${e.desc || e.category || 'Wydatek'} · ${mNameFull(e.payer)}`, a: money(e.amount, e.currency) }));
  S.widgetData = {
    style: ls.get('wstyle', 'navy'), code: t.id, title: t.title, closed: t.status === 'closed' || settledNow(), settled: settledNow(),
    all: allForWidget(t),
    foreign: foreign(), foreignSym: sym(foreign()),
    balanceLabel: me ? 'Twój bilans' : 'Koszt wyjazdu',
    balanceText: settledNow() ? '✓ Rozliczone' : me ? signed(bal) + ' zł' : fmt(b.total) + ' zł',
    balanceSign: settledNow() ? 'pos' : me ? (bal > 0.009 ? 'pos' : bal < -0.009 ? 'neg' : 'zero') : 'zero',
    balanceHint: settledNow() ? 'Nikt nikomu nic nie jest winien' : widgetHint(me, bal),
    recent, owe: oweData(b, me),
    totalText: fmt0(b.total) + ' zł', perPersonText: fmt0(b.total / (totalWeight(t) || 1)) + ' zł',
    subtitle: [countryName(t.country), tripDates(), peopleLabel(t)].filter(Boolean).join(' · '),
    count: S.expenses.length, quickCats: quickTiles(t).slice(0, 4),
    members: (t.members || []).map((m) => ({ id: m.id, name: m.name })), me: me || '', rate: t.rate || 1,
    cats: allCategories(t),
    fbKey: store.mode === 'firebase' ? firebaseConfig.apiKey : '', fbProject: store.mode === 'firebase' ? firebaseConfig.projectId : '',
    lead: !leadCode() || leadCode() === t.id, isLead: leadCode() === t.id, ...widgetPhoto(t)
  };
  updateWidget(S.widgetData);
}
function reportHtml() {
  const t = S.trip, b = computeBalances(t, S.expenses), tr = settle(b.balance);
  const done = S.expenses.filter((e) => e.type === 'transfer');
  const rows = [...S.expenses].sort((a, c) => (a.date || '').localeCompare(c.date || '') || (a.createdAt || 0) - (c.createdAt || 0));
  const cats = {};
  S.expenses.filter((e) => (e.type || 'shared') === 'shared').forEach((e) => { const k = e.category || 'Inne'; cats[k] = (cats[k] || 0) + toPLN(e, t.rate); });
  const catList = Object.entries(cats).sort((a, c) => c[1] - a[1]);
  const maxCat = Math.max(1, ...catList.map((c) => c[1]));
  const dates = rows.map((e) => e.date).filter(Boolean);
  const range = dates.length ? `${dates[0].split('-').reverse().join('.')} – ${dates[dates.length - 1].split('-').reverse().join('.')}` : '';
  return `
  <div class="rep">
    <div class="rep-head">
      <div><h1>${esc(t.title)} · rozliczenie</h1>
      <p>${esc(countryName(t.country))}${range ? ' · ' + range : ''} · ${totalWeight(t)} os. · kurs 1 ${esc(foreign())} = ${fmtRate(t.rate)} zł</p></div>
      <span class="rep-status">${S.trip && S.trip.id === t.id ? STAGE_TXT[curStage()].toUpperCase() : t.status === 'closed' ? 'ZAKOŃCZONY' : 'W TRAKCIE'}</span>
    </div>
    <div class="rep-boxes">
      <div><span>Koszt całego wyjazdu</span><b>${fmt(b.total)} zł</b></div>
      <div><span>Na jedną osobę</span><b>${fmt(b.total / (totalWeight(t) || 1))} zł</b></div>
      <div><span>Przelewy</span><b>${tr.length ? tr.length + ' do zrobienia' : 'wszystko oddane'}</b></div>
    </div>
    <h2>Bilans uczestników</h2>
    <table><thead><tr><th>Uczestnik</th><th class="r">Zapłacił</th><th class="r">Udział</th><th class="r">Bilans</th></tr></thead><tbody>
      ${(t.members || []).map((m) => `<tr><td>${esc(m.name)} (${memberWeight(m)} os.)</td><td class="r">${fmt(b.paid[m.id])} zł</td><td class="r">${fmt(b.share[m.id])} zł</td><td class="r"><b>${signed(round2(b.balance[m.id]))} zł</b></td></tr>`).join('')}
    </tbody></table>
    <div class="rep-cols">
      <div><h2>Przelewy</h2>
        ${tr.map((x) => `<div class="rep-tr"><span>${esc(mNameFull(x.from))} → ${esc(mNameFull(x.to))}</span><b>${money(x.amount, 'PLN')}</b></div>`).join('')}
        ${done.map((e) => `<div class="rep-tr ok"><span>${esc(mNameFull(e.payer))} → ${esc(mNameFull(e.recipient))} ✓</span><b>${money(e.amount, e.currency)}</b></div>`).join('')}
        ${!tr.length && !done.length ? '<p>Brak przelewów.</p>' : ''}
      </div>
      <div><h2>Na co poszły pieniądze</h2>
        ${catList.map(([k, v]) => `<div class="rep-cat"><span>${esc(k)}</span><i><em style="width:${(v / maxCat) * 100}%"></em></i><b>${fmt(v)} zł</b></div>`).join('')}
      </div>
    </div>
    <h2>Lista wydatków</h2>
    <table><thead><tr><th>Data</th><th>Opis</th><th>Zapłacił</th><th class="r">Kwota</th></tr></thead><tbody>
      ${rows.map((e) => `<tr><td>${esc((e.date || '').split('-').reverse().join('.'))}</td><td><b>${esc(e.desc)}</b>${e.type === 'loan' ? ` <span class="rep-loan">· pożyczka dla ${esc(mNameFull(e.recipient))}</span>` : e.type === 'transfer' ? ` <span class="rep-ok">· zwrot dla ${esc(mNameFull(e.recipient))}</span>` : e.splitAmong?.length && e.splitAmong.length !== t.members.length ? ` <span class="rep-loan">· dla ${e.splitAmong.map(mNameFull).map(esc).join(', ')}</span>` : ''}${e.note ? `<br><small>${esc(e.note)}</small>` : ''}</td><td>${esc(mNameFull(e.payer))}</td><td class="r"><b>${money(e.amount, e.currency)}</b>${e.currency !== 'PLN' ? `<br><small>${money(toPLN(e, t.rate), 'PLN')}</small>` : ''}</td></tr>`).join('')}
    </tbody></table>
    <p class="rep-foot">Wygenerowano w aplikacji Wyjazdy · ${new Date().toLocaleDateString('pl-PL')}</p>
  </div>`;
}
let html2pdfLoading = null;
function loadHtml2pdf() {
  if (window.html2pdf) return Promise.resolve();
  if (!html2pdfLoading) html2pdfLoading = new Promise((res, rej) => {
    const s = document.createElement('script'); s.src = 'vendor/html2pdf.js'; s.onload = res; s.onerror = rej; document.head.appendChild(s);
  });
  return html2pdfLoading;
}
async function makePdf(share) {
  const btns = document.querySelectorAll('[data-act="pdf"],[data-act="pdf-share"]');
  btns.forEach((b) => { b.disabled = true; });
  toast('Tworzę raport PDF…', 8000);
  const holder = document.createElement('div');
  holder.className = 'rep-holder';
  holder.innerHTML = reportHtml();
  document.body.appendChild(holder);
  try {
    await loadHtml2pdf();
    const name = 'Raport_' + S.trip.title.replace(/[^\p{L}\p{N}]+/gu, '_') + '.pdf';
    const worker = window.html2pdf().set({
      margin: [10, 10, 12, 10], filename: name,
      image: { type: 'jpeg', quality: 0.95 },
      html2canvas: { scale: 2, backgroundColor: '#ffffff', windowWidth: 1024, scrollX: 0, scrollY: 0 },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
      pagebreak: { mode: ['css', 'legacy'], avoid: ['tr', '.rep-tr', '.rep-cat', '.rep-boxes'] }
    }).from(holder.firstElementChild);
    if (share) {
      const blob = await worker.outputPdf('blob');
      const file = new File([blob], name, { type: 'application/pdf' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: S.trip.title });
      } else {
        const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      }
    } else {
      await worker.save();
    }
    toast('Raport gotowy');
  } catch (e) {
    if (e && e.name === 'AbortError') toast('Anulowano');
    else fail(e);
  } finally {
    holder.remove();
    btns.forEach((b) => { b.disabled = false; });
  }
}

// ============================================================ akcje
// rozpoznaje kod wyjazdu i kod organizatora w linku albo w całej wklejonej wiadomości
function parseCodes(raw) {
  const s = String(raw || '').toUpperCase();
  const trip = (s.match(/JOIN=(?:WYJ-?)?([A-Z0-9]{6})(?![A-Z0-9])/) || s.match(/WYJ-?([A-Z0-9]{6})(?![A-Z0-9])/) || [])[1];
  const org = (s.match(/ORG=([A-Z0-9]{4}-[A-Z0-9]{4})(?![A-Z0-9])/) || s.match(/(?:^|[^A-Z0-9-])([A-Z0-9]{4}-[A-Z0-9]{4})(?![A-Z0-9-])/) || [])[1];
  return { trip: trip ? 'WYJ-' + trip : null, org: org || null };
}
function shareBtns(text) {
  const a = encodeURIComponent(text);
  return `<div class="req-prev">${esc(text)}</div>
      <div class="req-btns"><a class="btn req-wa" href="https://wa.me/?text=${a}" target="_blank" rel="noopener" data-dlg="0">WhatsApp</a>
      <a class="btn req-sms" href="sms:?body=${a}" data-dlg="0">SMS</a></div>`;
}
// wyjazd: prośba do organizatora o kod
async function orgRequest() {
  const t = S.trip; if (!t) return;
  const text = `Cześć! Nadaj mi proszę uprawnienia organizatora wyjazdu „${t.title}” (${t.id}) w aplikacji Wyjazdy: wyjazd → zakładka Dostęp → przy moim urządzeniu „Nadaj”.`;
  if (await ask({ tone: 'ok', icon: 'info', title: 'Poproś o uprawnienia', ok: 'Kopiuj tekst', cancel: 'Zamknij',
    html: `<p class="muted small" style="margin:0 0 8px">Wyślij prośbę organizatorowi. Gdy nada Ci uprawnienia, zobaczysz to od razu. Jeśli odeśle kod, wpisz go w zakładce Dostęp.</p>${shareBtns(text)}` }))
    copyText(text, 'Skopiowano – wklej w dowolnym komunikatorze');
}
// aplikacja: odzyskanie wyjazdów po nowej instalacji
async function appRecovery() {
  const text = 'Cześć! Mam nową instalację aplikacji Wyjazdy. Wyślij mi proszę link do naszego wyjazdu: wyjazd → zakładka Dostęp → „Wyślij link”.';
  await ask({ tone: 'ok', icon: 'info', title: 'Odzyskaj wyjazdy', cancel: 'Zamknij', noOk: true,
    html: `<p class="muted small" style="margin:0 0 10px">Wyjazdy i wydatki są na serwerze – nic nie przepadło. Lista „Moje wyjazdy” jest tylko na telefonie, więc wystarczy znów otworzyć wyjazd.</p>
      <div class="rec">
        <div class="label">1. Mam link lub kod wyjazdu</div>
        <div class="row"><input id="rec-code" class="input code" placeholder="Kod lub link" autocomplete="off" autocapitalize="characters"><button class="btn primary" style="flex:none" data-act="rec-join">Otwórz</button></div>
        <div class="label">2. Nie mam – poproś uczestnika</div>
        ${shareBtns(text)}
      </div>` });
}
// ------------------------------------------------------------ administrator aplikacji
function histEntry(t) {
  return { code: t.id, title: t.title, country: t.country, status: t.status || 'open', cover: (t.cover || {}).type === 'photo' ? { type: 'photo' } : (t.cover || {}), currency: t.currency || 'EUR', people: totalWeight(t), label: peopleLabel(t) };
}
async function sha256hex(t) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t));
  return Array.from(new Uint8Array(buf), (x) => x.toString(16).padStart(2, '0')).join('');
}
const credHash = (login, pass) => sha256hex('wyjazdy:' + login.trim().toLowerCase() + ':' + pass);
async function masterLogin() {
  await ask({ tone: 'info', icon: 'info', title: 'Administrator aplikacji', cancel: 'Anuluj', noOk: true,
    html: `<p class="muted small" style="margin:0 0 10px">Administrator widzi wszystkie wyjazdy i ma w nich uprawnienia organizatora. To urządzenie zostanie zapamiętane.</p>
      <div class="stack" style="gap:8px">
        <input id="adm-login" class="input" placeholder="Login" autocomplete="username" autocapitalize="none">
        <input id="adm-pass" class="input" type="password" placeholder="Hasło" autocomplete="current-password" data-enter="adm-login-go">
        <button class="btn primary" data-act="adm-login-go">Zaloguj</button>
      </div>` });
}
let passSaved = false;
async function masterSetPass(forced) {
  passSaved = false;
  await ask({ tone: forced ? 'warn' : 'info', icon: forced ? 'warn' : 'info', title: forced ? 'Ustaw własne hasło' : 'Zmień login i hasło', cancel: forced ? 'Wyloguj' : 'Anuluj', noOk: true,
    html: `<p class="muted small" style="margin:0 0 10px">${forced ? 'Logujesz się hasłem startowym. Ustaw własne – bez tego nie można korzystać z panelu.' : 'Po zmianie inne urządzenia administratora zostaną wylogowane.'}</p>
      <div class="stack" style="gap:8px">
        <input id="np-login" class="input" placeholder="Login" value="admin" autocomplete="username" autocapitalize="none">
        <input id="np-pass" class="input" type="password" placeholder="Nowe hasło (min. 6 znaków)" autocomplete="new-password">
        <input id="np-pass2" class="input" type="password" placeholder="Powtórz hasło" autocomplete="new-password">
        <button class="btn primary" data-act="adm-pass-save">Zapisz</button>
      </div>` });
  if (forced && !passSaved) { await store.masterLogout().catch(() => {}); ls.set('masterOn', false); S.allTrips = null; render(); toast('Wylogowano – ustaw hasło przy następnym logowaniu'); }
}
let allLoading = false;
function loadAllTrips(force) {
  if (allLoading || (!force && S.allTrips && Date.now() - S.allTripsAt < 30000)) return;
  allLoading = true;
  store.listAllTrips().then((list) => { S.allTrips = list; S.allTripsAt = Date.now(); })
    .catch((e) => { S.allTrips = []; S.allTripsAt = Date.now(); if (String(e && e.code).includes('permission')) { ls.set('masterOn', false); toast('Brak uprawnień administratora'); go('#/settings'); } })
    .finally(() => { allLoading = false; scheduleRender(); });
}
let peopleLoading = false;
function loadAllPeople(force) {
  if (peopleLoading || !S.allTrips || (!force && S.allPeople && Date.now() - S.allPeopleAt < 30000)) return;
  peopleLoading = true;
  Promise.all(S.allTrips.map((t) => store.listJoined(t.id).then((l) => [t, l]).catch(() => [t, []])))
    .then((res) => {
      const map = {}; S.joinedBy = {};
      res.forEach(([t, list]) => {
        S.joinedBy[t.id] = list;
        const add = (uid, j) => { const p = map[uid] || (map[uid] = { uid, trips: [] }); if (j) { if ((j.seen || 0) >= (p.seen || 0)) Object.assign(p, { person: j.person, name: j.name, device: j.device, app: j.app, label: j.label || p.label, seen: j.seen, member: j.member, mname: ((t.members || []).find((m) => m.id === j.member) || {}).name }); } p.trips.push(t.id); };
        list.forEach((j) => add(j.uid, j));
        (t.admins || []).forEach((u) => { if (!list.find((j) => j.uid === u)) add(u, null); });
      });
      S.allPeople = Object.values(map).sort((a, b) => (b.seen || 0) - (a.seen || 0)); S.allPeopleAt = Date.now();
    }).finally(() => { peopleLoading = false; scheduleRender(); });
}
const roleTag = (r, extra) => `<i class="acc-tag r-${r}">${ROLE_TXT[r].toUpperCase()}${extra || ''}</i>`;
function peopleHtml(ppl) {
  if (!ppl) return '<section class="card"><p class="muted">Wczytywanie…</p></section>';
  if (!ppl.length) return '<p class="muted small">Nikt jeszcze nie otworzył wyjazdu w nowej wersji.</p>';
  const order = [...S.allTrips].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)).map((t) => t.id);
  const mineDev = (ppl.find((p) => p.uid === S.uid) || {}).device || ls.get('devName2', '');
  const ina = (p) => p.uid !== S.uid && (!p.seen || Date.now() - p.seen > 30 * 86400000);
  const nameOf = (p) => p.person || p.mname || p.name || '';
  // poprzednia instalacja: ta sama osoba i ten sam telefon co nowszy wpis
  const newer = {};
  ppl.forEach((p) => { const k = nameOf(p) + '|' + (p.device || ''); if (p.device && (!newer[k] || (p.seen || 0) > (newer[k].seen || 0) || p.uid === S.uid)) newer[k] = p; });
  const isOld = (p) => { const k = nameOf(p) + '|' + (p.device || ''); return p.device && newer[k] && newer[k].uid !== p.uid; };
  const dev = (p) => {
    const me = p.uid === S.uid, old = isOld(p);
    const title = p.label || prettyDev(p.device) || 'Nieznane urządzenie';
    const sub = [p.label ? prettyDev(p.device) : '', p.app, me ? 'ten telefon' : agoTxt(p.seen)].filter(Boolean).join(' · ');
    const trips = [...p.trips].sort((a, b) => order.indexOf(a) - order.indexOf(b));
    return `<div class="dev-card ${old ? 'is-old' : ''}">
      <div class="dev-head"><span class="dev-ic">${ico.cam ? '📱' : ''}</span><span class="grow"><b>${esc(title)}</b>${me ? '<i class="acc-tag me">TY</i>' : ''}${old ? '<i class="acc-tag warn">POPRZEDNIA INSTALACJA</i>' : ''}<span class="sub">${esc(sub || 'urządzenie sprzed aktualizacji')}</span></span></div>
      ${old ? `<p class="muted small dev-note">Ten sam telefon ma nowszy wpis${p.device === mineDev ? ' (to Twój obecny telefon)' : ''} – ten możesz usunąć.</p>` : ''}
      ${trips.map((code) => { const t = S.allTrips.find((x) => x.id === code); if (!t) return ''; const r = roleOf(t, p.uid);
        return `<div class="ppl-trip"><span>${esc(t.title || code)}</span>${me ? roleTag(r, r !== 'org' && isMasterOn() ? ' · ADMIN APLIKACJI' : '') : roleSeg(code, p.uid, r)}</div>`; }).join('')}
      ${me ? '' : `<button class="acc-del" data-act="adm-remove" data-uid="${esc(p.uid)}">Usuń ten telefon z list</button>`}
    </div>`;
  };
  const group = (list) => {
    const g = {};
    list.forEach((p) => { const k = nameOf(p) || '—'; (g[k] = g[k] || []).push(p); });
    return Object.entries(g).sort(([a, la], [b, lb]) => (lb.some((p) => p.uid === S.uid) - la.some((p) => p.uid === S.uid)) || a.localeCompare(b, 'pl'))
      .map(([name, ps]) => {
        ps.sort((a, b) => ((b.uid === S.uid) - (a.uid === S.uid)) || (isOld(a) - isOld(b)) || ((b.seen || 0) - (a.seen || 0)));
        const pair = ps.map((p) => p.mname).find((x) => x && x !== name);
        return `<section class="card ppl-group"><div class="ppl-gh"><span class="acc-ph">${ico.user}</span><span class="grow"><b>${esc(name === '—' ? 'Nie wybrano osoby' : name)}</b><span class="sub">${pair ? esc(pair) + ' · ' : ''}${ps.length === 1 ? '1 telefon' : ps.length + (ps.length < 5 ? ' telefony' : ' telefonów')}</span></span></div>${ps.map(dev).join('')}</section>`;
      }).join('');
  };
  const act = ppl.filter((p) => !ina(p)), old = ppl.filter(ina);
  return group(act) + (old.length ? `<details class="acc-inactive" ${detKey('ppl-ina')}><summary>Nieaktywne (${old.length}) – nieużywane ponad 30 dni lub nieznane</summary>${group(old)}</details>` : '');
}
function viewAdmin() {
  if (!isMasterOn()) return `<main class="page nav-pad"><header class="topbar left"><h1>Administracja</h1></header><section class="card"><p>Zaloguj się jako administrator w Ustawieniach.</p></section></main>${navbar('admin')}`;
  loadAllTrips();
  const tab = S.admTab || 'trips';
  const seg = (k, l) => `<button class="${tab === k ? 'on' : ''}" data-act="adm-tab" data-v="${k}">${l}</button>`;
  let body = '';
  if (!S.allTrips) body = '<section class="card"><p class="muted">Wczytywanie…</p></section>';
  else if (tab === 'trips') {
    loadAllPeople();
    const list = [...S.allTrips].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    const mine = new Set(ls.get('history', []).map((x) => x.code));
    const missing = list.filter((t) => !mine.has(t.id)).length;
    const card = (t) => {
      const closed = t.status === 'closed' || !!t.settled;
      const jl = (S.joinedBy || {})[t.id];
      const open = S.admOpen && S.admOpen[t.id];
      return `<section class="card trip-acc ${closed ? 'is-closed' : ''}">
        <div class="ta-head"><button class="grow ta-title" data-act="adm-toggle" data-code="${esc(t.id)}"><b>${esc(t.title || t.id)}</b>
          <span class="sub">${(() => { const st = t.status === 'closed' ? 'closed' : t.settled ? 'settled' : t.stage || 'trip'; return `<i class="acc-tag ${st === 'closed' || st === 'settled' ? 'r-org' : st === 'settle' || st === 'reopened' ? 'warn' : st === 'plan' ? 'plan' : 'r-member'}">${STAGE_TXT[st].toUpperCase()}</i>`; })()} ${esc(t.id)} · organizatorów: ${(t.admins || []).length}${jl ? ' · telefonów: ' + jl.length : ''}</span></button>
          <span class="ta-acts"><button class="btn sm" data-act="adm-open" data-code="${esc(t.id)}">Otwórz</button>${mine.has(t.id) ? '' : `<button class="btn sm" data-act="adm-add" data-code="${esc(t.id)}">+ Moje</button>`}</span></div>
        ${open ? `<div class="ta-body">${jl ? accListHtml(t, jl) : '<p class="muted small">Wczytywanie…</p>'}</div>` : `<button class="ta-more" data-act="adm-toggle" data-code="${esc(t.id)}">Pokaż osoby i uprawnienia ▾</button>`}
      </section>`;
    };
    const hist = ls.get('history', []);
    list.forEach((t) => { if (t.settled === undefined) { const h = hist.find((x) => x.code === t.id); if (h && h.settled) t.settled = true; } });
    const act = list.filter((t) => t.status !== 'closed' && !t.settled), done = list.filter((t) => t.status === 'closed' || t.settled);
    body = `<p class="muted small adm-intro">Każdy wyjazd z listą osób i ich rolami. Rozliczone są zwinięte na dole.</p>
    ${missing ? `<button class="btn primary" data-act="adm-addall">Dodaj ${missing === 1 ? 'brakujący wyjazd' : 'brakujące wyjazdy (' + missing + ')'} do „Moje wyjazdy”</button>` : ''}
    ${act.length ? act.map(card).join('') : '<p class="muted small">Brak wyjazdów w trakcie.</p>'}
    ${done.length ? `<details class="acc-inactive trips-done" ${detKey('adm-done')}><summary>Rozliczone (${done.length})</summary>${done.map(card).join('')}</details>` : ''}`;
  } else if (tab === 'people') {
    loadAllPeople();
    body = `<p class="muted small adm-intro">Osoby i ich telefony. Pod każdym telefonem są wyjazdy, które otworzył, i jego rola w każdym z nich.</p>${ROLE_LEGEND}${peopleHtml(S.allPeople)}`;
  } else {
    body = `<p class="muted small adm-intro">Konto administratora aplikacji na tym urządzeniu.</p>
    <div class="list">
      <button class="setrow" data-act="adm-pass"><span class="si">${ico.key}</span><span class="grow">Zmień login i hasło<span class="sub">Inne urządzenia administratora zostaną wylogowane</span></span>${ico.chev}</button>
      <button class="setrow danger-row" data-act="adm-logout"><span class="si">${ico.close}</span><span class="grow">Wyloguj administratora<span class="sub">Tylko na tym urządzeniu</span></span>${ico.chev}</button>
    </div>`;
  }
  return `<main class="page nav-pad">
    <header class="topbar left"><h1>Administracja</h1></header>
    <div class="seg" role="group" aria-label="Administracja">${seg('trips', 'Wyjazdy i dostęp')}${seg('people', 'Osoby')}${seg('account', 'Konto')}</div>
    ${body}
  </main>${navbar('admin')}`;
}
async function joinCode(raw) {
  const pc = parseCodes(raw);
  if (pc.trip && pc.org) ls.set('pendingOrg:' + pc.trip, pc.org);
  if (pc.trip && /[\s\/=:]/.test(String(raw).trim())) raw = pc.trip;
  const code = String(raw || '').trim().toUpperCase().replace(/\s+/g, '');
  if (!code) { toast('Wpisz kod wyjazdu'); return; }
  const full = code.startsWith('WYJ-') ? code : code.startsWith('WYJ') ? 'WYJ-' + code.slice(3) : 'WYJ-' + code;
  try {
    const t = await store.getTrip(full);
    if (!t) { toast('Nie znaleziono wyjazdu o tym kodzie'); return; }
    go('#/t/' + full);
  } catch (e) { fail(e); }
}

async function fetchNbp(cur) {
  if (cur === 'PLN') return { rate: 1, date: todayISO() };
  const r = await fetch(`https://api.nbp.pl/api/exchangerates/rates/A/${cur}/?format=json`);
  if (!r.ok) throw new Error('NBP ' + r.status);
  const j = await r.json();
  return { rate: j.rates[0].mid, date: j.rates[0].effectiveDate };
}

// ============================================================ akcje
const actions = {
  join: () => joinCode($('#join-code')?.value),
  'join-open': () => { S.joinOpen = true; render(); $('#join-code')?.focus(); },
  forget: async (el) => {
    const code = el.dataset.code;
    const h = ls.get('history', []).find((x) => x.code === code);
    if (!await ask({ tone: 'warn', title: `Usunąć „${h ? h.title : code}” z listy?`, text: `Wyjazd zostanie u pozostałych uczestników. Wrócisz do niego, wpisując kod ${code}.`, ok: 'Usuń z listy' })) return;
    if (S.watching === code) stopWatching();
    forgetTrip(code); closePicker(); go('#/'); toast('Usunięto z listy');
  },
  'set-lead': (el) => {
    const code = el.dataset.code;
    S.repCode = null;
    ls.set('leadTrip', code); setWidgetLead(code); closePicker(); render(); refreshWidgetPhotos();
    const h = ls.get('history', []).find((x) => x.code === code);
    toast(`Wiodący wyjazd: ${h ? h.title : code}${isNative ? ' · widżety pokazują go teraz' : ''}`, 3500);
    if (isNative && S.watching !== code) go('#/t/' + code + '/dash');
  },
  'home-filter': (el) => { S.homeFilter = el.dataset.v; ls.set('homeFilter', el.dataset.v); render(); },
  'trip-menu': (el) => renderTripMenu(el.dataset.code),
  'tm-close': () => closePicker(),
  'tm-close-nav': (el) => { closePicker(); go(el.getAttribute('href')); },
  'delete-trip-home': async (el) => {
    const code = el.dataset.code;
    const h = ls.get('history', []).find((x) => x.code === code);
    if (!await ask({ tone: 'danger', title: `Usunąć cały wyjazd „${h ? h.title : code}”?`, text: 'Zniknie u wszystkich uczestników, razem z wydatkami. Tego nie da się cofnąć. Wpisz USUŃ, żeby potwierdzić.', confirmWord: 'USUŃ', ok: 'Usuń' })) return;
    closePicker();
    try {
      if (S.watching === code) stopWatching();
      await store.deleteTrip(code);
      forgetTrip(code); go('#/'); render(); toast('Wyjazd usunięty');
    } catch (e) {
      const m = String(e && (e.code || e.message) || e);
      if (m.includes('permission')) toast('Cały wyjazd usuwa tylko organizator. Możesz usunąć go ze swojej listy.', 4500);
      else fail(e);
    }
  },
  'toggle-theme': () => { ls.set('theme', resolvedTheme() === 'dark' ? 'light' : 'dark'); applyTheme(); render(); },
  theme: (el) => { ls.set('theme', el.dataset.v); applyTheme(); render(); },
  wstyle: (el) => {
    ls.set('wstyle', el.dataset.v); render();
    if (S.widgetData) { S.widgetData.style = el.dataset.v; updateWidget(S.widgetData); }
    toast(isNative ? 'Zmieniono wygląd widżetów' : 'Zapisano – działa w aplikacji na Androida');
  },
  'rep-tab': (el) => { S.repTab = Number(el.dataset.v); render(); },
  // nowy wyjazd
  'nt-pair': (el) => { S.newTrip.pair = el.dataset.v === '1'; render(); $('#nt-n1')?.focus(); },
  'nt-add': () => {
    const m = readMemberForm('nt', S.newTrip.pair);
    if (!m) return;
    if (S.newTrip.members.some((x) => x.name.toLowerCase() === m.name.toLowerCase())) { toast('Ta osoba już jest na liście'); return; }
    S.newTrip.members.push(m);
    if (!S.newTrip.meId) S.newTrip.meId = m.id;
    render(); $('#nt-n1')?.focus();
  },
  'nt-remove': (el) => {
    S.newTrip.members = S.newTrip.members.filter((m) => m.id !== el.dataset.id);
    if (S.newTrip.meId === el.dataset.id) S.newTrip.meId = S.newTrip.members[0]?.id || null;
    render();
  },
  'nt-me': (el) => { S.newTrip.meId = el.dataset.id; render(); },
  'nt-create': async (el) => {
    const n = S.newTrip;
    n.place = ($('#nt-place')?.value || '').trim();
    n.title = ($('#nt-title').value || '').trim() || countryName(n.country) + ' ' + new Date().getFullYear();
    if (n.members.length < 2) { toast('Dodaj co najmniej 2 osoby lub pary'); return; }
    el.disabled = true; el.textContent = 'Tworzenie…';
    let rate = DEFAULT_RATES[n.currency] || 1, rateDate = null, rateSource = 'domyślny';
    try { const r = await fetchNbp(n.currency); rate = r.rate; rateDate = r.date; rateSource = 'NBP'; } catch (e) {}
    try {
      const code = await store.createTrip({
        title: n.title, country: n.country, currency: n.currency, rate, rateDate, rateSource,
        status: 'open', members: n.members, categories: DEFAULT_CATEGORIES, cover: { type: 'place', query: n.place || '' }
      });
      if (n.meId) ls.set('me:' + code, n.meId);
      S.newTrip = null;
      go('#/t/' + code);
      store.getAdminKey(code).then((k) => { if (!k) return; ls.set('orgKey:' + code, k); setTimeout(() => { if (S.trip && S.trip.id === code) tripReady(code, k); }, 1500); }).catch(() => {});
      toast(rateSource === 'NBP' ? `Gotowe! Kurs NBP: ${fmtRate(rate)} zł` : 'Gotowe! Sprawdź kurs w ustawieniach wyjazdu', 3500);
    } catch (e) { el.disabled = false; el.textContent = 'Utwórz wyjazd'; fail(e); }
  },
  'pick-me': (el) => {
    const id = el.dataset.id; ls.set('me:' + S.trip.id, id); ls.set('who:' + S.trip.id, ''); S.skipMe = false; if (S.q) S.q.payer = null; render();
    if (personsOf(member(id)).length > 1) setTimeout(() => whoDialog(id), 200);
  },
  'who-pick': (el) => {
    const code = S.trip.id, id = el.dataset.id;
    if (meId() !== id && S.q) S.q.payer = null;
    ls.set('me:' + code, id); ls.set('who:' + code, el.dataset.p || '');
    $('#dlg-root .dlg-cancel')?.click(); S.skipMe = false; render();
    toast('Zapisano: ' + (el.dataset.p || (member(id) || {}).name || ''));
  },
  'who-change': () => whoDialog(),
  'dev-rename': async () => {
    const cur = ls.get('devNameOwn', '') || prettyDev(ls.get('devName2', '') || '');
    const v = await ask({ tone: 'info', icon: 'edit', title: 'Nazwa tego telefonu', text: 'Tak zobaczą go organizatorzy w zakładce Dostęp. Przeglądarka nie zna nazwy ustawionej w telefonie, więc tu możesz ją wpisać.', input: { value: cur, placeholder: 'np. S25 Jarka' }, ok: 'Zapisz' });
    if (v == null) return;
    const name = String(v).trim().slice(0, 40);
    ls.set('devNameOwn', name);
    Object.keys(localStorage).forEach((k) => { if (k.startsWith('jn:')) localStorage.removeItem(k); });
    touchedNow.clear(); render(); toast(name ? 'Zapisano nazwę telefonu' : 'Przywrócono nazwę automatyczną');
  },
  'skip-me': () => { S.skipMe = true; render(); },
  filter: (el) => { S.filter = el.dataset.v; render(); },
  'settle-mode': (el) => { S.settleMode = el.dataset.v === 'pln' ? 'pln' : 'split'; render(); },
  add: (el) => openAdd(el && el.dataset ? el.dataset.cur : undefined),
  'rep-pick': (el) => { S.repCode = el.dataset.code; onRoute(); },
  'unlock-add': async () => {
    if (!await ask({ tone: 'warn', title: 'Dodać wydatek mimo to?', text: 'Wyjazd jest już rozliczony. ' + NIEROZ, ok: 'Dodaj wydatek' })) return;
    S.addUnlocked = S.trip.id; render();
  },
  'skip-me-off': () => { S.skipMe = false; render(); },
  edit: (el) => openEdit(el.dataset.id),
  'copy-amt': (el) => copyText(el.dataset.v, 'Skopiowano kwotę ' + el.dataset.v),
  'rcpt-view': async () => {
    const a = S.add; if (!a || !a.rc) return;
    openReceiptViewer(a.rc.state === 'new' ? a.rc.data : (RC[a.id] || await loadReceipt(a.id)));
  },
  'rcpt-del': async () => {
    const a = S.add; if (!a) return;
    if (!await ask({ tone: 'warn', title: 'Usunąć zdjęcie paragonu?', text: a.mode === 'edit' ? 'Zniknie od razu u wszystkich.' : 'Zdjęcie nie zostanie zapisane.', ok: 'Usuń' })) return;
    if (a.mode === 'edit') {
      delete RC[a.id];
      store.updateExpense(S.trip.id, a.id, { rcpt: null, receipt: false }).then(() => toast('Paragon usunięty')).catch(fail);
      store.deleteReceipt(S.trip.id, a.id).catch(() => {});
    }
    a.rc = { state: 'none' };
    renderAdd();
  },
  'copy-pay': (el) => copyText(el.dataset.v, 'Skopiowano ' + el.dataset.what),
  'pay-edit': async (el) => {
    const m = member(el.dataset.id);
    if (!m) return;
    const ok = await ask({ tone: 'info', icon: 'edit', title: `Dane do przelewu`, ok: 'Zapisz',
      html: `<p>${esc(m.name)} – pokażą się w rozliczeniu u wszystkich, z przyciskiem „Kopiuj”.</p>
        <label class="dlg-lab">Numer konta</label><input id="pay-bank" class="dlg-in" inputmode="numeric" autocomplete="off" placeholder="np. 61 1090 1014 0000 0712 1981 2874" value="${esc(fmtIban(m.bank))}">
        <label class="dlg-lab">Telefon do BLIKA</label><input id="pay-blik" class="dlg-in" inputmode="tel" autocomplete="off" placeholder="np. 600 123 456" value="${esc(fmtPhone(m.blik))}">` });
    if (!ok) return;
    const bank = ($('#pay-bank')?.value || '').replace(/[^0-9A-Za-z]/g, '').toUpperCase();
    const blik = ($('#pay-blik')?.value || '').replace(/\D/g, '');
    if (bank && bank.replace(/^PL/, '').length !== 26) toast('Uwaga: polski numer konta ma 26 cyfr', 3500);
    store.updateTrip(S.trip.id, { members: S.trip.members.map((x) => x.id === m.id ? { ...x, bank, blik } : x) }).then(() => toast('Zapisano dane do przelewu')).catch(fail);
  },
  'pay-request': async (el) => {
    const x = { from: el.dataset.from, to: el.dataset.to, amount: Number(el.dataset.amt) };
    const text = requestText(x, el.dataset.cur);
    const enc = encodeURIComponent(text);
    const how = await ask({ tone: 'ok', icon: 'info', title: 'Wyślij prośbę o zwrot', ok: 'Kopiuj tekst', cancel: 'Zamknij',
      html: `<div class="req-prev">${esc(text).replace(/\n/g, '<br>')}</div>
        <div class="req-btns"><a class="btn req-wa" href="https://wa.me/?text=${enc}" target="_blank" rel="noopener" data-dlg="0">WhatsApp</a>
        <a class="btn req-sms" href="sms:?body=${enc}" data-dlg="0">SMS</a></div>` });
    if (how) copyText(text, 'Skopiowano – wklej w dowolnym komunikatorze');
  },
  'mark-paid': async (el) => {
    const { from, to, cur } = el.dataset, amt = Number(el.dataset.amt);
    if (!await ask({ tone: 'ok', title: 'Potwierdzić zwrot?', ok: 'Tak, oddane',
      html: `<div class="dlg-xfer"><span>${avatar(from, 'sm')}<b>${esc(mNameFull(from))}</b></span><i>→</i><span>${avatar(to, 'sm')}<b>${esc(mNameFull(to))}</b></span></div><div class="dlg-amt">${money(amt, cur)}</div>` })) return;
    store.addExpense(S.trip.id, { id: newId(), type: 'transfer', payer: from, recipient: to, amount: amt, currency: cur, desc: 'Zwrot', note: '', date: todayISO(), createdAt: Date.now(), createdBy: S.uid, splitAmong: null, shares: null, category: null }).catch(fail);
    toast('Oznaczono jako oddane');
    setTimeout(() => { if (S.trip && isSettled(S.trip, S.expenses)) toast('Wszyscy rozliczeni ✓', 3500); }, 1500);
  },
  'undo-paid': async (el) => {
    const e = S.expenses.find((x) => x.id === el.dataset.id);
    const wasSettled = settledNow();
    const html = (e ? `<div class="dlg-xfer"><span>${avatar(e.payer, 'sm')}<b>${esc(mNameFull(e.payer))}</b></span><i>→</i><span>${avatar(e.recipient, 'sm')}<b>${esc(mNameFull(e.recipient))}</b></span></div><div class="dlg-amt warn">${money(e.amount, e.currency)}</div>` : '')
      + `<ul class="dlg-list"><li>Ta kwota zniknie z „Już oddane” i wróci do <b>„Do oddania”</b>.</li>`
      + (wasSettled ? `<li>Wyjazd przestanie być rozliczony – dostanie status <b>„Nierozliczony”</b>, a dodawanie wydatków znów będzie możliwe.</li>` : '')
      + `<li>Zmiana od razu pojawi się u wszystkich uczestników i w widżetach.</li><li>Wydatki się nie zmieniają – możesz potem znowu oznaczyć zwrot.</li></ul>`;
    if (await ask({ tone: 'warn', title: 'Cofnąć oddanie pieniędzy?', html, ok: 'Tak, cofnij' })) store.deleteExpense(S.trip.id, el.dataset.id).then(() => toast('Cofnięto – kwota wróciła do „Do oddania”')).catch(fail);
  },
  'share-result': async () => {
    const t = S.trip, b = computeBalances(t, S.expenses), tr = settle(b.balance);
    const lines = [`Rozliczenie: ${t.title}`, `Koszt wyjazdu: ${fmt(b.total)} zł (na osobę ${fmt(b.total / (totalWeight(t) || 1))} zł)`, ''];
    const f = foreign();
    if (f !== 'PLN' && S.settleMode !== 'pln') {
      const trF = settle(computeBalances(t, S.expenses, { currency: f }).balance), trP = settle(computeBalances(t, S.expenses, { currency: 'PLN' }).balance);
      if (trF.length) { lines.push(`Do oddania w ${f}:`); trF.forEach((x) => lines.push(`• ${mNameFull(x.from)} → ${mNameFull(x.to)}: ${money(x.amount, f)} (≈ ${money(x.amount * t.rate, 'PLN')})`)); lines.push(''); }
      if (trP.length) { lines.push('Do oddania w złotówkach:'); trP.forEach((x) => lines.push(`• ${mNameFull(x.from)} → ${mNameFull(x.to)}: ${money(x.amount, 'PLN')}`)); lines.push(''); }
      if (!trF.length && !trP.length) lines.push('Wszyscy są rozliczeni ✓');
      else if (tr.length) lines.push(`Razem w zł: ${tr.map((x) => `${mNameFull(x.from)} → ${mNameFull(x.to)} ${money(x.amount, 'PLN')}`).join(', ')}`);
    } else if (tr.length) { lines.push('Kto komu oddaje:'); tr.forEach((x) => lines.push(`• ${mNameFull(x.from)} → ${mNameFull(x.to)}: ${money(x.amount, 'PLN')}`)); }
    else lines.push('Wszyscy są rozliczeni ✓');
    const text = lines.join('\n').replace(/\u00a0/g, ' ');
    if (navigator.share) { try { await navigator.share({ title: t.title, text }); } catch (e) {} } else copyText(text, 'Skopiowano rozliczenie');
  },
  pdf: () => makePdf(false),
  'pdf-share': () => makePdf(true),
  'close-trip': async (el) => {
    const rem = Number(el.dataset.remaining);
    if (!await ask({ tone: rem ? 'warn' : 'ok', title: 'Zakończyć wyjazd?', ok: 'Zakończ wyjazd',
      text: (rem ? `Zostały ${rem} nieoddane przelewy. ` : '') + 'Po zakończeniu nikt nie doda już wydatków, a kurs zostanie zamrożony.' })) return;
    store.updateTrip(S.trip.id, { status: 'closed', closedAt: Date.now() }).then(() => toast('Wyjazd rozliczony')).catch(fail);
  },
  reopen: async () => { if (await ask({ tone: 'info', title: 'Otworzyć wyjazd ponownie?', text: 'Znów będzie można dodawać wydatki.', ok: 'Otwórz' })) store.updateTrip(S.trip.id, { status: 'open', closedAt: null }).catch(fail); },
  'share-link': async () => {
    const url = inviteUrl();
    const text = `Dołącz do wyjazdu „${S.trip.title}” w aplikacji Wyjazdy. Kod: ${S.trip.id}`;
    if (navigator.share) { try { await navigator.share({ title: S.trip.title, text, url }); } catch (e) {} }
    else copyText(text + '\n' + url, 'Skopiowano zaproszenie');
  },
  'auto-upd': (el) => { const on = el.dataset.v === '1'; ls.set('autoUpd', on); render(); toast(on ? 'Aktualizacje automatyczne' : 'Aplikacja zapyta przed aktualizacją'); if (on && S.updateReady) S.updateReady.ask = false; },
  wphoto: (el) => { ls.set('wphoto', el.dataset.v); render(); refreshWidgetPhotos();
    toast(el.dataset.v === 'lead' ? 'Zdjęcie tylko dla wiodącego wyjazdu ★' : el.dataset.v === 'all' ? 'Zdjęcia dla wszystkich wyjazdów' : 'Widżety bez zdjęć – ciemne tło'); },
  icons: (el) => { ls.set('icons', el.dataset.v); applyIcons(); render(); toast(el.dataset.v === 'emoji' ? 'Ikony realistyczne – jak w widżetach' : 'Ikony proste'); },
  anim: (el) => { const on = el.dataset.v === '1'; ls.set('anim', on); document.documentElement.classList.toggle('noanim', !on); if (on) sessionStorage.removeItem('introShown'); render(); toast(on ? 'Animacje włączone' : 'Animacje wyłączone'); },
  'apply-update': () => applyUpdate(true),
  'check-update': () => checkUpdate(true),
  'upd-dismiss': () => { S.updDismissed = true; renderUpdBar(); },
  'apk-hint-seen': () => { if (S.apkHint) ls.set('apkHintSeen', S.apkHint.level); setTimeout(render, 300); },
  'web-reload': () => webReload(),
  'share-url': async (el) => {
    const url = el.dataset.url, title = el.dataset.title;
    if (navigator.share) { try { await navigator.share({ title, text: title, url }); } catch (e) {} }
    else copyText(url, 'Skopiowano link');
  },
  'copy-code': () => copyText(S.trip.id, 'Skopiowano kod ' + S.trip.id),
  'pm-pair': (el) => { S.pairForm = el.dataset.v === '1'; render(); $('#pm-n1')?.focus(); },
  'pm-add': () => {
    const m = readMemberForm('pm', S.pairForm);
    if (!m) return;
    if (S.trip.members.some((x) => x.name.toLowerCase() === m.name.toLowerCase())) { toast('Ta osoba już jest na liście'); return; }
    store.updateTrip(S.trip.id, { members: [...S.trip.members, m] }).catch(fail);
    toast('Dodano: ' + m.name);
  },
  weight: (el) => {
    const members = S.trip.members.map((m) => m.id === el.dataset.id ? { ...m, weight: Math.min(8, Math.max(1, memberWeight(m) + Number(el.dataset.d))) } : m);
    store.updateTrip(S.trip.id, { members }).catch(fail);
  },
  rename: async (el) => {
    const m = member(el.dataset.id);
    const name = (await ask({ tone: 'info', icon: 'edit', title: 'Zmień nazwę', input: { value: m.name, placeholder: 'np. Ewa i Jarek' }, ok: 'Zapisz' }) || '').trim();
    if (!name || name === m.name) return;
    store.updateTrip(S.trip.id, { members: S.trip.members.map((x) => x.id === m.id ? { ...x, name } : x) }).catch(fail);
  },
  'remove-member': async (el) => {
    const m = member(el.dataset.id);
    if (S.trip.members.length <= 2) { toast('Muszą zostać co najmniej 2 osoby'); return; }
    if (!await ask({ tone: 'danger', title: `Usunąć „${m.name}” z wyjazdu?`, text: 'Osoba zniknie z listy uczestników.', ok: 'Usuń' })) return;
    store.updateTrip(S.trip.id, { members: S.trip.members.filter((x) => x.id !== m.id) }).catch(fail);
  },
  nbp: async (el) => {
    const cur = $('#st-currency').value;
    el.disabled = true;
    try { const r = await fetchNbp(cur); $('#st-rate').value = r.rate; S.nbpDate = r.date; toast(`Kurs NBP z ${r.date}: ${fmtRate(r.rate)} zł. Zapisz ustawienia.`, 3500); }
    catch (e) { toast('Nie udało się pobrać kursu NBP – wpisz ręcznie'); }
    el.disabled = false;
  },
  'save-settings': () => {
    const t = S.trip;
    const currency = $('#st-currency').value;
    const used = new Set(S.expenses.filter((e) => e.currency !== 'PLN').map((e) => e.currency));
    if (currency !== t.currency && used.size && !used.has(currency)) { toast(`Są już wydatki w ${[...used].join(', ')} – nie można zmienić waluty`, 4000); return; }
    const patch = { title: ($('#st-title').value || '').trim() || t.title, country: $('#st-country').value, currency,
      categories: $('#st-cats').value.split('\n').map((x) => x.trim()).filter(Boolean) };
    if (isOpen()) {
      const rate = parseFloat(String($('#st-rate').value).replace(',', '.'));
      if (!(rate > 0)) { toast('Podaj poprawny kurs'); return; }
      if (rate !== t.rate) { patch.rate = rate; patch.rateDate = S.nbpDate || todayISO(); patch.rateSource = S.nbpDate ? 'NBP' : 'ręcznie'; }
    }
    S.nbpDate = null;
    store.updateTrip(t.id, patch).then(() => toast('Zapisano ustawienia')).catch(fail);
  },
  'copy-admin-key': () => { if (S.adminKey) { copyText(S.adminKey, 'Skopiowano kod organizatora'); ls.set('orgSaved:' + S.trip.id, true); } },
  'share-admin': async () => {
    if (!S.adminKey) return;
    const url = inviteUrl() + '&org=' + encodeURIComponent(S.adminKey);
    const text = `Dodaję Cię jako organizatora wyjazdu „${S.trip.title}” w aplikacji Wyjazdy.\nKod wyjazdu: ${S.trip.id}\nKod organizatora: ${S.adminKey}\nOtwórz link albo w aplikacji: wyjazd → zakładka Dostęp → wpisz kod.`;
    ls.set('orgSaved:' + S.trip.id, true);
    if (navigator.share) { try { await navigator.share({ title: S.trip.title, text, url }); return; } catch (e) { return; } }
    copyText(text + '\n' + url, 'Skopiowano – wyślij drugiej osobie');
  },
  'show-admin-key': async () => { try { S.adminKey = await store.getAdminKey(S.trip.id); S.showAdminKey = true; render(); } catch (e) { fail(e); } },
  'access-help': () => appRecovery(),
  'org-request': () => orgRequest(),
  'rec-join': () => { const v = $('#rec-code')?.value; if (!v || !v.trim()) { toast('Wpisz kod albo wklej link'); return; } $('#dlg-root .dlg-cancel')?.click(); joinCode(v); },
  'adm-login-go': async () => {
    const l = $('#adm-login'), pw = $('#adm-pass');
    if (!l || !pw) return;
    if ((Number(ls.get('sosLock', 0)) || 0) > Date.now()) { toast('Za dużo prób – spróbuj za kilka minut'); return; }
    if (!l.value.trim() || !pw.value) { toast('Wpisz login i hasło'); return; }
    const isDefault = l.value.trim().toLowerCase() === 'admin' && pw.value === 'admin';
    const ok = await store.masterClaim(await credHash(l.value, pw.value)).catch(() => false);
    if (!ok) {
      const n = (Number(ls.get('sosFail', 0)) || 0) + 1;
      ls.set('sosFail', n); if (n >= 5) { ls.set('sosLock', Date.now() + 10 * 60000); ls.set('sosFail', 0); }
      pw.value = ''; toast('Nieprawidłowy login lub hasło'); return;
    }
    ls.set('sosFail', 0); ls.set('masterOn', true);
    $('#dlg-root .dlg-cancel')?.click();
    if (isDefault) { await new Promise((r) => setTimeout(r, 250)); await masterSetPass(true); if (!isMasterOn()) return; }
    toast('Zalogowano jako administrator 🛡'); go('#/admin');
  },
  'adm-pass-save': async () => {
    const l = $('#np-login').value.trim(), a = $('#np-pass').value, b = $('#np-pass2').value;
    if (!l) { toast('Wpisz login'); return; }
    if (a.length < 6) { toast('Hasło musi mieć min. 6 znaków'); return; }
    if (a !== b) { toast('Hasła nie są takie same'); return; }
    if (l.toLowerCase() === 'admin' && a === 'admin') { toast('Wybierz inne hasło'); return; }
    try { await store.setMasterPass(await credHash(l, a)); } catch (e) { fail(e); return; }
    passSaved = true;
    $('#dlg-root .dlg-cancel')?.click();
    toast('Zapisano nowy login i hasło 🔑', 3000);
  },
  'adm-pass': () => masterSetPass(false),
  'master-login': () => masterLogin(),
  'adm-toggle': (el) => { const c = el.dataset.code; S.admOpen = S.admOpen || {}; S.admOpen[c] = !S.admOpen[c]; loadAllPeople(); render(); },
  'adm-tab': (el) => { S.admTab = el.dataset.v; if (S.admTab === 'people') loadAllPeople(true); render(); },
  'acc-remove': async (el) => {
    const uid = el.dataset.uid, code = el.dataset.code || (S.trip && S.trip.id);
    const t = S.trip && S.trip.id === code ? S.trip : (S.allTrips || []).find((x) => x.id === code);
    if (!t || uid === S.uid) return;
    const org = (t.admins || []).includes(uid);
    if (org && (t.admins || []).length <= 1 && !isMasterOn()) { toast('Wyjazd musi mieć co najmniej jednego organizatora'); return; }
    if (!await ask({ tone: 'warn', icon: 'warn', title: 'Usunąć z listy?', ok: 'Usuń z listy',
      html: `<p>Pozycja zniknie z wykazu tego wyjazdu.${org ? ' <b>Straci też uprawnienia organizatora</b>, a kod organizatora zmieni się na nowy.' : ''}</p><p class="small">Nic nie jest kasowane: wyjazd i wydatki tej osoby zostają. Gdy znowu otworzy wyjazd, pojawi się na liście ponownie jako uczestnik.${(t.blocked || []).includes(uid) ? ' Blokada „Bez dostępu” zostaje.' : ''}</p>` })) return;
    try {
      if (org) { const res = await store.setRole(t.id, uid, 'member', t); t.admins = res.admins; t.blocked = res.blocked; if (res.key) { S.adminKey = res.key; ls.set('orgKey:' + t.id, res.key); } }
      await store.removeJoined(t.id, uid);
      if (S.joined && S.joined.code === t.id && S.joined.list) S.joined.list = S.joined.list.filter((x) => x.uid !== uid);
      if (S.joinedBy && S.joinedBy[t.id]) S.joinedBy[t.id] = S.joinedBy[t.id].filter((x) => x.uid !== uid);
      S.allPeopleAt = 0;
      toast('Usunięto z listy'); render();
    } catch (e) { fail(e); }
  },
  'adm-remove': async (el) => {
    const uid = el.dataset.uid, p = (S.allPeople || []).find((x) => x.uid === uid);
    if (!p || uid === S.uid) return;
    if (!await ask({ tone: 'warn', icon: 'warn', title: 'Usunąć ze wszystkich list?', ok: 'Usuń',
      html: `<p>Pozycja zniknie z wykazów wszystkich wyjazdów (${p.trips.length}), a jeśli była organizatorem – straci te uprawnienia.</p><p class="small">Wyjazdy i wydatki zostają. Gdy ta osoba znowu otworzy wyjazd, pojawi się ponownie jako uczestnik.</p>` })) return;
    try {
      for (const code of p.trips) {
        const t = (S.allTrips || []).find((x) => x.id === code); if (!t) continue;
        if ((t.admins || []).includes(uid)) { const res = await store.setRole(code, uid, 'member', t); t.admins = res.admins; t.blocked = res.blocked; }
        await store.removeJoined(code, uid).catch(() => {});
      }
      S.allPeople = S.allPeople.filter((x) => x.uid !== uid); toast('Usunięto'); render();
    } catch (e) { fail(e); }
  },
  'set-role': async (el) => {
    const { code, uid, r } = el.dataset;
    const trip = S.trip && S.trip.id === code ? S.trip : (S.allTrips || []).find((x) => x.id === code);
    if (!trip) return;
    const cur = roleOf(trip, uid);
    if (cur === r) return;
    if (uid === S.uid) { toast('Nie możesz zmienić własnych uprawnień'); return; }
    if (cur === 'org' && (trip.admins || []).length <= 1 && !isMasterOn()) { toast('Wyjazd musi mieć co najmniej jednego organizatora'); return; }
    const msg = { org: 'Będzie mógł zmieniać ustawienia i osoby, rozliczać i usuwać wyjazd.', member: cur === 'org' ? 'Straci uprawnienia organizatora – nadal zobaczy wyjazd i doda wydatki. Kod organizatora zmieni się na nowy.' : 'Znowu zobaczy wyjazd i będzie mógł dodawać wydatki.', blocked: 'Nie zobaczy wyjazdu i nie doda wydatków. Dotychczasowe wydatki zostają.' + (cur === 'org' ? ' Kod organizatora zmieni się na nowy.' : '') }[r];
    if (!await ask({ tone: r === 'blocked' ? 'danger' : 'info', icon: r === 'blocked' ? 'warn' : 'info', title: `${ROLE_TXT[r]} – „${trip.title}”?`, text: msg, ok: 'Zmień' })) return;
    try {
      const res = await store.setRole(code, uid, r, trip);
      trip.admins = res.admins; trip.blocked = res.blocked;
      if (res.key && S.trip && S.trip.id === code) { S.adminKey = res.key; ls.set('orgKey:' + code, res.key); }
      const at = (S.allTrips || []).find((x) => x.id === code); if (at && at !== trip) { at.admins = res.admins; at.blocked = res.blocked; }
      toast('Ustawiono: ' + ROLE_TXT[r]); render();
    } catch (e) { fail(e); }
  },
  'adm-open': (el) => go('#/t/' + el.dataset.code),
  'adm-add': (el) => { const t = (S.allTrips || []).find((x) => x.id === el.dataset.code); if (!t) return; const h = ls.get('history', []); if (!h.find((x) => x.code === t.id)) { h.push(histEntry(t)); ls.set('history', h); } render(); toast('Dodano do mojej listy'); },
  'adm-addall': () => { const h = ls.get('history', []); (S.allTrips || []).forEach((t) => { if (!h.find((x) => x.code === t.id)) h.push(histEntry(t)); }); ls.set('history', h); render(); toast('Dodano wyjazdy do mojej listy'); },
  'app-logout': async () => {
    if (!await ask({ tone: 'danger', icon: 'warn', title: 'Wylogować z aplikacji?', ok: 'Wyloguj',
      html: `<p>Z tego telefonu znikną: lista wyjazdów, wybór „kim jesteś” i uprawnienia organizatora${isMasterOn() ? ' oraz administratora' : ''}.</p><p class="small">Wyjazdy i wydatki zostają na serwerze. Wrócisz do nich linkiem lub kodem wyjazdu, a uprawnienia – kodem organizatora${isMasterOn() ? ' albo logując się jako administrator' : ''}.</p>` })) return;
    try { if (isMasterOn()) await store.masterLogout(); } catch (e) {}
    try { clearWidget(); } catch (e) {}
    const keep = /^(theme|wstyle|wphoto|icons|autoUpd|anim|lastBuild|updRel|updCheck|apkHint\w*|devName2|webReloadTried|demo:.*)$/;
    try { Object.keys(localStorage).forEach((k) => { if (!keep.test(k)) localStorage.removeItem(k); }); } catch (e) {}
    try { sessionStorage.clear(); } catch (e) {}
    try { await store.signOut(); } catch (e) {}
    location.hash = '#/'; location.reload();
  },
  'adm-logout': async () => {
    if (!await ask({ tone: 'warn', icon: 'warn', title: 'Wylogować administratora?', text: 'To urządzenie straci podgląd wszystkich wyjazdów. Wyjazdy z Twojej listy zostają.', ok: 'Wyloguj' })) return;
    await store.masterLogout().catch(() => {}); ls.set('masterOn', false); S.allTrips = null; go('#/settings'); toast('Wylogowano administratora');
  },
  'acc-label': async (el) => {
    const uid = el.dataset.uid, code = el.dataset.code || (S.trip && S.trip.id);
    const src = (S.joined && S.joined.code === code ? S.joined.list : (S.joinedBy || {})[code]) || [];
    const j = src.find((x) => x.uid === uid);
    if (!j) return;
    const v = await ask({ tone: 'info', icon: 'info', title: 'Podpisz urządzenie', text: (j.device || 'Urządzenie') + (j.app ? ' · ' + j.app : ''), input: { value: j.label || '', placeholder: 'np. telefon Agi' }, ok: 'Zapisz' });
    if (v === null || v === undefined || v === false) return;
    const label = String(v === true ? '' : v).trim().slice(0, 40);
    try { await store.setJoinedLabel(code, uid, label); j.label = label; S.allPeopleAt = 0; render(); } catch (e) { fail(e); }
  },
  'acc-grant': async (el) => {
    const uid = el.dataset.uid, j = ((S.joined && S.joined.list) || []).find((x) => x.uid === uid), m = j && j.member && member(j.member);
    const who = m ? m.name : (j && j.name) || 'Ta osoba';
    if (!await ask({ tone: 'info', icon: 'info', title: 'Nadać uprawnienia organizatora?', text: `${who}${j && j.device ? ' (' + j.device + ')' : ''} będzie mógł zmieniać ustawienia i osoby, rozliczać i usuwać wyjazd.`, ok: 'Nadaj' })) return;
    try { await store.grantAdmin(S.trip.id, uid, S.trip); toast(who + ' jest teraz organizatorem'); } catch (e) { fail(e); }
  },
  'acc-revoke': async (el) => {
    const uid = el.dataset.uid, j = ((S.joined && S.joined.list) || []).find((x) => x.uid === uid), m = j && j.member && member(j.member);
    const who = m ? m.name : (j && j.name) || 'To urządzenie';
    if (!await ask({ tone: 'danger', icon: 'warn', title: 'Odebrać uprawnienia?', text: `${who} przestanie być organizatorem. Kod organizatora zmieni się na nowy, żeby nie dało się odzyskać uprawnień starym kodem. Pozostali organizatorzy zachowują uprawnienia.`, ok: 'Odbierz' })) return;
    try { const key = await store.revokeAdmin(S.trip.id, uid, S.trip); if (key) { S.adminKey = key; ls.set('orgKey:' + S.trip.id, key); } toast('Odebrano uprawnienia · nowy kod organizatora: ' + (key || ''), 4000); loadJoined(true); } catch (e) { fail(e); }
  },
  'sos-permanent': async () => {
    const code = S.trip && S.trip.id;
    if (!code) return;
    let key = S.adminKey; try { key = key || await store.getAdminKey(code); } catch (e) {}
    const ok = key && await store.claimAdmin(code, key, S.trip).catch(() => false);
    if (ok) { ls.set('orgKey:' + code, key); toast('Dodano Cię do organizatorów 🔑'); }
    else toast('Nie udało się – spróbuj ponownie');
  },
  'claim-admin': async () => {
    const raw = $('#admin-key').value, key = parseCodes(raw).org || raw.trim();
    if (!key.trim()) return;
    const ok = await store.claimAdmin(S.trip.id, key, S.trip).catch(() => false);
    if (ok) ls.set('orgKey:' + S.trip.id, key.trim().toUpperCase());
    toast(ok ? 'Jesteś teraz organizatorem 🔑' : 'Nieprawidłowy kod organizatora');
  },
  'delete-trip': async () => {
    if (!await ask({ tone: 'danger', title: 'Usunąć cały wyjazd?', text: 'Zniknie u wszystkich uczestników, razem z wydatkami. Tego nie da się cofnąć. Wpisz USUŃ, żeby potwierdzić.', confirmWord: 'USUŃ', ok: 'Usuń' })) return;
    const code = S.trip.id;
    try { stopWatching(); await store.deleteTrip(code); forgetTrip(code); go('#/'); toast('Wyjazd usunięty'); }
    catch (e) { fail(e); watch(code); }
  },
  'crop-cancel': () => closeCropper(),
  'crop-fit': () => { const c = S.crop; if (!c) return; c.zoom = c.minZoom / 0.85; c.x = 0; c.y = 0; drawCrop(); const z = $('#crop-zoom'); if (z) z.value = c.zoom; },
  'crop-fill': () => { const c = S.crop; if (!c) return; c.zoom = 1; c.x = 0; c.y = 0; drawCrop(); const z = $('#crop-zoom'); if (z) z.value = 1; },
  'crop-save': async (el) => {
    if (!S.crop || !S.trip) return;
    const t = S.trip, data = cropResult();
    const scope = el.dataset.scope;
    closeCropper();
    if (scope === 'all') {
      setCover({ type: 'photo', data });
    } else {
      ls.set('myCover:' + t.id, data);
      const th = await makeThumb(data, 640);
      if (th) ls.set('myThumb:' + t.id, th);
      resetTripPhotos(t.id); render(); scheduleWidget();
      toast('Zdjęcie ustawione tylko u Ciebie');
    }
  },
  'cover-my-reset': () => {
    const id = S.trip.id;
    try { localStorage.removeItem('myCover:' + id); localStorage.removeItem('myThumb:' + id); } catch (e) {}
    resetTripPhotos(id); render(); scheduleWidget();
    toast('Wróciłeś do wspólnego zdjęcia');
  },
  'cover-auto': () => setCover({ type: 'place', query: ($('#cv-place')?.value || '').trim() }),
  'cover-place': () => { const q = ($('#cv-place')?.value || '').trim(); setCover({ type: 'place', query: q }); toast(q ? 'Szukam zdjęcia: ' + q : 'Typowe zdjęcie kraju'); },
  'cover-art': () => setCover({ type: 'art' }),
  // dodawanie
  'add-close': () => closeAdd(),
  'add-cur': (el) => { readAddInputs(); S.add.currency = el.dataset.v; renderAdd(); },
  'add-save': () => saveAdd(),
  'add-delete': async () => {
    if (!await ask({ tone: 'danger', title: 'Usunąć ten wydatek?', text: settledNow() ? 'Zniknie u wszystkich. ' + NIEROZ : 'Zniknie u wszystkich uczestników.', ok: 'Usuń' })) return;
    store.deleteExpense(S.trip.id, S.add.id).catch(fail);
    closeAdd(); toast('Usunięto');
  },
  key: (el) => keypress(el.dataset.k),
  qkey: (el) => qKey(el.dataset.k),
  qcur: (el) => { S.q.currency = el.dataset.v; render(); },
  qpayer: (el) => { S.q.payer = el.dataset.id; document.querySelectorAll('[data-act="qpayer"]').forEach((b) => b.classList.toggle('on', b.dataset.id === el.dataset.id)); },
  qcat: (el) => {
    if (!(round2(qValue(S.q)) > 0)) { toast('Najpierw wpisz kwotę'); return; }
    S.qPicked = { cat: el.dataset.v, until: Date.now() + 1500 };
    document.querySelectorAll('.qcat.picked').forEach((b) => b.classList.remove('picked'));
    el.classList.add('picked');
    setTimeout(() => { S.qPicked = null; document.querySelectorAll('.qcat.picked').forEach((b) => b.classList.remove('picked')); }, 1500);
    quickSave(el.dataset.v);
  },
  'qpick-cat': (el) => { closePicker(); quickSave(el.dataset.v); },
  'qpick-close': () => { closePicker(); toast('Kwota i paragon czekają – stuknij kafelek, za co', 3500); },
  'q-rc-view': () => openReceiptViewer(S.q && S.q.rc),
  'q-rc-del': () => { if (S.q) { S.q.rc = null; S.q.rcAmt = null; render(); toast('Paragon odłączony'); } },
  qmore: () => { const q = S.q; openAdd(q.currency); if (S.add) { S.add.amount = q.amount; S.add.payer = q.payer; S.add.fromQuick = true; if (q.date) S.add.date = q.date; if (q.rc) S.add.rc = { state: 'new', data: q.rc }; renderAdd(); openPicker('cat'); } },
  'q-desc': async (el) => {
    const id = el.dataset.id;
    clearTimeout(utTimer); $('#utoast')?.classList.remove('show');
    const e = S.expenses.find((x) => x.id === id);
    const cat = e ? e.category : '';
    const cur = e && e.desc && e.desc !== cat ? (cat && e.desc.startsWith(cat + ' - ') ? e.desc.slice(cat.length + 3) : e.desc) : '';
    const txt = await ask({ tone: 'info', icon: 'edit', title: `Opis: ${cat || 'wydatek'}`, text: cat ? `Dopisek pojawi się po nazwie, np. „${cat} - w Forli”.` : 'Co to było?', input: { value: cur, placeholder: 'np. w Forli' }, ok: 'Zapisz' });
    if (txt == null) return;
    const note = String(txt).trim().replace(/^[-–]\s*/, '');
    store.updateExpense(S.trip.id, id, { desc: note ? (cat ? cat + ' - ' + note : note) : cat }).then(() => toast('Opis zapisany')).catch(fail);
  },
  undo: (el) => { store.deleteExpense(S.trip.id, el.dataset.id).catch(fail); $('#utoast')?.classList.remove('show'); toast('Cofnięto'); },
  member: (el) => { S.msheet = el.dataset.id; renderMemberSheet(); },
  'msheet-close': () => { S.msheet = null; closePicker(); },
  'member-photo-del': async (el) => {
    if (!await ask({ tone: 'warn', title: 'Usunąć zdjęcie?', text: 'Zamiast zdjęcia wróci inicjał.', ok: 'Usuń zdjęcie' })) return;
    store.updateTrip(S.trip.id, { members: S.trip.members.map((m) => { if (m.id !== el.dataset.id) return m; const { photo, ...rest } = m; return rest; }) }).then(() => toast('Usunięto zdjęcie')).catch(fail);
  },
  'show-keys': () => { const d = $('#add-desc'); if (d) d.blur(); $('.add')?.classList.remove('typing'); },
  'add-cat': (el) => { readAddInputs(); S.add.category = S.add.category === el.dataset.v ? null : el.dataset.v; const sc = $('#add-scroll')?.scrollTop; const cx = $('.cats')?.scrollLeft; renderAdd(); if (sc != null) $('#add-scroll').scrollTop = sc; if (cx != null && $('.cats')) $('.cats').scrollLeft = cx; },
  'add-payer': (el) => { readAddInputs(); S.add.payer = el.dataset.id; if (S.add.recipient === el.dataset.id) S.add.recipient = null; const sc = $('#add-scroll')?.scrollTop; renderAdd(); if (sc != null) $('#add-scroll').scrollTop = sc; },
  pick: (el) => openPicker(el.dataset.v),
  'pk-close': () => { closePicker(); renderAdd(); },
  'pk-done': () => { closePicker(); renderAdd(); },
  'pk-cat': (el) => {
    // Z „Więcej…” na ekranie szybkiego dodawania: kwota jest – zapisz od razu, jak zwykły kafelek (zielone powiadomienie).
    if (S.add.fromQuick && S.q && round2(qValue(S.q)) > 0) { const c = el.dataset.v; closePicker(); closeAdd(); quickSave(c); return; }
    S.add.category = el.dataset.v; closePicker(); renderAdd();
  },
  'pk-payer': (el) => { S.add.payer = el.dataset.id; if (S.add.recipient === el.dataset.id) S.add.recipient = null; closePicker(); renderAdd(); },
  'pk-split': (el) => {
    const a = S.add, v = el.dataset.v;
    a.split = v;
    if (v === 'equal') a.among = S.trip.members.map((m) => m.id);
    if ((v === 'loan' || v === 'transfer') && a.recipient === a.payer) a.recipient = null;
    renderPicker();
    if (v === 'equal') { closePicker(); renderAdd(); }
  },
  'pk-among': (el) => { const a = S.add, id = el.dataset.id; a.among = a.among.includes(id) ? a.among.filter((x) => x !== id) : [...a.among, id]; renderPicker(); },
  'pk-rec': (el) => { S.add.recipient = el.dataset.id; closePicker(); renderAdd(); }
};
// ------------------------------------------------------------ kadrowanie zdjęcia okładki
const CROP_W = 1280, CROP_H = 800;
function openCropper(file) {
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.onload = () => {
    S.crop = { img, url, zoom: 1, x: 0, y: 0, ptrs: new Map(), pinch: null };
    $('#picker-root').innerHTML = `<div class="overlay" data-act="crop-cancel"></div>
    <div class="picker cropper" role="dialog" aria-modal="true" aria-label="Kadrowanie zdjęcia"><div class="grip"></div>
      <h3>Wykadruj zdjęcie</h3>
      <div class="crop-frame" id="crop-frame"><div class="crop-bg" style="background-image:url('${url}')"></div><img id="crop-img" src="${url}" alt="" draggable="false"><div class="crop-grid"></div></div>
      <div class="crop-zoom">${svg('<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4M8 11h6"/>', 20)}
        <input id="crop-zoom" type="range" min="0.3" max="4" step="0.01" value="1" aria-label="Powiększenie i pomniejszenie">
        ${svg('<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4M8 11h6M11 8v6"/>', 20)}</div>
      <div class="crop-quick"><button class="btn sm" data-act="crop-fit">Całe zdjęcie</button><button class="btn sm" data-act="crop-fill">Wypełnij kadr</button></div>
      <p class="muted small" style="text-align:center">Przesuń zdjęcie palcem. Suwak albo dwa palce: w lewo pomniejsza (wolne miejsce wypełni rozmyte tło), w prawo powiększa.</p>
      ${isAdmin() ? `<button class="btn primary big" data-act="crop-save" data-scope="all">${ico.users} Ustaw dla wszystkich</button>` : ''}
      <button class="btn ${isAdmin() ? '' : 'primary'} big" data-act="crop-save" data-scope="me">Tylko u mnie</button>
      <button class="btn" data-act="crop-cancel">Anuluj</button>
    </div>`;
    setupCropper();
  };
  img.onerror = () => { URL.revokeObjectURL(url); toast('Nie udało się wczytać zdjęcia'); };
  img.src = url;
}
function cropGeom() {
  const c = S.crop, fr = $('#crop-frame');
  const W = fr.clientWidth, H = fr.clientHeight;
  const base = Math.max(W / c.img.naturalWidth, H / c.img.naturalHeight);
  c.minZoom = Math.min(1, Math.min(W / c.img.naturalWidth, H / c.img.naturalHeight) / base) * 0.85;
  c.zoom = Math.max(c.minZoom, c.zoom);
  const sc = base * c.zoom;
  const iw = c.img.naturalWidth * sc, ih = c.img.naturalHeight * sc;
  const mx = Math.abs(iw - W) / 2, my = Math.abs(ih - H) / 2;
  c.x = Math.min(mx, Math.max(-mx, c.x)); c.y = Math.min(my, Math.max(-my, c.y));
  return { W, H, sc, iw, ih, left: W / 2 + c.x - iw / 2, top: H / 2 + c.y - ih / 2 };
}
function drawCrop() {
  if (!S.crop) return;
  const g = cropGeom(), im = $('#crop-img');
  if (!im) return;
  im.style.width = g.iw + 'px'; im.style.height = g.ih + 'px';
  im.style.transform = `translate(${g.left}px, ${g.top}px)`;
}
function setupCropper() {
  const fr = $('#crop-frame'), zoom = $('#crop-zoom');
  if (!fr || !S.crop) return;
  const c = S.crop;
  drawCrop();
  zoom.min = String(Math.round(c.minZoom * 100) / 100);
  zoom.addEventListener('input', () => { c.zoom = Number(zoom.value); drawCrop(); });
  fr.addEventListener('pointerdown', (e) => { fr.setPointerCapture(e.pointerId); c.ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); c.pinch = null; });
  fr.addEventListener('pointermove', (e) => {
    const prev = c.ptrs.get(e.pointerId);
    if (!prev) return;
    const cur = { x: e.clientX, y: e.clientY };
    if (c.ptrs.size === 1) { c.x += cur.x - prev.x; c.y += cur.y - prev.y; }
    c.ptrs.set(e.pointerId, cur);
    if (c.ptrs.size === 2) {
      const [a, b] = [...c.ptrs.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (c.pinch) { c.zoom = Math.min(4, Math.max(c.minZoom || 0.3, c.zoom * d / c.pinch)); zoom.value = c.zoom; }
      c.pinch = d;
    }
    drawCrop();
  });
  const up = (e) => { c.ptrs.delete(e.pointerId); c.pinch = null; };
  fr.addEventListener('pointerup', up); fr.addEventListener('pointercancel', up);
  window.addEventListener('resize', drawCrop);
}
function cropResult() {
  const c = S.crop, g = cropGeom();
  const cv = document.createElement('canvas');
  cv.width = CROP_W; cv.height = CROP_H;
  const ctx = cv.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  const k = CROP_W / g.W;
  if (g.left > 0.5 || g.top > 0.5 || g.left + g.iw < g.W - 0.5 || g.top + g.ih < g.H - 0.5) {
    // pomniejszone zdjęcie: tło z tego samego zdjęcia, rozmyte i przyciemnione
    const bs = Math.max(CROP_W / c.img.naturalWidth, CROP_H / c.img.naturalHeight) * 1.15;
    ctx.filter = 'blur(28px) brightness(0.55)';
    ctx.drawImage(c.img, (CROP_W - c.img.naturalWidth * bs) / 2, (CROP_H - c.img.naturalHeight * bs) / 2, c.img.naturalWidth * bs, c.img.naturalHeight * bs);
    ctx.filter = 'none';
  }
  ctx.drawImage(c.img, g.left * k, g.top * k, g.iw * k, g.ih * k);
  let q = 0.82, data = cv.toDataURL('image/jpeg', q);
  while (data.length > 600000 && q > 0.4) { q -= 0.08; data = cv.toDataURL('image/jpeg', q); }
  return data;
}
function closeCropper() { if (S.crop) { URL.revokeObjectURL(S.crop.url); S.crop = null; } closePicker(); }
function resetTripPhotos(id) {
  Object.keys(PH.res).forEach((k) => { if (k.startsWith('trip:' + id) || k === 'hist:' + id) delete PH.res[k]; });
}

function setCover(cover) { store.updateTrip(S.trip.id, { cover }).then(() => toast('Zmieniono okładkę')).catch(fail); }

const changes = {
  'q-scan': async (el) => {
    const f = el.files && el.files[0];
    el.value = '';
    if (f && S.q) receiptQuickFlow(f);
  },
  'q-rcpt-file': async (el) => {
    const f = el.files && el.files[0], id = el.dataset.id;
    el.value = '';
    hideUndoToast();
    if (!f || !id || !S.trip) return;
    const d = await pickReceipt(f);
    if (!d) return;
    RC[id] = d;
    store.updateExpense(S.trip.id, id, { rcpt: d, receipt: true }).then(() => toast('Paragon dodany 📎')).catch(fail);
  },
  'rcpt-file': async (el) => {
    const f = el.files && el.files[0];
    if (!f || !S.add) return;
    el.value = '';
    const d = await pickReceipt(f);
    if (!d || !S.add) return;
    if (S.add.mode === 'edit') {             // istniejący wydatek – zapis od razu, bez „Zapisz zmiany”
      const id = S.add.id;
      store.updateExpense(S.trip.id, id, { rcpt: d, receipt: true }).then(() => toast('Paragon zapisany 📎')).catch(fail);
      S.add.rc = { state: 'existing' }; RC[id] = d;
    } else {
      S.add.rc = { state: 'new', data: d };
      if (!S.add.amount) {
        renderAdd();
        const a = S.add, r = await ocrAmount();
        if (r && r.amount > 0 && S.add === a && !a.amount) {
          if (r.currency && (r.currency === 'PLN' || r.currency === foreign())) a.currency = r.currency;
          a.amount = amtStr(r.amount); toast(`Kwota z paragonu: ${money(r.amount, a.currency)} – sprawdź`, 4000);
        }
      }
    }
    if (S.add) renderAdd();
  },
  'q-date': (el) => {
    const v = el.value || todayISO();
    S.q.date = v > todayISO() ? todayISO() : v;
    const lab = el.closest('.datechip'), t = $('#q-date-txt');
    if (t) t.textContent = S.q.date === todayISO() ? 'Dziś' : dayShort(S.q.date);
    if (lab) lab.classList.toggle('past', S.q.date !== todayISO());
    if (S.q.date !== todayISO()) toast('Kolejne wydatki zapiszą się z datą ' + fmtDate(S.q.date), 3000);
  },
  'nt-title': (el) => { S.newTrip.title = el.value; },
  'nt-place': (el) => { S.newTrip.place = el.value; },
  'nt-country': (el) => { S.newTrip.country = el.value; S.newTrip.currency = countryCurrency(el.value); S.newTrip.title = $('#nt-title').value; render(); },
  'nt-currency': (el) => { S.newTrip.currency = el.value; },
  'rep-trip': (el) => { S.repCode = el.value; onRoute(); },
  'add-desc': (el) => { S.add.desc = el.value; },
  'add-date': (el) => { S.add.date = el.value || todayISO(); const t = $('#add-date-txt'); if (t) t.textContent = S.add.date === todayISO() ? 'Dziś' : fmtDate(S.add.date); },
  'pk-share': (el) => { S.add.shares[el.dataset.id] = el.value; updateSharesLeft(); },
  'cover-file': (el) => {
    const f = el.files && el.files[0];
    el.value = '';
    if (f) openCropper(f);
  },
  'member-photo': async (el) => {
    const f = el.files && el.files[0];
    if (!f) return;
    try {
      const big = await fileToCoverData(f, 400, 400);
      const small = await squareThumb(big, 128);
      store.updateTrip(S.trip.id, { members: S.trip.members.map((m) => m.id === el.dataset.id ? { ...m, photo: small } : m) }).then(() => toast('Dodano zdjęcie')).catch(fail);
    } catch (e) { fail(e); }
  }
};
function squareThumb(dataUrl, size) {
  return new Promise((res) => {
    const img = new Image();
    img.onload = () => {
      const s = Math.min(img.width, img.height);
      const cv = document.createElement('canvas'); cv.width = size; cv.height = size;
      cv.getContext('2d').drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, size, size);
      res(cv.toDataURL('image/jpeg', 0.8));
    };
    img.onerror = () => res(null);
    img.src = dataUrl;
  });
}

document.addEventListener('click', (ev) => {
  if (ev.target.closest('[data-apkseen]') && S.apkHint) ls.set('apkHintSeen', S.apkHint.level);
  const el = ev.target.closest('[data-act]');
  if (!el || el.disabled) return;
  const fn = actions[el.dataset.act];
  if (fn) { ev.preventDefault(); fn(el, ev); }
});
document.addEventListener('change', (ev) => {
  const el = ev.target.closest('[data-change]');
  if (el && changes[el.dataset.change]) changes[el.dataset.change](el, ev);
});
document.addEventListener('input', (ev) => {
  const el = ev.target.closest('[data-input]');
  if (el && changes[el.dataset.input]) changes[el.dataset.input](el, ev);
});
document.addEventListener('keydown', (ev) => {
  const t = ev.target;
  if (ev.key === 'Enter' && t.dataset && t.dataset.enter) { ev.preventDefault(); actions[t.dataset.enter](t); return; }
  if (ev.key === 'Enter' && t.id === 'join-code') { ev.preventDefault(); actions.join(); return; }
  if (!S.add && !S.picker && S.route.name === 'trip' && !S.route.sub && S.q && isOpen() && !/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) {
    if (/^[0-9]$/.test(ev.key)) { qKey(ev.key); ev.preventDefault(); }
    else if (ev.key === ',' || ev.key === '.') { qKey(','); ev.preventDefault(); }
    else if (ev.key === 'Backspace') { qKey('del'); ev.preventDefault(); }
    return;
  }
  if (S.add && !S.picker && !/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) {
    if (/^[0-9]$/.test(ev.key)) { keypress(ev.key); ev.preventDefault(); }
    else if (ev.key === ',' || ev.key === '.') { keypress(','); ev.preventDefault(); }
    else if (ev.key === 'Backspace') { keypress('del'); ev.preventDefault(); }
    else if (ev.key === 'Enter') { saveAdd(); ev.preventDefault(); }
    else if (ev.key === 'Escape') closeAdd();
  }
});
document.addEventListener('focusin', (e) => { if (e.target && e.target.id === 'add-desc') { $('.add')?.classList.add('typing'); setTimeout(() => e.target.scrollIntoView({ block: 'center', behavior: 'smooth' }), 250); } });
document.addEventListener('focusout', (e) => { if (e.target && e.target.id === 'add-desc') setTimeout(() => { if (document.activeElement?.id !== 'add-desc') $('.add')?.classList.remove('typing'); }, 120); });
document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target && e.target.id === 'add-desc') { e.preventDefault(); e.target.blur(); } });
window.addEventListener('online', () => { S.online = true; scheduleRender(); });
window.addEventListener('offline', () => { S.online = false; scheduleRender(); });
window.addEventListener('hashchange', onRoute);

// ------------------------------------------------------------ przesuwanie palcem w bok
let touch = null;
document.addEventListener('touchstart', (e) => {
  if (S.add || S.picker || e.touches.length !== 1) { touch = null; return; }
  const el = e.target;
  if (el.closest('.people, input, select, textarea, .cats')) { touch = null; return; }
  touch = { x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now(), inTabs: !!el.closest('.swipe-area, .swipe-tabs') };
}, { passive: true });
document.addEventListener('touchend', (e) => {
  if (!touch) return;
  const dx = e.changedTouches[0].clientX - touch.x, dy = e.changedTouches[0].clientY - touch.y;
  const st = touch; touch = null;
  if (Math.abs(dx) < 70 || Math.abs(dy) > 50 || Date.now() - st.t > 600) return;
  const r = S.route;
  if (st.inTabs && (r.name === 'reports' || r.sub === 'report')) {
    const n = Math.min(2, Math.max(0, S.repTab + (dx < 0 ? 1 : -1)));
    if (n !== S.repTab) { S.repTab = n; render(); }
    return;
  }
  const order = isMasterOn() ? ['#/', '#/reports', '#/settings', '#/admin'] : ['#/', '#/reports', '#/settings'];
  const cur = r.name === 'home' ? 0 : r.name === 'reports' ? 1 : r.name === 'settings' ? 2 : r.name === 'admin' && isMasterOn() ? 3 : -1;
  if (cur >= 0) { const n = cur + (dx < 0 ? 1 : -1); if (n >= 0 && n < order.length) go(order[n]); return; }
  if (r.name === 'trip') {
    const i = TRIP_TABS.indexOf(r.sub || '');
    if (i < 0) { if (dx > 0) go('#/t/' + r.code); return; }
    const n = i + (dx < 0 ? 1 : -1);
    if (n < 0) go('#/');
    else if (n < TRIP_TABS.length) go('#/t/' + r.code + (TRIP_TABS[n] ? '/' + TRIP_TABS[n] : ''));
  }
}, { passive: true });

// ============================================================ start
async function boot() {
  const hideIntro = showIntro();
  $('#app').innerHTML = '<main class="page center-page"><div class="spinner"></div></main>';
  try { S.uid = await store.init(); }
  catch (e) {
    console.error(e);
    $('#app').innerHTML = `<main class="page center-page"><h2>Brak połączenia z Firebase</h2><p class="muted">${esc(e.code || e.message)}</p><p class="muted small">Sprawdź internet i spróbuj ponownie.</p><button class="btn primary" onclick="location.reload()">Spróbuj ponownie</button></main>`;
    return;
  }
  const params = new URLSearchParams(location.search);
  const join = params.get('join'), add = params.get('add');
  if (join || add) history.replaceState(null, '', location.pathname + location.hash);
  const org = params.get('org');
  if (join && org) ls.set('pendingOrg:' + (join.toUpperCase().startsWith('WYJ') ? join.toUpperCase() : 'WYJ-' + join.toUpperCase()), org.trim().toUpperCase());
  if (join) { await joinCode(join); onRoute(); hideIntro(); return; }
  if (add) { const last = ls.get('lastTrip', null); if (last) { S.pendingAdd = add === 'PLN' ? 'PLN' : 'foreign'; location.hash = '#/t/' + last; } }
  onRoute();
  hideIntro();
  handleWidgetAction();
}
boot();

if (!isNative && 'serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => {});

/* Strona (iPhone / przeglądarka): sama sprawdza, czy jest nowsza wersja, i się odświeża. */
let webChk = 0;
function webBusy() {
  const a = document.activeElement;
  return !!($('#picker-root') && $('#picker-root').children.length) || S.route.name === 'new' || /add|edit/.test(S.route.sub || '')
    || !!(a && a.matches && a.matches('input, textarea, select'));
}
async function webReload() {
  try { const reg = navigator.serviceWorker && await navigator.serviceWorker.getRegistration(); if (reg) await reg.update(); } catch (e) {}
  try { for (const k of await caches.keys()) await caches.delete(k); } catch (e) {}
  location.reload();
}
async function checkWebUpdate() {
  if (isNative || !APP_BUILD || !/^https?:/.test(location.protocol) || Date.now() - webChk < 60e3) return;
  webChk = Date.now();
  try {
    const r = await fetch('js/version.js?t=' + Date.now(), { cache: 'no-store' });
    if (!r.ok) return;
    const n = Number(((await r.text()).match(/APP_BUILD\s*=\s*(\d+)/) || [])[1] || 0);
    if (!(n > APP_BUILD)) { S.webUpdate = null; return; }
    // Jedna automatyczna próba na wersję (bez pętli odświeżania); potem przycisk „Odśwież”.
    if (!webBusy() && ls.get('webReloadTried', 0) !== n) { ls.set('webReloadTried', n); return webReload(); }
    S.webUpdate = n; S.updDismissed = false; scheduleRender();
  } catch (e) {}
}
checkWebUpdate();
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checkWebUpdate(); });
setInterval(() => { if (document.visibilityState === 'visible') checkWebUpdate(); }, 15 * 60e3);

async function flushWidgetQueue() {
  const items = await takeWidgetQueue();
  if (!items.length) return;
  for (const it of items) {
    if (!it || !it.code || !it.exp) continue;
    try { await store.addExpense(it.code, { ...it.exp, createdBy: S.uid }); } catch (e) { console.error(e); }
  }
  toast(items.length === 1 ? 'Wysłano wydatek dodany w widżecie' : `Wysłano ${items.length} wydatki dodane w widżecie`);
}
async function handleWidgetAction() {
  flushWidgetQueue();
  const raw = await consumeWidgetAction();
  if (!raw) return;
  const [a, wcode] = String(raw).split('|');
  const last = wcode || leadCode() || ls.get('lastTrip', null);
  if (!last) { toast('Najpierw otwórz albo utwórz wyjazd'); return; }
  if (a === 'open') { if (S.route.code !== last) go('#/t/' + last + '/dash'); return; }
  if (a === 'list') { go('#/t/' + last + '/expenses'); return; }
  if (a.startsWith('cat~')) {
    const cat = a.slice(4);
    if (S.route.code === last && S.trip) { addWithCat(cat); return; }
    S.pendingCat = cat; go('#/t/' + last); return;
  }
  const cur = a === 'PLN' ? 'PLN' : 'foreign';
  if (S.route.code === last && S.trip) { closeAdd(); quickCur(cur); return; }
  S.pendingAdd = cur;
  go('#/t/' + last);
}
onResume(handleWidgetAction);
onBackButton(() => {
  if (dlgDone) { dlgDone(null); return; }
  if (document.querySelector('#rviewer.show')) { closeReceiptViewer(); return; }
  if (S.msheet) { S.msheet = null; closePicker(); return; }
  if (S.picker) { closePicker(); renderAdd(); return; }
  if (S.add) { closeAdd(); return; }
  if ($('#picker-root')?.innerHTML) { closePicker(); return; }
  const r = S.route;
  if (r.name === 'trip' && r.sub) { go('#/t/' + r.code); return; }
  if (r.name !== 'home') { go('#/'); return; }
  exitApp();
});
/* Aktualizacje: nowa wersja ekranu pobiera się sama w tle (web.zip z GitHub Releases)
   i uruchamia przy następnym otwarciu – bez reinstalacji. Nowy APK jest potrzebny
   tylko wtedy, gdy zmienił się kod natywny (widżety itp.). */
const UPD = () => Updater;
// Potwierdź od razu, że ta wersja ekranów działa (inaczej po 15 s wraca poprzednia).
if (Updater) Updater.notifyAppReady().catch(() => {});
let updBusy = false, updFetched = false;
const APP_START = Date.now();
const autoUpd = () => ls.get('autoUpd', true) !== false;
function appBusy() {
  const a = document.activeElement;
  return !!S.add || !!dlgDone || !!($('#picker-root') && $('#picker-root').children.length) || S.route.name === 'new'
    || !!(a && a.matches && a.matches('input, textarea, select'));
}
async function applyUpdate(announce) {
  const U = UPD();
  if (!U || !S.updateReady) return;
  if (announce) toast('Włączam nową wersję…');
  try { await U.set({ id: S.updateReady.id }); } catch (e) { console.error(e); }
}
// Aplikacja schowana do tła → podmieniamy ekrany niewidocznie (po powrocie już nowa wersja).
// Wybór zdjęcia / aparat chowa aplikację w tle – wtedy nie podmieniamy wersji (zdjęcie by przepadło).
document.addEventListener('click', (e) => { if (e.target.closest('label') && e.target.closest('label').querySelector('input[type=file]')) S.fileOpen = Date.now(); }, true);
onPause(() => { if (isNative && S.updateReady && !S.updateReady.ask && autoUpd() && !S.add && !(S.fileOpen && Date.now() - S.fileOpen < 300000)) applyUpdate(false); });
// Po podmianie krótka informacja, że jest nowa wersja.
if (isNative && APP_BUILD) {
  const lb = ls.get('lastBuild', 0);
  if (lb && lb < APP_BUILD) setTimeout(() => toast(`Zaktualizowano do wersji 1.${APP_BUILD} ✓`, 3000), 1200);
  ls.set('lastBuild', APP_BUILD);
}
/* native:N – najstarszy APK, na którym działa nowy kod ekranów (pobiera się sam, bez reinstalacji),
   apk:M  – poziom najnowszego APK; gdy nasz jest niższy, pokazujemy „Pobierz” (np. nowe widżety). */
async function checkUpdate(force = false) {
  if (!isNative || !APP_BUILD) return;
  if (updBusy) { if (force) toast('Sprawdzam aktualizacje…'); return; }
  if (force) toast('Sprawdzam aktualizacje…', 1500);
  updBusy = true;
  try {
    const U = UPD();
    if (U) { try { await U.notifyAppReady(); } catch (e) {} try { const c = await U.current(); S.apkVer = c && c.native; } catch (e) {} }
    let rel = ls.get('updRel', null);
    if (force || !updFetched || !rel || Date.now() - ls.get('updCheck', 0) > 20 * 60e3) {
      try {
        const r = await fetch(`https://api.github.com/repos/${GITHUB_REPO}/releases/latest`, { cache: 'no-store' });
        if (r.ok) {
          const j = await r.json();
          const zip = (j.assets || []).find((x) => x.name === 'web.zip');
          // Suma kontrolna SHA-256 paczki – wymagana przez moduł aktualizacji (bez niej odmawia pobrania).
          const sha = (zip && /^sha256:[0-9a-f]{64}$/i.test(zip.digest || '') ? zip.digest.slice(7) : ((j.body || '').match(/sha256:([0-9a-f]{64})/i) || [])[1] || '').toLowerCase();
          rel = { tag: j.tag_name, body: j.body || '', zip: zip ? zip.browser_download_url : '', sha };
          ls.set('updRel', rel); ls.set('updCheck', Date.now()); updFetched = true;
        }
      } catch (e) {}
    }
    if (!rel) { if (force) toast('Brak połączenia – spróbuj później'); return; }
    const n = Number(String(rel.tag || '').split('.').pop());
    const body = String(rel.body);
    const webMin = Number((body.match(/native:(\d+)/) || [])[1] || 0);
    const apkLevel = Number((body.match(/apk:(\d+)/) || [])[1] || webMin);
    const have = await nativeLevel();
    const tag = String(rel.tag).replace(/^v/, '');
    S.update = null;
    // Ekrany już aktualne, a nowsze APK zmienia tylko widżety → spokojna podpowiedź, nie „nowa wersja”.
    S.apkHint = apkLevel > have ? { tag, level: apkLevel } : null;
    if (!(n > APP_BUILD)) {
      if (force) toast(S.apkHint ? `Masz najnowszą wersję 1.${APP_BUILD}. Nowsze widżety: zainstaluj APK ${tag}` : `Masz najnowszą wersję 1.${APP_BUILD}`, 4000);
      scheduleRender();
      return;
    }
    if (U && rel.zip && webMin && have >= webMin) {
      if (!rel.sha) { if (force) toast('Spróbuj za chwilę – brak sumy kontrolnej paczki'); return; }
      let b = null;
      try { const l = await U.list(); b = (l.bundles || []).find((x) => x.version === String(n) && (x.status === 'pending' || x.status === 'success')); } catch (e) {}
      if (!b) { if (force) toast('Pobieram nową wersję…'); b = await U.download({ url: rel.zip, version: String(n), checksum: rel.sha || '' }); }
      S.updateReady = { v: '1.' + n, id: b.id, ask: !autoUpd() };
      if (force) applyUpdate(true);                 // ręcznie „Sprawdź aktualizację” → od razu
      else if (autoUpd()) await U.next({ id: b.id }); // automatycznie: włączy się, gdy aplikacja będzie w tle
      S.updDismissed = false;
    } else {
      S.update = tag;
      if (force) toast(`Wersja ${tag} wymaga instalacji APK – stuknij „Pobierz najnowszą wersję”`, 4500);
    }
    scheduleRender();
  } catch (e) {
    console.error(e);
    S.updErr = String((e && (e.message || e.errorMessage)) || e).slice(0, 120);
    if (force) toast('Nie udało się pobrać aktualizacji – aplikacja działa dalej normalnie. ' + S.updErr, 6000);
  } finally { updBusy = false; }
}
checkUpdate();
onResume(() => checkUpdate());
/* Po powrocie do aplikacji odnów nasłuch – zmiany innych osób pojawiają się od razu. */
let lastRewatch = 0;
function rewatch() {
  const c = S.watching;
  if (!c || Date.now() - lastRewatch < 1500) return;
  lastRewatch = Date.now();
  const keepTrip = S.trip, keepExp = S.expenses;
  S.unsub.forEach((f) => { try { f(); } catch (e) {} });
  S.unsub = [];
  watch(c);
  if (keepTrip) { S.trip = keepTrip; S.expenses = keepExp; S.loading = false; }
}
/* Oszczędzanie baterii: gdy aplikacja jest w tle, rozłącz nasłuch zmian (zero połączeń z serwerem).
   Po powrocie nasłuch wraca i dane odświeżają się od razu. */
function sleepListeners() {
  if (!S.watching || !S.unsub.length) return;
  S.unsub.forEach((f) => { try { f(); } catch (e) {} });
  S.unsub = [];
  lastRewatch = 0;
}
onPause(sleepListeners);
onResume(rewatch);
onResume(utoastAfterReturn);
window.addEventListener('online', () => { if (!document.hidden) rewatch(); });
