// Shared SVG helpers for the Mathe-Tutorium figures (figures.mjs, figures-funktionen.mjs):
// the app's dark look, text with exponents/indices, arrows, coordinate systems
// with graphs (plot) and 3D surfaces (surface).
import fs from 'node:fs';
import path from 'node:path';

export const C = {
  bg: '#131316', text: '#ececef', muted: '#a8a8b0', faint: '#6b6b75',
  teal: '#2ec5d3', violet: '#a78bfa', amber: '#fbbf24', pink: '#f472b6', green: '#34d399',
};
export const FONT = "'DM Sans', 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
export const MONO = "'JetBrains Mono', Menlo, Consolas, monospace";
export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

export function svg(w, h, title, body) {
  const markers = Object.entries(C).map(([k, v]) => (
    `<marker id="arr-${k}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="${v}"/></marker>`
  )).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" font-family="${FONT}" role="img" aria-label="${esc(title)}">
<title>${esc(title)}</title>
<defs>${markers}<pattern id="hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="8" stroke="${C.muted}" stroke-opacity="0.5" stroke-width="2"/></pattern></defs>
<rect width="${w}" height="${h}" fill="${C.bg}"/>
${body.join('\n')}
</svg>
`;
}
// "a^2" / "a_i" / "a^{x+y}" → raised / lowered parts. Offsets in px so the
// baseline comes back exactly (em would be relative to the smaller script size).
export function rich(s, size) {
  const parts = [];
  const re = /([\^_])(\{[^}]*\}|.)/g;
  let last = 0; let m;
  while ((m = re.exec(s))) {
    if (m.index > last) parts.push({ v: s.slice(last, m.index), level: 0 });
    parts.push({ v: m[2].startsWith('{') ? m[2].slice(1, -1) : m[2], level: m[1] === '^' ? 1 : -1 });
    last = m.index + m[0].length;
  }
  if (last < s.length) parts.push({ v: s.slice(last), level: 0 });
  let cur = 0;
  return parts.map((p) => {
    const target = p.level === 1 ? -0.4 * size : p.level === -1 ? 0.22 * size : 0;
    const dy = target - cur;
    cur = target;
    return `<tspan${dy ? ` dy="${dy.toFixed(1)}"` : ''}${p.level ? ' font-size="68%"' : ''}>${esc(p.v)}</tspan>`;
  }).join('');
}
export const text = (x, y, s, { size = 18, color = C.text, anchor = 'start', weight = 500, font = FONT, italic = false } = {}) => (
  `<text x="${x}" y="${y}" font-size="${size}" fill="${color}" text-anchor="${anchor}" font-weight="${weight}" font-family="${font}"${italic ? ' font-style="italic"' : ''}>${rich(s, size)}</text>`
);
export const arrow = (x1, y1, x2, y2, color) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${color}" stroke-width="2.2" marker-end="url(#arr-${Object.keys(C).find((k) => C[k] === color)})"/>`;
export const rect = (x, y, w, h, color, opacity = 0.22, extra = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${color}" fill-opacity="${opacity}" stroke="${color}" stroke-width="2"${extra}/>`;

// Coloured pieces in one line: [['log', C.text], ['_2', C.teal], …] — '_x' / '^x' lowered / raised.
export function pieces(x, y, parts, { size = 44, anchor = 'start', font = MONO, weight = 700 } = {}) {
  let cur = 0;
  const spans = parts.map(([v, color]) => {
    const level = v[0] === '^' ? 1 : v[0] === '_' ? -1 : 0;
    const target = level === 1 ? -0.4 * size : level === -1 ? 0.22 * size : 0;
    const dy = target - cur;
    cur = target;
    return `<tspan fill="${color}"${dy ? ` dy="${dy.toFixed(1)}"` : ''}${level ? ' font-size="68%"' : ''}>${esc(level ? v.slice(1) : v)}</tspan>`;
  }).join('');
  return `<text x="${x}" y="${y}" font-size="${size}" text-anchor="${anchor}" font-weight="${weight}" font-family="${font}">${spans}</text>`;
}

/** Writes { 'folder/img/name.svg': content } below `dir`. */
export function writeAll(dir, files) {
  for (const [name, content] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
    fs.writeFileSync(path.join(dir, name), content);
    console.log('  wrote ' + name);
  }
}

// ---- Coordinate systems -----------------------------------------------------------------------
// Numbers the German way: 2,5 and −3 (a real minus sign).
export const fmt = (v) => String(Math.round(v * 1000) / 1000).replace('.', ',').replace('-', '−');
let clipCount = 0;

/**
 * A coordinate system with graphs — one panel at (left, top), w × h pixels. Returns
 * { parts, sx, sy }: the SVG parts for svg(), and the maps from data to pixels.
 *   x, y            [min, max] of the axes
 *   xTicks, yTicks  values with a label and a grid line
 *   xLabel, yLabel  names at the arrow tips
 *   title           small heading above the panel
 *   curves          [{ f, color, from, to, dash, width, label, labelAt: [x, y], anchor }]
 *                   or { param: (t) => [x, y], t: [t0, t1], … } for a curve that isn't a function of x
 *   points          [{ x, y, color, label, dx, dy, anchor, open }]
 *   lines           [{ x1, y1, x2, y2, color, dash, width, arrow }] in data coordinates
 *   labels          [{ x, y, text, color, size, anchor, weight }] in data coordinates
 *   padRight        room right of the plot, e.g. for curve labels beyond its end
 */
export function plot({
  left = 0, top = 0, w, h, x: [x0, x1], y: [y0, y1], xTicks = [], yTicks = [], xLabel = 'x', yLabel = 'y', title,
  curves = [], points = [], lines = [], labels = [], padRight = 30,
}) {
  const L = left + 64; const R = left + w - padRight; const T = top + (title ? 66 : 24); const B = top + h - 40;
  const sx = (v) => L + ((v - x0) / (x1 - x0)) * (R - L);
  const sy = (v) => B - ((v - y0) / (y1 - y0)) * (B - T);
  const ax = y0 <= 0 && y1 >= 0 ? sy(0) : B; // x axis: at y = 0 if it is visible
  const ay = x0 <= 0 && x1 >= 0 ? sx(0) : L;
  const id = `clip-${++clipCount}`;
  const parts = [`<clipPath id="${id}"><rect x="${L}" y="${T - 6}" width="${R - L}" height="${B - T + 6}"/></clipPath>`];
  if (title) parts.push(text(left + 20, top + 28, title, { size: 19, weight: 700 }));
  for (const v of xTicks) {
    parts.push(`<line x1="${sx(v).toFixed(1)}" y1="${T}" x2="${sx(v).toFixed(1)}" y2="${B}" stroke="${C.faint}" stroke-opacity="0.35"/>`);
    parts.push(text(sx(v), ax + 22, fmt(v), { size: 15, color: C.muted, anchor: 'middle' }));
  }
  for (const v of yTicks) {
    parts.push(`<line x1="${L}" y1="${sy(v).toFixed(1)}" x2="${R}" y2="${sy(v).toFixed(1)}" stroke="${C.faint}" stroke-opacity="0.35"/>`);
    parts.push(text(ay - 8, sy(v) + 5, fmt(v), { size: 15, color: C.muted, anchor: 'end' }));
  }
  parts.push(`<line x1="${L - 6}" y1="${ax}" x2="${R + 14}" y2="${ax}" stroke="${C.muted}" stroke-width="1.6" marker-end="url(#arr-muted)"/>`);
  parts.push(`<line x1="${ay}" y1="${B + 6}" x2="${ay}" y2="${T - 16}" stroke="${C.muted}" stroke-width="1.6" marker-end="url(#arr-muted)"/>`);
  parts.push(text(R + 14, ax - 10, xLabel, { size: 17, color: C.muted, anchor: 'end', italic: true }));
  parts.push(text(ay + 10, T - 8, yLabel, { size: 17, color: C.muted, italic: true }));

  const lo = y0 - (y1 - y0); const hi = y1 + (y1 - y0); // keep far-off values short; the clip cuts the rest
  for (const c of curves) {
    const pts = [];
    const n = 600;
    for (let k = 0; k <= n; k += 1) {
      let px; let py;
      if (c.param) {
        const t = c.t[0] + ((c.t[1] - c.t[0]) * k) / n;
        [px, py] = c.param(t);
      } else {
        px = (c.from ?? x0) + (((c.to ?? x1) - (c.from ?? x0)) * k) / n;
        py = c.f(px);
      }
      pts.push(Number.isFinite(py) && py > lo && py < hi ? [sx(px), sy(py)] : null);
    }
    let d = ''; let pen = false;
    for (const p of pts) {
      if (!p) { pen = false; continue; }
      d += `${pen ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`;
      pen = true;
    }
    parts.push(`<path d="${d}" fill="none" stroke="${c.color}" stroke-width="${c.width ?? 3}" stroke-linejoin="round" stroke-linecap="round"${c.dash ? ` stroke-dasharray="${c.dash}"` : ''} clip-path="url(#${id})"/>`);
    if (c.label) parts.push(text(sx(c.labelAt[0]), sy(c.labelAt[1]), c.label, { size: 18, color: c.color, weight: 700, anchor: c.anchor || 'start' }));
  }
  for (const l of lines) {
    const mk = l.arrow ? ` marker-end="url(#arr-${Object.keys(C).find((k) => C[k] === l.color)})"` : '';
    parts.push(`<line x1="${sx(l.x1).toFixed(1)}" y1="${sy(l.y1).toFixed(1)}" x2="${sx(l.x2).toFixed(1)}" y2="${sy(l.y2).toFixed(1)}" stroke="${l.color}" stroke-width="${l.width ?? 2}"${l.dash ? ` stroke-dasharray="${l.dash}"` : ''}${mk}/>`);
  }
  for (const p of points) {
    parts.push(`<circle cx="${sx(p.x).toFixed(1)}" cy="${sy(p.y).toFixed(1)}" r="6" fill="${p.open ? C.bg : p.color}" stroke="${p.color}" stroke-width="2.5"/>`);
    if (p.label) parts.push(text(sx(p.x) + (p.dx ?? 10), sy(p.y) + (p.dy ?? -12), p.label, { size: 17, color: p.color, weight: 700, anchor: p.anchor || 'start' }));
  }
  for (const t of labels) {
    parts.push(text(sx(t.x), sy(t.y), t.text, { size: t.size ?? 16, color: t.color ?? C.muted, anchor: t.anchor || 'start', weight: t.weight ?? 500 }));
  }
  return { parts, sx, sy };
}

// ---- 3D surfaces ------------------------------------------------------------------------------
const mix = (a, b, t) => {
  const p = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  const [ca, cb] = [p(a), p(b)];
  return `#${ca.map((v, i) => Math.round(v + (cb[i] - v) * t).toString(16).padStart(2, '0')).join('')}`;
};
// Low = teal, middle = violet, high = amber.
const heightColor = (t) => (t < 0.5 ? mix(C.teal, C.violet, t * 2) : mix(C.violet, C.amber, (t - 0.5) * 2));

/**
 * A surface z = f(x, y), seen from above at an angle (az: turned around the z axis,
 * el: from above, both in degrees), coloured by height, on a floor with axes.
 *   lines  [{ points: [[x, y, z], …], color }] — curves on the surface (e.g. cuts)
 */
export function surface({
  left = 0, top = 0, w, h, f, x: [x0, x1], y: [y0, y1], z: [z0, z1], az = -35, el = 28, n = 20,
  xTicks = [], yTicks = [], zTicks = [], names = ['x', 'y', 'z'], title, lines = [],
}) {
  const a = (az * Math.PI) / 180; const e = (el * Math.PI) / 180;
  const nx = (v) => ((v - x0) / (x1 - x0)) * 2 - 1;
  const ny = (v) => ((v - y0) / (y1 - y0)) * 2 - 1;
  const nz = (v) => (((v - z0) / (z1 - z0)) * 2 - 1) * 0.8;
  const project = (px, py, pz) => {
    const X = Math.cos(a) * nx(px) - Math.sin(a) * ny(py);
    const D = Math.sin(a) * nx(px) + Math.cos(a) * ny(py);
    return { u: X, v: nz(pz) * Math.cos(e) + D * Math.sin(e), depth: D * Math.cos(e) - nz(pz) * Math.sin(e) };
  };
  // Fit the box into the panel.
  const corners = [];
  for (const cx of [x0, x1]) for (const cy of [y0, y1]) for (const cz of [z0, z1]) corners.push(project(cx, cy, cz));
  const [umin, umax] = [Math.min(...corners.map((c) => c.u)), Math.max(...corners.map((c) => c.u))];
  const [vmin, vmax] = [Math.min(...corners.map((c) => c.v)), Math.max(...corners.map((c) => c.v))];
  const T = top + (title ? 50 : 20); const M = 46;
  const k = Math.min((w - 2 * M) / (umax - umin), (h - (T - top) - M - 20) / (vmax - vmin));
  const ox = left + w / 2 - ((umin + umax) / 2) * k; const oy = T + (h - (T - top) - M) / 2 + ((vmin + vmax) / 2) * k;
  const P = (px, py, pz) => { const p = project(px, py, pz); return { x: ox + p.u * k, y: oy - p.v * k, depth: p.depth }; };
  const pt = (p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`;

  const parts = [];
  if (title) parts.push(text(left + 20, top + 28, title, { size: 19, weight: 700 }));
  // Floor and the vertical edge at the back corner.
  const floor = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([cx, cy]) => P(cx, cy, z0));
  parts.push(`<path d="M${floor.map(pt).join('L')}Z" fill="${C.faint}" fill-opacity="0.12" stroke="${C.faint}" stroke-width="1.5"/>`);
  // The rest of the box, faint, so the surface doesn't seem to float.
  for (const [cx, cy] of [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]) {
    const [p, q] = [P(cx, cy, z0), P(cx, cy, z1)];
    parts.push(`<line x1="${p.x.toFixed(1)}" y1="${p.y.toFixed(1)}" x2="${q.x.toFixed(1)}" y2="${q.y.toFixed(1)}" stroke="${C.faint}" stroke-opacity="0.6" stroke-dasharray="4 5"/>`);
  }
  const roof = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([cx, cy]) => P(cx, cy, z1));
  parts.push(`<path d="M${roof.map(pt).join('L')}Z" fill="none" stroke="${C.faint}" stroke-opacity="0.6" stroke-dasharray="4 5"/>`);
  const back = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].reduce((best, c) => (P(c[0], c[1], z0).depth > P(best[0], best[1], z0).depth ? c : best));
  parts.push(`<line x1="${P(back[0], back[1], z0).x.toFixed(1)}" y1="${P(back[0], back[1], z0).y.toFixed(1)}" x2="${P(back[0], back[1], z1).x.toFixed(1)}" y2="${P(back[0], back[1], z1).y.toFixed(1)}" stroke="${C.muted}" stroke-width="1.6"/>`);
  for (const v of zTicks) {
    const p = P(back[0], back[1], v);
    parts.push(`<line x1="${(p.x - 5).toFixed(1)}" y1="${p.y.toFixed(1)}" x2="${(p.x + 5).toFixed(1)}" y2="${p.y.toFixed(1)}" stroke="${C.muted}"/>`);
    parts.push(text(p.x - 10, p.y + 5, fmt(v), { size: 14, color: C.muted, anchor: 'end' }));
  }
  const ztip = P(back[0], back[1], z1);
  parts.push(text(ztip.x, ztip.y - 12, names[2], { size: 18, color: C.text, anchor: 'middle', italic: true, weight: 700 }));

  // The mesh, far quads first; curves on it as short segments, a little in front of their quad.
  const items = [];
  const gx = (i) => x0 + ((x1 - x0) * i) / n; const gy = (j) => y0 + ((y1 - y0) * j) / n;
  for (let i = 0; i < n; i += 1) {
    for (let j = 0; j < n; j += 1) {
      const q = [[gx(i), gy(j)], [gx(i + 1), gy(j)], [gx(i + 1), gy(j + 1)], [gx(i), gy(j + 1)]].map(([px, py]) => [px, py, f(px, py)]);
      const zm = q.reduce((s2, c) => s2 + c[2], 0) / 4;
      const pr = q.map(([px, py, pz]) => P(px, py, pz));
      const t = Math.max(0, Math.min(1, (zm - z0) / (z1 - z0)));
      items.push({ depth: pr.reduce((s2, c) => s2 + c.depth, 0) / 4, svg: `<path d="M${pr.map(pt).join('L')}Z" fill="${heightColor(t)}" fill-opacity="0.92" stroke="${C.bg}" stroke-width="0.7" stroke-opacity="0.8"/>` });
    }
  }
  for (const l of lines) {
    for (let s2 = 0; s2 < l.points.length - 1; s2 += 1) {
      const [p1, p2] = [P(...l.points[s2]), P(...l.points[s2 + 1])];
      items.push({ depth: (p1.depth + p2.depth) / 2 - 0.03, svg: `<line x1="${p1.x.toFixed(1)}" y1="${p1.y.toFixed(1)}" x2="${p2.x.toFixed(1)}" y2="${p2.y.toFixed(1)}" stroke="${l.color}" stroke-width="4" stroke-linecap="round"/>` });
    }
  }
  items.sort((p, q) => q.depth - p.depth);
  parts.push(...items.map((it) => it.svg));

  // Ticks along the two floor edges nearest to the viewer.
  const yFront = P(x0, y0, z0).depth + P(x1, y0, z0).depth < P(x0, y1, z0).depth + P(x1, y1, z0).depth ? y0 : y1;
  const xFront = P(x0, y0, z0).depth + P(x0, y1, z0).depth < P(x1, y0, z0).depth + P(x1, y1, z0).depth ? x0 : x1;
  const away = (p, c) => { const dx = p.x - c.x; const dy = p.y - c.y; const len = Math.hypot(dx, dy) || 1; return [dx / len, dy / len]; };
  const centre = P((x0 + x1) / 2, (y0 + y1) / 2, z0);
  for (const v of xTicks) {
    const p = P(v, yFront, z0); const [dx, dy] = away(P((x0 + x1) / 2, yFront, z0), centre);
    parts.push(text(p.x + dx * 22, p.y + dy * 22 + 5, fmt(v), { size: 14, color: C.muted, anchor: 'middle' }));
  }
  for (const v of yTicks) {
    const p = P(xFront, v, z0); const [dx, dy] = away(P(xFront, (y0 + y1) / 2, z0), centre);
    parts.push(text(p.x + dx * 22, p.y + dy * 22 + 5, fmt(v), { size: 14, color: C.muted, anchor: 'middle' }));
  }
  const xl = P(x1 + (x1 - x0) * 0.12, yFront, z0); const yl = P(xFront, y1 + (y1 - y0) * 0.12, z0);
  const [xdx, xdy] = away(P((x0 + x1) / 2, yFront, z0), centre); const [ydx, ydy] = away(P(xFront, (y0 + y1) / 2, z0), centre);
  parts.push(text(xl.x + xdx * 18, xl.y + xdy * 18 + 6, names[0], { size: 18, color: C.text, anchor: 'middle', italic: true, weight: 700 }));
  parts.push(text(yl.x + ydx * 18, yl.y + ydy * 18 + 6, names[1], { size: 18, color: C.text, anchor: 'middle', italic: true, weight: 700 }));
  return parts;
}
