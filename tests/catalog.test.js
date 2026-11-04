// Semesters and subjects: the first-run content and the admin's changes.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import fsp from 'node:fs/promises';
import { startServer, readJSON, tempDir } from './helpers.js';

let srv; let admin; let viewer;
before(async () => {
  srv = await startServer();
  admin = await srv.login('admin');
  viewer = await srv.login('user');
});
after(async () => { await srv?.stop(); });

test('first start: semester 1 with its six subjects', async () => {
  const { data } = await viewer('/api/semesters');
  assert.equal(data.semesters.length, 1);
  const [sem] = data.semesters;
  assert.equal(sem.title, '1. Semester');
  assert.deepEqual(sem.subjects.map((s) => s.title), [
    'Personalmanagement & Organisation',
    'Economical Framework for Entrepreneurial Decisions',
    'Grundlagen der BWL',
    'Accounting',
    'Rechtliche Rahmenbedingungen unternehmerischer Entscheidungen',
    'Kosten- & Leistungsrechnung',
  ]);
  for (const s of sem.subjects) {
    assert.equal(s.chapterCount, 0);
    assert.ok(s.short && s.icon && s.color);
  }
  const db = await readJSON(path.join(srv.dataDir, 'db.json'));
  assert.equal(db.schemaVersion, 2);
});

test('an older database: "Grundlagen der BWL (mit Accounting und Planspiel)" becomes BWL + Accounting, once', async () => {
  const old = (title) => ({
    schemaVersion: 1,
    semesters: [{ id: 'semester-1', number: 1, title: '1. Semester', createdAt: 1, updatedAt: 1 }],
    subjects: [
      { id: 'economical-framework', semesterId: 'semester-1', title: 'EFED', order: 0, createdAt: 1, updatedAt: 1 },
      { id: 'grundlagen-bwl', semesterId: 'semester-1', title, order: 1, createdAt: 1, updatedAt: 1 },
      { id: 'kosten-leistungsrechnung', semesterId: 'semester-1', title: 'KLR', order: 2, createdAt: 1, updatedAt: 1 },
    ],
    chapters: [],
  });
  const titles = async (s) => (await (await s.login('user'))('/api/semesters')).data.semesters[0].subjects.map((x) => x.title);
  const dir = await tempDir();
  await fsp.writeFile(path.join(dir, 'db.json'), JSON.stringify(old('Grundlagen der BWL (mit Accounting und Planspiel)')));
  let s = await startServer({ dataDir: dir });
  assert.deepEqual(await titles(s), ['EFED', 'Grundlagen der BWL', 'Accounting', 'KLR']);
  assert.match(s.log(), /Datenbank auf Version 2 gebracht/);
  assert.equal((await readJSON(path.join(dir, 'db.json'))).schemaVersion, 2);
  // Deleted afterwards: stays deleted.
  assert.equal((await (await s.login('admin'))('/api/subjects/accounting', { method: 'DELETE' })).status, 200);
  await s.stop();
  s = await startServer({ dataDir: dir });
  assert.deepEqual(await titles(s), ['EFED', 'Grundlagen der BWL', 'KLR']);
  await s.stop();

  // Renamed in the app before: the name stays, Accounting is added anyway.
  const dir2 = await tempDir();
  await fsp.writeFile(path.join(dir2, 'db.json'), JSON.stringify(old('BWL bei Prof. X')));
  s = await startServer({ dataDir: dir2 });
  assert.deepEqual(await titles(s), ['EFED', 'BWL bei Prof. X', 'Accounting', 'KLR']);
  await s.stop();
});

test('the seed never runs over an existing database', async () => {
  await admin('/api/subjects/personalmanagement-organisation', { method: 'PATCH', json: { description: 'Eigene Beschreibung' } });
  await srv.stop();
  srv = await startServer({ dataDir: srv.dataDir });
  admin = await srv.login('admin');
  viewer = await srv.login('user');
  const { data } = await viewer('/api/subjects/personalmanagement-organisation');
  assert.equal(data.subject.description, 'Eigene Beschreibung');
});

test('admin edits a subject; input is cleaned', async () => {
  const res = await admin('/api/subjects/kosten-leistungsrechnung', {
    method: 'PATCH',
    json: { title: '  KLR\nneu  ', ects: '7.5', icon: 'NOT AN ICON!', color: 'violet', short: 'KLR-LONGER-THAN-TWELVE', id: 'hijack' },
  });
  assert.equal(res.status, 200);
  const s = res.data.subject;
  assert.equal(s.id, 'kosten-leistungsrechnung');
  assert.equal(s.title, 'KLR neu');
  assert.equal(s.ects, 7.5);
  assert.equal(s.icon, 'book');      // unknown → default
  assert.equal(s.color, 'violet');
  assert.equal(s.short.length, 12);
});

test('semesters and subjects: create, reorder, delete only when empty', async () => {
  const sem = (await admin('/api/semesters', { method: 'POST', json: { title: '' } })).data.semester;
  assert.equal(sem.number, 2);
  assert.equal(sem.title, '2. Semester');

  const a = (await admin('/api/subjects', { method: 'POST', json: { semesterId: sem.id, title: 'Controlling', short: 'CTRL' } })).data.subject;
  const b = (await admin('/api/subjects', { method: 'POST', json: { semesterId: sem.id, title: 'Marketing' } })).data.subject;
  assert.deepEqual([a.order, b.order], [0, 1]);
  assert.equal((await admin('/api/subjects', { method: 'POST', json: { semesterId: 'nope', title: 'X' } })).status, 400);

  assert.equal((await admin(`/api/semesters/${sem.id}/order`, { method: 'POST', json: { ids: [b.id, a.id] } })).status, 200);
  const list = (await viewer('/api/semesters')).data.semesters.find((s) => s.id === sem.id);
  assert.deepEqual(list.subjects.map((s) => s.title), ['Marketing', 'Controlling']);

  assert.equal((await admin(`/api/semesters/${sem.id}`, { method: 'DELETE' })).status, 409);
  const ch = (await admin('/api/chapters', { method: 'POST', json: { subjectId: a.id, title: 'K1' } })).data.chapter;
  assert.equal((await admin(`/api/subjects/${a.id}`, { method: 'DELETE' })).status, 409);
  await admin(`/api/chapters/${ch.id}`, { method: 'DELETE' });
  assert.equal((await admin(`/api/subjects/${a.id}`, { method: 'DELETE' })).status, 200);
  assert.equal((await admin(`/api/subjects/${b.id}`, { method: 'DELETE' })).status, 200);
  assert.equal((await admin(`/api/semesters/${sem.id}`, { method: 'DELETE' })).status, 200);
});

test('headings group the chapters: 1 → 1.1, 1.2; sorted together with the chapters', async () => {
  const subj = (await admin('/api/subjects', { method: 'POST', json: { semesterId: 'semester-1', title: 'Statistik' } })).data.subject;
  const mk = async (title) => (await admin('/api/chapters', { method: 'POST', json: { subjectId: subj.id, title } })).data.chapter;
  const c1 = await mk('Mittelwert'); const c2 = await mk('Varianz'); const c3 = await mk('Regression');
  const h1 = (await admin(`/api/subjects/${subj.id}/headings`, { method: 'POST', json: { title: '  Beschreibende Statistik\n' } })).data.heading;
  const h2 = (await admin(`/api/subjects/${subj.id}/headings`, { method: 'POST', json: { title: 'Zusammenhänge' } })).data.heading;
  assert.equal(h1.title, 'Beschreibende Statistik', 'one line, trimmed');
  assert.equal(h2.order, 4, 'a new heading goes to the end');
  assert.equal((await viewer(`/api/subjects/${subj.id}/headings`, { method: 'POST', json: { title: 'X' } })).status, 403);

  // One order for both: heading 1, two chapters, heading 2, one chapter.
  assert.equal((await admin(`/api/subjects/${subj.id}/order`, { method: 'POST', json: { ids: [h1.id, c1.id, c2.id, h2.id, c3.id] } })).status, 200);
  const { data } = await admin(`/api/subjects/${subj.id}`);
  assert.deepEqual(data.headings.map((h) => [h.title, h.order]), [['Beschreibende Statistik', 0], ['Zusammenhänge', 3]]);
  const ch = async (c) => (await admin(`/api/chapters/${c.id}`)).data;
  assert.deepEqual([(await ch(c2)).number, (await ch(c2)).heading.title], ['1.2', 'Beschreibende Statistik']);
  assert.deepEqual([(await ch(c3)).number, (await ch(c3)).heading.title], ['2.1', 'Zusammenhänge']);
  // A new chapter goes below the last heading.
  const c4 = await mk('Korrelation');
  assert.equal((await ch(c4)).number, '2.2');

  assert.equal((await admin(`/api/headings/${h2.id}`, { method: 'PATCH', json: { title: 'Regression & Korrelation' } })).data.heading.title, 'Regression & Korrelation');
  // Deleting a heading keeps its chapters; they join the group above.
  assert.equal((await admin(`/api/headings/${h2.id}`, { method: 'DELETE' })).status, 200);
  assert.equal((await ch(c3)).number, '1.3');
  assert.equal((await admin(`/api/headings/${h2.id}`, { method: 'PATCH', json: { title: 'x' } })).status, 404);

  // Without headings: plain numbers as before.
  await admin(`/api/headings/${h1.id}`, { method: 'DELETE' });
  assert.deepEqual([(await ch(c1)).number, (await ch(c1)).heading], ['1', null]);

  // The subject goes with its headings once its chapters are gone.
  await admin(`/api/subjects/${subj.id}/headings`, { method: 'POST', json: { title: 'Rest' } });
  for (const c of [c1, c2, c3, c4]) await admin(`/api/chapters/${c.id}`, { method: 'DELETE' });
  assert.equal((await admin(`/api/subjects/${subj.id}`, { method: 'DELETE' })).status, 200);
  assert.ok(!(await readJSON(path.join(srv.dataDir, 'db.json'))).headings.some((h) => h.subjectId === subj.id));
});

test('unknown ids → 404 as JSON', async () => {
  const res = await viewer('/api/subjects/does-not-exist');
  assert.equal(res.status, 404);
  assert.equal(res.data.error, 'not_found');
  assert.equal((await viewer('/api/nope')).status, 404);
});
