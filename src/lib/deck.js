// A presentation in the browser: its slides, which one is on show, and the poll
// results — kept in step between all open views.
//
//   Same computer (presenter + audience window): BroadcastChannel, instant.
//   Other devices (audience on the lecture-hall PC, control from the phone):
//   the server — the admin's changes go to POST …/state, everyone listens to
//   the live events (Server-Sent Events) of …/events.
//
// A state is { index, black, by, v }: `by` names the window that changed it,
// `v` its clock. From each window only newer news counts, so a late echo can't
// jump back.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api } from './api.js';

const windowId = () => `w${Math.random().toString(36).slice(2, 10)}`;

// startSlide: the slide number (as in PowerPoint) to begin with — a hidden one means the next one shown.
export function useDeck(id, { control = false, startSlide = null } = {}) {
  const [deck, setDeck] = useState(null);
  const [error, setError] = useState(null);
  const [state, setState] = useState(null);
  const [results, setResults] = useState({});
  const [online, setOnline] = useState(false);
  const me = useRef(windowId()).current;
  const seen = useRef(new Map()); // window → newest v
  const lastV = useRef(0);
  const current = useRef(null);
  const channel = useRef(null);

  const apply = useCallback((s) => {
    if (!s || !Number.isInteger(s.index)) return false;
    if (s.v <= (seen.current.get(s.by) ?? -Infinity)) return false;
    seen.current.set(s.by, s.v);
    current.current = s;
    setState(s);
    return true;
  }, []);

  const publish = useCallback((s) => {
    channel.current?.postMessage({ type: 'state', state: s });
    if (control) api.showSlide(id, s).catch(() => { /* offline: the BroadcastChannel still works */ });
  }, [control, id]);

  /** Show slide `index` (0-based) — here, in the other windows and, for the admin, on other devices. */
  const show = useCallback((index, black = false) => {
    const v = Math.max(Date.now(), lastV.current + 1);
    lastV.current = v;
    const s = { index, black, by: me, v };
    apply(s);
    publish(s);
  }, [apply, publish, me]);

  // Load the slides; start where asked, else where the presentation is right now.
  useEffect(() => {
    let alive = true;
    setDeck(null); setError(null);
    api.presentation(id).then(({ presentation, state: now }) => {
      if (!alive) return;
      setDeck(presentation);
      setResults(Object.fromEntries(presentation.polls.map((p) => [p.id, { counts: p.counts, total: p.total }])));
      const last = presentation.slides.length - 1;
      if (startSlide != null) {
        const i = presentation.slides.findIndex((s) => s.n >= startSlide);
        show(i === -1 ? last : i);
      }
      else if (now && now.index <= last) apply(now);
      else if (control) show(0);
      else apply({ index: 0, black: false, by: 'start', v: 0 });
    }).catch((err) => { if (alive) setError(err); });
    return () => { alive = false; };
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Same computer: other windows of this presentation.
  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return undefined;
    const bc = new BroadcastChannel(`ba-praesentation-${id}`);
    channel.current = bc;
    bc.onmessage = ({ data }) => {
      if (data?.type === 'state') apply(data.state);
      // A window that just opened asks where we are.
      if (data?.type === 'hello' && current.current) bc.postMessage({ type: 'state', state: current.current });
    };
    bc.postMessage({ type: 'hello' });
    return () => { bc.close(); channel.current = null; };
  }, [id, apply]);

  // Other devices: live events from the server (EventSource reconnects by itself).
  useEffect(() => {
    if (typeof EventSource === 'undefined') return undefined;
    const es = new EventSource(`/api/presentations/${encodeURIComponent(id)}/events`);
    es.addEventListener('open', () => {
      setOnline(true);
      // After a server restart it no longer knows the slide: tell it again.
      if (control && current.current?.by === me) api.showSlide(id, current.current).catch(() => {});
    });
    es.addEventListener('error', () => setOnline(false));
    es.addEventListener('state', (e) => apply(JSON.parse(e.data)));
    es.addEventListener('results', (e) => {
      const r = JSON.parse(e.data);
      setResults((all) => ({ ...all, [r.pollId]: { counts: r.counts, total: r.total } }));
    });
    return () => es.close();
  }, [id, control, apply, me]);

  const nav = useMemo(() => {
    const count = deck?.slides.length || 0;
    const index = state?.index ?? 0;
    return {
      count, index, black: Boolean(state?.black),
      slide: deck?.slides[index] || null,
      next: deck?.slides[index + 1] || null,
      go: (i) => count && show(Math.min(Math.max(0, i), count - 1)),
      forward: () => (state?.black ? show(index) : index < count - 1 && show(index + 1)),
      back: () => (state?.black ? show(index) : index > 0 && show(index - 1)),
      toggleBlack: () => show(index, !state?.black),
    };
  }, [deck, state, show]);

  return { deck, error, results, online, ...nav };
}

/** Arrow keys, PageUp/PageDown (presentation clickers), Space, Home/End and B (black screen). */
export function useDeckKeys(nav, enabled = true) {
  const ref = useRef(nav);
  ref.current = nav;
  useEffect(() => {
    if (!enabled) return undefined;
    const onKey = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented) return;
      const t = e.target;
      if (t.closest?.('input, textarea, select, [contenteditable="true"], .modal')) return;
      // Space/Enter on a focused button press that button – don't also move.
      if ((e.key === ' ' || e.key === 'Enter') && t.closest?.('button, a')) return;
      const n = ref.current;
      const act = {
        ArrowRight: n.forward, ArrowDown: n.forward, PageDown: n.forward, ' ': n.forward, Enter: n.forward, n: n.forward,
        ArrowLeft: n.back, ArrowUp: n.back, PageUp: n.back, Backspace: n.back, p: n.back,
        Home: () => n.go(0), End: () => n.go(n.count - 1), b: n.toggleBlack, B: n.toggleBlack, '.': n.toggleBlack,
      }[e.key];
      if (act) { e.preventDefault(); act(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [enabled]);
}

/** "mba.confinium.io/vote/x" — the address without https:// for the slide. */
export const shortUrl = (url) => String(url || '').replace(/^https?:\/\//, '');
