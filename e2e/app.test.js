// Browser tests against the production build (run `npm run build` first):
// login gate, viewer on the phone, admin editing on the desktop. Every page
// must load without script errors, console errors (e.g. CSP) or sideways scrolling.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { startServer, ROOT, PASSWORDS } from '../tests/helpers.js';

const PHONE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 };
const DESKTOP = { viewport: { width: 1366, height: 860 } };

let srv; let browser; let admin;
const problems = [];

before(async () => {
  if (!fs.existsSync(path.join(ROOT, 'dist/index.html'))) throw new Error('No build found — run `npm run build` first.');
  srv = await startServer({ env: { NODE_ENV: 'production' } });
  admin = await srv.login('admin');
  // PW_CHANNEL=chrome: an installed Chrome; PW_EXECUTABLE_PATH: a browser build other than Playwright's own.
  browser = await chromium.launch({
    ...(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {}),
    ...(process.env.PW_EXECUTABLE_PATH ? { executablePath: process.env.PW_EXECUTABLE_PATH } : {}),
  });
});
after(async () => {
  await browser?.close();
  await srv?.stop();
});

// allow401: a wrong password is answered with 401, which the browser logs as a
// failed request — expected in the login test, a problem anywhere else.
// cookieNotice: show the cookie notice (otherwise it counts as confirmed, so it
// doesn't sit on top of buttons at the bottom of the phone screen).
async function open(device, { allow401 = false, cookieNotice = false } = {}) {
  const ctx = await browser.newContext(device);
  if (!cookieNotice) await ctx.addInitScript(() => { try { localStorage.setItem('ba:cookieNotice', '1'); } catch { /* none */ } });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    if (allow401 && /status of 401/.test(m.text())) return;
    problems.push(`console: ${m.text().slice(0, 200)}`);
  });
  return { ctx, page };
}

async function login(page, username, password) {
  await page.goto(`${srv.base}/`);
  await page.fill('input[name=username]', username);
  await page.fill('input[name=password]', password);
  await page.click('button[type=submit]');
  await page.waitForSelector('.sidebar');
}

const sideways = (page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

/** Poll the API (node side) until `check` passes. */
async function until(fn, check, ms = 5000) {
  const end = Date.now() + ms;
  let last;
  while (Date.now() < end) {
    last = await fn();
    if (check(last)) return last;
    await new Promise((r) => setTimeout(r, 150));
  }
  assert.fail(`condition not met; last value: ${JSON.stringify(last).slice(0, 300)}`);
}

test('nothing but the login without a session', async () => {
  const { ctx, page } = await open(PHONE, { allow401: true });
  await page.goto(`${srv.base}/fach/kosten-leistungsrechnung`);
  await page.waitForSelector('.login-card');
  assert.equal(await page.locator('.sidebar').count(), 0);
  await page.fill('input[name=username]', 'User');
  await page.fill('input[name=password]', 'falsch');
  await page.click('button[type=submit]');
  await page.waitForSelector('.login-error');
  assert.match(await page.textContent('.login-error'), /falsch/);
  // The right password lands on the page that was asked for.
  await page.fill('input[name=password]', PASSWORDS.user);
  await page.click('button[type=submit]');
  await page.waitForSelector('.subject-head');
  assert.match(await page.textContent('h1'), /Kosten- & Leistungsrechnung/);
  await ctx.close();
});

test('Impressum, Datenschutz and the cookie notice without a session', async () => {
  const { ctx, page } = await open(PHONE, { cookieNotice: true });
  await page.goto(`${srv.base}/`);
  await page.waitForSelector('.login-card');
  await page.waitForSelector('.cookie');
  // The links below the login stay reachable while the notice is open.
  await page.click('.login-legal a:has-text("Impressum")');
  await page.waitForSelector('.legal h2:has-text("Angaben gemäß § 5 TMG")');
  assert.equal(new URL(page.url()).pathname, '/impressum');
  await page.click('.legal-foot a:has-text("Datenschutzerklärung")');
  await page.waitForSelector('.legal h1:has-text("Datenschutzerklärung")');
  assert.ok(await page.locator('.legal h3:has-text("Anmeldung und Session-Cookie")').count());
  assert.ok(await sideways(page) <= 1);
  await page.click('.cookie-ok');
  await page.reload();
  await page.waitForSelector('.legal h1');
  assert.equal(await page.locator('.cookie').count(), 0, 'the notice stays confirmed');
  await page.click('.legal-back');
  await page.waitForSelector('.login-card');
  // Signed in: the same pages from the sidebar.
  await page.fill('input[name=username]', 'User');
  await page.fill('input[name=password]', PASSWORDS.user);
  await page.click('button[type=submit]');
  await page.click('button[aria-label="Menü öffnen"]');
  await page.click('.side-legal a:has-text("Impressum")');
  await page.waitForSelector('.main .legal h1:has-text("Impressum")');
  await ctx.close();
});

test('viewer on the phone: semester, subjects, no editing', async () => {
  const { ctx, page } = await open(PHONE);
  await login(page, 'User', PASSWORDS.user);
  await page.waitForSelector('.subj-card');
  assert.equal(await page.locator('.subj-card').count(), 6);
  assert.ok(await sideways(page) <= 1, 'start page scrolls sideways');

  // Drawer navigation.
  await page.click('button[aria-label="Menü öffnen"]');
  await page.click('.sidebar >> text=Grundlagen der BWL');
  await page.waitForSelector('.subject-head');
  assert.equal(await page.locator('button:has-text("Kapitel")').count(), 0, 'viewer sees no "new chapter" button');
  assert.ok(await sideways(page) <= 1, 'subject page scrolls sideways');

  await page.goto(`${srv.base}/papierkorb`);
  await page.waitForSelector('text=Nur für Admins');
  await page.goto(`${srv.base}/semester/semester-1`);
  await page.waitForSelector('.subj-card');
  assert.equal(await page.locator('button:has-text("Fach")').count(), 0);
  await ctx.close();
});

test('admin on the desktop: create a chapter, add blocks, publish', async () => {
  const { ctx, page } = await open(DESKTOP);
  await login(page, 'Admin', PASSWORDS.admin);
  await page.click('.sidebar >> text=Kosten- & Leistungsrechnung');
  await page.waitForSelector('.subject-head');
  await page.click('button:has-text("Kapitel")');
  await page.fill('#chapter-form input', 'Teilkostenrechnung');
  await page.click('.modal-foot button:has-text("Anlegen")');
  await page.waitForSelector('.editor');
  const id = new URL(page.url()).pathname.split('/').pop();

  await page.fill('.ed-type-text textarea', 'Die **Deckungsbeitragsrechnung** trennt fixe und variable Kosten.');
  await page.click('button:has-text("Baustein hinzufügen")');
  await page.fill('.picker-search input', 'defin');
  await page.keyboard.press('Enter');
  await page.fill('.ed-term', 'Deckungsbeitrag');
  await page.fill('.ed-type-definition textarea', 'Erlös minus variable Kosten.');

  // "/" in an empty text block opens the menu and replaces the block.
  await page.click('button:has-text("Baustein hinzufügen")');
  await page.click('.picker-item:has-text("Text")');
  await page.locator('.ed-type-text textarea').last().fill('/');
  await page.waitForSelector('.picker-grid');
  await page.click('.picker-item:has-text("Karteikarte")');
  await page.locator('.ed-type-flashcard textarea').first().fill('Was ist der DB?');
  await page.locator('.ed-type-flashcard textarea').last().fill('Erlös − variable Kosten');

  // The section filter shows one section; a block added there belongs to it.
  const blockCount = (n) => page.waitForFunction((k) => document.querySelectorAll('.ed-block').length === k, n);
  await page.click('.ch-tab:has-text("Begriffe")');
  await blockCount(1);
  await page.click('button:has-text("Baustein in „Begriffe“ hinzufügen")');
  await page.click('.picker-item:has-text("Hinweis")');
  await page.locator('.ed-type-callout textarea').fill('Der DB deckt zuerst die Fixkosten.');
  await page.click('.ch-tab:has-text("Alle")');
  await blockCount(4);

  await page.waitForSelector('.save-state.ok');
  await page.click('.status-btn');
  const saved = await until(() => admin(`/api/chapters/${id}`), (r) => r.data?.chapter?.status === 'published' && r.data.chapter.blocks.length === 4);
  assert.deepEqual(saved.data.chapter.blocks.map((b) => b.type), ['text', 'definition', 'callout', 'flashcard']);
  assert.equal(saved.data.chapter.blocks[1].term, 'Deckungsbeitrag');
  assert.equal(saved.data.chapter.blocks[2].tab, 'terms');
  assert.equal(saved.data.chapter.blocks[3].back, 'Erlös − variable Kosten');

  // Read mode: split into sections, with the contents column next to the text.
  await page.click('button[role=tab]:has-text("Ansehen")');
  await page.waitForSelector('.ch-panel'); // the read view (the editor has a tab bar too)
  assert.deepEqual(await page.locator('.ch-tab > span:first-of-type').allTextContents(), ['Begriffe', 'Theorie', 'Übungen'], 'no overview tab');
  assert.equal(await page.locator('.ch-ov-card').count(), 0);
  await page.click('.ch-toc-head:has-text("Theorie")');
  await page.waitForSelector('.blocks strong:has-text("Deckungsbeitragsrechnung")');
  assert.match(page.url(), /tab=theory/);
  await page.click('.ch-toc-head:has-text("Begriffe")');
  await page.click('.ch-toc-item:has-text("Deckungsbeitrag")');
  await page.waitForSelector('.blk.flash .blk-def-term:has-text("Deckungsbeitrag")');
  assert.ok(await sideways(page) <= 1);
  await ctx.close();
});

test('viewer on the phone: read, quiz, flashcards, search', async () => {
  const c = (await admin('/api/chapters', { method: 'POST', json: { subjectId: 'grundlagen-bwl', title: 'Ökonomisches Prinzip' } })).data.chapter;
  await admin(`/api/chapters/${c.id}`, {
    method: 'PATCH',
    json: {
      status: 'published',
      blocks: [
        { type: 'callout', variant: 'important', text: 'Maximal- und Minimalprinzip unterscheiden.' },
        { type: 'quiz', question: 'Gegebener Input, maximaler Output?', options: [{ text: 'Maximalprinzip', correct: true }, { text: 'Minimalprinzip', correct: false }] },
        { type: 'flashcard', front: 'Minimalprinzip?', back: 'Gegebener Output mit minimalem Input.' },
        { type: 'table', rows: [['Prinzip', 'Vorgabe', 'Ziel'], ['Maximal', 'Input', 'Output max.'], ['Minimal', 'Output', 'Input min.']] },
      ],
    },
  });
  const { ctx, page } = await open(PHONE);
  await login(page, 'User', PASSWORDS.user);
  await page.goto(`${srv.base}/kapitel/${c.id}`);
  await page.waitForSelector('.ch-tabs');
  assert.equal(await page.locator('.admin-bar').count(), 0, 'no admin bar for viewers');
  // No overview: the chapter opens on its first section, "Theorie", where the table lives.
  assert.deepEqual(await page.locator('.ch-tab > span:first-of-type').allTextContents(), ['Theorie', 'Übungen']);
  await page.waitForSelector('.blk-table');
  assert.ok(await sideways(page) <= 1, 'chapter page scrolls sideways (table must scroll inside its box)');
  // The contents sheet jumps to the quiz in "Übungen".
  await page.click('.ch-toc-btn');
  await page.click('.ch-toc-modal .ch-toc-item:has-text("Quiz")');
  await page.waitForSelector('.blk-quiz');
  assert.match(page.url(), /tab=practice/);
  await page.click('.blk-quiz-opt:has-text("Maximalprinzip")');
  await page.click('button:has-text("Antwort prüfen")');
  await page.waitForSelector('.blk-quiz-result.right');
  await page.click('.blk-card');
  await page.waitForSelector('.blk-card.flipped');
  await page.click('button:has-text("Als gelernt markieren")');
  await page.waitForSelector('.learned-btn.on');

  await page.goto(`${srv.base}/fach/grundlagen-bwl/karteikarten`);
  await page.waitForSelector('.study-card');
  await page.click('.study-card');
  await page.click('.study-btn.ok');
  await page.waitForSelector('.study-done');

  await page.click('button[aria-label="Suchen"]');
  await page.fill('.search-input', 'minimalprinzip');
  await page.waitForSelector('.search-hit');
  await page.keyboard.press('Enter');
  await page.waitForURL(/\/kapitel\//);
  await page.waitForSelector('.blk.flash'); // the hit's tab is opened and the block highlighted
  await ctx.close();
});

test('interactive demos: scenarios and sliders move the curves, areas and numbers', async () => {
  const c = (await admin('/api/chapters', { method: 'POST', json: { subjectId: 'economical-framework', title: 'Demos' } })).data.chapter;
  await admin(`/api/chapters/${c.id}`, {
    method: 'PATCH',
    json: { status: 'published', blocks: [
      { type: 'supplyDemand', a: 100, b: 2, c: -20, d: 4 },
      { type: 'consumerChoice', m: 100, p1: 2, p2: 5, alpha: 0.5 },
    ] },
  });
  const { ctx, page } = await open(PHONE);
  await page.emulateMedia({ reducedMotion: 'reduce' }); // no animation between scenarios
  await login(page, 'User', PASSWORDS.user);
  await page.goto(`${srv.base}/kapitel/${c.id}`);
  await page.waitForSelector('.mk-chart svg');
  const [market, choice] = [page.locator('.demo').nth(0), page.locator('.demo').nth(1)];
  const result = (label) => market.locator('.mk-table tr', { hasText: label }).first().locator('td.now').textContent();
  const letters = () => market.locator('.mk-letter').allTextContents();
  assert.equal(await result('Marktpreis'), '20');
  assert.equal(await result('Konsumentenrente'), '900');
  assert.deepEqual(await letters(), ['A', 'B']);

  await market.locator('.mk-chip', { hasText: 'Höchstpreis' }).click();
  assert.equal(await result('Knappheit'), '30');
  assert.equal(await result('Gehandelte Menge'), '40');
  assert.equal(await result('Wohlfahrtsverlust'), '150');
  assert.ok((await letters()).includes('C'), 'the deadweight loss areas are lettered');

  await market.locator('.mk-chip', { hasText: 'Importzoll' }).click();
  assert.equal(await result('Importe'), '24');
  assert.equal(await result('Zolleinnahmen'), '96');

  await market.locator('button', { hasText: 'Zurücksetzen' }).click();
  assert.equal(await result('Marktpreis'), '20');
  await market.locator('input[type=range]').nth(0).fill('20'); // demand +20
  assert.equal(await result('Marktpreis'), '23,33');
  assert.equal(await market.locator('.mk-curve.ghost').count(), 2, 'starting curves stay visible, dashed');

  const readout = (label) => choice.locator('.demo-readout', { hasText: label }).first().locator('strong').textContent();
  assert.equal(await readout('x₁*'), '25');
  await choice.locator('input[type=range]').nth(1).fill('4'); // p₁
  assert.equal(await readout('x₁*'), '12,5');
  assert.equal(await readout('x₂*'), '10');
  await choice.locator('input[type=range]').nth(1).fill('2');
  await choice.locator('input[type=checkbox]').check(); // own bundle A: MRS vs. MRT
  await choice.locator('input[type=range]').nth(4).fill('10');
  assert.equal(await readout('GRS (MRS) in A'), '1,6');
  assert.match(await choice.locator('.demo-verdict').textContent(), /mehr Gut 1/);
  assert.ok(await sideways(page) <= 1, 'demo page scrolls sideways');
  await ctx.close();
});

test('bookkeeping trainer: book a transaction, name the change, the balance sheet and T-accounts follow', async () => {
  const c = (await admin('/api/chapters', { method: 'POST', json: { subjectId: 'accounting', title: 'Buchen üben' } })).data.chapter;
  await admin(`/api/chapters/${c.id}`, {
    method: 'PATCH',
    json: { status: 'published', blocks: [
      { type: 'definition', term: 'Soll', text: 'Die linke Seite eines Kontos.' },
      { type: 'ledger', title: 'Trainer', focus: 'konten' }, { type: 'ledger', focus: 'bilanz' },
    ] },
  });
  const { ctx, page } = await open(PHONE);
  await login(page, 'User', PASSWORDS.user);
  await page.goto(`${srv.base}/kapitel/${c.id}`);
  // Something interactive: "Interaktiv" is the first tab, and the chapter opens there.
  await page.waitForSelector('.ch-tabs');
  assert.deepEqual(await page.locator('.ch-tab > span:first-of-type').allTextContents(), ['Interaktiv', 'Begriffe']);
  const [trainer, balance] = [page.locator('.lg').nth(0), page.locator('.lg').nth(1)];
  await trainer.waitFor();
  // Amounts come with a no-break space before the € sign.
  const plainText = async (loc) => (await loc.textContent()).replace(/\s/g, ' ');
  const value = (lg, id) => lg.locator(`.lg-row[data-account="${id}"] .lg-val`).evaluate((el) => el.firstChild.textContent.replace(/\s/g, ' '));
  // Task 1: Waren auf Ziel. Swapped first → hint, then right.
  await trainer.locator('select[name=soll]').selectOption('verb');
  await trainer.locator('select[name=haben]').selectOption('waren');
  await trainer.getByRole('button', { name: 'Buchen', exact: true }).click();
  await trainer.locator('.lg-msg.bad:has-text("vertauscht")').waitFor();
  await trainer.locator('select[name=soll]').selectOption('waren');
  await trainer.locator('select[name=haben]').selectOption('verb');
  await trainer.getByRole('button', { name: 'Buchen', exact: true }).click();
  await trainer.locator('.lg-msg.ok:has-text("Waren 2.000 € an Kurzfristige Verbindlichkeiten 2.000 €")').waitFor();
  assert.equal(await value(trainer, 'waren'), '17.000 €');
  assert.equal(await trainer.locator('.lg-row.up').count(), 2);
  await trainer.locator('.lg-type:has-text("Bilanzverlängerung")').click();
  await trainer.locator('.lg-msg.ok:has-text("Richtig –")').waitFor();
  assert.match(await plainText(trainer.locator('.lg-total')), /56\.000 € → 58\.000 €/);
  assert.equal(await trainer.locator('.lg-t').count(), 2, 'T-accounts of the booked accounts');
  assert.match(await plainText(trainer.locator('.lg-t[data-account="waren"]')), /AB15\.000 €.*SB17\.000 €/);
  assert.match(await trainer.locator('.lg-score').textContent(), /1 von 2/, 'the booking needed two tries');
  // Free booking: too much cash out is refused; a valid one is booked and named.
  await trainer.locator('button[role=tab]:has-text("Frei buchen")').click();
  await trainer.locator('select[name=soll]').selectOption('verb');
  await trainer.locator('select[name=haben]').selectOption('kasse');
  await trainer.locator('input[name=betrag]').fill('5000');
  await trainer.getByRole('button', { name: 'Buchen', exact: true }).click();
  await trainer.locator('.lg-msg.bad:has-text("negativen Bestand")').waitFor();
  await trainer.locator('input[name=betrag]').fill('500');
  await trainer.getByRole('button', { name: 'Buchen', exact: true }).click();
  await trainer.locator('.lg-msg.ok:has-text("Bilanzverkürzung")').waitFor();
  assert.equal(await trainer.locator('.lg-journal li').count(), 2);
  await trainer.locator('button:has-text("Rückgängig")').click();
  assert.equal(await trainer.locator('.lg-journal li').count(), 1);
  // Balance-sheet focus: no Soll/Haben, the change shows after naming it.
  assert.equal(await balance.locator('select').count(), 0);
  await balance.locator('.lg-type:has-text("Aktivtausch")').click();
  await balance.locator('.lg-msg.bad:has-text("Bilanzverlängerung")').waitFor();
  assert.equal(await balance.locator('.lg-type.right').textContent(), 'Bilanzverlängerung (Aktiv-Passiv-Mehrung)');
  assert.equal(await value(balance, 'verb'), '10.000 €');
  assert.ok(await sideways(page) <= 1);
  await ctx.close();
});

test('Kennzahlen-Rechner: 100 Mio € EBITDA, the sliders move the profit and the free cash flow', async () => {
  const c = (await admin('/api/chapters', { method: 'POST', json: { subjectId: 'grundlagen-bwl', title: 'EBITDA' } })).data.chapter;
  await admin(`/api/chapters/${c.id}`, {
    method: 'PATCH',
    json: { status: 'published', blocks: [{ type: 'kpiFlow', title: 'Rechner', ebitda: 100, abschreibungen: 20, zinsen: 10, steuersatz: 30, ncAufwand: 20, ncErtrag: 0, investitionen: 30, desinvestitionen: 0, wc: 5 }] },
  });
  for (const viewport of [PHONE, { viewport: { width: 1280, height: 900 } }]) {
    const { ctx, page } = await open(viewport);
    await login(page, 'User', PASSWORDS.user);
    await page.goto(`${srv.base}/kapitel/${c.id}`);
    const kf = page.locator('.kf');
    await kf.waitFor();
    const node = async (name) => (await kf.locator('.kf-node').filter({ hasText: name }).locator('.kf-node-value').textContent()).replace(/\s/g, ' ');
    assert.equal(await node('Jahresüberschuss (EAT)'), '49 Mio €');
    assert.equal(await node('NOPAT'), '59 Mio €');
    assert.equal(await node('Free Cashflow (FCF)'), '44 Mio €');
    assert.match((await kf.locator('.kf-tax').textContent()).replace(/\s/g, ' '), /70 × 30 % = 21 Mio €/);
    // Where the 100 Mio go: the cash flow bar ends with the free cash flow.
    assert.match((await kf.locator('.kf-bar-block').nth(1).locator('li.rest').textContent()).replace(/\s/g, ' '), /Free Cashflow \(FCF\)44 Mio €44 %/);
    assert.ok(await sideways(page) <= 1, 'calculator scrolls sideways');
    // No investments: the free cash flow rises, the annual result stays.
    await kf.locator('.demo-slider:has-text("Investitionen") input[type=range]').first().fill('0');
    assert.equal(await node('Free Cashflow (FCF)'), '74 Mio €');
    assert.equal(await node('Jahresüberschuss (EAT)'), '49 Mio €');
    // More depreciation (still the non-cash expense): less profit, more cash.
    await kf.locator('.demo-slider:has-text("Abschreibungen") input[type=range]').fill('40');
    assert.equal(await node('Jahresüberschuss (EAT)'), '35 Mio €');
    assert.equal(await node('Free Cashflow (FCF)'), '80 Mio €');
    await kf.locator('button:has-text("Beispiel zurücksetzen")').click();
    assert.equal(await node('Free Cashflow (FCF)'), '44 Mio €');
    await ctx.close();
  }
});

test('Achim-Informatik-Ticket: the viewer writes a ticket on the phone, the admin ticks it off', async () => {
  const viewer = await open(PHONE);
  await login(viewer.page, 'User', PASSWORDS.user);
  const p = viewer.page;
  // Through the menu to the board.
  await p.click('button[aria-label="Menü öffnen"]');
  await p.click('.sidebar a:has-text("Achim-Informatik-Ticket")');
  await p.waitForURL(/\/tickets$/);
  await p.click('button:has-text("Ticket schreiben")');
  await p.click('.ticket-cat-pick:has-text("Wunsch")');
  await p.fill('input[name=title]', 'Karteikarten für Accounting');
  await p.fill('textarea[name=text]', 'Bitte mehr Karten\nzum Thema Bilanz.');
  await p.fill('input[name=author]', 'Lena');
  await p.click('button:has-text("Ticket aufhängen")');
  const card = p.locator('.ticket', { hasText: 'Karteikarten für Accounting' });
  await card.waitFor();
  assert.match(await card.textContent(), /Wunsch.*Bitte mehr Karten.*Lena/s);
  assert.equal(await card.locator('button:has-text("Abhaken")').count(), 0, 'viewers cannot tick off');
  assert.ok(await sideways(p) <= 1);
  // It hangs on the start page too.
  await p.goto(`${srv.base}/`);
  await p.locator('.tickets-strip .ticket', { hasText: 'Karteikarten für Accounting' }).waitFor();
  await viewer.ctx.close();

  const adm = await open(DESKTOP);
  await login(adm.page, 'Admin', PASSWORDS.admin);
  const a = adm.page;
  await a.goto(`${srv.base}/tickets`);
  const open1 = Number(await a.locator('.sidebar a:has-text("Achim-Informatik-Ticket") .side-count').textContent());
  assert.ok(open1 >= 1, 'the sidebar counts the open tickets');
  const mine = a.locator('.ticket', { hasText: 'Karteikarten für Accounting' });
  await mine.locator('button:has-text("Abhaken")').click();
  await mine.waitFor({ state: 'detached' });
  await a.click('button[role=tab]:has-text("Erledigt")');
  const doneCard = a.locator('.ticket.done', { hasText: 'Karteikarten für Accounting' });
  await doneCard.waitFor();
  assert.match(await doneCard.textContent(), /erledigt/);
  const left = await a.locator('.sidebar .side-count').count() ? Number(await a.locator('.sidebar .side-count').textContent()) : 0;
  assert.equal(left, open1 - 1);
  // Delete it for good.
  await doneCard.locator('button[aria-label="Ticket löschen"]').click();
  await a.click('.modal button:has-text("Löschen")');
  await doneCard.waitFor({ state: 'detached' });
  await adm.ctx.close();
});

test('slides: page through, keys, present; formulas are typeset', async () => {
  const c = (await admin('/api/chapters', { method: 'POST', json: { subjectId: 'grundlagen-bwl', title: 'Potenzen' } })).data.chapter;
  await admin(`/api/chapters/${c.id}`, {
    method: 'PATCH',
    json: { status: 'published', blocks: [
      { type: 'text', tab: 'overview', text: 'Potenzgesetze im Überblick.' },
      { type: 'slides', title: 'Potenzgesetze', slides: [
        { title: 'Regel 1', formula: 'a^{x+y} = a^x \\cdot a^y', text: 'Exponenten **addieren**: $2^3 \\cdot 2^4 = 2^7$' },
        { title: 'Summenzeichen', formula: '\\sum_{i=1}^{n} i = \\frac{n(n+1)}{2}' },
        { title: 'Regel 6', formula: 'a^{−x} = \\frac{1}{a^x}', example: '$2^{−3} = \\frac{1}{8}$' },
      ] },
      { type: 'formula', text: '\\prod_{i=1}^{n} c = c^n' },
    ] },
  });
  const { ctx, page } = await open(PHONE);
  await login(page, 'User', PASSWORDS.user);
  await page.goto(`${srv.base}/kapitel/${c.id}?tab=slides`);
  const deck = page.locator('.blk-slides');
  await deck.waitFor();
  const count = () => deck.locator('.sl-count').textContent();
  assert.equal(await count(), '1 / 3');
  assert.equal(await deck.locator('.sl-formula .m-sup').count(), 3, 'exponents are raised');
  assert.equal(await deck.locator('.sl-text .math .m-sup').count(), 3, '$…$ in the text is a formula too');
  await deck.locator('.sl-arrow').last().click();
  assert.equal(await count(), '2 / 3');
  assert.equal(await deck.locator('.sl-formula .m-op .m-sym').textContent(), 'Σ');
  assert.equal(await deck.locator('.sl-formula .m-frac').count(), 1);
  await page.keyboard.press('ArrowRight');
  assert.equal(await count(), '3 / 3');
  await deck.locator('.sl-dots button').first().click();
  assert.equal(await count(), '1 / 3');
  await deck.locator('.sl-present').click();
  await page.waitForSelector('.blk-slides.is-present');
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !document.querySelector('.blk-slides.is-present'));
  assert.ok(await sideways(page) <= 1);
  await page.click('.ch-tab:has-text("Formeln")');
  await page.waitForSelector('.blk-formula .m-op');
  await ctx.close();
});

test('presentation: presenter and audience window in step, voting on the phone without login, live pie chart, reset', async () => {
  const pres = '/praesentationen/mitarbeiterbindung';
  // Admin on the laptop: through the menu to the presentation, then present from slide 3.
  const { ctx, page } = await open(DESKTOP);
  await login(page, 'Admin', PASSWORDS.admin);
  await page.click('.sidebar >> text=Präsentationen');
  await page.click('.pr-card');
  await page.waitForSelector('.pr-poll');
  assert.equal(await page.locator('.pr-thumb').count(), 32, 'slides 12–14 and 33 are hidden');
  assert.match(await page.locator('.pr-head p').textContent(), /32 Folien · 4 ausgeblendet/);
  assert.deepEqual(await page.locator('.pr-thumb-n').evaluateAll((els) => els.slice(10, 12).map((e) => e.textContent)), ['11', '15']);
  await page.locator('.pr-thumb').nth(2).click();
  await page.waitForURL(/referent\?folie=3$/);
  const votes = () => page.locator('.pr-votes').getAttribute('data-total');
  await page.locator('.pr-current .pr-qr-tile img').waitFor();
  assert.ok(await page.locator('.pr-current .pr-qr-tile img').evaluate((img) => img.complete && img.naturalWidth > 0), 'the QR code is shown');
  assert.equal(await votes(), '0');
  assert.match(await page.locator('.pr-notes-text').textContent(), /QR-Code/);

  // The audience window (same browser) follows.
  const audience = await ctx.newPage();
  await audience.goto(`${srv.base}${pres}/publikum`);
  await audience.locator('.pr-audience .pr-slide[data-slide="3"] .pr-qr').waitFor();

  // Phone without login: scan → vote.
  const phone = await open(PHONE, { allow401: true });
  const qrUrl = new URL(await page.locator('.pr-qr-url').first().textContent(), 'http://x').pathname;
  assert.equal(qrUrl.replace(/^.*\/vote\//, '/vote/'), '/vote/arbeitgeber');
  await phone.page.goto(`${srv.base}/vote/arbeitgeber`);
  await phone.page.locator('.vote-option:has-text("Team und Arbeitsklima")').click();
  await phone.page.click('.vote-send');
  await phone.page.locator('.vote-done:has-text("B – Team und Arbeitsklima")').waitFor();
  assert.equal(await phone.page.locator('.cookie').count(), 0, 'no cookie banner over the answers');
  assert.ok(await sideways(phone.page) <= 1, 'voting page scrolls sideways');
  await phone.page.reload();
  await phone.page.locator('.vote-done').waitFor(); // one vote per browser: remembered
  await page.locator('.pr-votes[data-total="1"]').waitFor();
  await audience.locator('.pr-qr-count[data-total="1"]').waitFor();

  // Next slide: the results, live on both screens.
  await page.keyboard.press('ArrowRight');
  await audience.locator('.pr-audience .pr-slide[data-slide="4"] .pr-results').waitFor();
  const legend = (p, letter) => p.locator(`.pr-legend li:has(.pr-legend-letter:text-is("${letter}")) .pr-legend-count`);
  assert.equal(await legend(audience, 'B').textContent(), '1');
  const other = await open(PHONE, { allow401: true });
  await other.page.goto(`${srv.base}/vote/arbeitgeber`);
  await other.page.locator('.vote-option:has-text("Flexibilität")').click();
  await other.page.click('.vote-send');
  await other.page.locator('.vote-done').waitFor();
  await audience.locator('.pr-results-total:has-text("2 Stimmen")').waitFor();
  assert.equal(await legend(audience, 'D').textContent(), '1');
  assert.equal(await legend(page, 'D').textContent(), '1');
  assert.match(await audience.locator('.pr-pie').getAttribute('aria-label'), /B: 1, C: 0, D: 1/);

  // Keys in the audience window (the clicker often talks to it), black screen.
  await audience.keyboard.press('ArrowLeft');
  await page.locator('.pr-bar-pos b[data-index="2"]').waitFor();
  assert.match(await page.locator('.pr-bar-pos').textContent(), /Folie 3 von 36/);
  await page.keyboard.press('b');
  await audience.locator('.pr-black').waitFor();
  await page.keyboard.press('b');
  await audience.locator('.pr-black').waitFor({ state: 'detached' });

  // Reset after the test run: everything back to 0, the phone may vote again.
  await page.locator('.pr-side-poll button:has-text("Löschen")').click();
  await page.locator('.modal button:has-text("Löschen")').click();
  await page.locator('.pr-votes[data-total="0"]').waitFor();
  await audience.locator('.pr-qr-count[data-total="0"]').waitFor();
  await phone.page.reload();
  await phone.page.locator('.vote-send').waitFor();
  assert.ok(await sideways(page) <= 1 && await sideways(audience) <= 1);
  await phone.ctx.close();
  await other.ctx.close();
  await ctx.close();

  // The viewer: no menu entry, no presenter view – the audience view on another computer is allowed.
  const viewer = await open(PHONE);
  await login(viewer.page, 'User', PASSWORDS.user);
  await viewer.page.click('button[aria-label="Menü öffnen"]');
  assert.equal(await viewer.page.locator('.sidebar >> text=Präsentationen').count(), 0);
  await viewer.page.goto(`${srv.base}${pres}/referent`);
  await viewer.page.locator('text=Nur für Admins').waitFor();
  await viewer.page.goto(`${srv.base}${pres}/publikum`);
  await viewer.page.locator('.pr-audience .pr-slide').waitFor();
  await viewer.ctx.close();
});

test('no script errors, console errors or CSP violations on any page', () => {
  assert.deepEqual(problems, []);
});
