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
    const pass = async (img) => {
      const { data } = await w.recognize(img, {}, { blocks: true, text: true });
      window.__ocrText = data.text;   // do diagnostyki
      const lines = (data.blocks || []).flatMap((b) => (b.paragraphs || []).flatMap((p) => p.lines || []))
        .map((l) => ({ text: (l.text || '').trim(), bbox: l.bbox })).filter((l) => l.text);
      if (!lines.length) return parseReceiptTotal(data.text);
      await addEmphasis(img, lines);
      return parseReceiptLines(lines);
    };
    // 1) powiększony skan; 2) gdy wynik niepewny – drugie podejście na oryginale i wybór pewniejszego
    const r1 = await pass(await prepareForOcr(image));
    if (r1 && r1.sure) return r1;
    const r2 = await pass(image);
    if (r2 && r2.sure) return r2;
    return r1 || r2;
  } finally { progressCb = null; }
}

/** Do odczytu: powiększenie (drobny druk paragonu), szarość i wyrównanie tła – Tesseract czyta wtedy dokładniej. */
async function prepareForOcr(image) {
  const mode = window.__OCR_PREP || 'up';
  if (mode === 'none') return image;
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = image; });
    const sc = Math.max(1, Math.min(2.5, 1800 / img.width));
    const W = Math.round(img.width * sc), H = Math.round(img.height * sc);
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const g = cv.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, W, H);
    const id = g.getImageData(0, 0, W, H), d = id.data;
    // wyrównanie oświetlenia: tło z mocno zmniejszonej kopii, potem dzielenie (cienie i gradient znikają)
    const sw = Math.max(8, Math.round(W / 24)), shh = Math.max(8, Math.round(H / 24));
    const bc = document.createElement('canvas'); bc.width = sw; bc.height = shh;
    const bg = bc.getContext('2d'); bg.drawImage(cv, 0, 0, sw, shh);
    const up = document.createElement('canvas'); up.width = W; up.height = H;
    const ug = up.getContext('2d'); ug.imageSmoothingQuality = 'high'; ug.filter = 'blur(6px)'; ug.drawImage(bc, 0, 0, W, H);
    const bd = ug.getImageData(0, 0, W, H).data;
    if (mode === 'up') return cv.toDataURL('image/png');
    for (let i = 0; i < d.length; i += 4) {
      const v = d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114, b = bd[i] * 0.299 + bd[i + 1] * 0.587 + bd[i + 2] * 0.114;
      let n = Math.min(255, (v / Math.max(40, b)) * 255);
      n = n < 150 ? n * 0.75 : n > 215 ? 255 : n;                      // tekst ciemniej, tło na biało
      d[i] = d[i + 1] = d[i + 2] = n;
    }
    g.putImageData(id, 0, 0);
    return cv.toDataURL('image/png');
  } catch (e) { return image; }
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
/* Słowa oznaczające sumę do zapłaty w krajach, do których się jeździ (waga = pewność). */
const KEYS = [
  // Polska
  [/DO\s*ZAP[ŁL]AT|ZAP[ŁL]ACONO|NALE[ŻZ]NO[ŚS][ĆC]/, 11], [/[S5G$]?[UY]MA\s*(PLN|Z[ŁL]|EUR)/, 11], [/(^|\s)SUMA(\s|:|$)/, 8], [/RAZEM/, 7],
  // Włochy
  [/TOTALE\s*(COMPLESSIVO|EURO|EUR|€|DA\s*PAGARE)|IMPORTO\s*(PAGATO|TOTALE|DA\s*PAGARE)/, 11], [/TOTALE/, 9],
  // Niemcy / Austria / Szwajcaria
  [/GESAMTBETRAG|ENDSUMME|ZU\s*ZAHLEN|SUMME\s*(EUR|CHF|€)/, 11], [/SUMME|GESAMT/, 9],
  // Francja / Hiszpania / Portugalia / Anglia
  [/NET\s*[AÀ]\s*PAYER|TOTAL\s*TTC|[AÀ]\s*PAYER|TOTAL\s*A\s*PAGAR|A\s*PAGAR|IMPORTE\s*TOTAL|AMOUNT\s*DUE|BALANCE\s*DUE|GRAND\s*TOTAL/, 11],
  [/(^|\s)TOTAL(\s|:|$)|MONTANT|IMPORTE/, 8],
  // Chorwacja, Czechy, Słowacja, Węgry, Holandia, Turcja, Grecja (gdy litery się odczytają)
  [/ZA\s*PLATITI|UKUPNO|K\s*[ÚU]HRAD|NA\s*[ÚU]HRADU|CELKEM|CELKOM|SPOLU|FIZETEND|[ÖO]SSZESEN|TE\s*BETALEN|TOTAAL|TOPLAM|ΣΥΝΟΛΟ|ΠΛΗΡΩΤΕΟ/, 9],
  // płatność (zwykle ta sama kwota co suma)
  [/KART[AĄ]|GOT[ÓO]WK|BLIK|CARTA|CONTANT|BANCOMAT|PAGAMENTO|EC.?KARTE|KARTE|BAR(\s|$)|CARTE|ESPECES|TARJETA|EFECTIVO|CARD|CASH|VISA|MASTERCARD/, 5],
  // sumy częściowe – słabo
  [/SUBTOT|ZWISCHENSUMME|SOUS.?TOTAL|PODSUMA/, 3]
];
/* Linie, które mają kwotę, ale to nie suma do zapłaty (podatki, reszta, rabaty…). */
const BAD = /PTU|VAT|IVA(\s|$|\d)|DI\s*CUI|MWST|M\s*W\s*S\s*T|UST\.?\s|TVA|DPH|PDV|[ÁA]FA\s|KDV|BTW|ΦΠΑ|NETTO|NETT[ÓO]|IMPONIBILE|STAWKA|PODATEK|OPODATK|TAX|ZAOKR|RESZTA|RESTO|R[ÜU]CKGELD|WECHSELGELD|CAMBIO|RENDU|MONNAIE|CHANGE|WYDAN|RABAT|SCONTO|NACHLASS|REMISE|DESCUENTO|OSZCZ|NIP|P\.?\s?IVA|TEL\.?|FAX|PUNKT|PUNTI|BONUS/;

/** Linie z OCR (z wyróżnieniem) → suma. Bez słowa „SUMA/RAZEM/TOTAL…” i bez wyraźnie pogrubionej kwoty → null (wpisz ręcznie). */
export function parseReceiptLines(input) {
  const text = input.map((l) => l.text).join('\n');
  const emphOf = input.map((l) => l.emph || 1);
  const lines = input.map((l) => l.text.toUpperCase());
  const fixNum = (x) => x.replace(/[OQD]/g, '0').replace(/[IL|!]/g, '1').replace(/S(?=\d)/g, '5').replace(/B(?=\d)/g, '8');
  const amounts = (l, loose) => {
    const out = [];
    l = l.replace(/\b\d{1,4}[.\-/]\d{1,2}[.\-/]\d{2,4}\b/g, ' ').replace(/\b\d{1,2}:\d{2}(:\d{2})?\b/g, ' ')   // daty i godziny
      .replace(/\b\d{1,3}\s?%/g, ' ')                                                                         // stawki %
      .replace(/(\d),(\d{3})\.(\d{2})(?!\d)/g, '$1$2.$3')                                                       // 1,234.56
      .replace(/(^|[^\dX*×])(\d{1,3}) (\d{3})([,.]\d{2})(?!\d)/g, '$1$2$3$4');                                    // 1 234,56 (ale nie „x2 178,00”)
    const fl = fixNum(l.replace(/(\d)\s+(\d{2})(?!\d)\s*(PLN|Z[ŁL]|EUR|€|CHF)?$/, '$1,$2 $3'));
    const re = /(\d[\dOIL|]{0,5}(?:[.'][\dOIL]{3})*)\s?[,.]\s?([\dOIL]{2})(?![.,]?\d)/g;
    let m;
    while ((m = re.exec(fl))) { const v = parseFloat(m[1].replace(/[ .']/g, '') + '.' + m[2]); if (v > 0 && v < 100000) out.push(v); }
    if (!out.length && loose) { const m1 = fl.match(/(\d{1,6})\s?[,.]\s?(\d)(?!\d)/); if (m1) out.push(parseFloat(m1[1] + '.' + m1[2])); }
    return out;
  };
  const perLine = lines.map((l) => (BAD.test(l) ? [] : amounts(l)));
  const maxItem = Math.max(0, ...perLine.flat());
  const counts = {}; perLine.flat().forEach((v) => { counts[v.toFixed(2)] = (counts[v.toFixed(2)] || 0) + 1; });

  const cands = [];
  lines.forEach((l, i) => {
    if (BAD.test(l)) return;
    for (const [re, w] of KEYS) {
      if (!re.test(l)) continue;
      let a = amounts(l, true), at = i;
      if (!a.length && lines[i + 1] && !BAD.test(lines[i + 1])) { a = amounts(lines[i + 1], true); at = i + 1; }
      if (!a.length) break;
      const v = Math.max(...a);
      let score = w + (i / lines.length) * 2 + Math.min(3, Math.max(0, (Math.max(emphOf[i], emphOf[at]) - 1) * 4));
      if ((counts[v.toFixed(2)] || 0) >= 2) score += 3;                 // ta sama kwota też przy płatności (KARTA / CONTANTI…)
      const above = perLine.slice(0, i).flat();
      if (above.some((x) => x > v + 0.009)) score -= 6;                 // suma nie może być mniejsza niż pozycja nad nią
      const sumAbove = perLine.slice(0, i).flat().reduce((x, y) => x + y, 0);
      if (above.length >= 2 && Math.abs(sumAbove - v) < 0.06) score += 3; // pozycje sumują się do tej kwoty
      cands.push({ v, score, line: lines[i] + ' ' + (at !== i ? lines[at] : '') });
      break;
    }
  });
  cands.sort((x, y) => y.score - x.score);
  let best = cands[0] && cands[0].score > 4 ? { v: cands[0].v, sure: cands[0].score >= 9, line: cands[0].line } : null;
  if (!best) {
    // Brak słowa „suma” – tylko kwota z wyraźnie wyróżnionej (pogrubionej / większej) linii; inaczej nie zgadujemy.
    let em = null;
    lines.forEach((l, i) => {
      if (BAD.test(l) || emphOf[i] < 1.35 || !perLine[i].length) return;
      const v = Math.max(...perLine[i]);
      if (v + 0.009 < maxItem) return;                                   // pogrubiona, ale mniejsza od pozycji – to nie suma
      const sc = emphOf[i] + i / lines.length * 0.3;
      if (!em || sc > em.sc) em = { v, sc };
    });
    if (!em) return null;
    best = { v: em.v, sure: false, line: '' };
  }
  return { amount: Math.round(best.v * 100) / 100, currency: (best.line && detectCurrency(best.line)) || detectCurrency(text), sure: best.sure };
}

/** Waluta z paragonu (PLN, EUR, CHF, CZK, HUF, GBP, USD, DKK/SEK/NOK, TRY…) albo null. */
export function detectCurrency(text) {
  const t = String(text || '').toUpperCase();
  const has = (re) => re.test(t);
  const nE = (t.match(/€|\bEUR\b|\bEURO\b/g) || []).length, nP = (t.match(/\bPLN\b|(^|[^A-ZĄ-Ż])Z[ŁL](?![A-ZĄ-Ż])/g) || []).length;
  if (nE || nP) return nE > nP ? 'EUR' : 'PLN';
  if (has(/\bCHF\b|\bSFR\b/)) return 'CHF';
  if (has(/\bCZK\b|K[ČC](?![A-Z])/)) return 'CZK';
  if (has(/\bHUF\b|\bFT\b/)) return 'HUF';
  if (has(/£|\bGBP\b/)) return 'GBP';
  if (has(/\bUSD\b|US\$/)) return 'USD';
  if (has(/\bDKK\b/)) return 'DKK';
  if (has(/\bSEK\b/)) return 'SEK';
  if (has(/\bNOK\b/)) return 'NOK';
  if (has(/\bTRY\b|\bTL\b|₺/)) return 'TRY';
  return null;
}
