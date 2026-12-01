/**
 * Live updates for the presenter and audience views (Server-Sent Events):
 * which slide is shown, and the poll results as votes come in.
 *
 *   event: state    { index, black, by, v }   slide index (0-based), black screen, who changed it (a
 *                                              random id per window) and when (that window's clock)
 *   event: results  { pollId, counts, total }
 *
 * The current slide of each presentation is kept in memory only.
 */
const channels = new Map(); // presentation id → Set of open responses
const states = new Map(); // presentation id → { index, black, by, v }
const MAX_STREAMS = 200;
let open = 0;

const send = (res, event, data) => res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);

/** Keeps the request open and streams events; `initial` = [[event, data] …] sent first. */
export function openStream(req, res, presId, initial = []) {
  if (open >= MAX_STREAMS) return res.status(503).json({ error: 'busy', message: 'Zu viele offene Verbindungen.' });
  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-store, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no', // nginx (Nginx Proxy Manager): pass every event on at once
  });
  res.write('retry: 2000\n\n');
  for (const [event, data] of initial) send(res, event, data);
  if (!channels.has(presId)) channels.set(presId, new Set());
  channels.get(presId).add(res);
  open += 1;
  // A comment every 25 s keeps proxies from closing a quiet connection.
  const ping = setInterval(() => res.write(': ping\n\n'), 25000);
  req.on('close', () => {
    clearInterval(ping);
    channels.get(presId)?.delete(res);
    open -= 1;
  });
  return undefined;
}

export function broadcast(presId, event, data) {
  for (const res of channels.get(presId) || []) send(res, event, data);
}

export const getState = (presId) => states.get(presId) || null;

/**
 * A new slide position from a presenter window. Older news is ignored: from the
 * same window only a newer `v` counts, so requests overtaking each other can't
 * jump back. Returns the state that holds now.
 */
export function setState(presId, next) {
  const cur = states.get(presId);
  if (cur && cur.by === next.by && next.v <= cur.v) return cur;
  states.set(presId, next);
  broadcast(presId, 'state', next);
  return next;
}
