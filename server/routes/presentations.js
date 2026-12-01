// Presentations with live polls (see server/presentations.js).
//
// Signed in (any role — the audience view may run on another computer):
//   GET    /api/presentations/:id          slides (notes for the admin only), polls with results, current slide
//   GET    /api/presentations/:id/events   live: slide changes and results (Server-Sent Events)
//   GET    /api/polls/:id/qr.svg           QR code with the address of the voting page
//   GET    /folien/:id/<file>              slide images (app.js)
// Admin:
//   GET    /api/presentations              the list
//   POST   /api/presentations/:id/state    { index, black, by, v } — the slide on show
//   DELETE /api/polls/:id/votes            delete the results (e.g. after a test run)
//   GET    /api/presentations/:id/pptx     the PowerPoint
// Public (no login): the voting page behind the QR code
//   GET    /api/public/polls/:id           question and answers, and this browser's vote
//   POST   /api/public/polls/:id/vote      { option } — one vote per browser (cookie), a new one replaces it
import QRCode from 'qrcode';
import { createRouter, HttpError } from '../http.js';
import { isAdmin, readCookie, requireAdmin, secureFor } from '../auth.js';
import { ALLOWED_HOSTS, PUBLIC_URL } from '../config.js';
import { findPoll, getPresentation, listPresentations } from '../presentations.js';
import { castVote, isVoterId, newVoterId, resetVotes, results, voteOf } from '../polls.js';
import { broadcast, getState, openStream, setState } from '../live.js';

export const VOTER_COOKIE = 'ba_vote';
const VOTER_DAYS = 30;

/** Where the QR codes point: PUBLIC_URL, else the first own domain, else this request's address. */
export function publicBase(req) {
  if (PUBLIC_URL) return PUBLIC_URL;
  const domain = ALLOWED_HOSTS.find((h) => /^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(h));
  return domain ? `https://${domain}` : `${req.protocol}://${req.get('host')}`;
}
const voteUrl = (req, pollId) => `${publicBase(req)}/vote/${pollId}`;

const pollResults = (poll) => results(poll.id, poll.options.length);

function presentationOr404(id) {
  const p = getPresentation(id);
  if (!p) throw new HttpError(404, 'not_found', 'Präsentation nicht gefunden.');
  return p;
}
function pollOr404(id) {
  const found = findPoll(id);
  if (!found) throw new HttpError(404, 'not_found', 'Diese Umfrage gibt es nicht (mehr).');
  return found;
}

function forClient(req, p) {
  const admin = isAdmin(req);
  const overlay = new Map();
  for (const poll of p.polls) {
    if (poll.qr) overlay.set(poll.qr.slide, { id: poll.id, show: 'qr', box: poll.qr.box });
    if (poll.results) overlay.set(poll.results.slide, { id: poll.id, show: 'results', box: poll.results.box });
  }
  return {
    id: p.id, version: p.version, title: p.title, subtitle: p.subtitle, hasSource: admin && Boolean(p.source),
    total: p.total, // with the hidden slides, as PowerPoint counts
    slides: p.slides.map((s) => ({
      n: s.n,
      src: `/folien/${p.id}/${s.file}?v=${p.version}`,
      thumb: `/folien/${p.id}/${s.thumb}?v=${p.version}`,
      notes: admin ? s.notes : '',
      poll: overlay.get(s.n) || null,
    })),
    polls: p.polls.map((poll) => ({
      id: poll.id, question: poll.question, hint: poll.hint, options: poll.options,
      qrSlide: poll.qr?.slide || null, resultsSlide: poll.results?.slide || null,
      voteUrl: voteUrl(req, poll.id), ...pollResults(poll),
    })),
  };
}

// ---- Public: the voting page ----------------------------------------------------
// A brake per IP address — generous, because a whole lecture hall can share one.
const hits = new Map(); // ip → { count, start }
function rateLimit(req) {
  const now = Date.now();
  if (hits.size > 5000) for (const [ip, h] of hits) if (now - h.start > 60000) hits.delete(ip);
  const h = hits.get(req.ip);
  if (!h || now - h.start > 60000) { hits.set(req.ip, { count: 1, start: now }); return; }
  h.count += 1;
  if (h.count > 300) throw new HttpError(429, 'too_many', 'Gerade kommen zu viele Stimmen – bitte kurz warten und noch einmal tippen.');
}

export function publicPollsRouter() {
  const r = createRouter();

  r.get('/api/public/polls/:id', (req, res) => {
    const { poll } = pollOr404(req.params.id);
    res.json({
      poll: { id: poll.id, question: poll.question, hint: poll.hint, options: poll.options },
      voted: voteOf(poll.id, readCookie(req, VOTER_COOKIE)),
    });
  });

  r.post('/api/public/polls/:id/vote', (req, res) => {
    rateLimit(req);
    const { poll, presentation } = pollOr404(req.params.id);
    const option = req.body?.option;
    if (!Number.isInteger(option) || option < 0 || option >= poll.options.length) {
      throw new HttpError(400, 'bad_request', 'Bitte eine Antwort wählen.');
    }
    let voter = readCookie(req, VOTER_COOKIE);
    if (!isVoterId(voter)) {
      voter = newVoterId();
      const attrs = [`${VOTER_COOKIE}=${voter}`, 'Path=/', 'HttpOnly', 'SameSite=Lax', `Max-Age=${VOTER_DAYS * 86400}`];
      if (secureFor(req)) attrs.push('Secure');
      res.setHeader('Set-Cookie', attrs.join('; '));
    }
    castVote(poll.id, voter, option);
    broadcast(presentation.id, 'results', pollResults(poll));
    res.json({ voted: option });
  });

  return r;
}

// ---- Signed in ----------------------------------------------------------------------
const qrCache = new Map(); // url → svg

export default function presentationsRouter() {
  const r = createRouter();

  r.get('/api/presentations', requireAdmin, (req, res) => {
    res.json({
      presentations: listPresentations().map((p) => ({
        id: p.id, title: p.title, subtitle: p.subtitle, slideCount: p.slides.length, hidden: p.total - p.slides.length,
        thumb: `/folien/${p.id}/${p.slides[0].thumb}?v=${p.version}`,
        polls: p.polls.map((poll) => ({ id: poll.id, question: poll.question, total: pollResults(poll).total })),
      })),
    });
  });

  r.get('/api/presentations/:id', (req, res) => {
    const p = presentationOr404(req.params.id);
    res.json({ presentation: forClient(req, p), state: getState(p.id) });
  });

  r.get('/api/presentations/:id/events', (req, res) => {
    const p = presentationOr404(req.params.id);
    const initial = p.polls.map((poll) => ['results', pollResults(poll)]);
    const state = getState(p.id);
    if (state) initial.unshift(['state', state]);
    openStream(req, res, p.id, initial);
  });

  r.post('/api/presentations/:id/state', requireAdmin, (req, res) => {
    const p = presentationOr404(req.params.id);
    const { index, black, by, v } = req.body || {};
    if (!Number.isInteger(index) || index < 0 || index >= p.slides.length) throw new HttpError(400, 'bad_request', 'Ungültige Folie.');
    if (typeof by !== 'string' || !/^[\w-]{4,40}$/.test(by) || !Number.isFinite(v)) throw new HttpError(400, 'bad_request', 'Ungültige Anfrage.');
    res.json({ state: setState(p.id, { index, black: black === true, by, v }) });
  });

  r.get('/api/presentations/:id/pptx', requireAdmin, (req, res) => {
    const p = presentationOr404(req.params.id);
    if (!p.source) throw new HttpError(404, 'not_found', 'Zu dieser Präsentation liegt keine PowerPoint bei.');
    res.download(`${p.dir}/${p.source}`, p.source);
  });

  r.get('/api/polls/:id/qr.svg', async (req, res) => {
    const { poll } = pollOr404(req.params.id);
    const url = voteUrl(req, poll.id);
    if (!qrCache.has(url)) {
      qrCache.set(url, await QRCode.toString(url, { type: 'svg', margin: 0, errorCorrectionLevel: 'M', color: { dark: '#003a70', light: '#ffffff' } }));
    }
    res.type('image/svg+xml').send(qrCache.get(url));
  });

  r.delete('/api/polls/:id/votes', requireAdmin, (req, res) => {
    const { poll, presentation } = pollOr404(req.params.id);
    resetVotes(poll.id);
    const out = pollResults(poll);
    broadcast(presentation.id, 'results', out);
    res.json(out);
  });

  return r;
}
