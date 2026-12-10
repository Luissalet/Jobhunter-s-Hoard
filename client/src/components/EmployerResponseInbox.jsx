import { responseLabel } from "../employer-response.js";
import { familyCopy, familyLanguage } from "../family.js";

export default function EmployerResponseInbox({ responses, openDetail }) {
  const language = familyLanguage();
  if (!responses.length) return <div className="section-empty">
    <h2>{familyCopy("Todavía no hay respuestas", "No responses yet")}</h2>
    <p>{familyCopy("Las que registres en una candidatura aparecerán aquí.", "Responses recorded on applications will appear here.")}</p>
  </div>;

  return <section aria-label={familyCopy("Respuestas de empresas", "Employer responses")} className="agenda-list">
    {responses.map((entry) => <article className="agenda-row" key={entry.uri}>
      <div className="min-w-0">
        <strong>{responseLabel(entry.kind, language)}</strong>
        <p>{[entry.company, entry.title].filter(Boolean).join(" · ")}</p>
        <p className="supporting-copy break-words">{entry.excerpt}</p>
      </div>
      <time dateTime={entry.receivedAt}>
        {new Date(entry.receivedAt).toLocaleString(language === "es" ? "es-ES" : "en-GB", { dateStyle: "medium", timeStyle: "short" })}
      </time>
      <button type="button" className="btn-ghost min-h-11" onClick={() => openDetail(entry.jobId, "activity", entry.locator)}>
        {familyCopy("Abrir respuesta", "Open response")}
      </button>
    </article>)}
  </section>;
}
