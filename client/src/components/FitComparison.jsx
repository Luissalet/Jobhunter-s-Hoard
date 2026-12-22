import { useEffect, useState } from 'react';
import { api } from '../api.js';
import Icon from './Icon.jsx';
import { familyCopy as t } from '../family.js';
import { shortDay } from '../job-insights.js';
import './fit-comparison.css';

const evidenceLabels = {
  added: ['Requisito nuevo', 'New requirement'], removed: ['Ya no lo piden', 'No longer asked for'], new_evidence: ['Ahora lo sostiene algo', 'Something supports it now'],
  lost_evidence: ['Ya no lo sostiene nada', 'Nothing supports it any more'], changed_evidence: ['Lo sostiene otra cosa', 'Something else supports it'], location_changed: ['La cita está en otro sitio', 'The quote is somewhere else'],
  conflicting_assessments: ['La misma cita, con otra valoración', 'The same quote, judged differently'], ambiguous: ['Está repetido y no se sabe con cuál va', 'It is repeated and it is not clear which one it matches'],
};

function Side({ item, matchLabels }) {
  if (!item) return <td className="tenue">{t('No estaba', 'Not there')}</td>;
  const line = item.cvLocation?.status === 'located' && item.cvLocation.line;
  return <td><b>{matchLabels[item.match]}</b>, {t('peso', 'weight')} {item.weight}{item.cvEvidence?.trim() ? <span title={line ? t(`Línea ${line}`, `Line ${line}`) : undefined}>. {item.cvEvidence}</span> : <span className="tenue">. {t('Sin nada que lo sostenga', 'With nothing to support it')}</span>}{item.gap && <span className="tenue">. {item.gap}</span>}</td>;
}

export default function FitComparison({ jobId, matchLabels }) {
  const [open, setOpen] = useState(false);
  const [selection, setSelection] = useState({});
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    if (!open) return;
    let active = true;
    setLoading(true);
    setError('');
    api.workspace('/api/jobs/' + encodeURIComponent(jobId) + '/fit?' + new URLSearchParams(selection))
      .then(result => { if (active) setData(result); })
      .catch(reason => { if (active) setError(reason.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [jobId, open, selection]);
  const comparison = data?.comparison;
  const pick = side => <select className="h-sel h-sel-s" aria-label={side === 'before' ? t('Análisis de antes', 'Earlier analysis') : t('Análisis de después', 'Later analysis')} value={comparison[side]} disabled={loading} onChange={event => setSelection({
    beforeRevision: comparison.before, afterRevision: comparison.after, [side + 'Revision']: Number(event.target.value) })}>
    {data.revisions.map(item => <option key={item.revision} value={item.revision}>{item.computedAt ? shortDay(item.computedAt) : t(`Análisis ${item.revision}`, `Analysis ${item.revision}`)}, {item.score}</option>)}</select>;
  return <details className="fit-comparison" onToggle={event => setOpen(event.currentTarget.open)}>
    <summary>{t('Comparar con un análisis anterior', 'Compare with an earlier analysis')}</summary>
    {error && <p role="alert">{error} <button type="button" className="h-btn h-btn-s" onClick={() => setSelection({})}>{t('Volver a los últimos', 'Back to the latest')}</button></p>}
    {comparison && !error && <div aria-live="polite" aria-busy={loading}>
      <div className="fila">{pick('before')}<Icon name="arrow" />{pick('after')}<b className={comparison.delta > 0 ? 'bien' : comparison.delta < 0 ? 'mal' : 'tenue'}>{comparison.delta > 0 ? '+' : ''}{comparison.delta} {t('puntos', 'points')}</b></div>
      {(comparison.offerChanged || comparison.profileChanged) && <p className="tenue">{[comparison.offerChanged && t('Cambió el texto de la oferta', 'The text of the offer changed'), comparison.profileChanged && t('Cambió tu perfil o tu CV', 'Your profile or CV changed')].filter(Boolean).join('. ')}</p>}
      {comparison.changes.length ? <table className="h-tabla encaje"><colgroup><col style={{ width: '26%' }} /><col /><col /></colgroup><thead><tr><th>{t('Piden', 'They ask for')}</th><th>{t('Antes', 'Before')}</th><th>{t('Después', 'After')}</th></tr></thead>
        <tbody>{comparison.changes.map((row, i) => <tr key={i}><td>{row.requirement}{evidenceLabels[row.evidence] && <small className="tenue">{t(...evidenceLabels[row.evidence])}</small>}</td><Side item={row.before} matchLabels={matchLabels} /><Side item={row.after} matchLabels={matchLabels} /></tr>)}</tbody></table>
        : <p className="tenue">{t('Los requisitos salen igual en los dos', 'The requirements come out the same in both')}</p>}
    </div>}
  </details>;
}
