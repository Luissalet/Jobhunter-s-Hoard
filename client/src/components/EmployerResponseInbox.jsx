import { useState } from "react";
import { api } from "../api.js";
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

  if (!responses.length) return <div className="section-empty">
    <h2>{familyCopy("Todavía no hay respuestas", "No responses yet")}</h2>
    <p>{familyCopy("Las que registres en una candidatura aparecerán aquí.", "Responses recorded on applications will appear here.")}</p>
  </div>;

  return <section aria-label={familyCopy("Respuestas de empresas", "Employer responses")} className="agenda-list">
    <div className="response-inbox-tools">
      <label className="search-field">
        <input type="search" aria-label={familyCopy("Buscar respuestas", "Search responses")}
          placeholder={familyCopy("Empresa, puesto o palabras del mensaje", "Company, role or words in the message")}
          value={query} onChange={(event) => setQuery(event.target.value)} />
      </label>
      <label className="selection-toggle min-h-11">
        <input type="checkbox" checked={unreadOnly} onChange={(event) => setUnreadOnly(event.target.checked)} />
        {familyCopy("Solo sin leer", "Unread only")} ({unread.length})
      </label>
    </div>
    {error && <p role="alert">{familyCopy("No se pudo cambiar el estado de lectura.", "Could not change the read status.")}</p>}
    {!shown.length && <p role="status">{query.trim()
      ? familyCopy("No hay respuestas que coincidan.", "No responses match your search.")
      : familyCopy("No quedan respuestas sin leer.", "No unread responses left.")}</p>}
    {shown.map((entry) => <article className="agenda-row" key={entry.uri}>
      <div className="min-w-0">
        <strong>{responseLabel(entry.kind, language)}</strong>
        {!entry.readAt && <span className="status-badge ml-2">{familyCopy("Sin leer", "Unread")}</span>}
        <p>{[entry.company, entry.title].filter(Boolean).join(" · ")}</p>
        <p className="supporting-copy break-words">{entry.excerpt}</p>
        {entry.source && <p className="supporting-copy break-all">
          {familyCopy("Origen", "Source")}{" "}<FamilyLinks as="span">{familyReferenceAddress(entry.source)}</FamilyLinks>
        </p>}
      </div>
      <time dateTime={entry.receivedAt}>
        {new Date(entry.receivedAt).toLocaleString(language === "es" ? "es-ES" : "en-GB", { dateStyle: "medium", timeStyle: "short" })}
      </time>
      <div className="agenda-actions">
        <button type="button" className="btn-ghost min-h-11" onClick={() => open(entry)}>
          {familyCopy("Abrir respuesta", "Open response")}
        </button>
        <button type="button" className="text-action min-h-11" disabled={updating[entry.responseId]}
          onClick={() => void mark(entry, !entry.readAt)}>
          {entry.readAt ? familyCopy("Marcar como no leída", "Mark unread") : familyCopy("Marcar como leída", "Mark read")}
        </button>
      </div>
    </article>)}
  </section>;
}
