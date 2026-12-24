import { useState } from "react";
import { api, statusLabel } from "../api.js";
import { agendaGroups, localDateValue } from "../job-insights.js";
import { followupToday } from "../followup-today.js";
import { agendaAddress, interviewNotesLocator, jobUri } from "../family-address.js";
import CopyFamilyAddress from "./CopyFamilyAddress.jsx";
import Icon from "./Icon.jsx";
import { familyCopy } from "../family.js";
import { useCopilotContext } from "../copilot-hooks.js";
import { applicationResponses } from "../employer-response.js";
import ApplicationDeadlines from "./ApplicationDeadlines.jsx";
import EmployerResponseInbox, { useResponseReads } from "./EmployerResponseInbox.jsx";
import FollowupToday from "./FollowupToday.jsx";
import InterviewSchedule from "./InterviewSchedule.jsx";
import PendingAgenda from "./PendingAgenda.jsx";
import AgendaCalendar from "./AgendaCalendar.jsx";

export default function AgendaTab({ view, setView, jobs, contextId, replaceJob, refresh, openDetail, notify }) {
  const [busy, setBusy] = useState({});
  const reads = useResponseReads({ openDetail, replaceJob });
  const groups = { ...agendaGroups(jobs), responses: applicationResponses(jobs) };
  useCopilotContext(() => ({ view: { page: "agenda", agenda: { list: view, due: groups.due.length, interviews: groups.interviews.length, future: groups.future.length, unplanned: groups.unplanned.length } } }));
  const tabs = [["today", familyCopy("Hoy", "Today")], ["due", "Hoy y atrasadas"], ["interviews", "Entrevistas"], ["responses", familyCopy("Respuestas", "Responses")], ["deadlines", familyCopy("Plazos", "Deadlines")], ["future", "Programadas"], ["unplanned", "Sin próxima acción"]];
  const save = async (id, operation, apply = replaceJob) => {
    setBusy((b) => ({ ...b, [id]: true }));
    try {
      await apply(await operation());
      notify(familyCopy("Seguimiento actualizado.", "Follow-up updated."), "info");
      return true;
    } catch (e) {
      notify(e.message);
      return false;
    }
    finally { setBusy((b) => ({ ...b, [id]: false })); }
  };
  const patch = (id, body) => save(id, () => Object.hasOwn(body, "interviewAt")
    ? api.rescheduleInterview(id, body.interviewAt) : api.patchJob(id, body));
  const complete = (id) => save(id, () =>
    api.workspace("/api/jobs/" + encodeURIComponent(id) + "/review/complete", "POST", {}));
  const draft = async (job) => {
    setBusy((b) => ({ ...b, [job.id]: true }));
    try { replaceJob(await api.followup(job.id, job.lang)); openDetail(job.id, "activity"); notify("Borrador listo en Actividad.", "info"); }
    catch (e) { notify(e.message); }
    finally { setBusy((b) => ({ ...b, [job.id]: false })); }
  };
  const postpone = (id, days) => {
    const date = new Date(); date.setDate(date.getDate() + days);
    return patch(id, { nextActionAt: localDateValue(date) + "T09:00:00" });
  };
  // four a day from tomorrow on, in the order of the list
  const spread = async () => { for (const [n, job] of groups.unplanned.entries()) if (!await postpone(job.id, 1 + Math.floor(n / 4))) return; };
  return <div className="agenda-workspace">
    <div className="form-actions">
      <a className="btn-ghost inline-flex min-h-11 items-center gap-2" href="/api/agenda/open-family" target="_blank" rel="noopener">
        <Icon name="external" />{familyCopy("Abrir agenda de la familia", "Open family agenda")}
      </a>
      <CopyFamilyAddress address={agendaAddress(view)}
        actionLabel={familyCopy("Copiar enlace de esta lista", "Copy this list address")}
        copiedLabel={familyCopy("Enlace de la lista copiado.", "List address copied.")}
        fieldLabel={familyCopy("Enlace de la lista", "List address")} />
    </div>
    <PendingAgenda jobs={jobs} contextId={contextId} refresh={refresh} openDetail={openDetail} />
    {view !== "today" && view !== "responses" && view !== "deadlines" && <AgendaCalendar key={view} refresh={refresh} jobs={groups[view]} view={view} label={tabs.find(([id]) => id === view)[1]} />}
    {view !== "today" && groups.unplanned.length > 0 && <div className="context-notice"><Icon name="calendar" /><div><strong>{groups.unplanned.length} candidaturas abiertas sin próxima acción</strong><p>Una candidatura importada puede no tener fecha de envío. Planifica cuándo revisarla para que aparezca en tu agenda.</p></div><button className="btn-ghost" onClick={() => setView("unplanned")}>Planificar</button></div>}
    <div className="filter-tabs agenda-tabs" aria-label="Vistas de seguimiento">{tabs.map(([id, label]) => <button key={id} className={view === id ? "selected" : ""} aria-pressed={view === id} onClick={() => setView(id)}>{label}{id !== "today" && <span>{groups[id].length}</span>}</button>)}</div>
    {view === "today" ? <FollowupToday summary={followupToday(jobs, groups, groups.responses)} openDetail={openDetail} reads={reads}
      busy={busy} onComplete={complete} onPostpone={(id) => postpone(id, 1)}
      onTaskDone={(id, taskId) => save(id, () => api.applicationTasks(id, { action: "complete", taskId }), refresh)} />
      : view === "responses" ? <EmployerResponseInbox jobs={jobs} responses={groups.responses} reads={reads} />
      : view === "deadlines" ? <ApplicationDeadlines jobs={groups.deadlines} openDetail={openDetail} refresh={refresh} /> : <>
    <p className="supporting-copy">{view === "interviews" ? `Entrevistas de hoy y de los próximos 14 días. Horas mostradas en la zona del ordenador: ${Intl.DateTimeFormat().resolvedOptions().timeZone}.` : view === "unplanned" ? "Elige una fecha para volver a revisar cada candidatura." : "El recordatorio organiza tu trabajo; redactar un mensaje no lo envía."}</p>
    {view === "unplanned" && groups.unplanned.length > 1 && <div className="form-actions"><button type="button" className="btn-ghost" onClick={spread}>{familyCopy("Repartir en los próximos días", "Spread over the next days")}</button></div>}
    {groups[view].length ? <div className="agenda-list">{groups[view].map((job) => <article className="agenda-row" key={job.id} tabIndex={0} data-hoard-thing={jobUri(job.id)} data-hoard-type="task" data-hoard-title={[job.title, job.company].filter(Boolean).join(", ")}>
      <button className="agenda-identity job-open" onClick={() => openDetail(job.id, "activity")}><strong>{job.title}</strong><span>{job.company || "Empresa por confirmar"} · {statusLabel(job.status)}</span></button>
      {view === "interviews" ? (
        <InterviewSchedule job={job} busy={busy[job.id]} onSave={(interviewAt) => patch(job.id, { interviewAt })} />
      ) : <div className="agenda-date">
        <label><span>Próxima revisión</span><input type="date" aria-label={"Próxima revisión de " + (job.company || job.title)} disabled={busy[job.id]} value={localDateValue(job.nextActionAt)} onChange={(e) => patch(job.id, { nextActionAt: e.target.value ? e.target.value + "T09:00:00" : null })} /></label>
      </div>}
      <div className="agenda-actions">
        {view === "due" && <><button className="btn-ghost" disabled={busy[job.id]} onClick={() => draft(job)}>Redactar mensaje</button><button className="btn-ghost" disabled={busy[job.id]} onClick={() => postpone(job.id, 5)}>Posponer 5 días</button><button className="text-action" disabled={busy[job.id]} onClick={() => complete(job.id)}>Hecho</button></>}
        {view === "unplanned" && <button className="btn-ghost" disabled={busy[job.id]} onClick={() => postpone(job.id, 1)}>Revisar mañana</button>}
        {view === "interviews" && <button className="btn-ghost min-h-11" onClick={() => openDetail(job.id, "activity", interviewNotesLocator)}>{familyCopy("Preparar entrevista", "Prepare interview")}</button>}
      </div>
    </article>)}</div> : <div className="section-empty"><Icon name="calendar" width="28" height="28" /><h2>{view === "due" ? "Hoy no tienes revisiones programadas" : view === "interviews" ? "Sin entrevistas próximas" : view === "future" ? "Tu agenda está por organizar" : "Todas tienen un próximo paso"}</h2><p>{view === "interviews" ? "Añade la fecha de una entrevista desde Actividad, dentro de la candidatura." : "Puedes programar una revisión en Sin próxima acción o desde el detalle de una candidatura."}</p>{groups.unplanned.length > 0 && view !== "unplanned" && <button className="btn-ghost" onClick={() => setView("unplanned")}>Organizar candidaturas abiertas</button>}</div>}
    </>}
  </div>;
}
