// Bookkeeping trainer: book business transactions ("Soll an Haben"), name the
// kind of balance-sheet change, watch the Bilanz and the T-accounts. Viewers
// practise, nothing is saved. The admin picks the focus: 'konten' (Buchungssätze
// with T-accounts and Grundbuch) or 'bilanz' (only the kind of change — for the
// chapter before Soll and Haben). Logic: lib/ledger.js.
import { useState } from 'react';
import { RotateCcw, Undo2, SlidersHorizontal, ArrowRight, Check, X, Lightbulb } from 'lucide-react';
import { Inline } from '../Inline.jsx';
import {
  ACCOUNTS, OPENING, CHANGE_TYPES, CHANGE_KEYS, TASKS, account, balances, totals, changeType, effect,
  bookingError, bookingHint, bookingText, tAccount, nextTask, euro, signedEuro,
} from '../../lib/ledger.js';

const SIDES = [['aktiv', 'Aktiva', 'Aktivkonten'], ['passiv', 'Passiva', 'Passivkonten']];
const typeLabel = (k) => (CHANGE_TYPES[k].long ? `${CHANGE_TYPES[k].label} (${CHANGE_TYPES[k].long})` : CHANGE_TYPES[k].label);
// Soft hyphens, so the long names break cleanly in the narrow balance sheet on a phone.
const soft = (name) => name.replace('Geschäftsausstattung', 'Geschäfts\u00adausstattung').replace('Verbindlichkeiten', 'Verbindlich\u00adkeiten');
const changes = (j) => Object.entries(effect(j.soll, j.haben, j.amount)).map(([id, d]) => `${account(id).name} ${signedEuro(d)}`).join(', ');

function AccountSelect({ label, value, onChange, name, disabled = false }) {
  return (
    <label className="lg-field">
      <span>{label}</span>
      <select className="input input-sm" name={name} value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)}>
        <option value="">Konto wählen …</option>
        {SIDES.map(([side, , group]) => (
          <optgroup key={side} label={group}>
            {ACCOUNTS.filter((a) => a.side === side).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </optgroup>
        ))}
      </select>
    </label>
  );
}

function Message({ msg }) {
  if (!msg) return null;
  const Icon = msg.tone === 'ok' ? Check : msg.tone === 'bad' ? X : Lightbulb;
  return <p className={`lg-msg ${msg.tone}`} role="status"><Icon size={16} /> <span>{msg.text}</span></p>;
}

function Balance({ b, delta, before }) {
  const t = totals(b);
  return (
    <section className="lg-balance" aria-label="Bilanz">
      <h4 className="lg-h">Bilanz</h4>
      <div className="lg-cols">
        {SIDES.map(([side, title]) => {
          const accounts = ACCOUNTS.filter((a) => a.side === side);
          const groups = [...new Set(accounts.map((a) => a.group))];
          return (
            <div key={side} className={`lg-side ${side}`}>
              <div className="lg-side-head">{title}</div>
              {groups.map((g) => (
                <div key={g} className="lg-group">
                  <div className="lg-group-name">{g}</div>
                  {accounts.filter((a) => a.group === g).map((a) => {
                    const d = delta[a.id];
                    return (
                      <div key={a.id} className={`lg-row${d ? (d > 0 ? ' up' : ' down') : ''}`} data-account={a.id}>
                        <span className="lg-name">{soft(a.name)}</span>
                        <span className="lg-val">{euro(b[a.id])}{d ? <small>{signedEuro(d)}</small> : null}</span>
                      </div>
                    );
                  })}
                </div>
              ))}
              <div className="lg-sum"><span>Summe</span><span>{euro(side === 'aktiv' ? t.aktiva : t.passiva)}</span></div>
            </div>
          );
        })}
      </div>
      {before && (
        <p className="lg-total">
          Bilanzsumme: {euro(before.aktiva)} → <strong>{euro(t.aktiva)}</strong>
          {t.aktiva === before.aktiva ? ' (unverändert)' : t.aktiva > before.aktiva ? ' (gestiegen)' : ' (gesunken)'}
        </p>
      )}
    </section>
  );
}

function TAccount({ id, journal, hot }) {
  const a = account(id);
  const t = tAccount(id, journal);
  // The Schlussbestand closes the smaller side: in its last row, right above the totals.
  const rows = Math.max(t.soll.length + (t.sbSide === 'soll' ? 1 : 0), t.haben.length + (t.sbSide === 'haben' ? 1 : 0));
  const side = (key) => {
    const out = [...t[key]];
    while (out.length < rows - (t.sbSide === key ? 1 : 0)) out.push(null);
    if (t.sbSide === key) out.push({ label: 'SB', amount: t.sb, sb: true });
    return out;
  };
  const [s, h] = [side('soll'), side('haben')];
  const cell = (x, k) => (x
    ? <div key={k} className={`lg-t-entry${x.sb ? ' sb' : ''}${x.n === journal.length ? ' new' : ''}`}><span>{x.label}</span><span>{euro(x.amount)}</span></div>
    : <div key={k} className="lg-t-entry lg-t-pad" />);
  return (
    <div className={`lg-t${hot ? ' hot' : ''}`} data-account={id}>
      <div className="lg-t-head"><span>S</span><strong>{a.name}</strong><span>H</span></div>
      <div className="lg-t-body">
        <div className="lg-t-col">{Array.from({ length: rows }, (_, i) => cell(s[i], i))}<div className="lg-t-entry total"><span /><span>{euro(t.total)}</span></div></div>
        <div className="lg-t-col">{Array.from({ length: rows }, (_, i) => cell(h[i], i))}<div className="lg-t-entry total"><span /><span>{euro(t.total)}</span></div></div>
      </div>
    </div>
  );
}

function LedgerTrainer({ block }) {
  const focus = block.focus === 'bilanz' ? 'bilanz' : 'konten';
  const firstStep = focus === 'bilanz' ? 'art' : 'buchen';
  const [mode, setMode] = useState('ueben'); // 'ueben' | 'frei'
  const [journal, setJournal] = useState([]);
  const [taskIdx, setTaskIdx] = useState(() => nextTask(OPENING));
  const [step, setStep] = useState(firstStep); // 'buchen' → 'art' → 'fertig'
  const [soll, setSoll] = useState('');
  const [haben, setHaben] = useState('');
  const [amount, setAmount] = useState('');
  const [tries, setTries] = useState(0);
  const [picked, setPicked] = useState(null);
  const [bookMsg, setBookMsg] = useState(null);
  const [artMsg, setArtMsg] = useState(null);
  const [freeMsg, setFreeMsg] = useState(null);
  const [score, setScore] = useState({ points: 0, max: 0 });
  const [allAccounts, setAllAccounts] = useState(false);

  const b = balances(journal);
  const last = journal[journal.length - 1];
  const delta = last ? effect(last.soll, last.haben, last.amount) : {};
  const before = last ? totals(balances(journal.slice(0, -1))) : null;
  const task = taskIdx >= 0 ? TASKS[taskIdx] : null;
  const point = (got) => setScore((x) => ({ points: x.points + (got ? 1 : 0), max: x.max + 1 }));
  const book = (j) => setJournal((js) => [...js, j]);

  const reset = () => {
    setJournal([]); setTaskIdx(nextTask(OPENING)); setStep(firstStep); setSoll(''); setHaben(''); setAmount('');
    setTries(0); setPicked(null); setBookMsg(null); setArtMsg(null); setFreeMsg(null); setScore({ points: 0, max: 0 });
  };
  const next = () => {
    setTaskIdx(nextTask(b, taskIdx)); setStep(firstStep); setSoll(''); setHaben(''); setTries(0); setPicked(null); setBookMsg(null); setArtMsg(null);
  };

  const checkBooking = () => {
    if (!soll || !haben) { setBookMsg({ tone: 'info', text: 'Bitte ein Konto im Soll und eines im Haben wählen.' }); return; }
    if (soll === task.soll && haben === task.haben) {
      book({ soll, haben, amount: task.amount, text: task.text });
      point(tries === 0);
      setBookMsg({ tone: 'ok', text: `Richtig: ${bookingText(soll, haben, task.amount)}.` });
      setStep('art');
      return;
    }
    setTries((n) => n + 1);
    setBookMsg(soll === task.haben && haben === task.soll
      ? { tone: 'bad', text: 'Die Konten stimmen – aber Soll und Haben sind vertauscht.' }
      : { tone: 'bad', text: `Noch nicht. Tipp: ${bookingHint(task)}` });
  };
  const showSolution = () => {
    book({ soll: task.soll, haben: task.haben, amount: task.amount, text: task.text });
    point(false);
    setSoll(task.soll); setHaben(task.haben);
    setBookMsg({ tone: 'info', text: `Lösung: ${bookingText(task.soll, task.haben, task.amount)}.` });
    setStep('art');
  };
  const pickType = (k) => {
    const right = changeType(task.soll, task.haben);
    const j = { soll: task.soll, haben: task.haben, amount: task.amount, text: task.text };
    if (focus === 'bilanz') book(j); // the Bilanz shows the change once the kind is named
    point(k === right);
    setPicked(k);
    const why = `${CHANGE_TYPES[right].rule} Hier: ${changes(j)}.`;
    setArtMsg(k === right
      ? { tone: 'ok', text: `Richtig – ${typeLabel(right)}. ${why}` }
      : { tone: 'bad', text: `Leider nein – das ist ein${right.endsWith('tausch') ? '' : 'e'} ${typeLabel(right)}. ${why}` });
    setStep('fertig');
  };
  const freeBook = () => {
    const n = Math.round(Number(String(amount).replace(/\./g, '').replace(',', '.')));
    const err = bookingError(b, soll, haben, n);
    if (err) { setFreeMsg({ tone: 'bad', text: err }); return; }
    book({ soll, haben, amount: n, text: 'eigene Buchung' });
    const k = changeType(soll, haben);
    setFreeMsg({ tone: 'ok', text: `Gebucht: ${bookingText(soll, haben, n)} – ${typeLabel(k)}. ${CHANGE_TYPES[k].rule}` });
  };

  const touched = new Set(journal.flatMap((j) => [j.soll, j.haben]));
  const shown = ACCOUNTS.filter((a) => allAccounts || touched.has(a.id));

  return (
    <div className="demo lg">
      <div className="demo-head">
        <span className="demo-badge"><SlidersHorizontal size={13} /> Interaktiv</span>
        {journal.length > 0 && <button type="button" className="btn btn-ghost btn-sm demo-reset" onClick={reset}><RotateCcw size={14} /> Neu starten</button>}
      </div>
      {block.title && <h3 className="demo-title"><Inline text={block.title} /></h3>}

      {focus === 'konten' && (
        <div className="segmented segmented-sm lg-modes" role="tablist" aria-label="Modus">
          {[['ueben', 'Geschäftsfälle üben'], ['frei', 'Frei buchen']].map(([k, l]) => (
            <button key={k} type="button" role="tab" aria-selected={mode === k} className={mode === k ? 'on' : ''} onClick={() => setMode(k)}>{l}</button>
          ))}
        </div>
      )}

      {mode === 'ueben' || focus === 'bilanz' ? (
        <section className="lg-task" aria-label="Geschäftsfall">
          {task ? (
            <>
              <div className="lg-task-head">
                <span>Geschäftsfall</span>
                {score.max > 0 && <span className="lg-score">{score.points} von {score.max} Punkten</span>}
              </div>
              <p className="lg-task-text">{task.text} <strong className="lg-amount">{euro(task.amount)}</strong></p>

              {focus === 'konten' && (
                <div className="lg-step">
                  <div className="lg-step-title"><span className="lg-step-num">1</span> Buchungssatz: Soll an Haben</div>
                  <div className="lg-booking">
                    <AccountSelect label="Soll" name="soll" value={soll} disabled={step !== 'buchen'} onChange={(v) => { setSoll(v); setBookMsg(null); }} />
                    <span className="lg-an">an</span>
                    <AccountSelect label="Haben" name="haben" value={haben} disabled={step !== 'buchen'} onChange={(v) => { setHaben(v); setBookMsg(null); }} />
                  </div>
                  {step === 'buchen' && (
                    <div className="lg-actions">
                      <button type="button" className="btn btn-primary btn-sm" onClick={checkBooking}>Buchen</button>
                      {tries >= 2 && <button type="button" className="btn btn-ghost btn-sm" onClick={showSolution}>Lösung zeigen</button>}
                    </div>
                  )}
                  <Message msg={bookMsg} />
                </div>
              )}

              {step !== 'buchen' && (
                <div className="lg-step">
                  <div className="lg-step-title"><span className="lg-step-num">{focus === 'konten' ? 2 : 1}</span> Welche Bilanzveränderung ist das?</div>
                  <div className="lg-types">
                    {CHANGE_KEYS.map((k) => {
                      const mark = step !== 'fertig' ? '' : k === changeType(task.soll, task.haben) ? ' right' : k === picked ? ' wrong' : '';
                      return <button key={k} type="button" className={`btn btn-sm lg-type${mark}`} disabled={step === 'fertig'} onClick={() => pickType(k)}>{typeLabel(k)}</button>;
                    })}
                  </div>
                  <Message msg={artMsg} />
                </div>
              )}

              {step === 'fertig' && (
                <button type="button" className="btn btn-primary btn-sm lg-next" onClick={next}>Nächster Geschäftsfall <ArrowRight size={15} /></button>
              )}
            </>
          ) : (
            <p className="lg-task-text">Alle Geschäftsfälle sind gebucht – mit „Neu starten“ geht es von vorn los.</p>
          )}
        </section>
      ) : (
        <section className="lg-task" aria-label="Frei buchen">
          <div className="lg-task-head"><span>Eigene Buchung</span></div>
          <div className="lg-booking">
            <AccountSelect label="Soll" name="soll" value={soll} onChange={(v) => { setSoll(v); setFreeMsg(null); }} />
            <span className="lg-an">an</span>
            <AccountSelect label="Haben" name="haben" value={haben} onChange={(v) => { setHaben(v); setFreeMsg(null); }} />
          </div>
          <div className="lg-actions">
            <label className="lg-field lg-amount-field">
              <span>Betrag (€)</span>
              <input className="input input-sm" name="betrag" inputMode="numeric" value={amount} placeholder="z. B. 1000" onChange={(e) => { setAmount(e.target.value); setFreeMsg(null); }} />
            </label>
            <button type="button" className="btn btn-primary btn-sm" onClick={freeBook}>Buchen</button>
            {journal.length > 0 && (
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setJournal((js) => js.slice(0, -1)); setFreeMsg(null); }}><Undo2 size={14} /> Rückgängig</button>
            )}
          </div>
          <Message msg={freeMsg} />
        </section>
      )}

      <Balance b={b} delta={delta} before={before} />

      {focus === 'konten' && (
        <section className="lg-ledger" aria-label="Konten">
          <div className="lg-ledger-head">
            <h4 className="lg-h">T-Konten</h4>
            <label className="mk-check"><input type="checkbox" checked={allAccounts} onChange={(e) => setAllAccounts(e.target.checked)} /> alle Konten</label>
          </div>
          {shown.length ? (
            <div className="lg-taccounts">
              {shown.map((a) => <TAccount key={a.id} id={a.id} journal={journal} hot={Boolean(delta[a.id])} />)}
            </div>
          ) : <p className="lg-empty">Nach der ersten Buchung erscheinen hier die betroffenen Konten – oder „alle Konten“ wählen.</p>}
          {journal.length > 0 && (
            <>
              <h4 className="lg-h">Grundbuch</h4>
              <ol className="lg-journal">
                {journal.map((j, i) => (
                  <li key={i}>
                    <span className="lg-journal-text">{bookingText(j.soll, j.haben, j.amount)}</span>
                    <span className="lg-tag">{CHANGE_TYPES[changeType(j.soll, j.haben)].label}</span>
                  </li>
                ))}
              </ol>
            </>
          )}
        </section>
      )}

      {block.caption && <p className="demo-caption"><Inline text={block.caption} /></p>}
    </div>
  );
}

export function LedgerView({ block }) {
  return <LedgerTrainer block={block} />;
}

export function LedgerEdit({ block, onChange, autoFocus }) {
  const focus = block.focus === 'bilanz' ? 'bilanz' : 'konten';
  return (
    <div className="ed-stack">
      <input className="input input-sm" value={block.title} autoFocus={autoFocus} placeholder="Überschrift (optional)" maxLength={200}
        onChange={(e) => onChange({ title: e.target.value })} />
      <div className="segmented segmented-sm" role="tablist" aria-label="Schwerpunkt">
        {[['konten', 'Buchungssätze & T-Konten'], ['bilanz', 'Nur Bilanzveränderungen']].map(([k, l]) => (
          <button key={k} type="button" role="tab" aria-selected={focus === k} className={focus === k ? 'on' : ''} onClick={() => onChange({ focus: k })}>{l}</button>
        ))}
      </div>
      <p className="ed-help">
        {focus === 'konten'
          ? 'Lernende buchen Geschäftsfälle (Soll an Haben), bestimmen die Bilanzveränderung und sehen Bilanz, T-Konten und Grundbuch. Dazu „Frei buchen“.'
          : 'Lernende bestimmen nur die Art der Bilanzveränderung; die Bilanz zeigt danach die Änderung – ohne Soll und Haben.'}
        {' '}Gespeichert wird dabei nichts.
      </p>
      <input className="input input-sm" value={block.caption} placeholder="Bildunterschrift / Aufgabe (optional)" maxLength={500}
        onChange={(e) => onChange({ caption: e.target.value })} />
    </div>
  );
}
