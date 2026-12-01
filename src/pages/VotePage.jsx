// The voting page behind the QR code — public, made for the phone. One vote per
// browser (a cookie); voting again changes the answer.
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CircleCheck, LoaderCircle, Vote } from 'lucide-react';
import { api } from '../lib/api.js';
import { POLL_COLORS } from '../components/presentation/SlideView.jsx';
import '../styles/presentation.css';

const LETTERS = 'ABCDEFGH';

export default function VotePage() {
  const { id } = useParams();
  const [poll, setPoll] = useState(null);
  const [error, setError] = useState(null);
  const [choice, setChoice] = useState(null);
  const [voted, setVoted] = useState(null);
  const [editing, setEditing] = useState(false);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    document.title = 'Live-Umfrage';
    api.publicPoll(id).then((d) => { setPoll(d.poll); setVoted(d.voted); setChoice(d.voted); }).catch(setError);
  }, [id]);

  const send = async () => {
    if (choice == null) return;
    setSending(true);
    setError(null);
    try { setVoted(await api.vote(id, choice)); setEditing(false); } catch (err) { setError(err); }
    setSending(false);
  };
  const done = voted != null && !editing;

  return (
    <div className="vote-page">
      <header className="vote-top"><Vote size={18} /> Live-Umfrage</header>
      <main className="vote-card">
        {!poll && !error && <LoaderCircle className="spin vote-loading" size={28} />}
        {!poll && error && (
          <div className="vote-done">
            <h1>{error.status === 404 ? 'Diese Umfrage gibt es nicht (mehr).' : 'Die Umfrage konnte nicht geladen werden.'}</h1>
            <p>{error.status === 404 ? 'Bitte den QR-Code auf der Folie noch einmal scannen.' : error.message}</p>
          </div>
        )}
        {poll && done && (
          <div className="vote-done" role="status">
            <CircleCheck size={44} className="vote-ok" />
            <h1>Danke! Deine Stimme ist angekommen.</h1>
            <p>Du hast <b>{LETTERS[voted]} – {poll.options[voted]}</b> gewählt. Das Ergebnis siehst du gleich auf der nächsten Folie.</p>
            <button type="button" className="btn btn-ghost" onClick={() => setEditing(true)}>Antwort ändern</button>
          </div>
        )}
        {poll && !done && (
          <form onSubmit={(e) => { e.preventDefault(); send(); }}>
            <h1>{poll.question}</h1>
            {poll.hint && <p className="vote-hint">{poll.hint}</p>}
            <div className="vote-options" role="radiogroup" aria-label="Antworten">
              {poll.options.map((o, i) => (
                <label key={o} className={`vote-option ${choice === i ? 'on' : ''}`}>
                  <input type="radio" name="option" value={i} checked={choice === i} onChange={() => setChoice(i)} />
                  <span className="vote-letter" style={{ '--c': POLL_COLORS[i] }}>{LETTERS[i]}</span>
                  <span>{o}</span>
                </label>
              ))}
            </div>
            {error && <p className="vote-error" role="alert">{error.message}</p>}
            <button type="submit" className="btn btn-primary vote-send" disabled={choice == null || sending}>
              {sending ? <LoaderCircle className="spin" size={18} /> : null} {voted != null ? 'Antwort ändern' : 'Abstimmen'}
            </button>
          </form>
        )}
      </main>
      <footer className="vote-foot">
        <p>Anonym: Gespeichert wird nur deine Antwort. Ein technisch notwendiges Cookie verhindert doppelte Stimmen.</p>
        <p><Link to="/impressum">Impressum</Link> · <Link to="/datenschutz">Datenschutz</Link></p>
      </footer>
    </div>
  );
}
