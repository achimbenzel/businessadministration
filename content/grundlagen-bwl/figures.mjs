// Draws the figures of the BWL chapters as SVG in the app's dark look.
//   node content/grundlagen-bwl/figures.mjs
// Same helpers as the Mathe-Tutorium (../mathe-tutorium/svg.mjs).
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { C, MONO, svg, text, writeAll } from '../mathe-tutorium/svg.mjs';
import { KPI_DEFAULTS, kpiFlow, kpiSplit } from '../../src/lib/kpi.js';

const OUT = path.dirname(fileURLToPath(import.meta.url));
const BLUE = '#60a5fa'; // the app's blue (not in the shared palette)
const key = (color) => Object.keys(C).find((k) => C[k] === color);
const line = (x1, y1, x2, y2, color, { dash = false, head = true, width = 2.4 } = {}) => (
  `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${color}" stroke-width="${width}"${dash ? ' stroke-dasharray="7 6"' : ''}${head ? ` marker-end="url(#arr-${key(color)})"` : ''}/>`
);
// A rounded node: a name and a line of explanation; `strong` for the highlighted one.
const node = (cx, y, w, h, color, name, sub, { strong = false } = {}) => [
  `<rect x="${cx - w / 2}" y="${y}" width="${w}" height="${h}" rx="16" fill="${color}" fill-opacity="${strong ? 0.32 : 0.14}" stroke="${color}" stroke-width="${strong ? 3.5 : 2}"/>`,
  text(cx, y + (sub ? h / 2 - 3 : h / 2 + 7), name, { size: 20, anchor: 'middle', weight: 700, color: strong ? C.text : color }),
  sub ? text(cx, y + h / 2 + 21, sub, { size: 15, anchor: 'middle', color: strong ? C.text : C.muted }) : '',
];
const label = (x, y, s, opts = {}) => text(x, y, s, { size: 16, weight: 700, color: C.text, ...opts });

// ---- The flow: EBITDA → EBIT → profit side (left) and cash flow side (right) --------------------
const L = 160; const R = 800; const M = 480; // column centres
const flow = svg(960, 960, 'Vom EBITDA zum Free Cashflow: links die Gewinnseite bis zum Jahresüberschuss, rechts die Cashflow-Seite bis zum operativen Free Cashflow, in der Mitte die Steuern', [
  text(M, 34, 'Vom EBITDA zum Jahresüberschuss und zum Free Cashflow', { size: 18, anchor: 'middle', color: C.muted }),
  ...node(M, 56, 440, 76, BLUE, 'EBITDA', 'Ergebnis vor Zinsen, Steuern und Abschreibungen'),
  line(M, 132, M, 194, C.text),
  label(M + 14, 168, '− Abschreibungen / Rücklagen / Rückstellungen'),
  ...node(M, 200, 440, 76, BLUE, 'EBIT', 'Ergebnis vor Zinsen und Steuern'),
  // The fork: down from EBIT, then left and right.
  `<path d="M${M} 276 V306 M${L} 306 H${R}" fill="none" stroke="${C.text}" stroke-width="2.4"/>`,
  line(L, 306, L, 380, C.text), line(R, 306, R, 380, C.text),
  label(L + 14, 350, '− Zinsen aufs FK'),
  label(R + 14, 350, '− Steuern'),
  text(L, 296, 'Gewinnseite', { size: 15, anchor: 'middle', color: C.violet, weight: 700 }),
  text(R, 296, 'Cashflow-Seite', { size: 15, anchor: 'middle', color: C.teal, weight: 700 }),

  // Profit side.
  ...node(L, 386, 280, 76, C.violet, 'EBT', 'Ergebnis vor Steuern'),
  line(L, 462, L, 564, C.text),
  label(L - 14, 520, '− Steuern', { anchor: 'end' }),
  ...node(L, 570, 280, 76, C.violet, 'Jahresüberschuss (EAT)', 'Ergebnis nach Steuern'),

  // Taxes in the middle: computed from the EBT, taken off on both sides.
  `<rect x="${M - 80}" y="392" width="160" height="60" rx="14" fill="${C.amber}" fill-opacity="0.28" stroke="${C.amber}" stroke-width="2.5"/>`,
  text(M, 429, 'Steuern', { size: 20, anchor: 'middle', weight: 700, color: C.amber }),
  line(302, 422, M - 84, 422, C.amber),
  text((302 + M - 84) / 2, 410, '× Steuersatz', { size: 15, anchor: 'middle', color: C.amber, weight: 700 }),
  line(M - 20, 452, L + 8, 514, C.amber, { dash: true }),
  line(M + 20, 392, R - 8, 340, C.amber, { dash: true }),

  // Cash flow side.
  ...node(R, 386, 300, 76, C.teal, 'NOPAT', 'Gewinn vor Zinsen (EBIT − Steuern)'),
  line(R, 462, R, 564, C.text),
  label(R - 14, 506, '+ nicht zahlungswirksamer Aufwand', { anchor: 'end', size: 15 }),
  label(R - 14, 528, '− nicht zahlungswirksamer Ertrag', { anchor: 'end', size: 15 }),
  ...node(R, 570, 300, 76, C.teal, 'Operativer Brutto-Cashflow', '(BCF)'),
  line(R, 646, R, 748, C.text),
  label(R - 14, 690, '− Investitionen / Erhöhung WC', { anchor: 'end', size: 15 }),
  label(R - 14, 712, '+ Desinvestitionen / Senkung WC', { anchor: 'end', size: 15 }),
  ...node(R, 754, 300, 90, C.green, 'Operativer Free Cashflow', '(FCF) – für alle Kapitalgeber', { strong: true }),

  // Legend.
  `<rect x="20" y="760" width="560" height="184" rx="14" fill="${C.faint}" fill-opacity="0.12" stroke="${C.faint}" stroke-width="1.5"/>`,
  text(40, 792, 'Legende', { size: 17, weight: 700 }),
  text(40, 822, 'Gewinnseite: Was bleibt den Eigentümern?', { size: 16, color: C.violet, weight: 700 }),
  text(40, 850, 'Cashflow-Seite: Wie viel Geld erzeugt das operative Geschäft?', { size: 16, color: C.teal, weight: 700 }),
  text(40, 882, 'FK = Fremdkapital (Kredite, Darlehen)', { size: 15, color: C.muted }),
  text(40, 908, 'WC = Working Capital (Vorräte + Forderungen − kurzfristige', { size: 15, color: C.muted }),
  text(40, 930, 'Verbindlichkeiten aus Lieferungen und Leistungen)', { size: 15, color: C.muted }),
]);

// ---- Where the 100 Mio go: two bars ------------------------------------------------------------------
const r = kpiFlow(KPI_DEFAULTS);
const s = kpiSplit(KPI_DEFAULTS, r);
const PART = { abschreibungen: C.faint, zinsen: C.pink, steuern: C.amber, eat: C.violet, unbar: C.faint, investitionen: BLUE, wc: C.pink, fcf: C.green };
const SHORT = { abschreibungen: 'Abschreibungen', zinsen: 'Zinsen', steuern: 'Steuern', eat: 'Jahresüberschuss', unbar: 'nicht zahlungsw.', investitionen: 'Investitionen', wc: 'Working Capital', fcf: 'Free Cashflow' };
const bar = (y, title, side, restColor) => {
  const x0 = 40; const w = 680; let x = x0;
  const pieces = side.parts.map((p, i) => {
    const pw = (p.value / side.total) * w;
    const rest = p === side.rest;
    const ly = y + (i % 2 ? 100 : 78); // staggered, so labels of narrow pieces don't collide
    const out = [
      `<rect x="${x.toFixed(1)}" y="${y}" width="${pw.toFixed(1)}" height="54" fill="${PART[p.key] || restColor}" fill-opacity="${rest ? 0.85 : 0.5}" stroke="${C.bg}" stroke-width="2"/>`,
      text(x + pw / 2, y + 34, `${p.value}`, { size: 20, anchor: 'middle', weight: 700, font: MONO, color: C.text }),
      `<line x1="${(x + pw / 2).toFixed(1)}" y1="${y + 56}" x2="${(x + pw / 2).toFixed(1)}" y2="${ly - 15}" stroke="${C.faint}" stroke-width="1"/>`,
      text(x + pw / 2, ly, SHORT[p.key], { size: 15, anchor: 'middle', color: rest ? C.text : C.muted, weight: rest ? 700 : 500 }),
    ];
    x += pw;
    return out;
  }).flat();
  return [text(x0, y - 14, title, { size: 18, weight: 700 }), ...pieces];
};
const where = svg(760, 400, 'Wohin gehen 100 Mio Euro EBITDA? Gewinnseite: 20 Abschreibungen, 10 Zinsen, 21 Steuern, 49 Jahresüberschuss. Cashflow-Seite: 21 Steuern, 30 Investitionen, 5 Working Capital, 44 Free Cashflow', [
  text(40, 34, 'Wohin gehen 100 Mio € EBITDA?', { size: 20, weight: 700 }),
  ...bar(90, 'Gewinnseite → Jahresüberschuss', s.gewinn, C.violet),
  ...bar(250, 'Cashflow-Seite → Free Cashflow', s.cash, C.green),
  text(40, 388, 'Abschreibungen kosten kein Geld – auf der Cashflow-Seite werden sie wieder addiert.', { size: 15, color: C.muted }),
]);

// ---- Waterfalls: the 100 Mio step by step, one figure per side ---------------------------------------
// items: { label: [line1, line2?], value, total?: true, color }. A total stands on the floor, a step
// floats from the running level; dashed lines carry the level to the next column.
const waterfall = (width, title, items, desc) => {
  const x0 = 30; const top = 90; const base = 330; const k = (base - top) / 100; // 100 Mio = full height
  const cw = (width - 2 * x0) / items.length; const bw = Math.min(64, cw - 18);
  let level = 0;
  const parts = items.map((it, i) => {
    const cx = x0 + cw * (i + 0.5);
    const from = it.total ? 0 : level;
    const to = it.total ? it.value : level + it.value;
    level = to;
    const y1 = base - Math.max(from, to) * k; const h = Math.abs(to - from) * k;
    const out = [
      `<rect x="${(cx - bw / 2).toFixed(1)}" y="${y1.toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" rx="5" fill="${it.color}" fill-opacity="${it.total ? 0.8 : 0.45}" stroke="${it.color}" stroke-width="2"/>`,
      text(cx, y1 - 9, it.total ? fmtN(it.value) : `${it.value < 0 ? '−' : '+'}${fmtN(Math.abs(it.value))}`, { size: 17, anchor: 'middle', weight: 700, font: MONO, color: it.total ? C.text : it.color }),
      ...it.label.map((l, j) => text(cx, base + 26 + j * 19, l, { size: 15, anchor: 'middle', color: it.total ? C.text : C.muted, weight: it.total ? 700 : 500 })),
    ];
    if (i < items.length - 1) {
      const nx = x0 + cw * (i + 1.5);
      out.push(`<line x1="${(cx + bw / 2).toFixed(1)}" y1="${(base - to * k).toFixed(1)}" x2="${(nx - bw / 2).toFixed(1)}" y2="${(base - to * k).toFixed(1)}" stroke="${C.faint}" stroke-width="1.5" stroke-dasharray="4 4"/>`);
    }
    return out;
  }).flat();
  return svg(width, 400, desc, [
    text(x0, 34, title, { size: 20, weight: 700 }),
    `<line x1="${x0}" y1="${base}" x2="${width - x0}" y2="${base}" stroke="${C.faint}" stroke-width="1.5"/>`,
    ...parts,
  ]);
};
const fmtN = (v) => String(Math.round(v * 10) / 10).replace('.', ',');
const d = KPI_DEFAULTS;
const gewinnFall = waterfall(760, 'Gewinnseite: 100 Mio € EBITDA → 49 Mio € Jahresüberschuss', [
  { label: ['EBITDA'], value: r.ebitda, total: true, color: BLUE },
  { label: ['Abschrei-', 'bungen'], value: -d.abschreibungen, color: C.pink },
  { label: ['EBIT'], value: r.ebit, total: true, color: BLUE },
  { label: ['Zinsen'], value: -d.zinsen, color: C.pink },
  { label: ['EBT'], value: r.ebt, total: true, color: C.violet },
  { label: ['Steuern', '30 % v. EBT'], value: -r.steuern, color: C.amber },
  { label: ['Jahres-', 'überschuss'], value: r.eat, total: true, color: C.violet },
], 'Wasserfall der Gewinnseite: EBITDA 100, minus Abschreibungen 20 ergibt EBIT 80, minus Zinsen 10 ergibt EBT 70, minus Steuern 21 ergibt Jahresüberschuss 49 Mio Euro');
const cashFall = waterfall(900, 'Cashflow-Seite: 100 Mio € EBITDA → 44 Mio € Free Cashflow', [
  { label: ['EBITDA'], value: r.ebitda, total: true, color: BLUE },
  { label: ['Abschrei-', 'bungen'], value: -d.abschreibungen, color: C.pink },
  { label: ['EBIT'], value: r.ebit, total: true, color: BLUE },
  { label: ['Steuern'], value: -r.steuern, color: C.amber },
  { label: ['NOPAT'], value: r.nopat, total: true, color: C.teal },
  { label: ['+ Abschr.', '(unbar)'], value: d.ncAufwand, color: C.green },
  { label: ['Brutto-', 'Cashflow'], value: r.bcf, total: true, color: C.teal },
  { label: ['Investi-', 'tionen'], value: -d.investitionen, color: C.pink },
  { label: ['Erhöhung', 'WC'], value: -d.wc, color: C.pink },
  { label: ['Free', 'Cashflow'], value: r.fcf, total: true, color: C.green },
], 'Wasserfall der Cashflow-Seite: EBITDA 100, minus Abschreibungen 20 ergibt EBIT 80, minus Steuern 21 ergibt NOPAT 59, plus Abschreibungen 20 ergibt Brutto-Cashflow 79, minus Investitionen 30 und Erhöhung Working Capital 5 ergibt Free Cashflow 44 Mio Euro');

writeAll(OUT, {
  '01-ebitda-cashflow/img/ebitda-flussdiagramm.svg': flow,
  '01-ebitda-cashflow/img/wohin-gehen-100-mio.svg': where,
  '01-ebitda-cashflow/img/wasserfall-gewinnseite.svg': gewinnFall,
  '01-ebitda-cashflow/img/wasserfall-cashflow.svg': cashFall,
});
