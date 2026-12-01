// Headings (Überschriften) that group the chapters of a subject. They share the
// subject's order with its chapters: the chapters below a heading, up to the
// next one, belong to it (numbered 1.1, 1.2, … — see src/lib/numbering.js).
import { id, line, num, time } from './base.js';

export function normalizeHeading(h) {
  return {
    id: id(h?.id),
    subjectId: typeof h?.subjectId === 'string' ? h.subjectId.slice(0, 40) : '',
    title: line(h?.title, 160) || 'Überschrift',
    order: num(h?.order, 0, 1e6, 0),
    createdAt: time(h?.createdAt),
    updatedAt: time(h?.updatedAt),
  };
}
