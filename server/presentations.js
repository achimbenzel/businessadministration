/**
 * Presentations with live polls. They ship with the code, built from a
 * PowerPoint by praesentationen/build.py (images and speaker notes):
 *
 *   praesentationen/<id>/presentation.json   { id, version, title, subtitle, source, polls: [{ id, question,
 *                                               hint, options, qr: { slide, box }, results: { slide, box } }] }
 *   praesentationen/<id>/folien.json         { source, total, slides: [{ n, file, thumb, notes }] }   (generated)
 *   praesentationen/<id>/folien/…            folie-01.png …, klein/folie-01.jpg …          (generated)
 *
 * n: the slide's number as in PowerPoint — slides hidden there ("Folie ausblenden")
 * are left out and the others keep their number; total counts the hidden ones too.
 * qr: the slide (number) that shows the QR code for voting; results: the slide with
 * the pie chart. box: where on the slide, in percent [left, top, width, height].
 * Read once at start — a new version arrives with the next deploy (restart).
 */
import fs from 'node:fs';
import path from 'node:path';
import { PRESENTATIONS_DIR } from './config.js';
import { line, num, str } from './schema/base.js';

export const PRES_ID = /^[a-z0-9][a-z0-9-]{1,40}$/;
export const POLL_ID = /^[a-z0-9][a-z0-9-]{1,40}$/;
const FILE = /^(klein\/)?folie-\d{2,3}\.(png|jpg)$/;

let cache = null; // Map id → presentation

const box = (b) => (Array.isArray(b) && b.length === 4 ? b.map((v) => num(v, 0, 100, 0)) : [0, 0, 100, 100]);
const place = (p, slides) => {
  const slide = num(p?.slide, 0, 10000, 0);
  return slides.some((s) => s.n === slide) ? { slide, box: box(p.box) } : null; // not on a hidden slide
};

function readOne(dir, seenPolls) {
  const cfg = JSON.parse(fs.readFileSync(path.join(dir, 'presentation.json'), 'utf8'));
  const built = JSON.parse(fs.readFileSync(path.join(dir, 'folien.json'), 'utf8'));
  if (!PRES_ID.test(cfg.id || '')) throw new Error(`ungültige id "${cfg.id}"`);
  let last = 0;
  const slides = (Array.isArray(built.slides) ? built.slides : [])
    .filter((s) => FILE.test(s?.file || '') && fs.existsSync(path.join(dir, 'folien', s.file)))
    .map((s) => {
      // The number from PowerPoint (ascending); older builds without it count from 1.
      const n = Number.isInteger(s.n) && s.n > last ? s.n : last + 1;
      last = n;
      return { n, file: s.file, thumb: FILE.test(s.thumb || '') ? s.thumb : s.file, notes: str(s.notes, 20000) };
    });
  const polls = [];
  for (const p of Array.isArray(cfg.polls) ? cfg.polls : []) {
    if (!POLL_ID.test(p?.id || '')) { console.warn(`  Präsentation ${cfg.id}: Umfrage ohne gültige id übersprungen`); continue; }
    if (seenPolls.has(p.id)) { console.warn(`  Präsentation ${cfg.id}: Umfrage "${p.id}" gibt es schon – übersprungen`); continue; }
    const options = (Array.isArray(p.options) ? p.options : []).map((o) => line(o, 160)).filter(Boolean).slice(0, 8);
    if (options.length < 2) { console.warn(`  Präsentation ${cfg.id}: Umfrage "${p.id}" braucht mindestens zwei Antworten`); continue; }
    seenPolls.add(p.id);
    polls.push({
      id: p.id, question: line(p.question, 300), hint: line(p.hint, 400), options,
      qr: place(p.qr, slides), results: place(p.results, slides),
    });
  }
  const source = typeof cfg.source === 'string' && /^[\w .()-]+\.pptx$/.test(cfg.source) && fs.existsSync(path.join(dir, cfg.source)) ? cfg.source : '';
  return {
    id: cfg.id, version: num(cfg.version, 1, 1e6, 1), title: line(cfg.title, 200) || cfg.id, subtitle: line(cfg.subtitle, 200),
    dir, source, slides, polls, total: Math.max(last, num(built.total, 0, 10000, 0)),
  };
}

/** All presentations (read once; reload: true reads the folder again). */
export function loadPresentations({ reload = false } = {}) {
  if (cache && !reload) return cache;
  cache = new Map();
  if (!PRESENTATIONS_DIR) return cache;
  const seenPolls = new Set();
  for (const e of fs.readdirSync(PRESENTATIONS_DIR, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (!e.isDirectory()) continue;
    const dir = path.join(PRESENTATIONS_DIR, e.name);
    if (!fs.existsSync(path.join(dir, 'presentation.json'))) continue;
    try {
      const p = readOne(dir, seenPolls);
      if (cache.has(p.id)) throw new Error(`id "${p.id}" doppelt`);
      if (!p.slides.length) throw new Error('keine Folien – erst praesentationen/build.py laufen lassen');
      cache.set(p.id, p);
    } catch (err) {
      console.warn(`  Präsentation in ${e.name} nicht geladen: ${err.message}`);
    }
  }
  return cache;
}

export const getPresentation = (id) => loadPresentations().get(id) || null;
export const listPresentations = () => [...loadPresentations().values()];

/** The poll with this id and its presentation, or null. */
export function findPoll(pollId) {
  for (const presentation of loadPresentations().values()) {
    const poll = presentation.polls.find((p) => p.id === pollId);
    if (poll) return { poll, presentation };
  }
  return null;
}

/** The file of a slide image (folien/…), or null for anything else. */
export function slideFile(presentation, file) {
  if (!FILE.test(file)) return null;
  const known = presentation.slides.some((s) => s.file === file || s.thumb === file);
  return known ? path.join(presentation.dir, 'folien', file) : null;
}
