// Referentenansicht: the slide on show, the next one, the speaker notes, a
// timer, the clock and the number of votes. Opens the audience view:
//   • same computer, second screen — window.open; Chrome/Edge place it full screen
//     on the other screen (Window Management API), elsewhere: drag it over + F11;
//   • another device — it opens …/publikum there and follows over the server.
// Windows and full screen only ever open on a click (pop-up blockers).
import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft, ChevronLeft, ChevronRight, Clock, Copy, LayoutGrid, Minus, MonitorUp, Pause, Play, Plus,
  Presentation, RotateCcw, Smartphone, Square, Trash2, Vote, Wifi, WifiOff,
} from 'lucide-react';
import Empty from '../components/Empty.jsx';
import Modal from '../components/Modal.jsx';
import ErrorBoundary from '../components/ErrorBoundary.jsx';
import { SlideView, UrlText, usePreload } from '../components/presentation/SlideView.jsx';
import { useToast } from '../components/Toast.jsx';
import { useAuth } from '../lib/auth.jsx';
import { useDeck, useDeckKeys } from '../lib/deck.js';
import { usePollReset } from '../lib/usePollReset.js';
import { usePref } from '../lib/prefs.js';
import { usePageTitle } from '../lib/pageTitle.js';
import '../styles/presentation.css';

const two = (n) => String(n).padStart(2, '0');
const duration = (ms) => {
  const s = Math.floor(ms / 1000);
  return s >= 3600 ? `${Math.floor(s / 3600)}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}` : `${two(Math.floor(s / 60))}:${two(s % 60)}`;
};

function useNow() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  return now;
}

/** Opens the audience view; on a second screen in full screen where the browser can. */
async function openAudienceWindow(url, name) {
  let features = 'popup=yes,width=1280,height=720';
  let placed = false;
  let asked = false;
  if ('getScreenDetails' in window) {
    try {
      const status = await navigator.permissions?.query({ name: 'window-management' }).catch(() => null);
      asked = status?.state === 'prompt';
      // Pop-ups need a fresh click (about 5 s): don't wait longer for the permission question.
      const details = await Promise.race([
        window.getScreenDetails(),
        new Promise((_, no) => { setTimeout(() => no(new Error('timeout')), 4000); }),
      ]);
      const other = details.screens.find((s) => s !== details.currentScreen);
      if (other) {
        features = `popup=yes,left=${other.availLeft},top=${other.availTop},width=${other.availWidth},height=${other.availHeight},fullscreen`;
        placed = true;
      }
    } catch { /* not allowed: an ordinary window */ }
  }
  const win = window.open(url, name, features);
  return { win, placed, asked };
}

export default function PresenterPage() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const { isAdmin } = useAuth();
  const start = Number(params.get('folie'));
  const d = useDeck(id, { control: isAdmin, start: Number.isInteger(start) && start >= 1 ? start - 1 : null });
  const { deck, error, results, slide, next, index, count, black, online } = d;
  usePageTitle(deck ? `Referentenansicht · ${deck.title}` : 'Referentenansicht');
  useDeckKeys(d, isAdmin);
  usePreload(deck, index);
  const toast = useToast();
  const { reset, busy, dialog } = usePollReset();
  const now = useNow();
  const [timer, setTimer] = useState(() => ({ since: Date.now(), before: 0, running: true }));
  const [notesSize, setNotesSize] = usePref('notesSize', 18);
  const [overview, setOverview] = useState(false);
  const [remote, setRemote] = useState(false);

  if (!isAdmin) return <div className="pr-standalone"><Empty icon={Presentation} title="Nur für Admins">Die Referentenansicht steuert die Präsentation.</Empty></div>;
  if (error) return <div className="pr-standalone"><Empty icon={Presentation} title="Präsentation nicht gefunden">{error.message}</Empty></div>;
  if (!deck || !slide) return <div className="pr-standalone"><div className="splash" /></div>;

  const elapsed = timer.before + (timer.running ? now - timer.since : 0);
  const audienceUrl = `/praesentationen/${id}/publikum`;
  const pollHere = [slide, next].map((s) => s?.poll && deck.polls.find((p) => p.id === s.poll.id)).find(Boolean);
  const pollRes = pollHere && (results[pollHere.id] || pollHere);

  const openAudience = async () => {
    const { win, placed, asked } = await openAudienceWindow(audienceUrl, `ba-publikum-${id}`);
    if (!win) {
      toast(asked ? 'Bildschirme erlaubt – bitte noch einmal auf „Publikum öffnen“ klicken.' : 'Das Fenster wurde blockiert. Bitte Pop-ups für diese Seite erlauben und noch einmal klicken.', { kind: asked ? 'info' : 'error', duration: 7000 });
      return;
    }
    toast(placed ? 'Publikumsansicht auf dem zweiten Bildschirm. Nicht im Vollbild? Einmal hineinklicken.' : 'Publikumsansicht geöffnet: auf den Beamer ziehen und hineinklicken (oder F11) für Vollbild.', { kind: 'ok', duration: 7000 });
  };

  return (
    <div className="pr-presenter">
      <header className="pr-bar">
        <Link to={`/praesentationen/${id}`} className="icon-btn" title="Zurück zur Übersicht" aria-label="Zurück zur Übersicht"><ArrowLeft size={18} /></Link>
        <div className="pr-bar-title">
          <strong>{deck.title}</strong>
          <button type="button" className="pr-bar-pos" onClick={() => setOverview(true)} title="Alle Folien">
            <LayoutGrid size={14} /> Folie <b data-index={index}>{index + 1}</b> von {count}
          </button>
        </div>
        <div className="pr-bar-time">
          <span className="pr-clock" title="Uhrzeit"><Clock size={15} /> {new Date(now).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}</span>
          <span className={`pr-timer ${timer.running ? '' : 'paused'}`} title="Vortragszeit"><b>{duration(elapsed)}</b></span>
          <button type="button" className="icon-btn" aria-label={timer.running ? 'Timer anhalten' : 'Timer weiterlaufen lassen'}
            onClick={() => setTimer((t) => (t.running ? { ...t, running: false, before: t.before + Date.now() - t.since } : { ...t, running: true, since: Date.now() }))}>
            {timer.running ? <Pause size={16} /> : <Play size={16} />}
          </button>
          <button type="button" className="icon-btn" aria-label="Timer zurücksetzen" onClick={() => setTimer({ since: Date.now(), before: 0, running: timer.running })}><RotateCcw size={16} /></button>
        </div>
        <div className="pr-bar-actions">
          <span className={`pr-online ${online ? 'on' : ''}`} title={online ? 'Live verbunden – andere Geräte folgen' : 'Keine Live-Verbindung – nur Fenster auf diesem Rechner folgen'}>
            {online ? <Wifi size={15} /> : <WifiOff size={15} />}
          </span>
          <button type="button" className="btn btn-sm btn-primary pr-open-audience" onClick={openAudience}><MonitorUp size={15} /> Publikum öffnen</button>
          <button type="button" className="btn btn-sm" onClick={() => setRemote(true)}><Smartphone size={15} /> Zweites Gerät</button>
        </div>
      </header>

      <div className="pr-stage">
        <section className="pr-current" aria-label="Aktuelle Folie">
          <div className="pr-current-frame">
            <ErrorBoundary key={slide.n}><SlideView slide={slide} deck={deck} results={results} black={black} eager /></ErrorBoundary>
          </div>
          <div className="pr-nav">
            <button type="button" className="btn pr-nav-btn" onClick={d.back} disabled={index === 0 && !black} aria-label="Vorige Folie"><ChevronLeft size={22} /> Zurück</button>
            <button type="button" className={`btn btn-sm pr-black-btn ${black ? 'on' : ''}`} onClick={d.toggleBlack} title="Schwarzer Bildschirm (B)"><Square size={14} /> {black ? 'Folie zeigen' : 'Schwarz'}</button>
            <button type="button" className="btn btn-primary pr-nav-btn" onClick={d.forward} disabled={index === count - 1 && !black} aria-label="Nächste Folie">Weiter <ChevronRight size={22} /></button>
          </div>
        </section>

        <aside className="pr-side">
          {pollHere && (
            <div className="pr-side-poll">
              <Vote size={18} />
              <span className="pr-side-poll-text">
                <span><b className="pr-votes" data-total={pollRes.total}>{pollRes.total}</b> {pollRes.total === 1 ? 'Stimme' : 'Stimmen'}</span>
                <small><UrlText url={pollHere.voteUrl} /></small>
              </span>
              <button type="button" className="btn btn-sm btn-danger" disabled={busy || !pollRes.total} onClick={() => reset(pollHere, pollRes.total)} title="Ergebnisse löschen">
                <Trash2 size={15} /> Löschen
              </button>
            </div>
          )}
          <div className="pr-next">
            <span className="pr-label">{next ? `Nächste Folie · ${next.n}` : 'Ende der Präsentation'}</span>
            {next ? <SlideView slide={next} deck={deck} results={results} eager /> : <div className="pr-slide pr-end">Ende</div>}
          </div>
          <div className="pr-notes">
            <div className="pr-notes-head">
              <span className="pr-label">Notizen</span>
              <button type="button" className="icon-btn" aria-label="Schrift kleiner" onClick={() => setNotesSize(Math.max(13, notesSize - 2))}><Minus size={15} /></button>
              <button type="button" className="icon-btn" aria-label="Schrift größer" onClick={() => setNotesSize(Math.min(32, notesSize + 2))}><Plus size={15} /></button>
            </div>
            <div className="pr-notes-text" style={{ fontSize: notesSize }}>{slide.notes || <span className="pr-faint">Keine Notizen zu dieser Folie.</span>}</div>
          </div>
        </aside>
      </div>

      {overview && (
        <Modal title="Alle Folien" size="lg" onClose={() => setOverview(false)} focusInput={false}>
          <ol className="pr-grid pr-grid-modal">
            {deck.slides.map((s) => (
              <li key={s.n}>
                <button type="button" className={`pr-thumb ${s.n === index + 1 ? 'on' : ''}`} onClick={() => { d.go(s.n - 1); setOverview(false); }}>
                  <img src={s.thumb} alt={`Folie ${s.n}`} loading="lazy" />
                  <span className="pr-thumb-n">{s.n}</span>
                </button>
              </li>
            ))}
          </ol>
        </Modal>
      )}
      {remote && (
        <Modal title="Auf einem zweiten Gerät" onClose={() => setRemote(false)} focusInput={false}
          footer={<button type="button" className="btn btn-primary" onClick={() => setRemote(false)}>Fertig</button>}>
          <div className="pr-remote">
            <p><b>Beamer an einem anderen Rechner:</b> dort diese Adresse öffnen und anmelden (der User-Zugang reicht). Die Folien folgen dieser Referentenansicht.</p>
            <div className="pr-copy">
              <code>{`${window.location.origin}${audienceUrl}`}</code>
              <button type="button" className="btn btn-sm" onClick={() => navigator.clipboard?.writeText(`${window.location.origin}${audienceUrl}`).then(() => toast('Adresse kopiert', { kind: 'ok' }), () => {})}><Copy size={14} /> Kopieren</button>
            </div>
            <p><b>Vom Handy steuern:</b> auf dem Handy als Admin anmelden und diese Referentenansicht öffnen – Weiter und Zurück steuern dann alle Bildschirme.</p>
            <p className="pr-faint">Die Verbindung läuft über den Server: {online ? 'gerade verbunden.' : 'gerade nicht verbunden – Fenster auf diesem Rechner folgen trotzdem.'}</p>
          </div>
        </Modal>
      )}
      {dialog}
    </div>
  );
}
