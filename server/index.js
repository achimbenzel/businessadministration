/**
 * Server start: load .env, check the passwords, open the database and listen.
 * `env.js` must stay the first import — the modules after it read
 * process.env when they load.
 */
import './env.js';
import fsp from 'node:fs/promises';
import { DATA_DIR, HOST, PORT, IS_PROD } from './config.js';
import { checkAuthConfig } from './auth.js';
import { loadDB, drainWrites } from './db.js';
import { createApp } from './app.js';
import { cleanTmp } from './upload.js';
import { purgeOldTrash } from './routes/trash.js';
import { importContentPacks } from './content.js';
import { loadPresentations } from './presentations.js';
import { flushPolls } from './polls.js';

const { errors, warnings } = checkAuthConfig();
if (errors.length) {
  console.error('\n  Cannot start — the login is not configured:');
  for (const e of errors) console.error(`   • ${e}`);
  console.error('\n  Copy .env.example to .env and set USER_PASSWORD and ADMIN_PASSWORD.\n');
  process.exit(1);
}
for (const w of warnings) console.warn(`  ⚠ ${w}`);

await fsp.mkdir(DATA_DIR, { recursive: true });
await loadDB();
const LABEL = { imported: 'Kapitel aus content/ neu importiert', updated: 'Kapitel aus content/ aktualisiert', draft: 'Kapitel aus content/: neue Version als Entwurf', subject: 'Fach aus content/ angelegt', subjectUpdated: 'Fach aus content/ aktualisiert', heading: 'Überschrift aus content/ angelegt' };
for (const { id, action } of await importContentPacks()) console.log(`  ${LABEL[action]}: ${id}`);
for (const p of loadPresentations().values()) {
  console.log(`  Präsentation: ${p.title} (${p.slides.length} Folien${p.polls.length ? `, Umfrage: ${p.polls.map((x) => `/vote/${x.id}`).join(', ')}` : ''})`);
}
await cleanTmp().catch(() => {});
await purgeOldTrash().catch((err) => console.warn('  trash purge failed:', err.message));

const server = createApp().listen(PORT, HOST, () => {
  console.log(`  BA Lernplattform ${IS_PROD ? '' : 'API '}läuft auf http://${HOST}:${PORT}`);
  if (!IS_PROD) console.log('  Frontend (Dev): http://127.0.0.1:4200');
});
server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`\n  Port ${PORT} ist schon belegt – läuft die App bereits (z. B. in einem anderen Terminal)?`);
    console.error('  Diese beenden oder einen anderen Port wählen: API_PORT=4301 in der .env.\n');
  } else {
    console.error(`\n  Server konnte nicht starten: ${err.message}\n`);
  }
  process.exit(1);
});

// Finish queued writes before exiting, so Ctrl+C never cuts a save in half.
async function shutdown() {
  server.close();
  await drainWrites();
  await flushPolls();
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
