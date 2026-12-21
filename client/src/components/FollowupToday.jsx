import { responseLabel } from "../employer-response.js";
import { familyCopy, familyLanguage } from "../family.js";
import { localDateValue, shortDay } from "../job-insights.js";

const sections = {
  interviews: ["Entrevistas", "Interviews"],
  deadlines: ["Plazos", "Deadlines"],
  tasks: ["Tareas", "Tasks"],
  responses: ["Respuestas sin leer", "Unread responses"],
  reviews: ["Por revisar", "To review"],
};

export default function FollowupToday({ summary, openDetail, reads, busy, onComplete, onPostpone, onTaskDone }) {
  const language = familyLanguage();
  const active = Object.entries(sections).filter(([kind]) => summary[kind].length);
  if (!active.length) return <div className="h-vacio"><b>{familyCopy("Nada para hoy", "Nothing for today")}</b></div>;
  const when = (kind, entry) => {
    if (kind === "interviews") return new Date(entry.date).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    return shortDay(kind === "responses" ? entry.receivedAt : entry.date);
  };
  return <div className="hoy" aria-label={familyCopy("Prioridades de hoy", "Today's priorities")}>
    {reads.error && <p role="alert" className="h-aviso">{familyCopy("No se pudo cambiar el estado de lectura.", "Could not change the read status.")}</p>}
    {active.map(([kind, label]) => <section key={kind} className="tramo" aria-label={familyCopy(...label)}>
      <h2>{familyCopy(...label)}</h2>
      {summary[kind].map((entry) => {
        const message = kind === "responses", late = kind !== "responses" && entry.date && localDateValue(entry.date) < summary.day;
        return <div key={entry.uri} className="linea">
          <span className={"dia" + (late ? " mal" : "")}>{when(kind, entry)}</span>
          <button type="button" className="enlace h-crece" onClick={() => (message ? reads.open(entry) : openDetail(entry.jobId, kind === "interviews" ? "interview" : entry.section, entry.locator))}>
            <b>{entry.title}</b><span className="tenue">  {entry.company}</span>{message && <span className="extracto">{responseLabel(entry.kind, language)}. {entry.excerpt}</span>}</button>
          {message && <button type="button" className="h-btn h-btn-0 h-btn-s" disabled={reads.updating[entry.responseId]} onClick={() => void reads.mark(entry, true)}>{familyCopy("Leída", "Read")}</button>}
          {kind === "tasks" && <button type="button" className="h-btn h-btn-s" disabled={busy[entry.jobId]} onClick={() => onTaskDone(entry.jobId, entry.taskId)}>{familyCopy("Hecha", "Done")}</button>}
          {kind === "reviews" && <><button type="button" className="h-btn h-btn-0 h-btn-s" disabled={busy[entry.jobId]} onClick={() => onPostpone(entry.jobId)}>{familyCopy("Mañana", "Tomorrow")}</button><button type="button" className="h-btn h-btn-s" disabled={busy[entry.jobId]} onClick={() => onComplete(entry.jobId)}>{familyCopy("Hecha", "Done")}</button></>}
          {kind === "interviews" && <button type="button" className="h-btn h-btn-s" onClick={() => openDetail(entry.jobId, "interview", entry.locator)}>{familyCopy("Preparar", "Prepare")}</button>}
        </div>;
      })}
    </section>)}
  </div>;
}
