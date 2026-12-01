// Admin: one presentation — start presenting, the live poll (results, QR code,
// "Ergebnisse löschen" for test runs) and all slides; a click on a slide starts
// the presenter view there.
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Download, ExternalLink, MonitorPlay, Play, Presentation, Trash2, Vote } from 'lucide-react';
import Empty from '../components/Empty.jsx';
import PageLoader from '../components/PageLoader.jsx';
import { PollPie, POLL_COLORS, UrlText } from '../components/presentation/SlideView.jsx';
import { useAuth } from '../lib/auth.jsx';
import { useDeck } from '../lib/deck.js';
import { usePollReset } from '../lib/usePollReset.js';
import { usePageTitle } from '../lib/pageTitle.js';
import '../styles/presentation.css';

export default function PresentationDetail() {
  const { id } = useParams();
  const { isAdmin } = useAuth();
  const { deck, error, results, index } = useDeck(id);
  const { reset, busy, dialog } = usePollReset();
  usePageTitle(deck?.title || 'Präsentation');
  if (!isAdmin) return <Empty icon={Presentation} title="Nur für Admins" />;
  if (error) return <Empty icon={Presentation} title={error.status === 404 ? 'Präsentation nicht gefunden' : 'Konnte nicht geladen werden'}>{error.message}</Empty>;
  if (!deck) return <PageLoader />;

  return (
    <div className="pr-page">
      <Link to="/praesentationen" className="pr-back"><ArrowLeft size={16} /> Präsentationen</Link>
      <header className="page-head pr-head">
        <div>
          <span className="pr-card-kicker">{deck.subtitle}</span>
          <h1>{deck.title}</h1>
          <p>
            {deck.slides.length} Folien
            {deck.total > deck.slides.length && ` · ${deck.total - deck.slides.length} ausgeblendet`}
            {deck.polls.length ? ` · ${deck.polls.length === 1 ? 'eine Live-Umfrage' : `${deck.polls.length} Live-Umfragen`}` : ''}
          </p>
        </div>
        <div className="pr-head-actions">
          <Link to={`/praesentationen/${id}/referent?folie=${deck.slides[index]?.n || 1}`} className="btn btn-primary"><Play size={16} /> Präsentieren</Link>
          <a href={`/praesentationen/${id}/publikum`} target="_blank" rel="noreferrer" className="btn"><MonitorPlay size={16} /> Publikumsansicht</a>
          {deck.hasSource && <a href={`/api/presentations/${id}/pptx`} className="btn btn-ghost" download><Download size={16} /> PowerPoint</a>}
        </div>
      </header>

      {deck.polls.map((poll) => {
        const r = results[poll.id] || poll;
        return (
          <section key={poll.id} className="pr-poll" aria-label="Live-Umfrage">
            <div className="pr-poll-qr">
              <div className="pr-qr-tile"><img src={`/api/polls/${poll.id}/qr.svg`} alt={`QR-Code zu ${poll.voteUrl}`} /></div>
              <a href={poll.voteUrl} target="_blank" rel="noreferrer" className="pr-poll-url"><span><UrlText url={poll.voteUrl} /></span> <ExternalLink size={13} /></a>
            </div>
            <div className="pr-poll-body">
              <span className="pr-card-kicker"><Vote size={13} /> Live-Umfrage · QR-Code auf Folie {poll.qrSlide}, Ergebnis auf Folie {poll.resultsSlide}</span>
              <h2>{poll.question}</h2>
              <div className="pr-poll-results">
                <PollPie counts={r.counts} total={r.total} labels={false} />
                <ol className="pr-mini-legend">
                  {poll.options.map((o, i) => (
                    <li key={o}><span className="pr-dot" style={{ background: POLL_COLORS[i] }} />{o}<b>{r.counts[i]}</b></li>
                  ))}
                </ol>
              </div>
              <div className="pr-poll-foot">
                <span className="pr-poll-total"><b data-total={r.total}>{r.total}</b> {r.total === 1 ? 'Stimme' : 'Stimmen'}</span>
                <button type="button" className="btn btn-sm btn-danger" disabled={busy || !r.total} onClick={() => reset(poll, r.total)}>
                  <Trash2 size={15} /> Ergebnisse löschen
                </button>
              </div>
            </div>
          </section>
        );
      })}

      <details className="pr-howto">
        <summary>So präsentierst du</summary>
        <ul>
          <li><b>Ein Laptop mit Beamer:</b> „Präsentieren“ öffnet die Referentenansicht. Dort „Publikum öffnen“ – Chrome und Edge fragen einmal nach den Bildschirmen und öffnen die Folien im Vollbild auf dem Beamer. Sonst das Fenster auf den Beamer ziehen und hineinklicken (oder F11).</li>
          <li><b>Zwei Geräte:</b> Auf dem Rechner am Beamer die Publikumsansicht öffnen und anmelden (der User-Zugang reicht). Gesteuert wird mit der Referentenansicht auf dem Laptop oder Handy – die Folien folgen über das Internet.</li>
          <li><b>Tasten:</b> → / Leertaste / Bild ↓ weiter, ← / Bild ↑ zurück, B schwarzer Bildschirm, Pos1/Ende erste/letzte Folie. Ein Presenter (Klicker) funktioniert genauso.</li>
          <li><b>Testen:</b> QR-Code mit dem eigenen Handy scannen, abstimmen – danach hier „Ergebnisse löschen“.</li>
        </ul>
      </details>

      <h2 className="pr-h2">Folien</h2>
      <ol className="pr-grid">
        {deck.slides.map((s) => (
          <li key={s.n}>
            <Link to={`/praesentationen/${id}/referent?folie=${s.n}`} className="pr-thumb" title={`Ab Folie ${s.n} präsentieren`}>
              <img src={s.thumb} alt={`Folie ${s.n}`} loading="lazy" />
              <span className="pr-thumb-n">{s.n}</span>
              {s.poll && <span className="pr-thumb-tag">{s.poll.show === 'qr' ? 'QR-Code' : 'Ergebnis'}</span>}
            </Link>
          </li>
        ))}
      </ol>
      {dialog}
    </div>
  );
}
