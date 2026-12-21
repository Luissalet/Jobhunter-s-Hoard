import { useState } from "react";
import { api } from "../api.js";
import { shortDay } from "../job-insights.js";
import { applicationResponses, responseLabel } from "../employer-response.js";
import { familyReferenceAddress } from "../family-address.js";
import { FamilyLinks, familyCopy, familyLanguage } from "../family.js";

export function useResponseReads({ openDetail, replaceJob }) {
  const [updating, setUpdating] = useState({});
  const [error, setError] = useState(false);

  async function mark(entry, read) {
    if (updating[entry.responseId]) return;
    setUpdating((pending) => ({ ...pending, [entry.responseId]: true }));
    setError(false);
    try {
      const job = await api.workspace("/api/jobs/" + encodeURIComponent(entry.jobId) + "/responses/"
        + encodeURIComponent(entry.responseId) + "/read", "POST", { read });
      replaceJob(job);
    } catch {
      setError(true);
    } finally {
      setUpdating((pending) => ({ ...pending, [entry.responseId]: false }));
    }
  }

  function open(entry) {
    openDetail(entry.jobId, "activity", entry.locator);
    if (!entry.readAt) void mark(entry, true);
  }
  return { updating, error, open, mark };
}

export default function EmployerResponseInbox({ jobs, responses, reads }) {
  const language = familyLanguage();
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [query, setQuery] = useState("");
  const { updating, error, open, mark } = reads;
  const searched = query.trim() ? applicationResponses(jobs, { query }) : responses;
  const unread = searched.filter((entry) => !entry.readAt);
  const shown = unreadOnly ? unread : searched;

  if (!responses.length) return <div className="h-vacio"><b>{familyCopy("Ninguna respuesta todavía", "No responses yet")}</b><p>{familyCopy("Las que apuntes en una candidatura salen aquí.", "The ones you record on an application appear here.")}</p></div>;

  return <section aria-label={familyCopy("Respuestas de empresas", "Employer responses")}>
    <div className="h-herr">
      <input className="h-campo" style={{ width: 260 }} type="search" aria-label={familyCopy("Buscar respuestas", "Search responses")} placeholder={familyCopy("Empresa, puesto o palabras", "Company, role or words")} value={query} onChange={(event) => setQuery(event.target.value)} />
      <label className="casilla"><input type="checkbox" className="h-cas" checked={unreadOnly} onChange={(event) => setUnreadOnly(event.target.checked)} />{familyCopy("Sin leer", "Unread")} <small>{unread.length}</small></label>
    </div>
    {error && <p role="alert" className="h-aviso">{familyCopy("No se pudo cambiar el estado de lectura.", "Could not change the read status.")}</p>}
    {!shown.length && <p role="status" className="bloque tenue">{query.trim() ? familyCopy("Ninguna con esas palabras.", "None with those words.") : familyCopy("Todo leído.", "All read.")}</p>}
    {shown.map((entry) => <div className="linea" key={entry.uri}>
      <span className="dia">{shortDay(entry.receivedAt)}</span>
      <button type="button" className="enlace h-crece" onClick={() => open(entry)}>
        {entry.readAt ? entry.company : <b>{entry.company}</b>}<span className="tenue">  {responseLabel(entry.kind, language)}, {entry.title}</span><span className="extracto">{entry.excerpt}</span></button>
      {entry.source && <span className="tenue solo-ancho"><FamilyLinks as="span">{familyReferenceAddress(entry.source)}</FamilyLinks></span>}
      <button type="button" className="h-btn h-btn-0 h-btn-s" disabled={updating[entry.responseId]} onClick={() => void mark(entry, !entry.readAt)}>{entry.readAt ? familyCopy("Sin leer", "Unread") : familyCopy("Leída", "Read")}</button>
    </div>)}
  </section>;
}
