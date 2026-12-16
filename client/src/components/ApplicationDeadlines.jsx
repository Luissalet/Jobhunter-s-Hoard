import { deadlineLabel, localDateValue } from "../job-insights.js";
import { familyCopy, familyLanguage } from "../family.js";
import ShareAgendaDates from "./ShareAgendaDates.jsx";

export default function ApplicationDeadlines({ jobs, openDetail, refresh }) {
  const language = familyLanguage();
  const today = localDateValue(new Date());
  if (!jobs.length) return <div className="section-empty">
    <h2>{familyCopy("No hay plazos abiertos", "No open deadlines")}</h2>
    <p>{familyCopy("Puedes añadir una fecha límite desde la oferta.", "Set an application deadline from its offer.")}</p>
  </div>;

  return <>
  <ShareAgendaDates jobs={jobs} kind="deadline" refresh={refresh} />
  <section className="agenda-list" aria-label={familyCopy("Plazos de presentación", "Application deadlines")}>
    {jobs.map((job) => <article className="agenda-row" key={job.id}>
      <div className="min-w-0">
        <strong>{job.title}</strong>
        <p>{job.company}</p>
      </div>
      <div>
        <time dateTime={job.deadlineAt}>{deadlineLabel(job.deadlineAt, language)}</time>
        {job.deadlineAt < today && <p>{familyCopy("Vencido", "Overdue")}</p>}
      </div>
      <button type="button" className="btn-ghost min-h-11" onClick={() => openDetail(job.id, "offer")}>
        {familyCopy("Ver oferta", "View offer")}
      </button>
    </article>)}
  </section>
  </>;
}
