import { responseLabel } from "../employer-response.js";
import { familyCopy, familyLanguage } from "../family.js";
import { deadlineLabel } from "../job-insights.js";
import Icon from "./Icon.jsx";

const sections = {
  interviews: ["Entrevistas de hoy", "Today's interviews"],
  deadlines: ["Plazos próximos y vencidos", "Upcoming and overdue deadlines"],
  responses: ["Respuestas sin leer", "Unread responses"],
  reviews: ["Revisiones pendientes", "Reviews due"],
};

export default function FollowupToday({ summary, openDetail, reads }) {
  const language = familyLanguage();
  const locale = language === "en" ? "en-GB" : "es-ES";
  const active = Object.entries(sections).filter(([kind]) => summary[kind].length);
  if (!active.length) return <div className="section-empty">
    <h2>{familyCopy("Al día con tus candidaturas", "You're up to date")}</h2>
    <p>{familyCopy("Aquí verás las próximas fechas y los mensajes por leer.", "Upcoming dates and unread messages appear here.")}</p>
  </div>;

  return <section aria-label={familyCopy("Prioridades de hoy", "Today's priorities")}>
    {reads.error && <p role="alert">{familyCopy("No se pudo cambiar el estado de lectura.", "Could not change the read status.")}</p>}
    {active.map(([kind, label]) => <section key={kind} aria-label={familyCopy(...label)}>
      <h2 className="py-3">{familyCopy(...label)}</h2>
      <div className="agenda-list">
        {summary[kind].map((entry) => {
          const message = kind === "responses";
          const date = message ? entry.receivedAt : entry.date;
          const timestamp = kind === "deadlines" ? deadlineLabel(date, language)
            : new Date(date).toLocaleString(locale, kind === "interviews" ? { timeStyle: "short" } : { dateStyle: "medium" });
          const action = message ? familyCopy("Abrir respuesta de", "Open response for")
            : kind === "deadlines" ? familyCopy("Ver oferta de", "View offer for")
            : familyCopy("Abrir actividad de", "Open activity for");
          return <article key={entry.uri}>
            <button type="button" className="job-open today-row" aria-label={action + " " + entry.title}
              onClick={() => message ? reads.open(entry) : openDetail(entry.jobId, entry.section)}>
              <span className="agenda-identity">
                <strong>{entry.title}</strong>
                <span>{entry.company}</span>
                {message && <span>{responseLabel(entry.kind, language)}</span>}
              </span>
              <time dateTime={date}>{timestamp}</time>
              <Icon name="arrow" aria-hidden="true" />
            </button>
          </article>;
        })}
      </div>
    </section>)}
  </section>;
}
