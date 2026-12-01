// Presentations with live polls: slides for signed-in users, the voting page
// without login (one vote per browser), live results, reset by the admin.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { startServer, tempDir } from './helpers.js';

const servers = [];
after(async () => { for (const s of servers) await s.stop(); });
const start = async (opts) => { const s = await startServer(opts); servers.push(s); return s; };
const PRES = 'mitarbeiterbindung';
const POLL = 'arbeitgeber';

/** Reads a Server-Sent Events stream; next(event, check) waits for a matching event. */
async function events(base, url, cookie) {
  const ctrl = new AbortController();
  const res = await fetch(base + url, { headers: cookie ? { Cookie: cookie } : {}, signal: ctrl.signal });
  const queue = [];
  if (res.ok) {
    (async () => {
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let buf = '';
      try {
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          buf += dec.decode(value, { stream: true });
          for (let i = buf.indexOf('\n\n'); i !== -1; i = buf.indexOf('\n\n')) {
            const chunk = buf.slice(0, i);
            buf = buf.slice(i + 2);
            const ev = /^event: (.+)$/m.exec(chunk);
            const data = /^data: (.+)$/m.exec(chunk);
            if (ev && data) queue.push({ event: ev[1], data: JSON.parse(data[1]) });
          }
        }
      } catch { /* closed */ }
    })();
  }
  const next = async (event, check = () => true) => {
    for (let t = 0; t < 60; t += 1) {
      const i = queue.findIndex((e) => e.event === event && check(e.data));
      if (i !== -1) return queue.splice(i, 1)[0].data;
      await new Promise((r) => setTimeout(r, 50));
    }
    throw new Error(`no "${event}" event`);
  };
  return { status: res.status, type: res.headers.get('content-type'), next, close: () => ctrl.abort() };
}

test('the bundled presentation: slides with notes and the poll on slides 3 (QR) and 4 (results)', async () => {
  const srv = await start();
  const admin = await srv.login('admin');
  const viewer = await srv.login('user');
  const list = (await admin('/api/presentations')).data.presentations;
  assert.deepEqual(list.map((p) => [p.id, p.slideCount, p.hidden, p.polls.map((x) => x.id)]), [[PRES, 32, 4, [POLL]]]);
  assert.equal((await viewer('/api/presentations')).status, 403, 'the list is for the admin');

  const { presentation: p, state } = (await admin(`/api/presentations/${PRES}`)).data;
  assert.equal(state, null);
  assert.equal(p.title, 'Mitarbeiterbindung in KMU');
  // Slides 12–14 and 33 are hidden in the PowerPoint: left out, the others keep their number.
  assert.equal(p.total, 36);
  assert.deepEqual(p.slides.slice(9, 13).map((s) => s.n), [10, 11, 15, 16]);
  assert.deepEqual(p.slides.slice(-5).map((s) => s.n), [31, 32, 34, 35, 36]);
  assert.match(p.slides[11].src, /\/folie-15\.png\?v=3$/);
  assert.match(p.slides[11].notes, /SPRECHTEXT/);
  assert.deepEqual([p.slides[2].poll, p.slides[3].poll?.show], [{ id: POLL, show: 'qr', box: [7.1, 36, 28.4, 48] }, 'results']);
  assert.match(p.slides[2].notes, /QR-Code/);
  assert.match(p.slides[3].notes, /^ERGEBNIS/);
  assert.match(p.slides[1].notes, /Folie 1–4 {4}Begrüßung/, 'slide numbers in the notes follow the new slide 4');
  const poll = p.polls[0];
  assert.equal(poll.options.length, 5);
  assert.deepEqual([poll.qrSlide, poll.resultsSlide, poll.total], [3, 4, 0]);
  assert.equal(poll.voteUrl, `${srv.base}/vote/${POLL}`, 'without ALLOWED_HOSTS / PUBLIC_URL: the address in use');
  assert.equal(p.hasSource, true);

  // The viewer (audience view on another computer) sees the slides, not the notes.
  const asViewer = (await viewer(`/api/presentations/${PRES}`)).data.presentation;
  assert.ok(asViewer.slides.every((s) => s.notes === '') && !asViewer.hasSource);

  // Slide images: signed in only; nothing else from the folder.
  const img = await viewer(p.slides[0].src);
  assert.equal(img.status, 200);
  assert.equal(img.headers.get('content-type'), 'image/png');
  assert.match(img.headers.get('cache-control'), /immutable/);
  assert.equal((await viewer(p.slides[0].thumb)).headers.get('content-type'), 'image/jpeg');
  assert.equal((await srv.api(p.slides[0].src)).status, 401);
  for (const bad of [`/folien/${PRES}/folie-99.png`, `/folien/${PRES}/folie-12.png`, `/folien/${PRES}/folie-33.png`, `/folien/${PRES}/presentation.json`, `/folien/${PRES}/../package.json`, '/folien/gibt-es-nicht/folie-01.png']) {
    assert.notEqual((await viewer(bad)).status, 200, bad);
  }
  assert.equal((await admin('/api/presentations/gibt-es-nicht')).status, 404);

  // The PowerPoint for editing, and the QR code.
  const pptx = await admin(`/api/presentations/${PRES}/pptx`);
  assert.equal(pptx.status, 200);
  assert.match(pptx.headers.get('content-disposition'), /Praesentation_Mitarbeiterbindung\.pptx/);
  assert.equal((await viewer(`/api/presentations/${PRES}/pptx`)).status, 403);
  const qr = await viewer(`/api/polls/${POLL}/qr.svg`);
  assert.equal(qr.headers.get('content-type'), 'image/svg+xml; charset=utf-8');
  assert.match(qr.text, /^<svg /);
  assert.equal((await srv.api(`/api/polls/${POLL}/qr.svg`)).status, 401);
});

test('voting without login: one vote per browser, a new vote replaces it; live results; the admin resets', async () => {
  const dataDir = await tempDir();
  let srv = await start({ dataDir });
  const admin = await srv.login('admin');
  const viewer = await srv.login('user');
  const live = await events(srv.base, `/api/presentations/${PRES}/events`, viewer.cookie);
  assert.equal(live.status, 200);
  assert.match(live.type, /text\/event-stream/);
  assert.deepEqual(await live.next('results'), { pollId: POLL, counts: [0, 0, 0, 0, 0], total: 0 });

  // The voting page's data: public.
  const page = await srv.api(`/api/public/polls/${POLL}`);
  assert.equal(page.status, 200);
  assert.equal(page.data.poll.question, 'Was würde Sie bei Ihrem jetzigen Arbeitgeber halten?');
  assert.deepEqual([page.data.poll.options[1], page.data.voted], ['Team und Arbeitsklima', null]);
  assert.equal((await srv.api('/api/public/polls/gibt-es-nicht')).status, 404);

  // Without the CSRF header, a wrong answer: refused.
  assert.equal((await srv.api(`/api/public/polls/${POLL}/vote`, { method: 'POST', json: { option: 1 }, csrf: false })).status, 403);
  for (const option of [5, -1, '1', null]) {
    assert.equal((await srv.api(`/api/public/polls/${POLL}/vote`, { method: 'POST', json: { option } })).status, 400, String(option));
  }

  const first = await srv.api(`/api/public/polls/${POLL}/vote`, { method: 'POST', json: { option: 1 } });
  assert.equal(first.status, 200);
  const setCookie = first.headers.get('set-cookie');
  assert.match(setCookie, /^ba_vote=[\w-]{21}; Path=\/; HttpOnly; SameSite=Lax; Max-Age=2592000$/);
  const voter = setCookie.split(';')[0];
  assert.deepEqual((await live.next('results', (d) => d.total === 1)).counts, [0, 1, 0, 0, 0]);
  assert.equal((await srv.api(`/api/public/polls/${POLL}`, { cookie: voter })).data.voted, 1);
  // Same browser again: the answer changes, nothing is counted twice; no new cookie.
  const again = await srv.api(`/api/public/polls/${POLL}/vote`, { method: 'POST', json: { option: 3 }, cookie: voter });
  assert.equal(again.headers.get('set-cookie'), null);
  assert.deepEqual((await live.next('results', (d) => d.counts[3] === 1)).counts, [0, 0, 0, 1, 0]);
  // Two more browsers.
  await srv.api(`/api/public/polls/${POLL}/vote`, { method: 'POST', json: { option: 1 } });
  await srv.api(`/api/public/polls/${POLL}/vote`, { method: 'POST', json: { option: 1 }, cookie: 'ba_vote=x' });
  assert.deepEqual(await live.next('results', (d) => d.total === 3), { pollId: POLL, counts: [0, 2, 0, 1, 0], total: 3 });

  // The slide on show: the admin moves it, everyone hears it; an older change from the same window doesn't count.
  assert.equal((await viewer(`/api/presentations/${PRES}/state`, { method: 'POST', json: { index: 3, by: 'win-a', v: 5 } })).status, 403);
  assert.equal((await admin(`/api/presentations/${PRES}/state`, { method: 'POST', json: { index: 32, by: 'win-a', v: 5 } })).status, 400);
  await admin(`/api/presentations/${PRES}/state`, { method: 'POST', json: { index: 3, by: 'win-a', v: 5 } });
  assert.deepEqual(await live.next('state'), { index: 3, black: false, by: 'win-a', v: 5 });
  const stale = await admin(`/api/presentations/${PRES}/state`, { method: 'POST', json: { index: 2, by: 'win-a', v: 4 } });
  assert.equal(stale.data.state.index, 3);
  assert.equal((await viewer(`/api/presentations/${PRES}`)).data.state.index, 3, 'a view opened later starts on the current slide');
  live.close();

  // Votes survive a restart (data/polls.json, not db.json).
  await new Promise((r) => setTimeout(r, 400));
  await srv.stop();
  const file = JSON.parse(await fsp.readFile(path.join(dataDir, 'polls.json'), 'utf8'));
  assert.equal(Object.keys(file[POLL].votes).length, 3);
  assert.ok(!(await fsp.readFile(path.join(dataDir, 'db.json'), 'utf8')).includes(POLL));
  srv = await start({ dataDir });
  const admin2 = await srv.login('admin');
  assert.equal((await admin2(`/api/presentations/${PRES}`)).data.presentation.polls[0].total, 3);

  // Reset: admin only; the voter may vote again afterwards.
  const viewer2 = await srv.login('user');
  assert.equal((await viewer2(`/api/polls/${POLL}/votes`, { method: 'DELETE' })).status, 403);
  const reset = await admin2(`/api/polls/${POLL}/votes`, { method: 'DELETE' });
  assert.deepEqual(reset.data, { pollId: POLL, counts: [0, 0, 0, 0, 0], total: 0 });
  assert.equal((await srv.api(`/api/public/polls/${POLL}`, { cookie: voter })).data.voted, null);
  await srv.api(`/api/public/polls/${POLL}/vote`, { method: 'POST', json: { option: 4 }, cookie: voter });
  assert.equal((await admin2(`/api/presentations/${PRES}`)).data.presentation.polls[0].total, 1);
});

test('the QR code points at PUBLIC_URL, or else at the own domain from ALLOWED_HOSTS', async () => {
  const a = await start({ env: { PUBLIC_URL: 'https://mba.confinium.io/' } });
  assert.equal((await (await a.login('admin'))(`/api/presentations/${PRES}`)).data.presentation.polls[0].voteUrl, 'https://mba.confinium.io/vote/arbeitgeber');
  const b = await start({ env: { ALLOWED_HOSTS: '.example.org,mba.confinium.io' } });
  assert.equal((await (await b.login('admin'))(`/api/presentations/${PRES}`)).data.presentation.polls[0].voteUrl, 'https://mba.confinium.io/vote/arbeitgeber');
});
