// Odczyt kwoty z paragonu (OCR, Tesseract.js). Moduł pobiera się dopiero przy pierwszym użyciu
// (ok. 6 MB) ze strony aplikacji i potem zostaje w pamięci podręcznej.
import { isNative } from './native.js';

const BASE = isNative ? 'https://jarex-pl.github.io/wyjazdy/ocr/' : new URL('ocr/', location.href).href;
const base = () => window.__OCR_BASE || BASE;
let worker = null, loading = null, progressCb = null;

function loadScript(src) {
  return new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = src; s.async = true; s.onload = res; s.onerror = () => rej(new Error('Brak połączenia – nie udało się pobrać modułu odczytu'));
    document.head.appendChild(s);
  });
}
async function getWorker() {
  if (worker) return worker;
  if (!loading) {
    loading = (async () => {
      if (!window.Tesseract) await loadScript(base() + 'tesseract.min.js');
      return window.Tesseract.createWorker('pol', 1, {
        workerPath: base() + 'worker.min.js', corePath: base() + 'core', langPath: base() + 'lang',
        logger: (m) => { if (progressCb) progressCb(m); }
      });
    })();
  }
  try { worker = await loading; } catch (e) { loading = null; throw e; }
  return worker;
}

/** Zdjęcie paragonu → { amount, currency, sure } albo null. onProgress({status, progress}). */
export async function readReceipt(image, onProgress) {
  progressCb = onProgress || null;
  try {
    const w = await getWorker();
    const { data } = await w.recognize(image);
    return parseReceiptTotal(data.text);
  } finally { progressCb = null; }
}

/** Kwota końcowa z tekstu paragonu (PL/IT/DE/EN…). Zwraca { amount, currency } albo null. */
export function parseReceiptTotal(text) {
  const lines = String(text || '').toUpperCase().split(/\n+/).map((l) => l.trim()).filter(Boolean);
  const fixNum = (s) => s.replace(/[OQD]/g, '0').replace(/[IL|!]/g, '1').replace(/S(?=\d)/g, '5').replace(/B(?=\d)/g, '8');
  const amounts = (l, loose) => {
    const out = [];
    const re = /(\d[\dOIL|]{0,5}(?:[ .'][\dOIL]{3})*)\s?[,.]\s?([\dOIL]{2})(?![\d])/g;
    let m; const fl = fixNum(l.replace(/(\d)\s+(\d{2})(?!\d)\s*(PLN|ZŁ|ZL|EUR|€)?$/, '$1,$2 $3'));
    while ((m = re.exec(fl))) { const v = parseFloat(m[1].replace(/[ .']/g, '') + '.' + m[2]); if (v > 0 && v < 100000) out.push(v); }
    if (!out.length && loose) { const m1 = fl.match(/(\d{1,6})\s?[,.]\s?(\d)(?!\d)/); if (m1) out.push(parseFloat(m1[1] + '.' + m1[2])); }
    return out;
  };
  const BAD = /PTU|VAT|IVA|MWST|NETTO|NETTÓ|RESZTA|RESTO|WYDAN|CHANGE|RABAT|SCONTO|OPODATK|PODATEK|STAWKA|TAX|IMPONIBILE|ZAOKR|NIP|P\.?IVA/;
  const KEYS = [
    [/DO\s*ZAP[ŁL]AT|ZAP[ŁL]ACONO|DO\s*ZAPLATY/, 10], [/[S5G$]?[UY]MA\s*(PLN|ZŁ|ZL|EUR)/, 10], [/\bSUMA\b|\bSUMA:|SUMA\s/, 8], [/RAZEM/, 7],
    [/TOTALE|TOTAL\s*EUR|IMPORTO\s*PAGATO|TOTALE\s*COMPLESSIVO/, 9], [/\bTOTAL\b|GRAND\s*TOTAL|AMOUNT\s*DUE/, 8],
    [/GESAMT|SUMME|ZU\s*ZAHLEN|BETRAG/, 8], [/TOTAAL|CELKEM|SPOLU|UKUPNO|ÖSSZESEN|TOPLAM|ΣΥΝΟΛΟ|ИТОГО/, 8],
    [/KARTA|KARTĄ|GOT[ÓO]WKA|CARTA|CONTANTI|BANKOMAT|PAGAMENTO|KARTE|BAR\b|CARD|CASH/, 5]
  ];
  let best = null;
  lines.forEach((l, i) => {
    if (BAD.test(l)) return;
    for (const [re, w] of KEYS) {
      if (!re.test(l)) continue;
      let a = amounts(l, true), from = l;
      if (!a.length && lines[i + 1] && !BAD.test(lines[i + 1])) { a = amounts(lines[i + 1], true); from = lines[i + 1]; }
      if (!a.length) continue;
      const v = Math.max(...a);
      const score = w + (i / lines.length) * 2;      // niżej na paragonie = bardziej prawdopodobna suma
      if (!best || score > best.score) best = { v, score, line: from };
      break;
    }
  });
  if (!best) {
    const all = lines.filter((l) => !BAD.test(l)).flatMap(amounts);
    if (!all.length) return null;
    best = { v: Math.max(...all), score: 0, line: '' };
  }
  const t = text.toUpperCase();
  const currency = /€|\bEUR\b|EURO/.test(t) ? 'EUR' : /PLN|(^|[^A-ZĄ-Ż])Z[ŁL](?![A-ZĄ-Ż])/.test(t) ? 'PLN' : null;
  return { amount: Math.round(best.v * 100) / 100, currency, sure: best.score > 0 };
}
