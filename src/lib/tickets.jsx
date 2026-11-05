// The tickets of Achim-Informatik-Ticket — loaded once for the sidebar's count,
// the board and the start page. Every change goes through here, so all three
// stay in step.
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from './api.js';

export const TICKET_CATEGORIES = [
  { key: 'fehler', label: 'Fehler', color: 'red' },
  { key: 'wunsch', label: 'Wunsch', color: 'violet' },
  { key: 'frage', label: 'Frage', color: 'blue' },
  { key: 'sonstiges', label: 'Sonstiges', color: 'teal' },
];
export const categoryOf = (key) => TICKET_CATEGORIES.find((c) => c.key === key) || TICKET_CATEGORIES[3];

const TicketsContext = createContext(null);

export function TicketsProvider({ children }) {
  const [state, setState] = useState({ tickets: null, error: null });
  const reload = useCallback(async () => {
    try { setState({ tickets: await api.tickets(), error: null }); } catch (error) { setState((s) => ({ ...s, error })); }
  }, []);
  useEffect(() => { reload(); }, [reload]);

  const value = useMemo(() => {
    const all = state.tickets || [];
    const put = (t) => setState((s) => ({ ...s, tickets: [t, ...(s.tickets || []).filter((x) => x.id !== t.id)] }));
    return {
      ...state,
      // Open: newest first. Done: most recently ticked off first.
      open: all.filter((t) => t.status === 'open').sort((a, b) => b.createdAt - a.createdAt),
      done: all.filter((t) => t.status === 'done').sort((a, b) => b.doneAt - a.doneAt),
      reload,
      create: async (data) => { const t = await api.createTicket(data); put(t); return t; },
      setStatus: async (id, status) => { const t = await api.updateTicket(id, { status }); put(t); return t; },
      remove: async (id) => {
        await api.deleteTicket(id);
        setState((s) => ({ ...s, tickets: (s.tickets || []).filter((x) => x.id !== id) }));
      },
    };
  }, [state, reload]);
  return <TicketsContext.Provider value={value}>{children}</TicketsContext.Provider>;
}

export const useTickets = () => useContext(TicketsContext);
