import { Field } from './WorkspaceTab.jsx';
import { familyCopy as t, familyLanguage } from '../family.js';
import { RESPONSE_KINDS, responseLabel } from '../employer-response.js';

export default function EmployerResponseForm({draft, onChange, onSubmit, busy, error, message, timezone}) {
  const edit = (key, value) => onChange({...draft, [key]: value});
  return <details className="employer-response-form">
    <summary>{t('Anotar una respuesta que has recibido', 'Note a response you have received')}</summary>
    <form onSubmit={onSubmit}>
      <fieldset disabled={busy}>
        <div className="form-grid">
          <Field label={t('Qué es', 'What it is')}><select value={draft.kind} onChange={event => edit('kind', event.target.value)}>
            {RESPONSE_KINDS.map(([kind]) => <option key={kind} value={kind}>{responseLabel(kind, familyLanguage())}</option>)}</select></Field>
          <Field label={t('Recibida', 'Received')} title={timezone} type="datetime-local" required value={draft.receivedAt} onChange={event => edit('receivedAt', event.target.value)}/>
          {draft.kind === 'interview' && <Field label={t('Entrevista, si ya hay fecha', 'Interview, if there is a date')} title={timezone} type="datetime-local" value={draft.interviewAt} onChange={event => edit('interviewAt', event.target.value)}/>}
        </div>
        <Field label={t('Lo que dice', 'What it says')}><textarea required maxLength={10000} rows={5} value={draft.evidence} onChange={event => edit('evidence', event.target.value)}/></Field>
        <Field label={t('Notas', 'Notes')}><textarea maxLength={2000} rows={2} value={draft.notes} onChange={event => edit('notes', event.target.value)}/></Field>
        <details><summary>{t('Identificador del mensaje', 'Message identifier')}</summary><Field label={t('Con el mismo no se repite', 'With the same one it is not repeated')} required maxLength={300} value={draft.externalId} onChange={event => edit('externalId', event.target.value)}/></details>
        <div className="fila"><button className="h-btn h-btn-1" type="submit">{error ? t('Reintentar', 'Retry') : t('Guardar', 'Save')}</button></div>
      </fieldset>
      {error && <p role="alert">{t('No se ha podido guardar: ', 'It could not be saved: ')}{error}</p>}
      {message && <p role="status">{message}</p>}
    </form>
  </details>;
}
