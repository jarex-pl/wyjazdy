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
    const { data } = await w.recognize(image, {}, { blocks: true, text: true });
    const lines = (data.blocks || []).flatMap((b) => (b.paragraphs || []).flatMap((p) => p.lines || []))
      .map((l) => ({ text: (l.text || '').trim(), bbox: l.bbox })).filter((l) => l.text);
    if (!lines.length) return parseReceiptTotal(data.text);
    await addEmphasis(image, lines);
    return parseReceiptLines(lines);
  } finally { progressCb = null; }
}

/** Wyróżnienie linii (pogrubienie / większa czcionka): wysokość i „ilość tuszu” względem typowej linii. */
async function addEmphasis(image, lines) {
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = image; });
    const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height;
    const g = cv.getContext('2d'); g.drawImage(img, 0, 0);
    lines.forEach((l) => {
      const b = l.bbox; if (!b) return;
      const w = Math.max(1, b.x1 - b.x0), h = Math.max(1, b.y1 - b.y0);
      const d = g.getImageData(b.x0, b.y0, w, h).data; let ink = 0, n = 0, sum = 0;
      for (let i = 0; i < d.length; i += 16) { const v = d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114; sum += v; n++; }
      const mean = sum / Math.max(1, n);
      for (let i = 0; i < d.length; i += 16) { const v = d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114; if (v < mean * 0.6) ink++; }
      l.h = h; l.ink = ink / Math.max(1, n);
    });
  } catch (e) { /* bez wyróżnień */ }
  const med = (arr) => { const a = arr.filter((x) => x > 0).sort((x, y) => x - y); return a.length ? a[Math.floor(a.length / 2)] : 0; };
  const mh = med(lines.map((l) => l.h || 0)), mi = med(lines.map((l) => l.ink || 0));
  lines.forEach((l) => { l.emph = Math.max(mh ? (l.h || 0) / mh : 1, mi ? (l.ink || 0) / mi : 1); });
}

/** Kwota końcowa z tekstu paragonu (PL/IT/DE/EN…). Zwraca { amount, currency, sure } albo null. */
export function parseReceiptTotal(text) {
  return parseReceiptLines(String(text || '').split(/\n+/).map((t) => ({ text: t.trim(), emph: 1 })).filter((l) => l.text));
}
/** Linie z OCR (z wyróżnieniem) → suma. Bez słowa „SUMA/RAZEM/TOTAL…” i bez wyraźnie pogrubionej kwoty → null (wpisz ręcznie). */
export function parseReceiptLines(input) {
  const text = input.map((l) => l.text).join('\n');
  const emphOf = input.map((l) => l.emph || 1);
  const lines = input.map((l) => l.text.toUpperCase());
  const fixNum = (s) => s.replace(/[OQD]/g, '0').replace(/[IL|!]/g, '1').replace(/S(?=\d)/g, '5').replace(/B(?=\d)/g, '8');
  const amounts = (l, loose) => {
    const out = [];
    const re = /(\d[\dOIL|]{0,5}(?:[ .'][\dOIL]{3})*)\s?[,.]\s?([\dOIL]{2})(?![.,]?\d)/g;
    l = l.replace(/\b\d{1,4}[.\-/]\d{1,2}[.\-/]\d{2,4}\b/g, ' ').replace(/\b\d{1,2}:\d{2}(:\d{2})?\b/g, ' ');   // daty i godziny to nie kwoty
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
      const score = w + (i / lines.length) * 2 + Math.min(3, Math.max(0, (emphOf[i] - 1) * 4));   // niżej + pogrubione = suma
      if (!best || score > best.score) best = { v, score, line: from };
      break;
    }
  });
  if (!best) {
    // Brak słowa „suma” – bierzemy tylko kwotę z wyraźnie wyróżnionej (pogrubionej / większej) linii, inaczej nie zgadujemy.
    let em = null;
    lines.forEach((l, i) => {
      if (BAD.test(l) || emphOf[i] < 1.35) return;
      const a = amounts(l); if (!a.length) return;
      const sc = emphOf[i] + i / lines.length * 0.3;
      if (!em || sc > em.sc) em = { v: Math.max(...a), sc };
    });
    if (!em) return null;
    best = { v: em.v, score: 0, line: '' };
  }
  const t = text.toUpperCase();
  const currency = /€|\bEUR\b|EURO/.test(t) ? 'EUR' : /PLN|(^|[^A-ZĄ-Ż])Z[ŁL](?![A-ZĄ-Ż])/.test(t) ? 'PLN' : null;
  return { amount: Math.round(best.v * 100) / 100, currency, sure: best.score > 0 };
}
