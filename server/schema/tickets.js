// Tickets of the "Achim-Informatik-Ticket" board: everyone signed in writes them,
// the admin ticks them off.
import { id, line, str, time } from './base.js';

export const TICKET_CATEGORIES = ['fehler', 'wunsch', 'frage', 'sonstiges'];

export function normalizeTicket(t) {
  const done = t?.status === 'done';
  return {
    id: id(t?.id),
    title: line(t?.title, 120),
    text: str(t?.text, 4000).trim(),
    category: TICKET_CATEGORIES.includes(t?.category) ? t.category : 'sonstiges',
    author: line(t?.author, 60),            // optional name; the logins are shared
    role: t?.role === 'admin' ? 'admin' : 'user', // which login wrote it
    status: done ? 'done' : 'open',
    createdAt: time(t?.createdAt),
    updatedAt: time(t?.updatedAt),
    doneAt: done ? time(t?.doneAt) : null,
  };
}
