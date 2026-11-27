/**
 * Votes of the live polls, kept apart from db.json in data/polls.json: votes
 * come from the public voting page (no login), so they never touch the content.
 *
 *   { "<pollId>": { "votes": { "<voterId>": { "o": <option index>, "t": <time> } } } }
 *
 * The voter id is a random value in the voter's cookie ("ba_vote") — one vote
 * per browser; voting again changes the answer instead of counting twice.
 * Changes are written shortly after (atomic: temp file → rename).
 */
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { nanoid } from 'nanoid';
import { POLLS_PATH } from './config.js';
import { HttpError } from './http.js';

export const MAX_VOTERS = 5000; // per poll
const VOTER = /^[\w-]{16,40}$/;
export const isVoterId = (v) => typeof v === 'string' && VOTER.test(v);

let data = null;

function load() {
  if (data) return data;
  data = {};
  try {
    const raw = JSON.parse(fs.readFileSync(POLLS_PATH, 'utf8'));
    for (const [pollId, p] of Object.entries(raw && typeof raw === 'object' ? raw : {})) {
      const votes = {};
      for (const [voter, v] of Object.entries(p?.votes || {})) {
        if (isVoterId(voter) && Number.isInteger(v?.o) && v.o >= 0 && v.o < 20) votes[voter] = { o: v.o, t: Number(v.t) || 0 };
      }
      data[pollId] = { votes };
    }
  } catch (err) {
    if (err.code !== 'ENOENT') console.warn(`  data/polls.json nicht lesbar (${err.message}) – Umfragen starten leer`);
  }
  return data;
}

/** Votes per option (options beyond n are ignored), and the total. */
export function results(pollId, n) {
  const counts = Array(n).fill(0);
  for (const v of Object.values(load()[pollId]?.votes || {})) if (v.o < n) counts[v.o] += 1;
  return { pollId, counts, total: counts.reduce((a, b) => a + b, 0) };
}

export function voteOf(pollId, voter) {
  const v = isVoterId(voter) ? load()[pollId]?.votes[voter] : null;
  return v ? v.o : null;
}

export const newVoterId = () => nanoid(21);

export function castVote(pollId, voter, option) {
  const d = load();
  const p = d[pollId] || (d[pollId] = { votes: {} });
  if (!p.votes[voter] && Object.keys(p.votes).length >= MAX_VOTERS) {
    throw new HttpError(409, 'poll_full', 'Diese Umfrage hat schon zu viele Stimmen.');
  }
  p.votes[voter] = { o: option, t: Date.now() };
  scheduleSave();
}

export function resetVotes(pollId) {
  delete load()[pollId];
  scheduleSave();
}

// ---- Writing ------------------------------------------------------------------
let timer = null;
let writing = Promise.resolve();

async function save() {
  const json = JSON.stringify(data);
  const tmp = path.join(path.dirname(POLLS_PATH), `.polls-${nanoid(6)}.tmp`);
  try {
    await fsp.writeFile(tmp, json);
    await fsp.rename(tmp, POLLS_PATH);
  } catch (err) {
    await fsp.rm(tmp, { force: true }).catch(() => {});
    console.warn(`  data/polls.json konnte nicht geschrieben werden: ${err.message}`);
  }
}

function scheduleSave() {
  if (timer) return;
  timer = setTimeout(() => { timer = null; writing = writing.then(save); }, 200);
}

/** Write pending votes now (on shutdown). */
export async function flushPolls() {
  if (timer) { clearTimeout(timer); timer = null; writing = writing.then(save); }
  await writing;
}
