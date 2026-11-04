// The bookkeeping trainer (block "ledger"): balance-sheet accounts, bookings
// "Soll an Haben" and what a booking does to the balance sheet. Pure functions —
// the component (components/blocks/LedgerBlock.jsx) only keeps the journal.
//
// Rules (Bestandskonten):
//   Aktivkonto: Anfangsbestand und Zugänge im Soll, Abgänge im Haben
//   Passivkonto: Anfangsbestand und Zugänge im Haben, Abgänge im Soll
// So the booking decides the kind of change:
//   Soll aktiv, Haben aktiv   → Aktivtausch          (Bilanzsumme bleibt)
//   Soll passiv, Haben passiv → Passivtausch         (Bilanzsumme bleibt)
//   Soll aktiv, Haben passiv  → Aktiv-Passiv-Mehrung (Bilanzverlängerung)
//   Soll passiv, Haben aktiv  → Aktiv-Passiv-Minderung (Bilanzverkürzung)

export const ACCOUNTS = [
  { id: 'bga', name: 'Betriebs- und Geschäftsausstattung', short: 'BGA', side: 'aktiv', group: 'Anlagevermögen' },
  { id: 'waren', name: 'Waren', short: 'Waren', side: 'aktiv', group: 'Umlaufvermögen' },
  { id: 'forderungen', name: 'Forderungen', short: 'Forderungen', side: 'aktiv', group: 'Umlaufvermögen' },
  { id: 'bank', name: 'Bank', short: 'Bank', side: 'aktiv', group: 'Umlaufvermögen' },
  { id: 'kasse', name: 'Kasse', short: 'Kasse', side: 'aktiv', group: 'Umlaufvermögen' },
  { id: 'ek', name: 'Eigenkapital', short: 'Eigenkapital', side: 'passiv', group: 'Eigenkapital' },
  { id: 'darlehen', name: 'Langfristige Verbindlichkeiten', short: 'Langfr. Verb.', side: 'passiv', group: 'Fremdkapital' },
  { id: 'verb', name: 'Kurzfristige Verbindlichkeiten', short: 'Kurzfr. Verb.', side: 'passiv', group: 'Fremdkapital' },
];
const BY_ID = Object.fromEntries(ACCOUNTS.map((a) => [a.id, a]));
export const account = (id) => BY_ID[id];

/** Eröffnungsbilanz: Aktiva 56.000 € = Passiva 56.000 €. */
export const OPENING = { bga: 20000, waren: 15000, forderungen: 8000, bank: 12000, kasse: 1000, ek: 30000, darlehen: 18000, verb: 8000 };

export const CHANGE_TYPES = {
  aktivtausch: {
    label: 'Aktivtausch',
    rule: 'Nur Aktivkonten: eines nimmt zu, eines nimmt ab. Die Bilanzsumme bleibt gleich.',
  },
  passivtausch: {
    label: 'Passivtausch',
    rule: 'Nur Passivkonten: eines nimmt zu, eines nimmt ab. Die Bilanzsumme bleibt gleich.',
  },
  mehrung: {
    label: 'Bilanzverlängerung',
    long: 'Aktiv-Passiv-Mehrung',
    rule: 'Ein Aktivkonto und ein Passivkonto nehmen um denselben Betrag zu. Die Bilanzsumme steigt.',
  },
  minderung: {
    label: 'Bilanzverkürzung',
    long: 'Aktiv-Passiv-Minderung',
    rule: 'Ein Aktivkonto und ein Passivkonto nehmen um denselben Betrag ab. Die Bilanzsumme sinkt.',
  },
};
export const CHANGE_KEYS = Object.keys(CHANGE_TYPES);

/** The kind of balance-sheet change a booking Soll / Haben makes. */
export function changeType(soll, haben) {
  const s = account(soll).side; const h = account(haben).side;
  if (s === 'aktiv') return h === 'aktiv' ? 'aktivtausch' : 'mehrung';
  return h === 'passiv' ? 'passivtausch' : 'minderung';
}

/** What a booking changes: { accountId: +amount | −amount }. */
export function effect(soll, haben, amount) {
  const sign = (id, debit) => ((account(id).side === 'aktiv') === debit ? 1 : -1);
  return { [soll]: sign(soll, true) * amount, [haben]: sign(haben, false) * amount };
}

/** Balances after the journal (a list of { soll, haben, amount }). */
export function balances(journal, opening = OPENING) {
  const b = { ...opening };
  for (const j of journal) for (const [id, d] of Object.entries(effect(j.soll, j.haben, j.amount))) b[id] += d;
  return b;
}

export const totals = (b) => ({
  aktiva: ACCOUNTS.filter((a) => a.side === 'aktiv').reduce((s, a) => s + b[a.id], 0),
  passiva: ACCOUNTS.filter((a) => a.side === 'passiv').reduce((s, a) => s + b[a.id], 0),
});

/** Why a booking can't be made, or '' if it can. */
export function bookingError(b, soll, haben, amount) {
  if (!soll || !haben) return 'Bitte ein Konto im Soll und eines im Haben wählen.';
  if (soll === haben) return 'Soll und Haben müssen zwei verschiedene Konten sein.';
  if (!(amount > 0)) return 'Bitte einen Betrag größer als 0 eingeben.';
  for (const [id, d] of Object.entries(effect(soll, haben, amount))) {
    if (b[id] + d < 0) return `Nicht möglich: ${account(id).name} hätte dann einen negativen Bestand.`;
  }
  return '';
}

/**
 * An account as a T-account: Anfangsbestand (AB), the bookings with the other
 * account as text, and the Schlussbestand (SB) on the smaller side, so that both
 * sides add up to the same total.
 */
export function tAccount(id, journal, opening = OPENING) {
  const aktiv = account(id).side === 'aktiv';
  const soll = []; const haben = [];
  (aktiv ? soll : haben).push({ label: 'AB', amount: opening[id] });
  journal.forEach((j, i) => {
    if (j.soll === id) soll.push({ label: account(j.haben).short, amount: j.amount, n: i + 1 });
    if (j.haben === id) haben.push({ label: account(j.soll).short, amount: j.amount, n: i + 1 });
  });
  const sum = (xs) => xs.reduce((s, x) => s + x.amount, 0);
  const [s, h] = [sum(soll), sum(haben)];
  return { soll, haben, sb: Math.abs(s - h), sbSide: s >= h ? 'haben' : 'soll', total: Math.max(s, h) };
}

/** "Waren 2.000 € an Kurzfristige Verbindlichkeiten 2.000 €" */
export const bookingText = (soll, haben, amount) => `${account(soll).name} ${euro(amount)} an ${account(haben).name} ${euro(amount)}`;

const euroFmt = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
export const euro = (v) => euroFmt.format(v);
export const signedEuro = (v) => `${v > 0 ? '+' : '−'}${euroFmt.format(Math.abs(v))}`;

/** A hint for a wrong booking: which accounts change, and where that goes. */
export function bookingHint(task) {
  return Object.entries(effect(task.soll, task.haben, task.amount)).map(([id, d]) => {
    const a = account(id);
    const side = (a.side === 'aktiv') === (d > 0) ? 'Soll' : 'Haben';
    return `${a.name} ${d > 0 ? 'nimmt zu' : 'nimmt ab'} – ${a.side === 'aktiv' ? 'Aktivkonto' : 'Passivkonto'}, ${d > 0 ? 'Zugang' : 'Abgang'} im ${side}.`;
  }).join(' ');
}

/** Business transactions to practise — mixed, every kind of change more than once. */
export const TASKS = [
  { id: 't1', text: 'Wir kaufen Waren auf Ziel (gegen Rechnung).', amount: 2000, soll: 'waren', haben: 'verb' },
  { id: 't2', text: 'Ein Kunde überweist eine offene Rechnung auf unser Bankkonto.', amount: 3000, soll: 'bank', haben: 'forderungen' },
  { id: 't3', text: 'Wir bezahlen eine Lieferantenrechnung per Banküberweisung.', amount: 1500, soll: 'verb', haben: 'bank' },
  { id: 't4', text: 'Eine kurzfristige Lieferantenschuld wird in ein langfristiges Darlehen umgewandelt.', amount: 4000, soll: 'verb', haben: 'darlehen' },
  { id: 't5', text: 'Wir heben Bargeld vom Bankkonto für die Kasse ab.', amount: 500, soll: 'kasse', haben: 'bank' },
  { id: 't6', text: 'Wir nehmen ein Bankdarlehen auf; der Betrag wird dem Bankkonto gutgeschrieben.', amount: 10000, soll: 'bank', haben: 'darlehen' },
  { id: 't7', text: 'Wir tilgen einen Teil des Darlehens per Banküberweisung.', amount: 2500, soll: 'darlehen', haben: 'bank' },
  { id: 't8', text: 'Ein Darlehensgeber wird Gesellschafter: Sein Darlehen wird in Eigenkapital umgewandelt.', amount: 5000, soll: 'darlehen', haben: 'ek' },
  { id: 't9', text: 'Wir kaufen einen Büroschrank (Betriebs- und Geschäftsausstattung) und bezahlen per Bank.', amount: 1200, soll: 'bga', haben: 'bank' },
  { id: 't10', text: 'Die Inhaberin legt zusätzliches Geld auf das Bankkonto ein (Einlage).', amount: 5000, soll: 'bank', haben: 'ek' },
  { id: 't11', text: 'Wir bezahlen eine Lieferantenrechnung bar.', amount: 300, soll: 'verb', haben: 'kasse' },
  { id: 't12', text: 'Wir verkaufen Waren zum Einkaufspreis auf Ziel.', amount: 1800, soll: 'forderungen', haben: 'waren' },
  { id: 't13', text: 'Wir kaufen einen Computer (Betriebs- und Geschäftsausstattung) auf Ziel.', amount: 900, soll: 'bga', haben: 'verb' },
  { id: 't14', text: 'Ein Kunde bezahlt eine Rechnung bar.', amount: 400, soll: 'kasse', haben: 'forderungen' },
];

/** The next task after index `from` that can be booked with the current balances (−1 if none). */
export function nextTask(b, from = -1) {
  for (let k = 1; k <= TASKS.length; k += 1) {
    const i = (from + k) % TASKS.length;
    const t = TASKS[i];
    if (!bookingError(b, t.soll, t.haben, t.amount)) return i;
  }
  return -1;
}
