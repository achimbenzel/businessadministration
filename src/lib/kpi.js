// From EBITDA to the free cash flow — the figures of the "kpiFlow" block (Kennzahlen-
// Rechner) and the BWL chapter. Amounts in Mio €, the tax rate in percent.
//
//   EBIT  = EBITDA − Abschreibungen (/ Rücklagen / Rückstellungen)
//   Gewinnseite:     EBT = EBIT − Zinsen aufs FK
//                    Steuern = EBT × Steuersatz (keine Steuern bei Verlust)
//                    Jahresüberschuss (EAT) = EBT − Steuern
//   Cashflow-Seite:  NOPAT = EBIT − Steuern
//                    Brutto-Cashflow (BCF) = NOPAT + nicht zahlungswirksamer Aufwand − … Ertrag
//                    Free Cashflow (FCF) = BCF − Investitionen + Desinvestitionen − Erhöhung WC
//
// As in the lecture, the taxes are those on the EBT and are deducted on both sides.

export const KPI_DEFAULTS = {
  ebitda: 100, abschreibungen: 20, zinsen: 10, steuersatz: 30,
  ncAufwand: 20, ncErtrag: 0, investitionen: 30, desinvestitionen: 0, wc: 5,
};
export const KPI_KEYS = Object.keys(KPI_DEFAULTS);

export function kpiFlow(v) {
  const ebit = v.ebitda - v.abschreibungen;
  const ebt = ebit - v.zinsen;
  const steuern = Math.max(0, ebt) * (v.steuersatz / 100);
  const eat = ebt - steuern;
  const nopat = ebit - steuern;
  const bcf = nopat + v.ncAufwand - v.ncErtrag;
  const fcf = bcf - v.investitionen + v.desinvestitionen - v.wc;
  return { ebitda: v.ebitda, ebit, ebt, steuern, eat, nopat, bcf, fcf };
}

/**
 * Where the EBITDA goes on one side: the items taken off (positive) or added
 * (negative), and what is left. `parts` are the bar's pieces — every item taken
 * off plus the rest — and add up to the EBITDA plus what was added.
 */
function split(start, items, rest) {
  const off = items.filter((x) => x.value > 1e-9);
  const added = items.filter((x) => x.value < -1e-9).map((x) => ({ ...x, value: -x.value }));
  const parts = [...off, ...(rest.value > 1e-9 ? [rest] : [])];
  const total = parts.reduce((s, x) => s + x.value, 0);
  return { start, parts, added, rest, total };
}

/** Profit side and cash flow side of the EBITDA, for the "Wohin geht das Geld?" bars. */
export function kpiSplit(v, r = kpiFlow(v)) {
  return {
    gewinn: split(v.ebitda, [
      { key: 'abschreibungen', label: 'Abschreibungen / Rückstellungen', value: v.abschreibungen },
      { key: 'zinsen', label: 'Zinsen aufs FK', value: v.zinsen },
      { key: 'steuern', label: 'Steuern', value: r.steuern },
    ], { key: 'eat', label: 'Jahresüberschuss (EAT)', value: r.eat }),
    // EBITDA = Steuern + (Abschreibungen − nicht zahlungswirksamer Aufwand + Ertrag)
    //        + (Investitionen − Desinvestitionen) + Erhöhung WC + FCF
    cash: split(v.ebitda, [
      { key: 'steuern', label: 'Steuern', value: r.steuern },
      { key: 'unbar', label: 'nicht zahlungswirksam (Saldo)', value: v.abschreibungen - v.ncAufwand + v.ncErtrag },
      { key: 'investitionen', label: v.investitionen >= v.desinvestitionen ? 'Investitionen (netto)' : 'Desinvestitionen (netto)', value: v.investitionen - v.desinvestitionen },
      { key: 'wc', label: v.wc >= 0 ? 'Erhöhung Working Capital' : 'Senkung Working Capital', value: v.wc },
    ], { key: 'fcf', label: 'Free Cashflow (FCF)', value: r.fcf }),
  };
}
