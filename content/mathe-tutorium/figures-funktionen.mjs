// Draws the graphs of the "Funktionen" chapters of the Mathe-Tutorium as SVG.
//   node content/mathe-tutorium/figures-funktionen.mjs
// Every idea gets a picture: the graph with the points the text talks about.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { C, MONO, svg, text, arrow, plot, surface, fmt, writeAll } from './svg.mjs';

const OUT = path.dirname(fileURLToPath(import.meta.url));
const one = (title, opts, w = 640, h = 440) => svg(w, h, title, plot({ w, h, ...opts }).parts);
const two = (title, a, b, w = 640, h = 340) => svg(w, 2 * h, title, [
  ...plot({ w, h, ...a }).parts,
  `<line x1="20" y1="${h}" x2="${w - 20}" y2="${h}" stroke="${C.faint}" stroke-opacity="0.5"/>`,
  ...plot({ top: h, w, h, ...b }).parts,
]);

// ---- Grundlagen ---------------------------------------------------------------------------------
const zerosParabola = one('Nullstellen von f(x) = x hoch 2 minus 4x: bei 0 und 4', {
  title: 'Nullstellen: f(x) = 0', x: [-1.5, 5.5], y: [-5, 7], xTicks: [-1, 1, 2, 3, 4, 5], yTicks: [-4, -2, 2, 4, 6], yLabel: 'f(x)',
  curves: [{ f: (x) => x * x - 4 * x, color: C.teal, label: 'f(x) = x^2 − 4x', labelAt: [4.4, 6], anchor: 'end' }],
  points: [
    { x: 0, y: 0, color: C.pink, label: 'x = 0', dx: -12, dy: -14, anchor: 'end' },
    { x: 4, y: 0, color: C.pink, label: 'x = 4', dx: 12, dy: -14 },
  ],
});

const r4 = 40 ** 0.25; // x⁴ = 40
const zeros = one('Nullstellen von f(x) = x hoch 5 minus 40x: bei minus 2,51, 0 und 2,51', {
  title: 'Nullstellen: wo der Graph die x-Achse trifft', x: [-3, 3], y: [-130, 130],
  xTicks: [-2, -1, 1, 2], yTicks: [-100, -50, 50, 100], yLabel: 'f(x)',
  curves: [{ f: (x) => x ** 5 - 40 * x, color: C.teal, label: 'f(x) = x^5 − 40x', labelAt: [-2.9, 108] }],
  points: [
    { x: -r4, y: 0, color: C.pink, label: '−2,51', dx: -12, dy: -14, anchor: 'end' },
    { x: 0, y: 0, color: C.pink, label: '0', dx: 12, dy: -14 },
    { x: r4, y: 0, color: C.pink, label: '2,51', dx: -12, dy: -14, anchor: 'end' },
  ],
});

const inverse = one('Funktion f(x) = 2x + 1 und Umkehrfunktion (x − 1) / 2, gespiegelt an der Winkelhalbierenden y = x', {
  title: 'Umkehrfunktion: an y = x gespiegelt', x: [-2, 7], y: [-2, 7], xTicks: [-1, 1, 2, 3, 4, 5, 6], yTicks: [-1, 1, 2, 3, 4, 5, 6],
  curves: [
    { f: (x) => x, color: C.faint, dash: '6 6', width: 2, label: 'y = x', labelAt: [3.2, 4.6], anchor: 'end' },
    { f: (x) => 2 * x + 1, color: C.teal, label: 'f(x) = 2x + 1', labelAt: [2.35, 6.3], anchor: 'end' },
    { f: (x) => (x - 1) / 2, color: C.violet, label: 'f^{−1}(x) = (x − 1) / 2', labelAt: [6.8, 1.0], anchor: 'end' },
  ],
  lines: [{ x1: 1, y1: 3, x2: 3, y2: 1, color: C.amber, dash: '5 5' }],
  points: [
    { x: 1, y: 3, color: C.teal, label: '(1 | 3)', dx: -12, anchor: 'end' },
    { x: 3, y: 1, color: C.violet, label: '(3 | 1)', dx: 12, dy: 24 },
  ],
}, 600, 560);

const intersect = one('Schnittpunkt von f(x) = 2x + 1 und g(x) = minus x + 7 bei (2 | 5)', {
  title: 'Schnittpunkt: f(x) = g(x)', x: [-1, 6], y: [-1, 10], xTicks: [1, 2, 3, 4, 5], yTicks: [2, 4, 6, 8],
  curves: [
    { f: (x) => 2 * x + 1, color: C.teal, label: 'f(x) = 2x + 1', labelAt: [3.9, 9.4] },
    { f: (x) => -x + 7, color: C.violet, label: 'g(x) = −x + 7', labelAt: [4.2, 3.6] },
  ],
  lines: [{ x1: 2, y1: 0, x2: 2, y2: 5, color: C.amber, dash: '5 5' }],
  points: [{ x: 2, y: 5, color: C.amber, label: 'S (2 | 5)', dx: 14, dy: -10 }],
});

const line2 = one('Gerade durch P1 (1 | 3) und P2 (4 | 9): Steigung 6 durch 3 gleich 2, Achsenabschnitt 1', {
  title: 'Gerade aus zwei Punkten', x: [-1, 6], y: [-1, 12], xTicks: [1, 2, 3, 4, 5], yTicks: [2, 4, 6, 8, 10],
  curves: [{ f: (x) => 2 * x + 1, color: C.teal, label: 'y = 2x + 1', labelAt: [4.6, 11.4], anchor: 'end' }],
  lines: [
    { x1: 1, y1: 3, x2: 4, y2: 3, color: C.amber, width: 2.5 },
    { x1: 4, y1: 3, x2: 4, y2: 9, color: C.pink, width: 2.5 },
  ],
  labels: [
    { x: 2.5, y: 2.1, text: 'Δx = 4 − 1 = 3', color: C.amber, anchor: 'middle', size: 17, weight: 700 },
    { x: 4.15, y: 6, text: 'Δy = 9 − 3 = 6', color: C.pink, size: 17, weight: 700 },
    { x: 4.15, y: 5.1, text: 'm = 6 / 3 = 2', color: C.text, size: 17, weight: 700 },
  ],
  points: [
    { x: 1, y: 3, color: C.text, label: 'P_1 (1 | 3)', dx: -12, anchor: 'end' },
    { x: 4, y: 9, color: C.text, label: 'P_2 (4 | 9)', dx: -12, anchor: 'end' },
    { x: 0, y: 1, color: C.violet, label: 'b = 1', dx: 12, dy: 22 },
  ],
});

const limit = one('Absatz A(t) = 1000 minus 1000 durch (t + 1) nähert sich mit der Zeit dem Grenzwert 1000', {
  title: 'Grenzwert: Absatz eines neuen Produkts', x: [0, 24], y: [0, 1200], xTicks: [4, 8, 12, 16, 20], yTicks: [200, 400, 600, 800, 1000],
  xLabel: 't (Monate)', yLabel: 'A(t) Stück',
  curves: [
    { f: () => 1000, color: C.amber, dash: '8 6', width: 2.5, label: 'Grenzwert 1000 (Sättigung)', labelAt: [23.6, 1060], anchor: 'end' },
    { f: (t) => 1000 - 1000 / (t + 1), color: C.teal, label: 'A(t) = 1000 − 1000 / (t + 1)', labelAt: [23.6, 830], anchor: 'end' },
  ],
  points: [{ x: 1, y: 500, color: C.teal, label: '(1 | 500)', dx: 12, dy: 6 }, { x: 9, y: 900, color: C.teal, label: '(9 | 900)', dx: 4, dy: 30 }],
});

const continuity = two('Stetig: Taxipreis 4 + 2x ohne Sprung. Unstetig: Versandkosten springen bei 50 Euro Bestellwert von 4,90 auf 0', {
  title: 'stetig: ohne Absetzen zeichnen', x: [0, 10], y: [0, 26], xTicks: [2, 4, 6, 8], yTicks: [5, 10, 15, 20], xLabel: 'km', yLabel: '€',
  curves: [{ f: (x) => 4 + 2 * x, color: C.teal, label: 'Taxi: F(x) = 4 + 2x', labelAt: [0.4, 21] }],
}, {
  title: 'unstetig: Sprung bei 50 €', x: [0, 100], y: [0, 7], xTicks: [25, 50, 75], yTicks: [2, 4, 6], xLabel: 'Bestellwert €', yLabel: 'Versand €',
  curves: [
    { f: () => 4.9, from: 0, to: 50, color: C.pink, label: 'Versandkosten', labelAt: [3, 5.7] },
    { f: () => 0.06, from: 50, to: 100, color: C.pink },
  ],
  lines: [{ x1: 50, y1: 4.9, x2: 50, y2: 0.2, color: C.amber, dash: '5 5' }],
  points: [{ x: 50, y: 4.9, color: C.pink, open: true, label: '4,90 (bis unter 50 €)', dx: 14, dy: -8 }, { x: 50, y: 0.06, color: C.pink, label: 'ab 50 €: 0', dx: 14, dy: -14 }],
});

const average = two('Gesamtkosten C(x) = 5x + 200 und Durchschnittskosten k(x) = 5 + 200 durch x, die sich 5 nähern', {
  title: 'Gesamtkosten C(x) = 5x + 200', x: [0, 100], y: [0, 800], xTicks: [20, 40, 60, 80], yTicks: [200, 400, 600], xLabel: 'x Stück', yLabel: 'C(x) €',
  curves: [{ f: (x) => 5 * x + 200, color: C.teal, label: 'C(x)', labelAt: [88, 760], anchor: 'end' }],
  points: [{ x: 20, y: 300, color: C.teal, label: '300 € für 20 Stück', dx: 12, dy: 26 }, { x: 50, y: 450, color: C.teal, label: '450 € für 50 Stück', dx: 12, dy: 26 }],
}, {
  title: 'Durchschnitt k(x) = C(x) / x = 5 + 200 / x', x: [0, 100], y: [0, 40], xTicks: [20, 40, 60, 80], yTicks: [10, 20, 30], xLabel: 'x Stück', yLabel: 'k(x) €/Stück',
  curves: [
    { f: () => 5, color: C.amber, dash: '8 6', width: 2.5, label: 'Grenzwert 5', labelAt: [98, 1.6], anchor: 'end' },
    { f: (x) => 5 + 200 / x, color: C.violet, label: 'k(x)', labelAt: [10, 33] },
  ],
  points: [{ x: 20, y: 15, color: C.violet, label: '15 €/Stück', dx: 12, dy: -10 }, { x: 50, y: 9, color: C.violet, label: '9 €/Stück', dx: 12, dy: -12 }],
});

// ---- Mehrere Variablen: z(x, y) = −5x + y² ------------------------------------------------------
const z = (x, y) => -5 * x + y * y;
const cutY0 = Array.from({ length: 41 }, (_, i) => { const x = -2 + i / 10; return [x, 0, z(x, 0)]; });
const cutX0 = Array.from({ length: 41 }, (_, i) => { const y = -2 + i / 10; return [0, y, z(0, y)]; });
const surf = (title, az, el, caption) => svg(640, 556, title, [
  ...surface({
    w: 640, h: 520, f: z, x: [-2, 2], y: [-2, 2], z: [-10, 14], az, el, title: caption,
    xTicks: [-2, 0, 2], yTicks: [-2, 0, 2], zTicks: [-10, 0, 10], lines: [{ points: cutY0, color: C.pink }, { points: cutX0, color: C.amber }],
  }),
  text(24, 540, 'pink: y = 0 festgehalten', { size: 16, color: C.pink, weight: 700 }),
  text(250, 540, 'amber: x = 0 festgehalten', { size: 16, color: C.amber, weight: 700 }),
]);
const surfFront = surf('Fläche z = minus 5x + y hoch 2, schräg von vorne gesehen', -35, 26, 'z = −5x + y^2 – schräg von vorne');
const surfSide = surf('Fläche z = minus 5x + y hoch 2, entlang der x-Achse gesehen: die Parabel in y-Richtung', 80, 18, 'z = −5x + y^2 – von der Seite');

const cuts = two('Schnitte der Fläche: y = 0 festgehalten ergibt z = minus 5x, x = 0 festgehalten ergibt z = y hoch 2', {
  title: 'y = 0 festhalten: z = −5x', x: [-2, 2], y: [-12, 12], xTicks: [-2, -1, 1, 2], yTicks: [-10, -5, 5, 10], yLabel: 'z',
  curves: [{ f: (x) => -5 * x, color: C.pink, label: 'z = −5x', labelAt: [0.3, 8] }],
}, {
  title: 'x = 0 festhalten: z = y²', x: [-2, 2], y: [-1, 5], xTicks: [-2, -1, 1, 2], yTicks: [1, 2, 3, 4], xLabel: 'y', yLabel: 'z',
  curves: [{ f: (y) => y * y, color: C.amber, label: 'z = y^2', labelAt: [0.5, 3.6] }],
});

const levels = [-6, -3, 0, 3, 6, 9];
const levelColor = (c) => [C.teal, C.teal, C.violet, C.violet, C.amber, C.amber][levels.indexOf(c)];
const contour = one('Höhenlinien von z = minus 5x + y hoch 2: alle Punkte mit gleichem z liegen auf einer Parabel', {
  title: 'von oben: Höhenlinien (z konstant)', x: [-2, 2], y: [-2, 2.4], xTicks: [-2, -1, 1, 2], yTicks: [-2, -1, 1, 2],
  curves: levels.map((c) => ({
    param: (t) => [(t * t - c) / 5, t], t: [-2.2, 2.2], color: levelColor(c),
    label: `z = ${fmt(c)}`, labelAt: [(2.1 * 2.1 - c) / 5, 2.18], anchor: 'middle',
  })).filter((c) => c.labelAt[0] < 1.9),
}, 600, 520);

// ---- Produktionsfunktionen ----------------------------------------------------------------------
const box = (x, y, w, h, color, title, sub, size = 24) => [
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="12" fill="${color}" fill-opacity="0.18" stroke="${color}" stroke-width="2"/>`,
  text(x + w / 2, y + h / 2 - (sub ? 4 : -8), title, { size, anchor: 'middle', weight: 700, font: MONO, color }),
  sub ? text(x + w / 2, y + h / 2 + 24, sub, { size: 16, anchor: 'middle', color: C.muted }) : '',
];
const inputOutput = svg(680, 330, 'Input und Output: Arbeit r1 und Material r2 gehen in die Produktion, heraus kommt die Menge x', [
  text(24, 36, 'Produktionsfunktion: Input → Output', { size: 20, weight: 700 }),
  ...box(20, 70, 170, 90, C.teal, 'r_1', 'Arbeit (Stunden)'),
  ...box(20, 190, 170, 90, C.violet, 'r_2', 'Material (kg)'),
  arrow(196, 115, 252, 160, C.muted), arrow(196, 235, 252, 190, C.muted),
  ...box(254, 125, 198, 100, C.text, 'x = f(r_1, r_2)', 'Produktion', 19),
  arrow(454, 175, 500, 175, C.muted),
  ...box(506, 130, 154, 90, C.amber, 'x', 'Output (Stück)'),
  text(105, 310, 'Input (Faktoreinsatz)', { size: 16, anchor: 'middle', color: C.muted }),
  text(583, 310, 'Output (Ausbringung)', { size: 16, anchor: 'middle', color: C.muted }),
]);

const efficiency = one('Effizienz: Mehrere Inputkombinationen liefern 100 Stück; effizient sind die, bei denen man von keinem Input weniger nehmen kann', {
  title: 'Alle Punkte liefern x = 100 Stück', x: [0, 10], y: [0, 10], xTicks: [2, 4, 6, 8], yTicks: [2, 4, 6, 8], xLabel: 'r_1', yLabel: 'r_2',
  curves: [{ param: (t) => [t, 16 / t], t: [1.65, 9.6], color: C.green, dash: '6 6', width: 2 }],
  lines: [
    { x1: 4, y1: 8, x2: 2.4, y2: 8, color: C.pink, dash: '4 4', arrow: true },
    { x1: 8, y1: 5, x2: 8, y2: 2.6, color: C.pink, dash: '4 4', arrow: true },
  ],
  points: [
    { x: 2, y: 8, color: C.green, label: 'A (2 | 8)', dx: -14, dy: 6, anchor: 'end' },
    { x: 4, y: 4, color: C.green, label: 'B (4 | 4)', dx: -14, dy: 6, anchor: 'end' },
    { x: 8, y: 2, color: C.green, label: 'C (8 | 2)', dx: -6, dy: 30, anchor: 'end' },
    { x: 4, y: 8, color: C.pink, label: 'D (4 | 8)', dx: 12, dy: -10 },
    { x: 8, y: 5, color: C.pink, label: 'E (8 | 5)', dx: 12, dy: -10 },
  ],
  labels: [
    { x: 6.6, y: 9.6, text: 'grün: effizient', color: C.green, size: 17, weight: 700 },
    { x: 6.6, y: 9.1, text: 'pink: ineffizient –', color: C.pink, size: 17, weight: 700 },
    { x: 6.6, y: 8.6, text: 'weniger Input reicht', color: C.pink, size: 17, weight: 700 },
  ],
}, 600, 520);

const typA = one('Ertragsgesetzliche Produktionsfunktion x = minus r hoch 3 + 12 r hoch 2 + 60 r mit Wendepunkt bei r = 4 und Maximum bei r = 10', {
  title: 'Typ A: x = −r³ + 12r² + 60r', x: [0, 15], y: [0, 950], xTicks: [2, 4, 6, 8, 10, 12, 14], yTicks: [200, 400, 600, 800], xLabel: 'r Input', yLabel: 'x Output',
  curves: [{ f: (r) => -(r ** 3) + 12 * r * r + 60 * r, color: C.teal, to: 14.6 }],
  points: [
    { x: 4, y: 368, color: C.violet, label: 'Wendepunkt (4 | 368)', dx: 14, dy: 26 },
    { x: 10, y: 800, color: C.amber, label: 'Maximum (10 | 800)', dx: 0, dy: -16, anchor: 'middle' },
  ],
  labels: [
    { x: 9.3, y: 230, text: '① steigt immer stärker', color: C.muted, size: 16 },
    { x: 9.3, y: 160, text: '② steigt immer schwächer', color: C.muted, size: 16 },
    { x: 9.3, y: 90, text: '③ sinkt', color: C.muted, size: 16 },
    { x: 1.4, y: 190, text: '①', color: C.text, size: 18, anchor: 'middle' },
    { x: 6.2, y: 690, text: '②', color: C.text, size: 18, anchor: 'middle' },
    { x: 14.3, y: 640, text: '③', color: C.text, size: 18, anchor: 'middle' },
  ],
});

const cobb = one('Cobb-Douglas x = 10 mal Wurzel aus r1 mal r2: Isoquanten für 40, 60 und 80 Stück', {
  title: 'Cobb-Douglas: Isoquanten', x: [0, 12], y: [0, 12], xTicks: [2, 4, 6, 8, 10], yTicks: [2, 4, 6, 8, 10], xLabel: 'r_1', yLabel: 'r_2',
  curves: [[40, C.teal], [60, C.violet], [80, C.amber]].map(([x, color]) => ({
    param: (t) => [t, (x / 10) ** 2 / t], t: [0.3, 11.8], color, label: `x = ${x}`, labelAt: [11.7, (x / 10) ** 2 / 11.7 + 0.9], anchor: 'end',
  })),
  points: [{ x: 4, y: 9, color: C.violet, label: '(4 | 9)', dx: 12, dy: -10 }],
}, 600, 520);

const leontief = one('Limitationale Produktionsfunktion: 1 Rahmen und 2 Räder je Fahrrad; Isoquanten sind rechte Winkel, effizient sind nur die Ecken', {
  title: 'limitational: x = min(r₁ / 1, r₂ / 2)', x: [0, 12], y: [0, 22], xTicks: [2, 4, 6, 8, 10], yTicks: [4, 8, 12, 16, 20], xLabel: 'r_1 Rahmen', yLabel: 'r_2 Räder',
  curves: [{ f: (r) => 2 * r, color: C.green, dash: '6 6', width: 2 }],
  lines: [
    { x1: 4, y1: 8, x2: 4, y2: 22, color: C.teal, width: 3 }, { x1: 4, y1: 8, x2: 12, y2: 8, color: C.teal, width: 3 },
    { x1: 8, y1: 16, x2: 8, y2: 22, color: C.violet, width: 3 }, { x1: 8, y1: 16, x2: 12, y2: 16, color: C.violet, width: 3 },
  ],
  labels: [
    { x: 11.8, y: 8.7, text: 'x = 4', color: C.teal, size: 17, weight: 700, anchor: 'end' },
    { x: 11.8, y: 16.7, text: 'x = 8', color: C.violet, size: 17, weight: 700, anchor: 'end' },
    { x: 6.3, y: 11.2, text: 'effizient:', color: C.green, size: 17, weight: 700 },
    { x: 6.3, y: 10, text: 'r_2 = 2 · r_1', color: C.green, size: 17, weight: 700 },
    { x: 10, y: 14.6, text: '(10 | 16):', color: C.pink, size: 17, weight: 700, anchor: 'middle' },
    { x: 10, y: 13.3, text: '2 Rahmen übrig', color: C.pink, size: 17, weight: 700, anchor: 'middle' },
  ],
  points: [
    { x: 4, y: 8, color: C.green }, { x: 8, y: 16, color: C.green },
    { x: 10, y: 16, color: C.pink },
  ],
}, 600, 520);

// ---- Kostenfunktion -----------------------------------------------------------------------------
const cost = (x) => 0.01 * x ** 3 - x * x + 60 * x + 1000;
const costFn = one('Kostenfunktion C(x) = 0,01 x hoch 3 minus x hoch 2 + 60x + 1000: Fixkosten 1000, darüber die variablen Kosten', {
  title: 'C(x) = 0,01x³ − x² + 60x + 1000', x: [0, 105], y: [0, 7500], xTicks: [20, 40, 60, 80, 100], yTicks: [1000, 2000, 3000, 4000, 5000, 6000, 7000], xLabel: 'x Stück', yLabel: 'C(x) €',
  curves: [
    { f: () => 1000, color: C.amber, dash: '8 6', width: 2.5, label: 'Fixkosten 1000', labelAt: [3, 420] },
    { f: cost, color: C.teal, label: 'C(x)', labelAt: [98, 7100], anchor: 'end' },
  ],
  lines: [{ x1: 80, y1: 1060, x2: 80, y2: cost(80) - 80, color: C.violet, arrow: true }, { x1: 80, y1: cost(80) - 80, x2: 80, y2: 1060, color: C.violet, arrow: true }],
  labels: [{ x: 78, y: 1900, text: 'variable Kosten', color: C.violet, size: 17, weight: 700, anchor: 'end' }],
  points: [{ x: 0, y: 1000, color: C.amber }, { x: 80, y: cost(80), color: C.teal, label: 'C(80) = 4520', dx: -12, dy: -10, anchor: 'end' }],
});

const unitCost = one('Stückkosten k(x) = C(x) durch x und variable Stückkosten: die variablen sind bei 50 Stück mit 35 Euro am niedrigsten', {
  title: 'Kosten je Stück', x: [0, 105], y: [0, 160], xTicks: [20, 40, 60, 80, 100], yTicks: [40, 80, 120], xLabel: 'x', yLabel: '€ / Stück', padRight: 200,
  curves: [
    { f: (x) => 1000 / x, color: C.amber, dash: '6 6', width: 2, from: 6, label: 'Fixkosten je Stück', labelAt: [107, 19] },
    { f: (x) => 0.01 * x * x - x + 60, color: C.violet, label: 'variable Stückkosten', labelAt: [107, 62] },
    { f: (x) => cost(x) / x, color: C.teal, from: 6, label: 'Stückkosten k(x)', labelAt: [107, 79] },
  ],
  points: [{ x: 50, y: 35, color: C.violet, label: 'Min. (50 | 35)', dx: 0, dy: -14, anchor: 'middle' }],
}, 760, 440);

writeAll(OUT, {
  '07-funktionen-grundlagen/img/nullstellen-parabel.svg': zerosParabola,
  '07-funktionen-grundlagen/img/nullstellen.svg': zeros,
  '07-funktionen-grundlagen/img/umkehrfunktion.svg': inverse,
  '07-funktionen-grundlagen/img/schnittpunkt.svg': intersect,
  '07-funktionen-grundlagen/img/geradengleichung.svg': line2,
  '07-funktionen-grundlagen/img/grenzwert.svg': limit,
  '07-funktionen-grundlagen/img/stetigkeit.svg': continuity,
  '07-funktionen-grundlagen/img/durchschnittsfunktion.svg': average,
  '08-mehrere-variablen/img/flaeche-vorne.svg': surfFront,
  '08-mehrere-variablen/img/flaeche-seite.svg': surfSide,
  '08-mehrere-variablen/img/schnitte.svg': cuts,
  '08-mehrere-variablen/img/hoehenlinien.svg': contour,
  '09-produktionsfunktionen/img/input-output.svg': inputOutput,
  '09-produktionsfunktionen/img/effizienz.svg': efficiency,
  '09-produktionsfunktionen/img/ertragsgesetz.svg': typA,
  '09-produktionsfunktionen/img/cobb-douglas.svg': cobb,
  '09-produktionsfunktionen/img/limitational.svg': leontief,
  '10-kostenfunktion/img/kostenfunktion.svg': costFn,
  '10-kostenfunktion/img/stueckkosten.svg': unitCost,
});
