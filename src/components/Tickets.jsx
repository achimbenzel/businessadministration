// Achim-Informatik-Ticket: a ticket as a note on the board, and the dialog to
// write one. Everyone writes tickets; only the admin ticks them off, reopens or
// deletes them (the server checks that too).
import { useState } from 'react';
import { CircleCheck, RotateCcw, Trash2, Clock, User } from 'lucide-react';
import Modal from './Modal.jsx';
import AutoTextarea from './AutoTextarea.jsx';
import { useToast } from './Toast.jsx';
import { useAuth } from '../lib/auth.jsx';
import { useTickets, TICKET_CATEGORIES, categoryOf } from '../lib/tickets.jsx';
import { fmtUpdated } from '../lib/format.js';
import '../styles/tickets.css';

const tone = (color) => ({ '--tc': `var(--c-${color})`, '--tc-rgb': `var(--c-${color}-rgb)` });

/** One ticket. onDelete: ask before deleting (the board passes its confirm dialog). */
export function TicketCard({ ticket, onDelete, compact = false }) {
  const { isAdmin } = useAuth();
  const { setStatus } = useTickets();
  const toast = useToast();
  const cat = categoryOf(ticket.category);
  const done = ticket.status === 'done';
  const set = async (status) => {
    try {
      await setStatus(ticket.id, status);
      toast(status === 'done' ? `„${ticket.title}“ abgehakt` : `„${ticket.title}“ wieder offen`, { kind: 'ok' });
    } catch (err) { toast(err.message, { kind: 'error' }); }
  };
  return (
    <article className={`ticket${done ? ' done' : ''}${compact ? ' compact' : ''}`} style={tone(cat.color)} data-ticket={ticket.id}>
      <div className="ticket-top">
        <span className="ticket-cat">{cat.label}</span>
        {done && <span className="ticket-done-tag"><CircleCheck size={13} /> erledigt</span>}
      </div>
      <h3 className="ticket-title">{ticket.title}</h3>
      {ticket.text && <p className="ticket-text">{ticket.text}</p>}
      <div className="ticket-meta">
        {ticket.author && <span><User size={12} /> {ticket.author}</span>}
        <span><Clock size={12} /> {done ? `erledigt ${fmtUpdated(ticket.doneAt)}` : fmtUpdated(ticket.createdAt)}</span>
      </div>
      {isAdmin && (
        <div className="ticket-actions">
          {done ? (
            <>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => set('open')}><RotateCcw size={14} /> Wieder öffnen</button>
              {onDelete && (
                <button type="button" className="icon-btn icon-btn-ghost icon-btn-sm ticket-delete" aria-label="Ticket löschen" title="Löschen"
                  onClick={() => onDelete(ticket)}><Trash2 size={15} /></button>
              )}
            </>
          ) : (
            <button type="button" className="btn btn-sm ticket-check" onClick={() => set('done')}><CircleCheck size={15} /> Abhaken</button>
          )}
        </div>
      )}
    </article>
  );
}

export function TicketDialog({ onClose }) {
  const { create } = useTickets();
  const toast = useToast();
  const [form, setForm] = useState({ title: '', text: '', category: 'fehler', author: '' });
  const [busy, setBusy] = useState(false);
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const submit = async (e) => {
    e.preventDefault();
    if (!form.title.trim() || busy) return;
    setBusy(true);
    try {
      await create({ ...form, title: form.title.trim(), author: form.author.trim() });
      toast('Ticket aufgehängt', { kind: 'ok' });
      onClose();
    } catch (err) {
      toast(err.message, { kind: 'error' });
      setBusy(false);
    }
  };
  return (
    <Modal title="Ticket schreiben" onClose={onClose} size="sm"
      footer={(
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose}>Abbrechen</button>
          <button type="submit" form="ticket-form" className="btn btn-primary" disabled={!form.title.trim() || busy}>Ticket aufhängen</button>
        </>
      )}>
      <form id="ticket-form" className="form" onSubmit={submit}>
        <div className="field">
          <span>Art</span>
          <div className="ticket-cats" role="radiogroup" aria-label="Art des Tickets">
            {TICKET_CATEGORIES.map((c) => (
              <button key={c.key} type="button" role="radio" aria-checked={form.category === c.key} style={tone(c.color)}
                className={`ticket-cat-pick${form.category === c.key ? ' on' : ''}`} onClick={() => set({ category: c.key })}>{c.label}</button>
            ))}
          </div>
        </div>
        <label className="field">
          <span>Titel</span>
          <input className="input" name="title" value={form.title} maxLength={120} placeholder="z. B. Quiz in Kapitel 1.4 zählt falsch"
            onChange={(e) => set({ title: e.target.value })} />
        </label>
        <label className="field">
          <span>Beschreibung (optional)</span>
          <AutoTextarea className="input" name="text" minRows={3} value={form.text} maxLength={4000}
            placeholder="Was ist passiert, wo, und was hättest du erwartet?" onChange={(e) => set({ text: e.target.value })} />
        </label>
        <label className="field">
          <span>Dein Name (optional)</span>
          <input className="input" name="author" value={form.author} maxLength={60} placeholder="damit Achim weiß, von wem es kommt"
            onChange={(e) => set({ author: e.target.value })} />
        </label>
      </form>
    </Modal>
  );
}
