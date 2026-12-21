import { localDateValue, shortDay } from "../job-insights.js";
import { familyCopy } from "../family.js";
import ShareAgendaDates from "./ShareAgendaDates.jsx";

export default function ApplicationDeadlines({ jobs, openDetail, refresh }) {
  const today = localDateValue(new Date());
  if (!jobs.length) return <div className="h-vacio"><b>{familyCopy("Ningún plazo abierto", "No open deadlines")}</b><p>{familyCopy("El plazo se pone en la ficha de cada candidatura.", "The deadline is set in each application.")}</p></div>;
  return <>
    <table className="h-tabla tabla-fija plazos"><colgroup><col style={{ width: 130 }} /><col /><col style={{ width: 200 }} /></colgroup>
      <thead><tr><th>{familyCopy("Hasta", "Until")}</th><th>{familyCopy("Puesto", "Role")}</th><th>{familyCopy("Empresa", "Company")}</th></tr></thead>
      <tbody>{jobs.map((job) => <tr key={job.id}><td className={job.deadlineAt < today ? "mal" : ""}>{shortDay(job.deadlineAt)}</td>
        <td><button type="button" className="enlace" onClick={() => openDetail(job.id, "offer")}><b>{job.title}</b></button></td><td>{job.company}</td></tr>)}</tbody></table>
    <div className="bloque"><ShareAgendaDates jobs={jobs} kind="deadline" refresh={refresh} /></div>
  </>;
}
