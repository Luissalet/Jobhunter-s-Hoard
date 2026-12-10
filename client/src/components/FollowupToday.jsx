import { responseLabel } from "../employer-response.js";
import { familyCopy, familyLanguage } from "../family.js";
import { deadlineLabel } from "../job-insights.js";
import Icon from "./Icon.jsx";

const sections = {
  interviews: ["Entrevistas de hoy", "Today's interviews"],
  deadlines: ["Plazos próximos y vencidos", "Upcoming and overdue deadlines"],
  tasks: ["Tareas con fecha pendiente", "Tasks due"],
  responses: ["Respuestas sin leer", "Unread responses"],
  reviews: ["Revisiones pendientes", "Reviews due"],
};

export default function FollowupToday({ summary, openDetail, reads, busy, onComplete, onPostpone, onTaskDone }) {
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
          const task = kind === "tasks";
          const date = message ? entry.receivedAt : entry.date;
          const timestamp = kind === "deadlines" || task ? deadlineLabel(date, language)
            : new Date(date).toLocaleString(locale, kind === "interviews" ? { timeStyle: "short" } : { dateStyle: "medium" });
          const action = message ? familyCopy("Abrir respuesta de", "Open response for")
            : kind === "deadlines" ? familyCopy("Ver oferta de", "View offer for")
            : kind === "interviews" ? familyCopy("Preparar entrevista de", "Prepare interview for")
            : task ? familyCopy("Abrir tarea", "Open task")
            : familyCopy("Abrir actividad de", "Open activity for");
          const review = kind === "reviews";
          return <article className={review || message || task ? "today-item-with-actions" : undefined} key={entry.uri}>
            <button type="button" className="job-open today-row" aria-label={action + " " + entry.title}
              onClick={() => message ? reads.open(entry) : openDetail(entry.jobId, entry.section, entry.locator)}>
              <span className="agenda-identity">
                <strong>{entry.title}</strong>
                <span>{entry.company}</span>
                {message && <span>{responseLabel(entry.kind, language)}</span>}
              </span>
              <time dateTime={date}>{timestamp}</time>
              <Icon name="arrow" aria-hidden="true" />
            </button>
            {message && <details className="today-response-preview">
              <summary className="text-action">{familyCopy("Ver extracto", "Preview message")}</summary>
              <p className="supporting-copy break-words">{entry.excerpt ||
                familyCopy("Esta respuesta no tiene extracto.", "This response has no excerpt.")}</p>
              <button type="button" className="btn-ghost min-h-11" disabled={reads.updating[entry.responseId]}
                onClick={() => void reads.mark(entry, true)}>
                {familyCopy("Marcar como leída", "Mark read")}
              </button>
            </details>}
            {task && <div className="today-review-actions">
              <button type="button" className="btn-ghost min-h-11" disabled={busy[entry.jobId]} onClick={() => onTaskDone(entry.jobId, entry.taskId)}>
                {familyCopy("Marcar tarea como hecha", "Complete task")}
              </button>
            </div>}
            {review && <div className="today-review-actions">
              <button type="button" className="btn-ghost min-h-11" disabled={busy[entry.jobId]} onClick={() => onPostpone(entry.jobId)}>
                {familyCopy("Posponer a mañana", "Move to tomorrow")}
              </button>
              <button type="button" className="btn-ghost min-h-11" disabled={busy[entry.jobId]} onClick={() => onComplete(entry.jobId)}>
                {familyCopy("Dar por hecha", "Complete review")}
              </button>
            </div>}
          </article>;
        })}
      </div>
    </section>)}
  </section>;
}
