// Kennzahlen-Rechner: from EBITDA to the annual result (profit side) and to the
// free cash flow (cash flow side), with the amounts on every step and two bars
// that show where the EBITDA goes. Viewers move sliders (nothing is saved); the
// admin sets the starting example with number fields. Maths: lib/kpi.js.
import { useEffect, useMemo, useState } from 'react';
import { RotateCcw, SlidersHorizontal, TriangleAlert } from 'lucide-react';
import { Slider, NumberField } from './demos/DemoControls.jsx';
import { Inline } from '../Inline.jsx';
import { KPI_KEYS, kpiFlow, kpiSplit } from '../../lib/kpi.js';

const nf = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 });
const num = (v) => nf.format(Math.abs(v) < 1e-9 ? 0 : v).replace(/^-/, '−');
const mio = (v) => `${num(v)} Mio €`;
const signed = (v) => `${v < 0 ? '−' : '+'} ${num(Math.abs(v))}`;
const pick = (b) => Object.fromEntries(KPI_KEYS.map((k) => [k, b[k]]));

const COLORS = { abschreibungen: 'faint', zinsen: 'pink', steuern: 'amber', eat: 'violet', unbar: 'faint', investitionen: 'blue', wc: 'pink', fcf: 'green' };

function Node({ name, sub, value, tone = '', strong = false }) {
  return (
    <div className={`kf-node ${tone}${strong ? ' strong' : ''}`}>
      <span className="kf-node-name">{name}{sub && <small>{sub}</small>}</span>
      <strong className="kf-node-value">{mio(value)}</strong>
    </div>
  );
}

/** An arrow between two nodes with its calculation steps: [[text, amount]]. */
function Step({ items, tax = false }) {
  return (
    <div className={`kf-step${tax ? ' tax' : ''}`}>
      <span className="kf-line" aria-hidden="true" />
      <span className="kf-step-items">
        {items.map(([t, v]) => <span key={t}>{t} <b>{signed(v)}</b></span>)}
      </span>
      <span className="kf-line kf-arrow" aria-hidden="true" />
    </div>
  );
}

function Bar({ title, side, note }) {
  return (
    <div className="kf-bar-block">
      <div className="kf-bar-title">{title}</div>
      <div className="kf-bar" role="img" aria-label={`${title}: ${side.parts.map((p) => `${p.label} ${mio(p.value)}`).join(', ')}`}>
        {side.parts.map((p) => (
          <span key={p.key} className={`kf-seg c-${COLORS[p.key]}${p === side.rest ? ' rest' : ''}`} style={{ flexGrow: p.value }}
            title={`${p.label}: ${mio(p.value)}`}>
            {p.value / side.total >= 0.09 ? num(p.value) : ''}
          </span>
        ))}
      </div>
      <ul className="kf-legend">
        {side.parts.map((p) => (
          <li key={p.key} className={p === side.rest ? 'rest' : ''}>
            <span className={`kf-dot c-${COLORS[p.key]}`} />
            <span>{p.label}</span>
            <b>{mio(p.value)}</b>
            <small>{side.start > 0 ? `${Math.round((p.value / side.start) * 100)} %` : ''}</small>
          </li>
        ))}
        {side.added.map((p) => (
          <li key={`+${p.key}`} className="added"><span className="kf-dot" /><span>dazu: {p.label}</span><b>+ {mio(p.value)}</b><small /></li>
        ))}
      </ul>
      {note && <p className="kf-note">{note}</p>}
    </div>
  );
}

function KpiFlow({ block }) {
  const base = useMemo(() => pick(block), KPI_KEYS.map((k) => block[k])); // eslint-disable-line react-hooks/exhaustive-deps
  const [v, setV] = useState(base);
  const [coupled, setCoupled] = useState(base.ncAufwand === base.abschreibungen);
  useEffect(() => { setV(base); setCoupled(base.ncAufwand === base.abschreibungen); }, [base]);
  const set = (patch) => setV((cur) => {
    const next = { ...cur, ...patch };
    if (coupled && patch.abschreibungen !== undefined) next.ncAufwand = patch.abschreibungen;
    return next;
  });
  const changed = KPI_KEYS.some((k) => v[k] !== base[k]);
  const r = kpiFlow(v);
  const s = kpiSplit(v, r);
  const max = (k, floor) => Math.max(floor, Math.ceil((base[k] * 2) / 10) * 10);

  return (
    <div className="demo kf">
      <div className="demo-head">
        <span className="demo-badge"><SlidersHorizontal size={13} /> Interaktiv</span>
        {changed && <button type="button" className="btn btn-ghost btn-sm demo-reset" onClick={() => { setV(base); setCoupled(base.ncAufwand === base.abschreibungen); }}><RotateCcw size={14} /> Beispiel zurücksetzen</button>}
      </div>
      {block.title && <h3 className="demo-title"><Inline text={block.title} /></h3>}

      <div className="kf-flow">
        <Node name="EBITDA" sub="Ergebnis vor Zinsen, Steuern und Abschreibungen" value={r.ebitda} tone="top" />
        <Step items={[['Abschreibungen / Rücklagen / Rückstellungen', -v.abschreibungen]]} />
        <Node name="EBIT" sub="Ergebnis vor Zinsen und Steuern" value={r.ebit} tone="top" />
        <div className="kf-sides">
          <div className="kf-fork" aria-hidden="true" />
          <section className="kf-side gewinn" aria-label="Gewinnseite">
            <div className="kf-side-head"><b>Gewinnseite</b><small>Was bleibt den Eigentümern?</small></div>
            <Step items={[['Zinsen aufs FK', -v.zinsen]]} />
            <Node name="EBT" sub="Ergebnis vor Steuern" value={r.ebt} tone="gewinn" />
            <Step items={[[`Steuern (${num(v.steuersatz)} % vom EBT)`, -r.steuern]]} tax />
            <Node name="Jahresüberschuss (EAT)" sub="Ergebnis nach Steuern" value={r.eat} tone="gewinn" strong />
          </section>
          <div className="kf-tax">
            <b>Steuern</b>
            <span>EBT × Steuersatz</span>
            <span className="kf-tax-calc">{num(r.ebt)} × {num(v.steuersatz)} % = <b>{mio(r.steuern)}</b></span>
            <small>{r.ebt > 0 ? 'Abgezogen links vom EBT und rechts vom EBIT.' : 'Kein Gewinn vor Steuern – keine Steuern.'}</small>
          </div>
          <section className="kf-side cash" aria-label="Cashflow-Seite">
            <div className="kf-side-head"><b>Cashflow-Seite</b><small>Wie viel Geld erzeugt das operative Geschäft?</small></div>
            <Step items={[[`Steuern (${num(v.steuersatz)} % vom EBT)`, -r.steuern]]} tax />
            <Node name="NOPAT" sub="EBIT − Steuern" value={r.nopat} tone="cash" />
            <Step items={[['nicht zahlungswirksamer Aufwand', v.ncAufwand], ['nicht zahlungswirksamer Ertrag', -v.ncErtrag]]} />
            <Node name="Brutto-Cashflow (BCF)" sub="operativ" value={r.bcf} tone="cash" />
            <Step items={[['Investitionen', -v.investitionen], ['Desinvestitionen', v.desinvestitionen], [v.wc >= 0 ? 'Erhöhung WC' : 'Senkung WC', -v.wc]]} />
            <Node name="Free Cashflow (FCF)" sub="für alle Kapitalgeber" value={r.fcf} tone="fcf" strong />
          </section>
        </div>
      </div>

      <div className="kf-bars">
        <h4 className="kf-h">Wohin gehen die {mio(v.ebitda)}?</h4>
        <Bar title="Gewinnseite → Jahresüberschuss" side={s.gewinn} />
        <Bar title="Cashflow-Seite → Free Cashflow" side={s.cash}
          note={v.abschreibungen > 0 && coupled ? 'Abschreibungen kosten kein Geld: Auf der Cashflow-Seite werden sie als nicht zahlungswirksamer Aufwand wieder addiert.' : null} />
        {r.eat < 0 && <p className="demo-warning"><TriangleAlert size={15} /> Verlust: Nach Zinsen und Steuern bleibt den Eigentümern nichts – der Jahresüberschuss ist negativ.</p>}
        {r.fcf < 0 && <p className="demo-warning"><TriangleAlert size={15} /> Negativer Free Cashflow: Das Geschäft verbraucht mehr Geld, als es erzeugt – die Lücke müssen Kapitalgeber füllen.</p>}
        {r.fcf > 0 && v.zinsen > 0 && <p className="kf-note">Aus dem Free Cashflow von {mio(r.fcf)} werden die Zinsen ({mio(v.zinsen)}) an die Fremdkapitalgeber gezahlt; der Rest steht den Eigentümern zur Verfügung.</p>}
      </div>

      <div className="kf-controls">
        <div className="kf-group">
          <div className="kf-group-head">Gewinnseite</div>
          <Slider name="EBITDA" label="in Mio €" value={v.ebitda} min={0} max={max('ebitda', 200)} step={5} fmt={mio} onChange={(ebitda) => set({ ebitda })} />
          <Slider name="Abschr." label="Abschreibungen / Rückstellungen" value={v.abschreibungen} min={0} max={max('abschreibungen', 60)} step={1} fmt={mio} onChange={(abschreibungen) => set({ abschreibungen })} />
          <Slider name="Zinsen" label="Zinsen aufs FK" value={v.zinsen} min={0} max={max('zinsen', 40)} step={1} fmt={mio} onChange={(zinsen) => set({ zinsen })} />
          <Slider name="s" label="Steuersatz" value={v.steuersatz} min={0} max={Math.max(60, base.steuersatz)} step={1} fmt={(x) => `${num(x)} %`} onChange={(steuersatz) => set({ steuersatz })} />
        </div>
        <div className="kf-group">
          <div className="kf-group-head">Cashflow-Seite</div>
          <label className="mk-check">
            <input type="checkbox" checked={coupled} onChange={(e) => { setCoupled(e.target.checked); if (e.target.checked) setV((cur) => ({ ...cur, ncAufwand: cur.abschreibungen })); }} />
            nicht zahlungswirksamer Aufwand = die Abschreibungen
          </label>
          {!coupled && <Slider name="+ Aufw." label="nicht zahlungswirksamer Aufwand" value={v.ncAufwand} min={0} max={max('ncAufwand', 60)} step={1} fmt={mio} onChange={(ncAufwand) => set({ ncAufwand })} />}
          <Slider name="− Ertr." label="nicht zahlungswirksamer Ertrag" value={v.ncErtrag} min={0} max={max('ncErtrag', 30)} step={1} fmt={mio} onChange={(ncErtrag) => set({ ncErtrag })} />
          <Slider name="Invest." label="Investitionen" value={v.investitionen} min={0} max={max('investitionen', 80)} step={1} fmt={mio} onChange={(investitionen) => set({ investitionen })} />
          <Slider name="Desinv." label="Desinvestitionen (Verkäufe)" value={v.desinvestitionen} min={0} max={max('desinvestitionen', 40)} step={1} fmt={mio} onChange={(desinvestitionen) => set({ desinvestitionen })} />
          <Slider name="WC" label="Veränderung Working Capital (+ Erhöhung, − Senkung)" value={v.wc} min={-max('wc', 30)} max={max('wc', 30)} step={1} fmt={(x) => `${x > 0 ? '+' : ''}${mio(x)}`} onChange={(wc) => set({ wc })} />
        </div>
      </div>

      {block.caption && <p className="demo-caption"><Inline text={block.caption} /></p>}
    </div>
  );
}

export function KpiFlowView({ block }) {
  return <KpiFlow block={block} />;
}

const FIELDS = [
  ['ebitda', 'EBITDA (Mio €)'], ['abschreibungen', 'Abschreibungen / Rückstellungen'], ['zinsen', 'Zinsen aufs FK'], ['steuersatz', 'Steuersatz (%)'],
  ['ncAufwand', 'nicht zahlungswirksamer Aufwand'], ['ncErtrag', 'nicht zahlungswirksamer Ertrag'], ['investitionen', 'Investitionen'],
  ['desinvestitionen', 'Desinvestitionen'], ['wc', 'Veränderung WC (+ Erhöhung)'],
];

export function KpiFlowEdit({ block, onChange, autoFocus }) {
  return (
    <div className="ed-stack">
      <input className="input input-sm" value={block.title} autoFocus={autoFocus} placeholder="Überschrift (optional)" maxLength={200}
        onChange={(e) => onChange({ title: e.target.value })} />
      <p className="ed-help">Die Zahlen sind das Startbeispiel (in Mio €). Lernende verändern sie mit Reglern – gespeichert wird dabei nichts.</p>
      <div className="demo-fields">
        {FIELDS.map(([k, label]) => (
          <NumberField key={k} name="" label={label} value={block[k]} min={k === 'wc' ? -1e6 : 0} max={k === 'steuersatz' ? 100 : 1e6} onChange={(x) => onChange({ [k]: x })} />
        ))}
      </div>
      <input className="input input-sm" value={block.caption} placeholder="Bildunterschrift / Aufgabe (optional)" maxLength={500}
        onChange={(e) => onChange({ caption: e.target.value })} />
    </div>
  );
}
