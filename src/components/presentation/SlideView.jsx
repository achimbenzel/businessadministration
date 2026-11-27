// One slide: the image from the PowerPoint, and on poll slides a live overlay —
// the QR code for voting, or the results as a pie chart. Sizes inside the
// slide are in cqw (percent of the slide's width), so it looks the same in the
// presenter's small preview and full screen on the projector.
import { useEffect } from 'react';
import { shortUrl } from '../../lib/deck.js';

// Answer colours: A in the deck's navy, then clearly different hues.
export const POLL_COLORS = ['#003a70', '#2e86de', '#f5a623', '#1fa67a', '#e4505b', '#8e6bd8', '#6b7785', '#c2185b'];
const LETTERS = 'ABCDEFGH';
const pct = (n, total) => (total ? Math.round((n / total) * 100) : 0);
const votes = (n) => `${n} ${n === 1 ? 'Stimme' : 'Stimmen'}`;

export function SlideView({ slide, deck, results, black = false, eager = false, className = '' }) {
  if (!slide) return <div className={`pr-slide ${className}`} />;
  const poll = slide.poll && deck?.polls.find((p) => p.id === slide.poll.id);
  const res = poll && (results?.[poll.id] || { counts: poll.counts, total: poll.total });
  const [left, top, width, height] = slide.poll?.box || [];
  return (
    <div className={`pr-slide ${className}`} data-slide={slide.n}>
      <img src={slide.src} alt={`Folie ${slide.n}`} draggable={false} decoding="async" loading={eager ? 'eager' : 'lazy'} />
      {poll && (
        <div className={`pr-overlay pr-overlay-${slide.poll.show}`} style={{ left: `${left}%`, top: `${top}%`, width: `${width}%`, height: `${height}%` }}>
          {slide.poll.show === 'qr' ? <QrCard poll={poll} total={res.total} /> : <PollResults poll={poll} counts={res.counts} total={res.total} />}
        </div>
      )}
      {black && <div className="pr-black" aria-label="Schwarz" />}
    </div>
  );
}

/** The voting address without https://, allowed to wrap before "/vote/…" only. */
export function UrlText({ url }) {
  const short = shortUrl(url);
  const i = short.indexOf('/vote/');
  return i > 0 ? <>{short.slice(0, i)}<wbr />{short.slice(i)}</> : short;
}

function QrCard({ poll, total }) {
  return (
    <div className="pr-qr">
      <div className="pr-qr-tile"><img src={`/api/polls/${encodeURIComponent(poll.id)}/qr.svg`} alt={`QR-Code: ${poll.voteUrl}`} /></div>
      <p className="pr-qr-help">Handy-Kamera auf den Code richten und antippen</p>
      <p className="pr-qr-url"><UrlText url={poll.voteUrl} /></p>
      <p className="pr-qr-count" data-total={total}>{total ? `${votes(total)} abgegeben` : 'Noch keine Stimmen'}</p>
    </div>
  );
}

/** The pie: one circle per answer (a stroke as wide as the radius), so slices grow smoothly as votes arrive. */
export function PollPie({ counts, total, labels = true }) {
  const R = 25;
  const C = 2 * Math.PI * R;
  let at = 0;
  const slices = counts.map((n, i) => {
    const frac = total ? n / total : 0;
    const s = { i, n, frac, start: at };
    at += frac;
    return s;
  });
  const shown = slices.filter((s) => s.n > 0);
  return (
    <svg className="pr-pie" viewBox="0 0 100 100" role="img" aria-label={total ? counts.map((n, i) => `${LETTERS[i]}: ${n}`).join(', ') : 'Noch keine Stimmen'}>
      <circle cx="50" cy="50" r="49.5" className="pr-pie-empty" />
      {slices.map((s) => (
        <circle key={s.i} cx="50" cy="50" r={R} fill="none" stroke={POLL_COLORS[s.i]} strokeWidth={2 * R}
          className="pr-pie-slice" transform="rotate(-90 50 50)"
          style={{ strokeDasharray: `${s.frac * C} ${C}`, strokeDashoffset: -s.start * C }} />
      ))}
      {shown.length > 1 && shown.map((s) => (
        <line key={`l${s.i}`} x1="50" y1="50" x2="50" y2="0" className="pr-pie-edge" style={{ transform: `rotate(${s.start * 360}deg)` }} />
      ))}
      {labels && shown.filter((s) => s.frac >= 0.06).map((s) => {
        const a = (s.start + s.frac / 2) * 2 * Math.PI;
        const r = shown.length === 1 ? 0 : 31;
        return (
          <text key={`t${s.i}`} className="pr-pie-label" style={{ transform: `translate(${50 + r * Math.sin(a)}px, ${50 - r * Math.cos(a)}px)` }}>
            <tspan x="0" dy="-1.5">{LETTERS[s.i]}</tspan>
            <tspan x="0" dy="8" className="pr-pie-pct">{pct(s.n, total)} %</tspan>
          </text>
        );
      })}
    </svg>
  );
}

function PollResults({ poll, counts, total }) {
  return (
    <div className="pr-results">
      <div className="pr-results-pie">
        <PollPie counts={counts} total={total} />
        {!total && <p className="pr-results-empty">Noch keine Stimmen</p>}
      </div>
      <div className="pr-results-side">
        <ol className="pr-legend">
          {poll.options.map((label, i) => (
            <li key={label} className={counts[i] === Math.max(...counts) && total ? 'top' : ''}>
              <span className="pr-legend-letter" style={{ background: POLL_COLORS[i] }}>{LETTERS[i]}</span>
              <span className="pr-legend-label">{label}</span>
              <span className="pr-legend-count">{counts[i] || 0}</span>
              <span className="pr-legend-pct">{pct(counts[i], total)} %</span>
              <span className="pr-legend-bar" style={{ width: `${pct(counts[i], total)}%`, background: POLL_COLORS[i] }} />
            </li>
          ))}
        </ol>
        <p className="pr-results-total"><b>{votes(total)}</b> · abstimmen unter <UrlText url={poll.voteUrl} /></p>
      </div>
    </div>
  );
}

/** Loads the next slides in the background, so turning the page shows them at once. */
export function usePreload(deck, index) {
  useEffect(() => {
    if (!deck) return;
    for (const s of deck.slides.slice(index + 1, index + 3)) { const img = new Image(); img.src = s.src; }
    if (index > 0) { const img = new Image(); img.src = deck.slides[index - 1].src; }
  }, [deck, index]);
}
