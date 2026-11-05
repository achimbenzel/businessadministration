// Achim-Informatik-Ticket: everyone writes tickets, only the admin ticks them off.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { startServer, readJSON } from './helpers.js';

let srv; let admin; let viewer;
before(async () => {
  srv = await startServer();
  admin = await srv.login('admin');
  viewer = await srv.login('user');
});
after(async () => { await srv?.stop(); });

test('the viewer writes tickets; they hang on the board, newest first', async () => {
  const a = await viewer('/api/tickets', { method: 'POST', json: { title: '  Quiz zählt falsch\n', text: 'Bei Frage 2 …', category: 'fehler', author: 'Lena' } });
  assert.equal(a.status, 201);
  assert.deepEqual([a.data.ticket.title, a.data.ticket.category, a.data.ticket.author, a.data.ticket.role, a.data.ticket.status],
    ['Quiz zählt falsch', 'fehler', 'Lena', 'user', 'open']);
  const b = (await viewer('/api/tickets', { method: 'POST', json: { title: 'Kapitel zu Kostenrechnung', category: 'quatsch' } })).data.ticket;
  assert.equal(b.category, 'sonstiges', 'unknown category → Sonstiges');
  assert.equal((await viewer('/api/tickets', { method: 'POST', json: { title: '   ', text: 'ohne Titel' } })).status, 400);
  const list = (await viewer('/api/tickets')).data.tickets;
  assert.deepEqual(list.map((t) => t.title).slice(0, 2), ['Kapitel zu Kostenrechnung', 'Quiz zählt falsch']);
  // Without a session: nothing.
  assert.equal((await srv.api('/api/tickets')).status, 401);
});

test('only the admin ticks off, reopens and deletes', async () => {
  const t = (await viewer('/api/tickets', { method: 'POST', json: { title: 'Dunkelmodus zu dunkel', category: 'wunsch' } })).data.ticket;
  assert.equal((await viewer(`/api/tickets/${t.id}`, { method: 'PATCH', json: { status: 'done' } })).status, 403);
  assert.equal((await viewer(`/api/tickets/${t.id}`, { method: 'DELETE' })).status, 403);

  const done = (await admin(`/api/tickets/${t.id}`, { method: 'PATCH', json: { status: 'done' } })).data.ticket;
  assert.equal(done.status, 'done');
  assert.ok(done.doneAt > 0);
  const list = (await viewer('/api/tickets')).data.tickets;
  assert.equal(list[list.length - 1].id, t.id, 'done tickets come after the open ones');
  assert.equal((await admin(`/api/tickets/${t.id}`, { method: 'PATCH', json: { status: 'later' } })).status, 400);

  const reopened = (await admin(`/api/tickets/${t.id}`, { method: 'PATCH', json: { status: 'open' } })).data.ticket;
  assert.deepEqual([reopened.status, reopened.doneAt], ['open', null]);

  assert.equal((await admin(`/api/tickets/${t.id}`, { method: 'DELETE' })).status, 200);
  assert.equal((await admin(`/api/tickets/${t.id}`, { method: 'PATCH', json: { status: 'done' } })).status, 404);
  const db = await readJSON(path.join(srv.dataDir, 'db.json'));
  assert.ok(!db.tickets.some((x) => x.id === t.id));
});
