import { useEffect, useRef, useState } from 'react';
import { api } from '../api.js';
import { changedFields, rebaseForm } from '../copilot-context.js';
import { useCopilotContext } from '../copilot-hooks.js';
import { familyCopy as t, familyLanguage } from '../family.js';
import { Field } from './WorkspaceTab.jsx';

export const salaryForm = job => ({ salaryMin: job.salaryMin == null ? '' : String(job.salaryMin), salaryMax: job.salaryMax == null ? '' : String(job.salaryMax), salaryCurrency: job.salaryCurrency ?? '', salaryPeriod: job.salaryPeriod ?? '' });
const values = form => ({ ...form, salaryMin: form.salaryMin === '' ? null : Number(form.salaryMin), salaryMax: form.salaryMax === '' ? null : Number(form.salaryMax) });
export const salaryPatch = (base, form) => changedFields(values(base), values(form));
export function acknowledgeSalary(current, submitted, saved) {
  return Object.fromEntries(Object.keys(current).map(key => [key, current[key] === submitted[key] ? saved[key] : current[key]]));
}
const periods = { year: ['año', 'year', 'al año', 'a year'], month: ['mes', 'month', 'al mes', 'a month'], hour: ['hora', 'hour', 'por hora', 'an hour'] };
/** «40.000 a 50.000 EUR al año», or null when the range is not known. */
export function salaryLabel(job) {
  const min = job.salaryMin, max = job.salaryMax, n = value => Number(value).toLocaleString(familyLanguage() === 'en' ? 'en-GB' : 'es-ES', { useGrouping: 'always' });
  if (min == null && max == null) return null;
  const range = min != null && max != null ? t(`${n(min)} a ${n(max)}`, `${n(min)} to ${n(max)}`) : min != null ? t(`Desde ${n(min)}`, `From ${n(min)}`) : t(`Hasta ${n(max)}`, `Up to ${n(max)}`);
  const period = periods[job.salaryPeriod];
  return [range, job.salaryCurrency, period && t(period[2], period[3])].filter(Boolean).join(' ');
}

export default function SalaryRange({ job, refresh, onPending }) {
  const [form, setForm] = useState(() => salaryForm(job));
  const [editing, setEditing] = useState(false), [busy, setBusy] = useState(false);
  const [error, setError] = useState(''), [message, setMessage] = useState('');
  const base = useRef(salaryForm(job)), live = useRef(true);
  const dirty = Object.keys(salaryPatch(base.current, form));
  useEffect(() => { live.current = true; return () => { live.current = false; }; }, []);
  useEffect(() => {
    const next = salaryForm(job), previous = base.current;
    base.current = next;
    setForm(current => rebaseForm(previous, next, current));
  }, [job.id, job.salaryMin, job.salaryMax, job.salaryCurrency, job.salaryPeriod]);
  useEffect(() => { onPending(editing && dirty.length > 0 || busy); }, [editing, dirty.length, busy, onPending]);
  useEffect(() => () => onPending(false), [onPending]);
  useCopilotContext(() => ({ editors: editing ? [{ kind: 'job-salary', object_id: job.id, dirty: dirty.length > 0, changed: dirty, fields: { ...form } }] : [] }));
  const edit = (name, value) => { setForm(current => ({ ...current, [name]: value })); setError(''); setMessage(''); };
  const save = async event => {
    event.preventDefault();
    const submitted = { ...form }, patch = salaryPatch(base.current, submitted);
    if (busy || !Object.keys(patch).length) return;
    setBusy(true); setError(''); setMessage('');
    try {
      const saved = await api.saveJobFacts(job.id, patch);
      if (live.current) {
        const next = salaryForm(saved);
        base.current = next;
        setForm(current => acknowledgeSalary(current, submitted, next));
        setEditing(false);
      }
      try { await refresh(); }
      catch { if (live.current) setMessage(t('Guardado. Recarga la página para verlo.', 'Saved. Refresh the page to see it.')); }
    } catch (cause) { if (live.current) setError(cause.message); }
    finally { if (live.current) setBusy(false); }
  };
  const known = salaryLabel(job), close = () => { setEditing(false); setForm(salaryForm(job)); setError(''); setMessage(''); };
  return <section className="bloque" aria-label={t('Salario', 'Salary')}>
    <div className="fila"><h3 className="h-crece">{t('Salario', 'Salary')}</h3>{!editing && <button type="button" className="h-btn h-btn-s" onClick={() => {setForm(salaryForm(job)); base.current = salaryForm(job); setEditing(true); setError(''); setMessage('');}}>{known ? t('Cambiar', 'Change') : t('Anotar el rango', 'Note the range')}</button>}</div>
    {!editing && (known || job.salary) && <p>{known || job.salary}{known && job.salary && <span className="tenue">. {t('En la oferta', 'In the offer')}: {job.salary}</span>}</p>}
    {!editing && message && <p role="status" className="tenue">{message}</p>}
    {editing && <form className="flex-col" style={{ gap: 10, marginTop: 8 }} onSubmit={save}>
      <div className="form-grid">
        <Field label={t('Desde', 'From')} type="number" min="0" step="any" autoFocus value={form.salaryMin} onChange={e => edit('salaryMin', e.target.value)} />
        <Field label={t('Hasta', 'Up to')} type="number" min="0" step="any" value={form.salaryMax} onChange={e => edit('salaryMax', e.target.value)} />
        <Field label={t('Moneda', 'Currency')} required minLength="3" maxLength="3" placeholder="EUR" value={form.salaryCurrency} onChange={e => edit('salaryCurrency', e.target.value.toUpperCase())} />
        <Field label={t('Cada', 'Per')}><select value={form.salaryPeriod} onChange={e => edit('salaryPeriod', e.target.value)} required><option value="" />{Object.entries(periods).map(([value, label]) => <option key={value} value={value}>{t(label[0], label[1])}</option>)}</select></Field>
      </div>
      {job.application?.approvedDraftAt && <p className="tenue">{t('Tendrás que volver a dar por buena la candidatura.', 'You will have to approve the application again.')}</p>}
      {error && <p role="alert">{error}</p>}
      <div className="fila"><button className="h-btn h-btn-1" disabled={busy || !dirty.length}>{t('Guardar', 'Save')}</button><button className="h-btn h-btn-0" type="button" disabled={busy} onClick={close}>{t('Cancelar', 'Cancel')}</button></div>
    </form>}
  </section>;
}
