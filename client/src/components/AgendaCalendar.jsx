import { useEffect, useRef, useState } from 'react';
import { api } from '../api.js';
import { useCopilotContext } from '../copilot-hooks.js';
import { familyCopy as t } from '../family.js';
import { shortDay } from '../job-insights.js';
import Icon from './Icon.jsx';
import ShareAgendaDates from './ShareAgendaDates.jsx';

const reasons = { not_found: ['ya no existe', 'no longer exists'], missing_date: ['sin fecha', 'no date'], invalid_date: ['la fecha no es válida', 'the date is not valid'] };
const when = event => `${shortDay(event.start)}${event.type === 'date' ? '' : ' ' + (event.type === 'utc' ? new Date(event.start).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : event.start.slice(11, 16))}`;

export default function AgendaCalendar({ jobs, view, label, refresh, onClose }) {
  const [state, setState] = useState(null);
  const sequence = useRef(0);
  const signature = JSON.stringify([view, jobs.map(job => [job.id, job.updatedAt, job.nextActionAt, job.interviewAt])]);
  const current = useRef(signature);
  current.current = signature;
  useEffect(() => { setState(null); sequence.current++; }, [signature]);
  useEffect(() => () => { sequence.current++; }, []);
  const visible = state?.signature === signature ? state : null;
  const snapshot = visible?.data;
  const kind = view === 'interviews' ? 'interview' : 'review';
  useCopilotContext(() => visible ? { editors: [{ kind: 'calendar-export', dirty: false, fields: {
    view, jobIds: jobs.map(job => job.id), kind, pending: visible.loading,
    snapshot: snapshot ? { generatedAt: snapshot.generatedAt, events: snapshot.events, skipped: snapshot.skipped } : null,
  } }] } : null);
  const prepare = async () => {
    const id = ++sequence.current;
    const scope = signature;
    setState({ signature: scope, loading: true });
    try {
      const data = await api.workspace('/api/jobs/calendar', 'POST', { jobIds: jobs.map(job => job.id), kind });
      if (current.current === scope && sequence.current === id) setState({ signature: scope, data, loading: false });
    } catch (error) {
      if (current.current === scope && sequence.current === id) setState({ signature: scope, error: error.message, loading: false });
    }
  };
  const download = () => {
    const url = URL.createObjectURL(new Blob([snapshot.ics], { type: 'text/calendar;charset=utf-8' }));
    const link = document.createElement('a'); link.href = url; link.download = `jobhunter-${kind}.ics`;
    document.body.append(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  useEffect(() => { if (jobs.length) void prepare(); }, [signature]);
  if (view === 'unplanned') return null;
  return <section className="agenda-calendar" aria-label={t('Llevar a otro calendario', 'Take to another calendar')}>
    <div className="fila"><h2 className="h-crece">{label}{t(' en tu calendario', ' in your calendar')}</h2>
      <ShareAgendaDates jobs={jobs} kind={kind} refresh={refresh} />
      <button type="button" className="h-btn h-btn-1" disabled={!snapshot?.events.length} onClick={download}>{t('Descargar .ics', 'Download .ics')}</button>
      <button type="button" className="h-btn h-btn-0 h-btn-i" aria-label={t('Cerrar', 'Close')} title={t('Cerrar', 'Close')} onClick={onClose}><Icon name="close" /></button></div>
    {visible?.loading && <p role="status" className="tenue">{t('Cargando…', 'Loading…')}</p>}
    {visible?.error && <p role="alert">{visible.error} <button type="button" className="h-btn h-btn-s" onClick={prepare}>{t('Reintentar', 'Retry')}</button></p>}
    {snapshot && <ul className="llana agenda-calendar-events">{snapshot.events.map(event => <li key={event.uid}><time className="fecha tenue" dateTime={event.start}>{when(event)}</time>{event.title}</li>)}
      {snapshot.skipped.map(item => <li key={item.jobId} className="tenue">{item.title || item.jobId}: {t(...reasons[item.reason])}</li>)}</ul>}
  </section>;
}
