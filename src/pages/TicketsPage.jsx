// Achim-Informatik-Ticket: the board. Everyone writes tickets (problems, wishes,
// questions about the platform); they hang here until the admin ticks them off.
import { useEffect, useState } from 'react';
import { Ticket, Plus, CircleCheck } from 'lucide-react';
import Empty from '../components/Empty.jsx';
import PageLoader from '../components/PageLoader.jsx';
import { TicketCard, TicketDialog } from '../components/Tickets.jsx';
import { useToast } from '../components/Toast.jsx';
import { useConfirm } from '../components/ConfirmDialog.jsx';
import { useAuth } from '../lib/auth.jsx';
import { useTickets } from '../lib/tickets.jsx';
import { usePageTitle } from '../lib/pageTitle.js';

export default function TicketsPage() {
  usePageTitle('Achim-Informatik-Ticket');
  const { isAdmin } = useAuth();
  const { tickets, open, done, error, reload, remove } = useTickets();
  const [view, setView] = useState('open');
  const [writing, setWriting] = useState(false);
  const toast = useToast();
  const { confirm, dialog } = useConfirm();
  useEffect(() => { reload(); }, [reload]); // fresh when the page opens

  const del = async (t) => {
    if (!(await confirm({ title: 'Ticket löschen?', message: `„${t.title}“ wird endgültig entfernt.`, confirmLabel: 'Löschen', danger: true }))) return;
    try { await remove(t.id); toast('Ticket gelöscht', { kind: 'ok' }); } catch (err) { toast(err.message, { kind: 'error' }); }
  };
  const shown = view === 'open' ? open : done;

  return (
    <div className="tickets-page">
      <header className="page-head tickets-head">
        <div>
          <h1>Achim-Informatik-Ticket</h1>
          <p>Etwas funktioniert nicht, ein Inhalt fehlt oder du hast eine Idee? Schreib ein Ticket – es hängt hier an der Pinnwand, bis Achim es erledigt hat.</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setWriting(true)}><Plus size={16} /> Ticket schreiben</button>
      </header>

      <div className="segmented tickets-tabs" role="tablist" aria-label="Tickets">
        <button type="button" role="tab" aria-selected={view === 'open'} className={view === 'open' ? 'on' : ''} onClick={() => setView('open')}>
          Offen <span className="count">{open.length}</span>
        </button>
        <button type="button" role="tab" aria-selected={view === 'done'} className={view === 'done' ? 'on' : ''} onClick={() => setView('done')}>
          Erledigt <span className="count">{done.length}</span>
        </button>
      </div>

      {error && !tickets && <Empty icon={Ticket} title="Tickets konnten nicht geladen werden">{error.message}</Empty>}
      {!tickets && !error && <PageLoader />}
      {tickets && !shown.length && (
        view === 'open'
          ? <Empty icon={CircleCheck} title="Keine offenen Tickets" action={<button className="btn" onClick={() => setWriting(true)}><Plus size={16} /> Ticket schreiben</button>}>
            {isAdmin ? 'Alles abgehakt.' : 'Gerade ist alles erledigt.'}
          </Empty>
          : <Empty icon={Ticket} title="Noch nichts erledigt" />
      )}
      {shown.length > 0 && (
        <div className="ticket-board">
          {shown.map((t) => <TicketCard key={t.id} ticket={t} onDelete={isAdmin ? del : null} />)}
        </div>
      )}

      {writing && <TicketDialog onClose={() => { setWriting(false); setView('open'); }} />}
      {dialog}
    </div>
  );
}
