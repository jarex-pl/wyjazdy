// Integracja z aplikacją Android (Capacitor). W przeglądarce wszystko tu jest bezczynne.
import { Capacitor, registerPlugin, App } from '../vendor/capacitor.js';

export const isNative = Capacitor.isNativePlatform();
const Widget = isNative ? registerPlugin('WidgetBridge') : null;
/** Aktualizacje ekranów bez reinstalacji (@capgo/capacitor-updater). */
export const Updater = isNative ? registerPlugin('CapacitorUpdater') : null;

/** Poziom kodu natywnego w zainstalowanym APK (0 = nieznany). */
export async function nativeLevel() {
  if (!Widget) return 0;
  try { return Number((await Widget.nativeLevel()).level) || 0; } catch (e) { return 0; }
}

/** Nazwa i model telefonu (APK od poziomu 11), inaczej null. */
export async function deviceInfo() {
  if (!Widget) return null;
  try { return await Widget.deviceInfo(); } catch (e) { return null; }
}

export function updateWidget(data) {
  if (!Widget) return;
  Widget.update(data).catch(() => {});
}

/** Zdjęcie widżetu dla dowolnego wyjazdu (od APK z poziomem 9). */
export function setWidgetPhoto(data) {
  if (!Widget) return Promise.reject(new Error('brak'));
  return Widget.photo(data);
}

export function setWidgetLead(code) {
  if (!Widget) return;
  Widget.setCurrent({ code }).catch(() => {});
}

export function removeWidgetTrip(code) {
  if (!Widget) return;
  Widget.remove({ code }).catch(() => {});
}

/** Wydatki dodane w okienku widżetu, których nie udało się od razu wysłać. */
export async function takeWidgetQueue() {
  if (!Widget) return [];
  try { const r = await Widget.takeQueue(); return Array.isArray(r.items) ? r.items : []; } catch (e) { return []; }
}

export function clearWidget() {
  if (!Widget) return;
  Widget.clear().catch(() => {});
}

/** Zwraca 'foreign' / 'PLN', jeśli aplikację otwarto przyciskiem z widżetu. */
export async function consumeWidgetAction() {
  if (!Widget) return null;
  try { return (await Widget.consumeAction()).action || null; } catch (e) { return null; }
}

export function onBackButton(fn) {
  if (!isNative) return;
  App.addListener('backButton', fn);
}

export function onResume(fn) {
  if (isNative) App.addListener('resume', fn);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) fn(); });
}

export function onPause(fn) {
  if (isNative) App.addListener('pause', fn);
  document.addEventListener('visibilitychange', () => { if (document.hidden) fn(); });
}

export function exitApp() {
  if (isNative) App.exitApp();
}

/** Kolor ikon paska statusu i nawigacji Androida zgodny z motywem aplikacji. */
export async function setBarsTheme(dark) {
  if (!isNative) return;
  try {
    const { SystemBars, SystemBarsStyle } = await import('../vendor/capacitor.js');
    await SystemBars.setStyle({ style: dark ? SystemBarsStyle.Dark : SystemBarsStyle.Light });
  } catch (e) {}
}
