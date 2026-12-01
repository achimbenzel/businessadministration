// Admin: the presentations with live polls (built from PowerPoints in
// praesentationen/, see praesentationen/README.md).
import { Link } from 'react-router-dom';
import { Presentation, Vote } from 'lucide-react';
import Empty from '../components/Empty.jsx';
import PageLoader from '../components/PageLoader.jsx';
import { useAuth } from '../lib/auth.jsx';
import { api } from '../lib/api.js';
import { useLoad } from '../lib/useLoad.js';
import { usePageTitle } from '../lib/pageTitle.js';
import '../styles/presentation.css';

export default function PresentationsPage() {
  usePageTitle('Präsentationen');
  const { isAdmin } = useAuth();
  const { data: list, error } = useLoad(() => (isAdmin ? api.presentations() : Promise.resolve([])), [isAdmin]);
  if (!isAdmin) return <Empty icon={Presentation} title="Nur für Admins" />;
  if (error) return <Empty icon={Presentation} title="Präsentationen konnten nicht geladen werden">{error.message}</Empty>;
  if (!list) return <PageLoader />;
  return (
    <div className="pr-page">
      <header className="page-head">
        <h1>Präsentationen</h1>
        <p>Folien durchklicken, mit Referentenansicht präsentieren und das Publikum per QR-Code live abstimmen lassen.</p>
      </header>
      {!list.length && <Empty icon={Presentation} title="Noch keine Präsentation">Eine PowerPoint wird über den Code eingebunden (praesentationen/).</Empty>}
      <div className="pr-cards">
        {list.map((p) => (
          <Link key={p.id} to={`/praesentationen/${p.id}`} className="pr-card">
            <img src={p.thumb} alt="" />
            <span className="pr-card-body">
              <span className="pr-card-kicker">{p.subtitle}</span>
              <strong>{p.title}</strong>
              <span className="pr-card-meta">
                {p.slideCount} Folien{p.hidden ? ` (${p.hidden} ausgeblendet)` : ''}
                {p.polls.map((poll) => <span key={poll.id}><Vote size={14} /> Umfrage · {poll.total} {poll.total === 1 ? 'Stimme' : 'Stimmen'}</span>)}
              </span>
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}
