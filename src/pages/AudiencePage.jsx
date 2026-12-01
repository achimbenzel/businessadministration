// Publikumsansicht: only the slide, as big as the screen allows, on black.
// Follows the presenter (same computer: BroadcastChannel; other device: server).
// A click switches to full screen; for the admin, arrow keys and presentation
// clickers work here too (the projector window often has the focus).
import { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Maximize, Presentation } from 'lucide-react';
import Empty from '../components/Empty.jsx';
import { SlideView, usePreload } from '../components/presentation/SlideView.jsx';
import { useAuth } from '../lib/auth.jsx';
import { useDeck, useDeckKeys } from '../lib/deck.js';
import { usePageTitle } from '../lib/pageTitle.js';
import '../styles/presentation.css';

export default function AudiencePage() {
  const { id } = useParams();
  const { isAdmin } = useAuth();
  const d = useDeck(id, { control: isAdmin });
  const { deck, error, results, slide, black, index } = d;
  usePageTitle(deck?.title || 'Präsentation');
  useDeckKeys(d, isAdmin);
  usePreload(deck, index);
  const [full, setFull] = useState(() => Boolean(document.fullscreenElement));
  const [idle, setIdle] = useState(false);
  const timer = useRef(null);

  useEffect(() => {
    const onFull = () => setFull(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFull);
    return () => document.removeEventListener('fullscreenchange', onFull);
  }, []);
  // Hide the hint and the mouse pointer after a few seconds without movement.
  useEffect(() => {
    const wake = () => {
      setIdle(false);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setIdle(true), 3000);
    };
    wake();
    window.addEventListener('mousemove', wake);
    return () => { window.removeEventListener('mousemove', wake); clearTimeout(timer.current); };
  }, []);

  const toggleFull = () => {
    if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
    else document.documentElement.requestFullscreen?.().catch(() => {});
  };

  if (error) return <div className="pr-standalone"><Empty icon={Presentation} title="Präsentation nicht gefunden">{error.message}</Empty></div>;
  return (
    <div className={`pr-audience ${idle ? 'idle' : ''}`} onClick={toggleFull} onDoubleClick={(e) => e.preventDefault()}>
      {deck && slide && <SlideView slide={slide} deck={deck} results={results} black={black} eager className="pr-audience-slide" />}
      {!full && !idle && (
        <div className="pr-hint"><Maximize size={16} /> Klicken für Vollbild{isAdmin ? ' · ← → blättern' : ''}</div>
      )}
    </div>
  );
}
