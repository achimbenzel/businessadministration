// Achim-Informatik-Ticket: everyone signed in writes tickets (problems, wishes,
// questions about the platform); they hang on the board until the admin ticks
// them off.
//   GET    /api/tickets       all tickets — open ones first (newest first), then done ones
//   POST   /api/tickets       { title, text, category, author } → new open ticket
//   PATCH  /api/tickets/:id   admin: { status: 'open' | 'done' } — tick off / reopen
//   DELETE /api/tickets/:id   admin
import { createRouter, HttpError } from '../http.js';
import { mutateDB, readDB } from '../db.js';
import { isAdmin, requireAdmin } from '../auth.js';
import { normalizeTicket } from '../schema.js';

const MAX_TICKETS = 2000;

const byBoard = (a, b) => (a.status === b.status
  ? (a.status === 'done' ? b.doneAt - a.doneAt : b.createdAt - a.createdAt)
  : a.status === 'open' ? -1 : 1);

export default function ticketsRouter() {
  const r = createRouter();

  r.get('/api/tickets', async (_req, res) => {
    const db = await readDB();
    res.json({ tickets: db.tickets.sort(byBoard) });
  });

  r.post('/api/tickets', async (req, res) => {
    const ticket = await mutateDB((db) => {
      const now = Date.now();
      const t = normalizeTicket({
        title: req.body?.title, text: req.body?.text, category: req.body?.category, author: req.body?.author,
        role: isAdmin(req) ? 'admin' : 'user', status: 'open', createdAt: now, updatedAt: now,
      });
      if (!t.title) throw new HttpError(400, 'bad_request', 'Bitte einen Titel angeben.');
      if (db.tickets.length >= MAX_TICKETS) throw new HttpError(409, 'too_many', 'Es gibt zu viele Tickets – erledigte bitte erst löschen.');
      db.tickets.push(t);
      return t;
    });
    res.status(201).json({ ticket });
  });

  r.patch('/api/tickets/:id', requireAdmin, async (req, res) => {
    const ticket = await mutateDB((db) => {
      const t = db.tickets.find((x) => x.id === req.params.id);
      if (!t) throw new HttpError(404, 'not_found', 'Ticket nicht gefunden.');
      const status = req.body?.status;
      if (status !== 'open' && status !== 'done') throw new HttpError(400, 'bad_request', 'status muss "open" oder "done" sein.');
      const now = Date.now();
      Object.assign(t, normalizeTicket({ ...t, status, doneAt: status === 'done' ? now : null, updatedAt: now }));
      return t;
    });
    res.json({ ticket });
  });

  r.delete('/api/tickets/:id', requireAdmin, async (req, res) => {
    await mutateDB((db) => {
      const i = db.tickets.findIndex((x) => x.id === req.params.id);
      if (i === -1) throw new HttpError(404, 'not_found', 'Ticket nicht gefunden.');
      db.tickets.splice(i, 1);
    });
    res.json({ ok: true });
  });

  return r;
}
