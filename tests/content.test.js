// Content packs: imported once at start, first in the subject, files copied.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { startServer, tempDir, readJSON, exists, ROOT } from './helpers.js';

const CONTENT = path.join(ROOT, 'content');
const PACK = 'efed-01-supply-demand-indifferenz';
const PACK2 = 'efed-02-indifference-curves';
const servers = [];
after(async () => { for (const s of servers) await s.stop(); });
const start = async (opts) => { const s = await startServer(opts); servers.push(s); return s; };

test('the bundled chapters are imported first in the subject, in sections, with figures and demos', async () => {
  const srv = await start({ env: { CONTENT_DIR: CONTENT } });
  const viewer = await srv.login('user');
  const { data } = await viewer('/api/subjects/economical-framework');
  assert.deepEqual(data.chapters.map((c) => c.id), [PACK, PACK2]);
  let cards = 0;
  for (const [id, folder, demo] of [[PACK, '01-supply-demand', 'supplyDemand'], [PACK2, '02-indifference-curves', 'consumerChoice']]) {
    const { chapter } = (await viewer(`/api/chapters/${id}`)).data;
    const source = await readJSON(path.join(CONTENT, 'economical-framework', folder, 'chapter.json'));
    assert.equal(chapter.status, 'published');
    assert.equal(chapter.lang, 'de');
    assert.equal(chapter.blocks.length, source.blocks.length, `${id}: no block was dropped by the normalizer`);
    // Every block sits in a section, and every section has content.
    assert.deepEqual(chapter.blocks.map((b) => b.tab), source.blocks.map((b) => b.tab));
    assert.deepEqual([...new Set(chapter.blocks.map((b) => b.tab))].sort(),
      ['formulas', 'interactive', 'practice', 'terms', 'theory']);
    // Terms come with the English term and definition, formulas with explanation, example and analogy.
    const terms = chapter.blocks.filter((b) => b.type === 'definition');
    assert.ok(terms.length >= 15 && terms.every((d) => d.tab === 'terms' && d.termEn && d.textEn), `${id}: terms in German and English`);
    const formulas = chapter.blocks.filter((b) => b.type === 'formula');
    assert.ok(formulas.length >= 8 && formulas.every((f) => f.tab === 'formulas' && f.title && f.variables.length && f.explanation && f.example && f.analogy),
      `${id}: every formula is explained`);
    const images = chapter.blocks.filter((b) => b.type === 'image');
    assert.ok(images.length >= 2);
    for (const img of images) {
      assert.match(img.src, new RegExp(`^chapters/${id}/[0-9a-f]{8}-[\\w.-]+\\.svg$`)); // content hash in the name
      const res = await viewer(`/data/${img.src}`);
      assert.equal(res.status, 200, img.src);
      assert.match(res.headers.get('content-type'), /image\/svg\+xml/);
      assert.ok(img.alt && img.caption, 'every figure has alt text and a caption');
    }
    const demoBlock = chapter.blocks.find((b) => b.type === demo);
    const demoSource = source.blocks.find((b) => b.type === demo);
    assert.ok(demoBlock, `${id} has its interactive demo`);
    for (const [k, v] of Object.entries(demoSource)) if (k !== 'type') assert.equal(demoBlock[k], v, `${id} demo ${k}`);
    assert.ok(chapter.blocks.filter((b) => b.type === 'quiz').every((q) => q.options.some((o) => o.correct)));
    cards += chapter.blocks.filter((b) => b.type === 'flashcard').length;
  }
  assert.equal((await viewer('/api/subjects/economical-framework/cards')).data.cards.length, cards);
});

test('Mathe-Tutorium: the subject comes with its pack; short chapters with formulas and pictures, under two headings', async () => {
  const dataDir = await tempDir();
  let srv = await start({ dataDir, env: { CONTENT_DIR: CONTENT } });
  let admin = await srv.login('admin');
  const subjects = (await admin('/api/semesters')).data.semesters.find((s) => s.id === 'semester-1').subjects;
  const math = subjects[subjects.length - 1];
  assert.deepEqual([math.id, math.title, math.icon], ['mathe-tutorium', 'Mathe-Tutorium', 'sigma'], 'added at the end of semester 1');
  const { data } = await admin('/api/subjects/mathe-tutorium');
  assert.deepEqual(data.chapters.map((c) => c.id), [
    'mathe-01-summen-produkt', 'mathe-02-potenzgesetze', 'mathe-03-binomische-formeln',
    'mathe-04-logarithmen', 'mathe-05-wurzeln', 'mathe-06-gleichungen',
    'mathe-funktionen-grundlagen', 'mathe-mehrere-variablen', 'mathe-produktionsfunktionen', 'mathe-kostenfunktion',
  ]);
  assert.ok(data.chapters.every((c) => !/^\d/.test(c.title)), 'titles without numbering');
  // 1 Mathematische Grundlagen → 1.1 … 1.6, 2 Funktionen → 2.1 … 2.4
  assert.deepEqual(data.headings.map((h) => [h.title, h.order]), [['Mathematische Grundlagen', 0], ['Funktionen', 7]]);
  const num = async (id) => { const d = (await admin(`/api/chapters/${id}`)).data; return `${d.number} ${d.heading.title}`; };
  assert.equal(await num('mathe-01-summen-produkt'), '1.1 Mathematische Grundlagen');
  assert.equal(await num('mathe-06-gleichungen'), '1.6 Mathematische Grundlagen');
  assert.equal(await num('mathe-funktionen-grundlagen'), '2.1 Funktionen');
  assert.equal(await num('mathe-kostenfunktion'), '2.4 Funktionen');
  assert.match(srv.log(), /Überschrift aus content\/ angelegt: mathe-funktionen/);
  for (const { id } of data.chapters) {
    const { chapter } = (await admin(`/api/chapters/${id}`)).data;
    assert.ok(!chapter.blocks.some((b) => b.type === 'slides'), `${id}: no slide decks`);
    const terms = chapter.blocks.filter((b) => b.type === 'definition');
    assert.ok(terms.length && terms.every((d) => !d.termEn && !d.textEn), `${id}: terms in German only`);
    const formulas = chapter.blocks.filter((b) => b.type === 'formula' && b.tab === 'formulas' && !/auf einen Blick/i.test(b.title));
    assert.ok(formulas.length >= 2 && formulas.every((f) => f.explanation && f.example && !f.analogy), `${id}: short formula cards`);
    assert.ok(formulas.every((f) => !/[⁰¹²³⁴⁵⁶⁷⁸⁹ⁿ]/.test(f.text)), `${id}: exponents in math syntax (x^2), not as ²`);
    assert.ok(chapter.blocks.some((b) => b.type === 'image' && b.tab === 'formulas'), `${id}: explained with pictures`);
    for (const img of chapter.blocks.filter((b) => b.type === 'image')) {
      assert.equal((await admin(`/data/${img.src}`)).status, 200, img.src);
    }
  }
  const sums = (await admin('/api/chapters/mathe-01-summen-produkt')).data.chapter;
  assert.deepEqual(sums.blocks.filter((b) => b.type === 'formula').map((f) => f.title), ['Summenzeichen', 'Produktzeichen']);
  const block = async (id, pred) => (await admin(`/api/chapters/${id}`)).data.chapter.blocks.find(pred);
  assert.ok(await block('mathe-04-logarithmen', (b) => b.type === 'callout' && /ln\(a \+ b\)/.test(b.title)), 'ln(a + b) cannot be split');
  const undefinedNote = await block('mathe-05-wurzeln', (b) => b.type === 'callout' && b.title === 'Nicht definiert');
  for (const what of ['Division durch 0', 'Gerade Wurzeln von negativen Zahlen', 'Logarithmen von negativen Zahlen oder 0']) {
    assert.ok(undefinedNote.text.includes(what), what);
  }
  assert.equal((await block('mathe-06-gleichungen', (b) => b.type === 'definition')).term, 'Term', 'equations start with the term');
  // Inequalities: each sign rule with its picture.
  const eq = (await admin('/api/chapters/mathe-06-gleichungen')).data.chapter.blocks.filter((b) => b.tab === 'formulas');
  for (const rule of ['Multiplikation mit einer negativen Zahl', 'Division durch eine negative Zahl', 'Kehrwertbildung']) {
    assert.ok(eq.some((b) => b.type === 'formula' && b.title === rule), rule);
  }
  assert.equal(eq.filter((b) => b.type === 'image').length, 4, 'balance, balance out of level, number line, reciprocal');
  // Functions: the first exercise is the zeros of x^5 − 40x, with its graph.
  const fx = (await admin('/api/chapters/mathe-funktionen-grundlagen')).data.chapter.blocks.filter((b) => b.tab === 'practice');
  const first = fx.findIndex((b) => b.type === 'text' && b.text.startsWith('**Aufgabe 1.**'));
  assert.match(fx[first].text, /x\^5 − 40x/);
  assert.equal(fx[first + 1].type, 'image');

  // Deleted by the admin (with its chapters): not brought back at the next start.
  for (const { id } of data.chapters) {
    const { trashId } = (await admin(`/api/chapters/${id}`, { method: 'DELETE' })).data;
    await admin(`/api/trash/${trashId}`, { method: 'DELETE' });
  }
  assert.equal((await admin('/api/subjects/mathe-tutorium', { method: 'DELETE' })).status, 200);
  await srv.stop();
  srv = await start({ dataDir, env: { CONTENT_DIR: CONTENT } });
  admin = await srv.login('admin');
  assert.equal((await admin('/api/subjects/mathe-tutorium')).status, 404);
  assert.deepEqual((await readJSON(path.join(dataDir, 'db.json'))).headings.filter((h) => h.subjectId === 'mathe-tutorium'), []);
});

test('Accounting: bookkeeping basics, balance sheet and accounts – with terms, pictures and both trainers', async () => {
  const srv = await start({ env: { CONTENT_DIR: CONTENT } });
  const viewer = await srv.login('user');
  const { data } = await viewer('/api/subjects/accounting');
  assert.equal(data.subject.title, 'Accounting');
  assert.deepEqual(data.chapters.map((c) => c.id), ['accounting-01-grundlagen', 'accounting-02-bilanz', 'accounting-03-konten']);
  const blocks = {};
  for (const { id } of data.chapters) {
    blocks[id] = (await viewer(`/api/chapters/${id}`)).data.chapter.blocks;
    assert.ok(blocks[id].filter((b) => b.type === 'definition').length >= 10, `${id}: the terms`);
    const images = blocks[id].filter((b) => b.type === 'image');
    assert.ok(images.length >= 3, `${id}: explained with pictures`);
    for (const img of images) assert.equal((await viewer(`/data/${img.src}`)).status, 200, img.src);
  }
  const text = blocks['accounting-01-grundlagen'].map((b) => JSON.stringify(b)).join(' ');
  for (const must of ['§ 238 HGB', '§ 241a HGB', '§ 140 AO', 'GoB', 'Belegprinzip', '8 Jahre', 'Inventar', 'SKR 03', 'E-Rechnung']) assert.ok(text.includes(must), must);
  const trainer = (id) => blocks[id].find((b) => b.type === 'ledger');
  assert.deepEqual([trainer('accounting-02-bilanz').focus, trainer('accounting-02-bilanz').tab], ['bilanz', 'interactive']);
  assert.deepEqual([trainer('accounting-03-konten').focus, trainer('accounting-03-konten').tab], ['konten', 'interactive']);
  const kinds = blocks['accounting-02-bilanz'].filter((b) => b.type === 'formula').map((f) => f.title);
  assert.deepEqual(kinds, ['Aktivtausch', 'Passivtausch', 'Bilanzverlängerung (Aktiv-Passiv-Mehrung)', 'Bilanzverkürzung (Aktiv-Passiv-Minderung)']);
  // Found by the search, too.
  assert.ok((await viewer('/api/search?q=Buchungs-Trainer')).data.results.some((r) => r.id === 'accounting-03-konten'));
});

test('BWL: from EBITDA to the free cash flow – flowchart, waterfalls and the calculator with the 100-Mio example', async () => {
  const srv = await start({ env: { CONTENT_DIR: CONTENT } });
  const viewer = await srv.login('user');
  const { data } = await viewer('/api/subjects/grundlagen-bwl');
  assert.deepEqual(data.chapters.map((c) => c.id), ['bwl-01-ebitda-cashflow']);
  assert.deepEqual(data.headings.map((h) => h.title), ['Kennzahlen']);
  const { chapter, number } = (await viewer('/api/chapters/bwl-01-ebitda-cashflow')).data;
  assert.equal(number, '1.1');
  const { blocks } = chapter;
  // The calculator opens the chapter, with the lecture's example.
  const calc = blocks.find((b) => b.type === 'kpiFlow');
  assert.equal(calc.tab, 'interactive');
  assert.deepEqual([calc.ebitda, calc.abschreibungen, calc.zinsen, calc.steuersatz, calc.investitionen, calc.wc], [100, 20, 10, 30, 30, 5]);
  const images = blocks.filter((b) => b.type === 'image');
  assert.deepEqual(images.map((i) => i.src.replace(/^.*\/[0-9a-f]{8}-/, '')).sort(),
    ['ebitda-flussdiagramm.svg', 'wasserfall-cashflow.svg', 'wasserfall-gewinnseite.svg', 'wohin-gehen-100-mio.svg']);
  for (const img of images) assert.equal((await viewer(`/data/${img.src}`)).status, 200, img.src);
  const terms = blocks.filter((b) => b.type === 'definition').map((d) => d.term);
  for (const t of ['EBITDA', 'EBIT', 'EBT', 'Jahresüberschuss (EAT)', 'NOPAT', 'Brutto-Cashflow (BCF)', 'Working Capital (WC)', 'Free Cashflow (FCF)', 'Fremdkapital (FK)']) {
    assert.ok(terms.includes(t), t);
  }
  assert.deepEqual(blocks.filter((b) => b.type === 'formula').map((f) => f.title),
    ['EBIT', 'EBT', 'Steuern', 'Jahresüberschuss', 'NOPAT', 'Brutto-Cashflow', 'Free Cashflow']);
  assert.ok(blocks.filter((b) => b.type === 'formula').every((f) => f.explanation && f.example));
  assert.ok((await viewer('/api/search?q=Kennzahlen-Rechner')).data.results.some((r) => r.id === 'bwl-01-ebitda-cashflow'));
});

test('"heading" in a chapter.json: added once above the chapter — renamed, moved or deleted in the app, it stays so', async () => {
  const dataDir = await tempDir();
  const content = await tempDir();
  const pack = async (dir, id, extra = {}) => {
    await fsp.mkdir(path.join(content, 'kosten', dir), { recursive: true });
    await fsp.writeFile(path.join(content, 'kosten', dir, 'chapter.json'), JSON.stringify({
      id, version: 1, subjectId: 'kosten-leistungsrechnung', title: id, blocks: [{ type: 'text', text: 'x' }], ...extra,
    }));
  };
  await pack('01-a', 'kosten-a');
  await pack('02-b', 'kosten-b', { heading: { id: 'kosten-teil-2', title: 'Teil 2' } });
  await pack('03-c', 'kosten-c', { heading: { id: 'x', title: 'zu kurze id' } });
  let srv = await start({ dataDir, env: { CONTENT_DIR: content } });
  let admin = await srv.login('admin');
  let { data } = await admin('/api/subjects/kosten-leistungsrechnung');
  assert.deepEqual(data.headings.map((h) => [h.id, h.title, h.order]), [['kosten-teil-2', 'Teil 2', 1]], 'right above kosten-b');
  assert.deepEqual(data.chapters.map((c) => [c.id, c.order]), [['kosten-a', 0], ['kosten-b', 2], ['kosten-c', 3]]);
  assert.match(srv.log(), /Überschrift nicht angelegt/);
  assert.equal((await admin('/api/chapters/kosten-c')).data.number, '1.2', 'chapters above the first heading: plain numbers; below: 1.1, 1.2');

  // Renamed and moved to the top in the app; a new chapter pack after it keeps its place.
  await admin('/api/headings/kosten-teil-2', { method: 'PATCH', json: { title: 'Eigener Titel' } });
  await admin('/api/subjects/kosten-leistungsrechnung/order', { method: 'POST', json: { ids: ['kosten-teil-2', 'kosten-a', 'kosten-b', 'kosten-c'] } });
  await srv.stop();
  await pack('04-d', 'kosten-d', { after: 'kosten-a' });
  srv = await start({ dataDir, env: { CONTENT_DIR: content } });
  admin = await srv.login('admin');
  ({ data } = await admin('/api/subjects/kosten-leistungsrechnung'));
  assert.deepEqual(data.headings.map((h) => [h.title, h.order]), [['Eigener Titel', 0]]);
  assert.deepEqual(data.chapters.map((c) => c.id), ['kosten-a', 'kosten-d', 'kosten-b', 'kosten-c']);

  // Deleted: not brought back.
  await admin('/api/headings/kosten-teil-2', { method: 'DELETE' });
  await srv.stop();
  srv = await start({ dataDir, env: { CONTENT_DIR: content } });
  admin = await srv.login('admin');
  assert.deepEqual((await admin('/api/subjects/kosten-leistungsrechnung')).data.headings, []);
});

test('a new subject.json version updates the subject — unless it was edited in the app', async () => {
  const dataDir = await tempDir();
  const content = await tempDir();
  const write = (version, description) => fsp.mkdir(path.join(content, 'extra'), { recursive: true }).then(() => fsp.writeFile(
    path.join(content, 'extra', 'subject.json'),
    JSON.stringify({ id: 'extra-fach', version, semesterId: 'semester-1', title: `Extra v${version}`, short: 'EX', icon: 'sigma', color: 'pink', description }),
  ));
  await write(1, 'erste Fassung');
  let srv = await start({ dataDir, env: { CONTENT_DIR: content } });
  await srv.stop();

  await write(2, 'zweite Fassung');
  srv = await start({ dataDir, env: { CONTENT_DIR: content } });
  let admin = await srv.login('admin');
  let s = (await admin('/api/subjects/extra-fach')).data.subject;
  assert.deepEqual([s.title, s.description, s.semesterId], ['Extra v2', 'zweite Fassung', 'semester-1']);
  assert.match(srv.log(), /Fach aus content\/ aktualisiert: extra-fach/);

  // Edited in the app: a newer version leaves it alone.
  await admin('/api/subjects/extra-fach', { method: 'PATCH', json: { description: 'eigener Text' } });
  await srv.stop();
  await write(3, 'dritte Fassung');
  srv = await start({ dataDir, env: { CONTENT_DIR: content } });
  admin = await srv.login('admin');
  s = (await admin('/api/subjects/extra-fach')).data.subject;
  assert.deepEqual([s.title, s.description], ['Extra v2', 'eigener Text']);
});

test('a pack is imported only once — also after the admin deleted the chapter', async () => {
  const dataDir = await tempDir();
  let srv = await start({ dataDir, env: { CONTENT_DIR: CONTENT } });
  let admin = await srv.login('admin');
  const { trashId } = (await admin(`/api/chapters/${PACK}`, { method: 'DELETE' })).data;
  await admin(`/api/trash/${trashId}`, { method: 'DELETE' });
  await srv.stop();

  srv = await start({ dataDir, env: { CONTENT_DIR: CONTENT } });
  admin = await srv.login('admin');
  assert.equal((await admin(`/api/chapters/${PACK}`)).status, 404);
  const db = await readJSON(path.join(dataDir, 'db.json'));
  assert.deepEqual(db.contentImported.map((x) => x.id).filter((x) => x.startsWith('efed-')), [PACK, PACK2]);
  assert.deepEqual((await admin('/api/subjects/economical-framework')).data.chapters.map((c) => c.id), [PACK2]);
});

test('position "first" moves existing chapters down; bad packs are skipped', async () => {
  const dataDir = await tempDir();
  let srv = await start({ dataDir });
  const admin = await srv.login('admin');
  const old = (await admin('/api/chapters', { method: 'POST', json: { subjectId: 'kosten-leistungsrechnung', title: 'Schon da' } })).data.chapter;
  await srv.stop();

  const content = await tempDir();
  const good = path.join(content, 'klr', '01-neu');
  await fsp.mkdir(path.join(good, 'img'), { recursive: true });
  await fsp.writeFile(path.join(good, 'img', 'a.svg'), '<svg xmlns="http://www.w3.org/2000/svg"/>');
  await fsp.writeFile(path.join(good, 'chapter.json'), JSON.stringify({
    id: 'klr-01-neu', subjectId: 'kosten-leistungsrechnung', position: 'first', title: 'Neu',
    blocks: [{ type: 'image', file: 'img/a.svg' }, { type: 'text', text: 'Hallo' }],
  }));
  const evil = path.join(content, 'klr', '02-evil');
  await fsp.mkdir(evil, { recursive: true });
  await fsp.writeFile(path.join(evil, 'chapter.json'), JSON.stringify({
    id: 'klr-02-evil', subjectId: 'kosten-leistungsrechnung', blocks: [{ type: 'image', file: '../../../../etc/hostname' }],
  }));
  const orphan = path.join(content, 'x', '01-orphan');
  await fsp.mkdir(orphan, { recursive: true });
  await fsp.writeFile(path.join(orphan, 'chapter.json'), JSON.stringify({ id: 'x-01-orphan', subjectId: 'no-such-subject', blocks: [] }));

  srv = await start({ dataDir, env: { CONTENT_DIR: content } });
  const viewer = await srv.login('admin');
  const list = (await viewer('/api/subjects/kosten-leistungsrechnung')).data.chapters;
  assert.deepEqual(list.map((c) => c.id), ['klr-01-neu', old.id]);
  const imported = (await viewer('/api/chapters/klr-01-neu')).data.chapter;
  assert.match(imported.blocks[0].src, /^chapters\/klr-01-neu\/[0-9a-f]{8}-a\.svg$/);
  assert.ok(exists(path.join(dataDir, imported.blocks[0].src)));
  assert.equal((await viewer('/api/chapters/klr-02-evil')).status, 404);
  assert.match(srv.log(), /klr-02-evil|02-evil/);
  assert.match(srv.log(), /no-such-subject/);
});

// A small pack in a temp folder; write(version, text, svg) rewrites it.
async function tempPack() {
  const content = await tempDir();
  const dir = path.join(content, 'klr', '01-pack');
  await fsp.mkdir(path.join(dir, 'img'), { recursive: true });
  const write = async (version, text, svg) => {
    await fsp.writeFile(path.join(dir, 'img', 'fig.svg'), `<svg xmlns="http://www.w3.org/2000/svg"><title>${svg}</title></svg>`);
    await fsp.writeFile(path.join(dir, 'chapter.json'), JSON.stringify({
      id: 'klr-01-pack', version, subjectId: 'kosten-leistungsrechnung', lang: 'en', title: `Pack v${version}`,
      blocks: [{ type: 'text', text }, { type: 'image', file: 'img/fig.svg', caption: 'Fig' }],
    }));
  };
  return { content, write };
}

test('a new pack version updates a chapter nobody has edited', async () => {
  const dataDir = await tempDir();
  const { content, write } = await tempPack();
  await write(1, 'first', 'one');
  let srv = await start({ dataDir, env: { CONTENT_DIR: content } });
  let admin = await srv.login('admin');
  // Reordering is not an edit.
  await admin('/api/subjects/kosten-leistungsrechnung/order', { method: 'POST', json: { ids: ['klr-01-pack'] } });
  const v1 = (await admin('/api/chapters/klr-01-pack')).data.chapter;
  await srv.stop();

  await write(2, 'second', 'two');
  srv = await start({ dataDir, env: { CONTENT_DIR: content } });
  admin = await srv.login('admin');
  const v2 = (await admin('/api/chapters/klr-01-pack')).data.chapter;
  assert.equal(v2.title, 'Pack v2');
  assert.equal(v2.blocks[0].text, 'second');
  assert.equal(v2.lang, 'en');
  assert.equal(v2.rev, v1.rev + 1);
  assert.notEqual(v2.blocks[1].src, v1.blocks[1].src, 'changed figure gets a new URL (long browser cache)');
  assert.ok(exists(path.join(dataDir, v2.blocks[1].src)));
  assert.equal(exists(path.join(dataDir, v1.blocks[1].src)), false, 'old figure removed');
  assert.match(srv.log(), /aktualisiert: klr-01-pack/);

  // Same version again: nothing happens.
  await srv.stop();
  srv = await start({ dataDir, env: { CONTENT_DIR: content } });
  admin = await srv.login('admin');
  assert.equal((await admin('/api/chapters/klr-01-pack')).data.chapter.rev, v2.rev);
});

test('a chapter edited in the app is never overwritten: the new version arrives as a draft', async () => {
  const dataDir = await tempDir();
  const { content, write } = await tempPack();
  await write(1, 'first', 'one');
  let srv = await start({ dataDir, env: { CONTENT_DIR: content } });
  let admin = await srv.login('admin');
  const other = (await admin('/api/chapters', { method: 'POST', json: { subjectId: 'kosten-leistungsrechnung', title: 'Later' } })).data.chapter;
  await admin('/api/chapters/klr-01-pack', { method: 'PATCH', json: { blocks: [{ type: 'text', text: 'my own edit' }] } });
  await srv.stop();

  await write(3, 'third', 'three');
  srv = await start({ dataDir, env: { CONTENT_DIR: content } });
  admin = await srv.login('admin');
  assert.equal((await admin('/api/chapters/klr-01-pack')).data.chapter.blocks[0].text, 'my own edit');
  const draft = (await admin('/api/chapters/klr-01-pack-v3')).data.chapter;
  assert.equal(draft.status, 'draft');
  assert.equal(draft.blocks[0].text, 'third');
  assert.match(draft.blocks[1].src, /^chapters\/klr-01-pack-v3\//);
  const order = (await admin('/api/subjects/kosten-leistungsrechnung')).data.chapters.map((c) => c.id);
  assert.deepEqual(order, ['klr-01-pack', 'klr-01-pack-v3', other.id]);
});

test('a new version of a deleted chapter does not bring it back', async () => {
  const dataDir = await tempDir();
  const { content, write } = await tempPack();
  await write(1, 'first', 'one');
  let srv = await start({ dataDir, env: { CONTENT_DIR: content } });
  let admin = await srv.login('admin');
  await admin('/api/chapters/klr-01-pack', { method: 'DELETE' });
  await srv.stop();

  await write(2, 'second', 'two');
  srv = await start({ dataDir, env: { CONTENT_DIR: content } });
  admin = await srv.login('admin');
  assert.equal((await admin('/api/chapters/klr-01-pack')).status, 404);
  assert.equal((await admin('/api/subjects/kosten-leistungsrechnung')).data.chapters.length, 0);
  const db = await readJSON(path.join(dataDir, 'db.json'));
  assert.equal(db.contentImported[0].version, 2);
});
