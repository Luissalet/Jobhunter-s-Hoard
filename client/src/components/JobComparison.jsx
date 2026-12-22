import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { familyCopy as t } from '../family.js';
import Icon from './Icon.jsx';

export default function JobComparison({ jobs, onClose, onOpen, notify }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const signature = JSON.stringify(jobs.map(job => [job.id, job.updatedAt]));
  useEffect(() => {
    let live = true;
    setData(null); setError('');
    api.workspace('/api/jobs/compare', 'POST', {jobIds:jobs.map(job => job.id)})
      .then(result => { if (live) setData(result); })
      .catch(cause => { if (live) setError(cause.message); });
    return () => { live = false; };
  }, [signature, retry]);
  async function copy() {
    try { await navigator.clipboard.writeText(data.text); notify(t('Copiado', 'Copied'), 'info'); }
    catch { notify(t('El navegador no deja copiar.', 'The browser does not allow copying.')); }
  }
  return <section className="job-comparison" aria-labelledby="job-comparison-title">
    <div className="fila"><h2 className="h-crece" id="job-comparison-title">{t(`Comparar ${jobs.length} ofertas`, `Compare ${jobs.length} offers`)}</h2>
      <button className="h-btn h-btn-s" type="button" disabled={!data} title={data?.note} onClick={copy}>{t('Copiar', 'Copy')}</button><button className="h-btn h-btn-0 h-btn-i" type="button" aria-label={t('Cerrar', 'Close')} title={t('Cerrar', 'Close')} onClick={onClose}><Icon name="close" /></button></div>
    {error ? <p role="alert">{error} <button className="h-btn h-btn-s" type="button" onClick={() => setRetry(retry + 1)}>{t('Reintentar', 'Retry')}</button></p> : !data ? <p role="status" className="tenue">{t('Cargando…', 'Loading…')}</p> :
      <div className="job-comparison-scroll" role="region" aria-label={t('Ofertas, una por columna', 'Offers, one per column')} tabIndex={0}>
        <table><thead><tr><td />{data.jobs.map(job => <th scope="col" key={job.id}><button className="enlace" type="button" onClick={() => onOpen(job.id)}>{job.title}</button><small>{job.company}</small></th>)}</tr></thead>
          <tbody>{data.columns.map(column => <tr key={column.key}><th scope="row">{column.label}</th>{data.jobs.map(job => <td key={job.id}>{job.values[column.key]}</td>)}</tr>)}</tbody></table>
      </div>}
  </section>;
}
