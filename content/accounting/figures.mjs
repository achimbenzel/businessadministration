// Draws the figures of the Accounting chapters as SVG in the app's dark look.
//   node content/accounting/figures.mjs
// Same helpers as the Mathe-Tutorium (../mathe-tutorium/svg.mjs). Every rule gets
// a picture: the balance sheet as a scale, the four changes, the T-account rules.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { C, MONO, svg, text, arrow, writeAll } from '../mathe-tutorium/svg.mjs';

const OUT = path.dirname(fileURLToPath(import.meta.url));
const box = (x, y, w, h, color, opacity = 0.16) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="12" fill="${color}" fill-opacity="${opacity}" stroke="${color}" stroke-width="2"/>`;
const de = (v) => `${Math.abs(v).toLocaleString('de-DE')} €`;
const lines = (x, y, items, opts = {}, step = 24) => items.map((s, i) => text(x, y + i * step, s, opts));

// ---- Inventur → Inventar → Bilanz ---------------------------------------------------------------
const flow = svg(700, 330, 'Von der Inventur über das Inventar zur Bilanz', [
  text(24, 38, 'Inventur → Inventar → Bilanz', { size: 21, weight: 700 }),
  box(20, 70, 200, 190, C.teal), box(250, 70, 200, 190, C.violet), box(480, 70, 200, 190, C.amber),
  text(120, 108, 'Inventur', { size: 22, weight: 700, anchor: 'middle', color: C.teal }),
  ...lines(120, 142, ['Bestandsaufnahme:', 'zählen, messen,', 'wiegen, bewerten'], { size: 16, anchor: 'middle', color: C.text }),
  text(120, 236, 'die Tätigkeit', { size: 15, anchor: 'middle', color: C.muted }),
  text(350, 108, 'Inventar', { size: 22, weight: 700, anchor: 'middle', color: C.violet }),
  ...lines(350, 142, ['ausführliches', 'Verzeichnis aller', 'Vermögensteile', 'und Schulden'], { size: 16, anchor: 'middle', color: C.text }),
  text(350, 236, 'Liste (§ 240 HGB)', { size: 15, anchor: 'middle', color: C.muted }),
  text(580, 108, 'Bilanz', { size: 22, weight: 700, anchor: 'middle', color: C.amber }),
  ...lines(580, 142, ['kurze Übersicht:', 'Aktiva = Passiva', 'in Kontoform'], { size: 16, anchor: 'middle', color: C.text }),
  text(580, 236, '(§ 242, § 266 HGB)', { size: 15, anchor: 'middle', color: C.muted }),
  arrow(222, 165, 246, 165, C.muted), arrow(452, 165, 476, 165, C.muted),
  text(350, 304, 'jedes Jahr zum Stichtag – meist der 31. Dezember', { size: 16, anchor: 'middle', color: C.muted }),
]);

// ---- The balance sheet as a scale (bilancia = Waage) --------------------------------------------
const pan = (cx, color, title, sub) => [
  `<line x1="${cx}" y1="100" x2="${cx - 82}" y2="214" stroke="${C.faint}" stroke-width="2"/>`,
  `<line x1="${cx}" y1="100" x2="${cx + 82}" y2="214" stroke="${C.faint}" stroke-width="2"/>`,
  `<path d="M${cx - 100} 214 H${cx + 100} Q${cx} 252 ${cx - 100} 214 Z" fill="${color}" fill-opacity="0.22" stroke="${color}" stroke-width="2"/>`,
  `<rect x="${cx - 84}" y="146" width="168" height="66" rx="10" fill="${C.bg}" stroke="${color}" stroke-width="2"/>`,
  `<rect x="${cx - 84}" y="146" width="168" height="66" rx="10" fill="${color}" fill-opacity="0.2"/>`,
  text(cx, 176, title, { size: 22, anchor: 'middle', weight: 700, color }),
  text(cx, 200, sub, { size: 15, anchor: 'middle', color: C.text }),
];
const scale = svg(640, 400, 'Die Bilanz als Waage: Aktiva, das Vermögen, und Passiva, das Kapital, sind immer gleich groß', [
  text(320, 40, 'Bilanz (italienisch bilancia = Waage)', { size: 20, color: C.muted, anchor: 'middle' }),
  `<path d="M295 330 L320 282 L345 330 Z" fill="${C.faint}" fill-opacity="0.4" stroke="${C.faint}" stroke-width="2"/>`,
  `<line x1="320" y1="282" x2="320" y2="92" stroke="${C.muted}" stroke-width="4"/>`,
  `<line x1="140" y1="100" x2="500" y2="100" stroke="${C.muted}" stroke-width="5" stroke-linecap="round"/>`,
  `<circle cx="320" cy="96" r="7" fill="${C.text}"/>`,
  ...pan(140, C.teal, 'Aktiva', 'Vermögen'), ...pan(500, C.violet, 'Passiva', 'Kapital'),
  text(140, 284, 'Wofür ist das Geld', { size: 16, anchor: 'middle', color: C.muted }),
  text(140, 306, 'eingesetzt?', { size: 16, anchor: 'middle', color: C.muted }),
  text(500, 284, 'Woher kommt', { size: 16, anchor: 'middle', color: C.muted }),
  text(500, 306, 'das Geld?', { size: 16, anchor: 'middle', color: C.muted }),
  text(320, 378, 'Aktiva = Passiva', { size: 26, anchor: 'middle', weight: 700, font: MONO }),
]);

// ---- Who has to keep books? ---------------------------------------------------------------------
const node = (x, y, w, h, color, items, size = 16) => [box(x, y, w, h, color), ...lines(x + w / 2, y + 28, items, { size, anchor: 'middle', color: C.text }, 22)];
const duty = svg(680, 490, 'Buchführungspflicht: Kaufleute müssen Bücher führen, kleine Einzelkaufleute sind befreit', [
  text(24, 38, 'Wer muss Bücher führen?', { size: 21, weight: 700 }),
  ...node(190, 62, 300, 70, C.text, ['Kaufmann nach HGB?', '(Handelsgewerbe, e. K., GmbH, AG …)']),
  arrow(260, 134, 150, 176, C.muted), arrow(420, 134, 530, 176, C.muted),
  text(186, 160, 'nein', { size: 16, color: C.muted, anchor: 'end' }), text(494, 160, 'ja', { size: 16, color: C.muted }),
  ...node(20, 180, 260, 92, C.violet, ['z. B. Freiberufler,', 'Kleingewerbe: keine Pflicht', 'nach HGB → EÜR']),
  ...node(400, 180, 260, 92, C.teal, ['Einzelkaufmann mit', '≤ 800.000 € Umsatz und', '≤ 80.000 € Gewinn?']),
  arrow(470, 274, 410, 316, C.muted), arrow(590, 274, 600, 316, C.muted),
  text(434, 300, 'ja', { size: 16, color: C.muted, anchor: 'end' }), text(604, 300, 'nein', { size: 16, color: C.muted }),
  ...node(300, 320, 200, 92, C.amber, ['befreit', '(§ 241a HGB)', '→ EÜR genügt']),
  ...node(520, 320, 150, 92, C.green, ['buchführungs-', 'pflichtig', '(§ 238 HGB)']),
  text(24, 448, 'Steuerlich: § 140 AO übernimmt die Pflicht aus dem HGB;', { size: 15, color: C.muted }),
  text(24, 472, '§ 141 AO: Gewerbetreibende über denselben Grenzen (nach Mitteilung des Finanzamts).', { size: 15, color: C.muted }),
]);

// ---- Beleg → Grundbuch → Hauptbuch → Abschluss --------------------------------------------------
const books = svg(700, 300, 'Keine Buchung ohne Beleg: vom Beleg über Grundbuch und Hauptbuch zum Jahresabschluss', [
  text(24, 38, 'Keine Buchung ohne Beleg', { size: 21, weight: 700 }),
  ...node(20, 70, 150, 150, C.pink, ['Beleg', '', 'Rechnung,', 'Kontoauszug,', 'Quittung'], 16),
  ...node(196, 70, 150, 150, C.teal, ['Grundbuch', '', 'zeitlich:', 'alle Buchungs-', 'sätze (Journal)'], 16),
  ...node(372, 70, 150, 150, C.violet, ['Hauptbuch', '', 'sachlich:', 'die Konten', '(T-Konten)'], 16),
  ...node(548, 70, 132, 150, C.amber, ['Abschluss', '', 'Bilanz', 'und GuV'], 16),
  arrow(172, 145, 192, 145, C.muted), arrow(348, 145, 368, 145, C.muted), arrow(524, 145, 544, 145, C.muted),
  text(350, 270, 'Jeder Schritt bleibt nachprüfbar – vom Abschluss zurück bis zum Beleg.', { size: 16, anchor: 'middle', color: C.muted }),
]);

// ---- Structure of the balance sheet (§ 266 HGB, simplified) -------------------------------------
const structure = svg(680, 430, 'Aufbau der Bilanz: Aktiva mit Anlage- und Umlaufvermögen nach Liquidität, Passiva mit Eigen- und Fremdkapital nach Fristigkeit', [
  text(340, 34, 'Bilanz zum 31.12.', { size: 20, weight: 700, anchor: 'middle' }),
  `<line x1="40" y1="70" x2="640" y2="70" stroke="${C.text}" stroke-width="2.5"/>`,
  `<line x1="340" y1="48" x2="340" y2="372" stroke="${C.text}" stroke-width="2.5"/>`,
  text(56, 62, 'Aktiva', { size: 18, weight: 700, color: C.teal }), text(624, 62, 'Passiva', { size: 18, weight: 700, color: C.violet, anchor: 'end' }),
  text(56, 102, 'A. Anlagevermögen', { size: 17, weight: 700 }),
  ...lines(76, 128, ['Grundstücke, Gebäude', 'Maschinen', 'Betriebs- u. Geschäftsausst.'], { size: 15, color: C.muted }, 22),
  text(56, 216, 'B. Umlaufvermögen', { size: 17, weight: 700 }),
  ...lines(76, 242, ['Vorräte (Waren)', 'Forderungen', 'Bank, Kasse'], { size: 15, color: C.muted }, 22),
  text(356, 102, 'A. Eigenkapital', { size: 17, weight: 700 }),
  text(376, 128, 'Kapital der Eigentümer', { size: 15, color: C.muted }),
  text(356, 176, 'B. Fremdkapital', { size: 17, weight: 700 }),
  ...lines(376, 202, ['Rückstellungen', 'langfristige Verbindlichk.', '(Darlehen)', 'kurzfristige Verbindlichk.', '(Lieferanten)'], { size: 15, color: C.muted }, 22),
  `<line x1="40" y1="330" x2="640" y2="330" stroke="${C.text}" stroke-width="1.5"/>`,
  text(56, 356, 'Bilanzsumme', { size: 17, weight: 700 }), text(624, 356, 'Bilanzsumme', { size: 17, weight: 700, anchor: 'end' }),
  text(340, 356, '=', { size: 22, weight: 700, anchor: 'middle', color: C.amber }),
  text(56, 404, '↓ geordnet nach Liquidität', { size: 15, color: C.teal }),
  text(624, 404, '↓ geordnet nach Fristigkeit', { size: 15, color: C.violet, anchor: 'end' }),
]);

// ---- The four changes: a small balance sheet before → after -------------------------------------
const BASE = { aktiva: [['Anlagevermögen', 20000], ['Waren', 15000], ['Forderungen', 8000], ['Bank', 13000]], passiva: [['Eigenkapital', 30000], ['Langfr. Verbindlichk.', 18000], ['Kurzfr. Verbindlichk.', 8000]] };
function change(title, label, booking, deltas, verdict, color) {
  const sum = (rows) => rows.reduce((s, [n]) => s + rowValue(n), 0);
  const rowValue = (n) => [...BASE.aktiva, ...BASE.passiva].find((r) => r[0] === n)[1] + (deltas[n] || 0);
  const before = BASE.aktiva.reduce((s, r) => s + r[1], 0);
  const side = (rows, x) => rows.flatMap(([n], i) => {
    const y = 128 + i * 46; const d = deltas[n] || 0;
    return [
      d ? `<rect x="${x - 10}" y="${y - 24}" width="300" height="46" rx="6" fill="${d > 0 ? C.green : C.pink}" fill-opacity="0.16"/>` : '',
      text(x, y, n, { size: 16, color: d ? C.text : C.muted, weight: d ? 700 : 500 }),
      text(x + 280, y, de(rowValue(n)), { size: 16, anchor: 'end', font: MONO, color: d ? C.text : C.muted }),
      d ? text(x + 280, y + 18, `${d > 0 ? '+' : '−'}${de(d)}`, { size: 15, anchor: 'end', font: MONO, color: d > 0 ? C.green : C.pink, weight: 700 }) : '',
    ];
  });
  const after = sum(BASE.aktiva);
  return svg(680, 410, `${label}: ${booking}`, [
    text(24, 36, label, { size: 22, weight: 700, color }),
    text(24, 64, title, { size: 16, color: C.muted }),
    `<line x1="20" y1="92" x2="660" y2="92" stroke="${C.text}" stroke-width="2"/>`,
    `<line x1="340" y1="78" x2="340" y2="300" stroke="${C.text}" stroke-width="2"/>`,
    text(30, 86, 'Aktiva', { size: 15, weight: 700, color: C.teal }), text(650, 86, 'Passiva', { size: 15, weight: 700, color: C.violet, anchor: 'end' }),
    ...side(BASE.aktiva, 34), ...side(BASE.passiva, 360),
    `<line x1="20" y1="300" x2="660" y2="300" stroke="${C.text}" stroke-width="1.5"/>`,
    text(34, 326, 'Summe', { size: 16, weight: 700 }), text(314, 326, de(after), { size: 16, weight: 700, anchor: 'end', font: MONO }),
    text(360, 326, 'Summe', { size: 16, weight: 700 }), text(640, 326, de(after), { size: 16, weight: 700, anchor: 'end', font: MONO }),
    text(340, 368, `Bilanzsumme ${de(before)} → ${de(after)}: ${verdict}`, { size: 18, weight: 700, anchor: 'middle', color }),
    text(340, 396, booking, { size: 15, anchor: 'middle', color: C.muted }),
  ]);
}
const activeSwap = change('Ein Kunde überweist 3.000 € auf unser Bankkonto.', 'Aktivtausch', 'Buchung: Bank 3.000 € an Forderungen 3.000 €',
  { Bank: 3000, Forderungen: -3000 }, 'bleibt gleich', C.teal);
const passiveSwap = change('Eine Lieferantenschuld von 4.000 € wird in ein Darlehen umgewandelt.', 'Passivtausch', 'Buchung: Kurzfr. Verbindlichk. 4.000 € an Langfr. Verbindlichk. 4.000 €',
  { 'Kurzfr. Verbindlichk.': -4000, 'Langfr. Verbindlichk.': 4000 }, 'bleibt gleich', C.violet);
const extension = change('Wir kaufen Waren für 2.000 € auf Ziel (gegen Rechnung).', 'Bilanzverlängerung (Aktiv-Passiv-Mehrung)', 'Buchung: Waren 2.000 € an Kurzfr. Verbindlichk. 2.000 €',
  { Waren: 2000, 'Kurzfr. Verbindlichk.': 2000 }, 'steigt', C.green);
const reduction = change('Wir bezahlen eine Lieferantenrechnung über 1.500 € per Bank.', 'Bilanzverkürzung (Aktiv-Passiv-Minderung)', 'Buchung: Kurzfr. Verbindlichk. 1.500 € an Bank 1.500 €',
  { Bank: -1500, 'Kurzfr. Verbindlichk.': -1500 }, 'sinkt', C.pink);

// ---- T-account rules ----------------------------------------------------------------------------
function tShape(x, title, color, left, right) {
  return [
    text(x + 155, 84, title, { size: 20, weight: 700, anchor: 'middle', color }),
    `<line x1="${x}" y1="100" x2="${x + 310}" y2="100" stroke="${C.text}" stroke-width="2.5"/>`,
    `<line x1="${x + 155}" y1="100" x2="${x + 155}" y2="268" stroke="${C.text}" stroke-width="2.5"/>`,
    text(x + 4, 122, 'Soll', { size: 15, color: C.muted }), text(x + 306, 122, 'Haben', { size: 15, color: C.muted, anchor: 'end' }),
    ...left.flatMap(([s, c], i) => [text(x + 8, 158 + i * 34, s, { size: 16, weight: 700, color: c })]),
    ...right.flatMap(([s, c], i) => [text(x + 165, 158 + i * 34, s, { size: 16, weight: 700, color: c })]),
  ];
}
const tRules = svg(680, 330, 'Regeln für Bestandskonten: beim Aktivkonto AB und Zugänge im Soll, beim Passivkonto im Haben', [
  text(24, 38, 'Bestandskonten', { size: 21, weight: 700 }),
  ...tShape(16, 'Aktivkonto', C.teal, [['Anfangsbestand', C.text], ['+ Zugänge', C.green]], [['− Abgänge', C.pink], ['Schlussbestand', C.muted]]),
  ...tShape(354, 'Passivkonto', C.violet, [['− Abgänge', C.pink], ['Schlussbestand', C.muted]], [['Anfangsbestand', C.text], ['+ Zugänge', C.green]]),
  text(340, 308, 'Der Anfangsbestand steht auf der Seite, auf der der Posten in der Bilanz steht.', { size: 15, anchor: 'middle', color: C.muted }),
]);

// ---- A booking sentence and where it goes -------------------------------------------------------
const tSmall = (x, title, color, soll, haben) => [
  text(x + 130, 214, title, { size: 18, weight: 700, anchor: 'middle', color }),
  `<line x1="${x}" y1="226" x2="${x + 260}" y2="226" stroke="${C.text}" stroke-width="2.5"/>`,
  `<line x1="${x + 130}" y1="226" x2="${x + 130}" y2="330" stroke="${C.text}" stroke-width="2.5"/>`,
  text(x + 4, 246, 'S', { size: 14, color: C.muted }), text(x + 256, 246, 'H', { size: 14, color: C.muted, anchor: 'end' }),
  ...soll.map(([s, v, c], i) => [text(x + 8, 276 + i * 28, s, { size: 16, color: c }), text(x + 122, 276 + i * 28, v, { size: 16, anchor: 'end', font: MONO, color: c })]).flat(),
  ...haben.map(([s, v, c], i) => [text(x + 138, 276 + i * 28, s, { size: 16, color: c }), text(x + 252, 276 + i * 28, v, { size: 16, anchor: 'end', font: MONO, color: c })]).flat(),
];
const sentence = svg(680, 360, 'Buchungssatz Waren 2.000 Euro an Verbindlichkeiten 2.000 Euro: Waren im Soll, Verbindlichkeiten im Haben', [
  text(24, 38, 'Buchungssatz: Soll an Haben', { size: 21, weight: 700 }),
  box(30, 64, 250, 64, C.teal), box(400, 64, 250, 64, C.violet),
  text(155, 104, 'Waren 2.000 €', { size: 21, weight: 700, anchor: 'middle', color: C.teal }),
  text(340, 104, 'an', { size: 21, anchor: 'middle', color: C.muted, italic: true }),
  text(525, 104, 'Verbindlichk. 2.000 €', { size: 21, weight: 700, anchor: 'middle', color: C.violet }),
  text(155, 152, 'Soll (links)', { size: 15, anchor: 'middle', color: C.muted }), text(525, 152, 'Haben (rechts)', { size: 15, anchor: 'middle', color: C.muted }),
  arrow(155, 160, 120, 196, C.teal), arrow(525, 160, 560, 196, C.violet),
  ...tSmall(30, 'Waren (aktiv)', C.teal, [['AB', '15.000', C.muted], ['Verb.', '2.000', C.teal]], []),
  ...tSmall(390, 'Verbindlichk. (passiv)', C.violet, [], [['AB', '8.000', C.muted], ['Waren', '2.000', C.violet]]),
]);

// ---- From opening to closing balance sheet ------------------------------------------------------
const cycle = svg(700, 260, 'Von der Eröffnungsbilanz über die Konten zur Schlussbilanz', [
  text(24, 38, 'Ein Geschäftsjahr in vier Schritten', { size: 21, weight: 700 }),
  ...node(20, 70, 150, 120, C.amber, ['Eröffnungs-', 'bilanz', '(1.1.)'], 16),
  ...node(196, 70, 150, 120, C.teal, ['Konten', 'eröffnen:', 'Anfangsbestände'], 16),
  ...node(372, 70, 150, 120, C.violet, ['Geschäftsfälle', 'buchen:', 'Soll an Haben'], 16),
  ...node(548, 70, 132, 120, C.amber, ['Schluss-', 'bilanz', '(31.12.)'], 16),
  arrow(172, 130, 192, 130, C.muted), arrow(348, 130, 368, 130, C.muted), arrow(524, 130, 544, 130, C.muted),
  text(350, 230, 'Die Schlussbestände (Salden) der Konten bilden die Schlussbilanz.', { size: 16, anchor: 'middle', color: C.muted }),
]);

writeAll(OUT, {
  '01-grundlagen/img/inventur-inventar-bilanz.svg': flow,
  '01-grundlagen/img/bilanz-waage.svg': scale,
  '01-grundlagen/img/buchfuehrungspflicht.svg': duty,
  '01-grundlagen/img/beleg-grundbuch-hauptbuch.svg': books,
  '02-bilanz/img/bilanz-aufbau.svg': structure,
  '02-bilanz/img/aktivtausch.svg': activeSwap,
  '02-bilanz/img/passivtausch.svg': passiveSwap,
  '02-bilanz/img/bilanzverlaengerung.svg': extension,
  '02-bilanz/img/bilanzverkuerzung.svg': reduction,
  '03-konten/img/t-konto-regeln.svg': tRules,
  '03-konten/img/buchungssatz.svg': sentence,
  '03-konten/img/eroeffnung-abschluss.svg': cycle,
});
