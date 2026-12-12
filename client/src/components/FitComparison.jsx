import { useEffect, useState } from 'react';
import { api } from '../api.js';
import './fit-comparison.css';

const evidenceLabels = {
  added: 'Requisito nuevo', removed: 'Requisito retirado', new_evidence: 'Cita nueva',
  lost_evidence: 'Cita retirada', changed_evidence: 'Cita distinta', location_changed: 'Cambió la localización de la cita',
  conflicting_assessments: 'Valoraciones incompatibles para la misma cita',
  ambiguous: 'Requisito repetido sin correspondencia inequívoca',
};

function locationText(location) {
  if (!location) return 'Sin ubicación guardada';
  if (location.status === 'multiple') return 'La cita aparece varias veces';
  if (location.status === 'located') {
    const source = location.sourceId ? 'Fuente ' + location.sourceId : 'Perfil';
    return source + ' · línea ' + location.line;
  }
  return 'No se localizó la cita en el texto analizado';
}

function Evidence({ label, item, matchLabels }) {
  return <div>
    <strong>{label}</strong>
    {item ? <>
      <p>{matchLabels[item.match]} · Peso {item.weight}</p>
      {item.cvEvidence?.trim() ? <>
        <blockquote>{item.cvEvidence}</blockquote>
        <small>{locationText(item.cvLocation)}</small>
      </> : <small>Sin cita del CV</small>}
      {item.gap && <p>{item.gap}</p>}
      {item.jdSignal && <small>Oferta · {item.jdSignal}</small>}
    </> : <p>Sin correspondencia en esta revisión.</p>}
  </div>;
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
  return <details className="fit-comparison" onToggle={event => setOpen(event.currentTarget.open)}>
    <summary>Comparar revisiones del encaje</summary>
    {loading && <p role="status">Comparando revisiones…</p>}
    {error && <p role="alert">{error} <button type="button" className="btn-ghost"
      onClick={() => setSelection({})}>Volver a las últimas revisiones</button></p>}
    {comparison && !error && <>
      <div className="fit-comparison-pair">
        {['before', 'after'].map(side => <label key={side}>
          {side === 'before' ? 'Punto de partida' : 'Comparar con'}
          <select value={comparison[side]} disabled={loading} onChange={event => setSelection({
            beforeRevision: comparison.before, afterRevision: comparison.after,
            [side + 'Revision']: Number(event.target.value),
          })}>
            {data.revisions.map(item => <option key={item.revision} value={item.revision}>
              R{item.revision} · {item.score}/100{item.computedAt ? ' · ' + new Date(item.computedAt).toLocaleDateString('es-ES') : ''}
            </option>)}
          </select>
        </label>)}
      </div>
      {!loading && <div aria-live="polite">
        {comparison.offerChanged && <p>La oferta cambió entre los análisis.</p>}
        {comparison.profileChanged && <p>Cambió el texto analizado del perfil o del CV.</p>}
        {(comparison.offerChanged === null || comparison.profileChanged === null) &&
          <p>Faltan datos para comprobar si se usaron los mismos textos.</p>}
        <p><strong>{comparison.scoreBefore} → {comparison.scoreAfter}</strong> · {comparison.delta > 0 ? '+' : ''}{comparison.delta} puntos</p>
        {!comparison.changes.length && <p>Sin cambios por requisito.</p>}
        {comparison.changes.map((row, i) => <section key={i}>
          <h4>{row.requirement}</h4>
          {evidenceLabels[row.evidence] && <p>{evidenceLabels[row.evidence]}</p>}
          <div className="fit-comparison-pair">
            <Evidence label={'R' + comparison.before} item={row.before} matchLabels={matchLabels} />
            <Evidence label={'R' + comparison.after} item={row.after} matchLabels={matchLabels} />
          </div>
        </section>)}
      </div>}
    </>}
  </details>;
}
