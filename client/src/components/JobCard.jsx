import { STATUSES } from "../api.js";
import { nextDate, shortDay, validDate } from "../job-insights.js";
import { responseLabel } from "../employer-response.js";
import { familyCopy, familyLanguage } from "../family.js";
import { modeLabel } from "./ApplicationsTab.jsx";
import Icon from "./Icon.jsx";
import PinApplication from "./PinApplication.jsx";

/** The application chosen in the list, in a glance. */
export default function JobCard({ job, openDetail, replaceJob, notify, onStatus, busy, onLabel }) {
  const next = nextDate(job), last = [...(job.responses || [])].sort((a, b) => String(b.receivedAt).localeCompare(String(a.receivedAt)))[0];
  const missing = (job.fit?.criteria || []).filter((c) => c.match === "missing" || c.match === "partial");
  const draft = job.application?.draft;
  const facts = [
    [familyCopy("Lugar", "Place"), [modeLabel(job.workMode), job.location].filter(Boolean).join(", ")],
    [familyCopy("Salario", "Salary"), job.salary],
    [next?.label, next && <span className={next.late ? "mal" : next.soon ? "aviso" : ""}>{next.day}{String(next.at).length > 10 && job.interviewAt === next.at ? ", " + new Date(next.at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : ""}</span>],
    [familyCopy("Enviada", "Sent"), validDate(job.appliedAt) && shortDay(job.appliedAt)],
    [familyCopy("Encaje", "Fit"), job.fit ? familyCopy(`${job.fit.score} de 100`, `${job.fit.score} of 100`) : null],
    [familyCopy("Faltan", "Missing"), draft?.missing?.length ? <span className="aviso">{draft.missing.join(", ")}</span> : null],
  ].filter(([, v]) => v);
  return <aside className="ficha h-panel" aria-label={job.title}>
    <div className="h-panel-cab"><span className="h-crece">{job.company || familyCopy("Sin empresa", "No company")}</span>
      <PinApplication job={job} replaceJob={replaceJob} notify={notify} /></div>
    <div className="ficha-cuerpo">
      <h2>{job.title}</h2>
      <select className="h-sel" aria-label={familyCopy("Estado", "Status")} value={job.status} disabled={busy} onChange={(e) => onStatus(e.target.value)}>{STATUSES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</select>
      <div className="fila"><button type="button" className="h-btn" onClick={() => openDetail(job.id)}>{familyCopy("Abrir", "Open")}</button>
        {job.status === "interview" ? <button type="button" className="h-btn" onClick={() => openDetail(job.id, "interview")}>{familyCopy("Preparar entrevista", "Prepare interview")}</button>
          : <button type="button" className="h-btn" onClick={() => openDetail(job.id, "draft")}>{familyCopy("CV y carta", "CV and letter")}</button>}
        {(job.applyUrl || job.url) && <a className="h-btn h-btn-0 h-btn-i" href={job.applyUrl || job.url} target="_blank" rel="noreferrer" aria-label={familyCopy("Ver la oferta en su web", "See the offer on its site")} title={familyCopy("Ver la oferta en su web", "See the offer on its site")}><Icon name="external" /></a>}</div>
      <dl className="datos">{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      {last && <section><h3>{responseLabel(last.kind, familyLanguage())}, {shortDay(last.receivedAt)}</h3><p data-look="content">{last.evidence}</p></section>}
      {missing.length > 0 && <section><h3>{familyCopy("Lo que falta", "What is missing")}</h3><ul className="llana">{missing.slice(0, 4).map((c) => <li key={c.requirement}>{c.requirement}{c.gap && <span className="tenue">. {c.gap}</span>}</li>)}</ul></section>}
      {job.notes && <section><h3>{familyCopy("Notas", "Notes")}</h3><p className="preserve-lines" data-look="content">{job.notes}</p></section>}
      {!!job.labels?.length && <div className="fila etiquetas">{job.labels.map((l) => <button key={l} type="button" className="h-btn h-btn-s h-btn-0" title={familyCopy("Ver las que la llevan", "See the ones with it")} onClick={() => onLabel(l)}>{l}</button>)}</div>}
    </div>
  </aside>;
}
