/**
 * The shape of db.json: one normalizer per collection (server/schema/*.js),
 * the empty database, the first-run content and the schema version.
 *
 * Schema changes are additive only: a new field gets a default in its
 * normalizer, so records written by an older version stay valid without a
 * migration. Changes to the data itself (like splitting a subject in two) run
 * once per database in migrateDB, keyed by schemaVersion.
 */
import { list, time, str, line, isId, num } from './schema/base.js';
import { normalizeSemester } from './schema/semesters.js';
import { normalizeSubject } from './schema/subjects.js';
import { normalizeChapter } from './schema/chapters.js';
import { normalizeHeading } from './schema/headings.js';
import { normalizeTicket } from './schema/tickets.js';

export * from './schema/semesters.js';
export * from './schema/subjects.js';
export * from './schema/chapters.js';
export * from './schema/headings.js';
export * from './schema/tickets.js';

export const SCHEMA_VERSION = 2;

export const emptyDB = () => ({
  schemaVersion: SCHEMA_VERSION, semesters: [], subjects: [], headings: [], chapters: [], trash: [], tickets: [],
  contentImported: [], subjectsImported: [], headingsImported: [],
});

// Content packs (content/…/chapter.json) that were imported once — see server/content.js.
// version: the pack's version; rev: the chapter's revision right after the import —
// if the chapter still has it, nobody has edited it since and an update may replace it.
const normalizeImport = (x) => ({
  id: isId(x?.id) ? x.id : '', at: time(x?.at), version: num(x?.version, 1, 1e6, 1), rev: num(x?.rev, 0, Number.MAX_SAFE_INTEGER, 1),
});

// A deleted chapter, kept until it's restored or purged (see routes/trash.js).
export function normalizeTrashEntry(t) {
  if (!t || typeof t !== 'object' || t.kind !== 'chapter' || !t.item) return null;
  return {
    id: typeof t.id === 'string' && /^[\w-]{6,40}$/.test(t.id) ? t.id : null,
    kind: 'chapter',
    item: normalizeChapter(t.item),
    subjectTitle: line(t.subjectTitle, 160),
    deletedAt: time(t.deletedAt),
  };
}

export function normalizeDB(d) {
  const db = d && typeof d === 'object' ? d : {};
  return {
    ...emptyDB(),
    schemaVersion: SCHEMA_VERSION,
    semesters: list(db.semesters, 50).map(normalizeSemester),
    subjects: list(db.subjects, 500).map(normalizeSubject),
    headings: list(db.headings, 5000).map(normalizeHeading).filter((h) => h.subjectId),
    chapters: list(db.chapters, 10000).map(normalizeChapter),
    trash: list(db.trash, 10000).map(normalizeTrashEntry).filter((t) => t && t.id),
    tickets: list(db.tickets, 2000).map(normalizeTicket).filter((t) => t.title),
    contentImported: list(db.contentImported, 10000).map(normalizeImport).filter((x) => x.id),
    // Subjects that came with a content pack (content/<subject>/subject.json), added once.
    subjectsImported: list(db.subjectsImported, 1000)
      .map((x) => ({ id: isId(x?.id) ? x.id : '', at: time(x?.at), version: num(x?.version, 1, 1e6, 1) })).filter((x) => x.id),
    // Headings that came with a content pack ("heading" in chapter.json), added once.
    headingsImported: list(db.headingsImported, 5000).map((x) => ({ id: isId(x?.id) ? x.id : '', at: time(x?.at) })).filter((x) => x.id),
  };
}

const ACCOUNTING = {
  id: 'accounting', title: 'Accounting', short: 'ACC', icon: 'coins', color: 'pink',
  description: 'Buchführung nach HGB: Bilanz, Konten, Soll und Haben – mit Buchungs-Trainer zum Üben.',
};

/**
 * One-time changes to databases written by an older version (a lower
 * schemaVersion): each step runs once, then the database carries the new
 * version. Returns whether anything ran (the caller saves the database then).
 */
const MIGRATIONS = {
  // 2: "Grundlagen der BWL (mit Accounting und Planspiel)" becomes two subjects,
  //    Grundlagen der BWL and Accounting (right after it). A renamed subject keeps its name.
  2: (db, now) => {
    const bwl = db.subjects.find((s) => s.id === 'grundlagen-bwl');
    if (!bwl) return;
    if (bwl.title === 'Grundlagen der BWL (mit Accounting und Planspiel)') Object.assign(bwl, { title: 'Grundlagen der BWL', updatedAt: now });
    if (db.subjects.some((s) => s.id === ACCOUNTING.id)) return;
    for (const s of db.subjects) if (s.semesterId === bwl.semesterId && s.order > bwl.order) s.order += 1;
    db.subjects.push(normalizeSubject({ ...ACCOUNTING, semesterId: bwl.semesterId, order: bwl.order + 1, createdAt: now, updatedAt: now }));
  },
};

export function migrateDB(db, fromVersion, now = Date.now()) {
  const from = Number.isInteger(fromVersion) && fromVersion > 0 ? fromVersion : 1;
  for (let v = from + 1; v <= SCHEMA_VERSION; v += 1) MIGRATIONS[v]?.(db, now);
  return from < SCHEMA_VERSION;
}

/**
 * First start: semester 1 of the M.Sc. Business Administration (Hochschule
 * Mainz) with its subjects. The content is added later in the app; this only
 * runs when there is no database at all — never over an existing one.
 */
export function seedDB(now = Date.now()) {
  const semesterId = 'semester-1';
  const subjects = [
    { id: 'personalmanagement-organisation', title: 'Personalmanagement & Organisation', short: 'PO', icon: 'users', color: 'violet' },
    { id: 'economical-framework', title: 'Economical Framework for Entrepreneurial Decisions', short: 'EFED', icon: 'globe', color: 'blue' },
    { id: 'grundlagen-bwl', title: 'Grundlagen der BWL', short: 'BWL', icon: 'briefcase', color: 'teal' },
    ACCOUNTING,
    { id: 'rechtliche-rahmenbedingungen', title: 'Rechtliche Rahmenbedingungen unternehmerischer Entscheidungen', short: 'RECHT', icon: 'scale', color: 'amber' },
    { id: 'kosten-leistungsrechnung', title: 'Kosten- & Leistungsrechnung', short: 'KLR', icon: 'calculator', color: 'green' },
  ];
  return normalizeDB({
    semesters: [{ id: semesterId, number: 1, title: '1. Semester', description: str(''), createdAt: now, updatedAt: now }],
    subjects: subjects.map((s, i) => ({ description: '', ...s, semesterId, order: i, createdAt: now, updatedAt: now })),
    chapters: [],
    trash: [],
  });
}
