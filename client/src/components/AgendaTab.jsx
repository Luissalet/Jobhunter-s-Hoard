import { useState } from "react";
import { api, statusLabel } from "../api.js";
import { agendaGroups, localDateValue } from "../job-insights.js";
import { followupToday } from "../followup-today.js";
import { agendaAddress, interviewNotesLocator, jobUri } from "../family-address.js";
import { MenuButton } from "./Menu.jsx";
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
  const tabs = [["today", familyCopy("Hoy", "Today")], ["due", familyCopy("Por revisar", "To review")], ["interviews", familyCopy("Entrevistas", "Interviews")], ["responses", familyCopy("Respuestas", "Responses")], ["deadlines", familyCopy("Plazos", "Deadlines")], ["future", familyCopy("Más adelante", "Later")], ["unplanned", familyCopy("Sin fecha", "No date")]];
  const [exporting, setExporting] = useState(false);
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
    try { replaceJob(await api.followup(job.id, job.lang)); openDetail(job.id, "activity"); notify(familyCopy("El mensaje está en Actividad", "The message is in Activity"), "info"); }
    catch (e) { notify(e.message); }
    finally { setBusy((b) => ({ ...b, [job.id]: false })); }
  };
  const postpone = (id, days) => {
    const date = new Date(); date.setDate(date.getDate() + days);
    return patch(id, { nextActionAt: localDateValue(date) + "T09:00:00" });
  };
  const label = tabs.find(([id]) => id === view)[1];
  const list = groups[view] || [];
  const empty = { due: ["Nada por revisar", "Nothing to review"], interviews: ["Sin entrevistas próximas", "No upcoming interviews"], future: ["Nada más adelante", "Nothing later"], unplanned: ["Todas tienen fecha", "They all have a date"] }[view];
  return <div className="flex-col lleno">
    <div className="h-herr">
      <h1 className="h-crece">{label}</h1>
      {view === "unplanned" && list.length > 1 && <button type="button" className="h-btn" onClick={async () => { for (const [n, job] of list.entries()) await postpone(job.id, 1 + Math.floor(n / 4)); }}>{familyCopy("Repartir en los próximos días", "Spread over the next days")}</button>}
      <MenuButton label={familyCopy("Más acciones", "More actions")} items={[
        { label: familyCopy("Abrir la agenda", "Open the agenda"), href: "/api/agenda/open-family" },
        { label: familyCopy("Copiar la dirección", "Copy the address"), onSelect: () => void navigator.clipboard.writeText(agendaAddress(view)).then(() => notify(familyCopy("Dirección copiada.", "Address copied."), "info")).catch(() => notify(agendaAddress(view), "info")) },
        ...(["due", "interviews", "future"].includes(view) && list.length ? [{ label: familyCopy("Llevar a otro calendario", "Take to another calendar"), onSelect: () => setExporting(true) }] : [])]} />
    </div>
    <div className="h-rueda">
    <PendingAgenda jobs={jobs} contextId={contextId} refresh={refresh} openDetail={openDetail} />
    {exporting && <AgendaCalendar key={view} refresh={refresh} jobs={list} view={view} label={label} onClose={() => setExporting(false)} />}
    {view === "today" ? <FollowupToday summary={followupToday(jobs, groups, groups.responses)} openDetail={openDetail} reads={reads}
      busy={busy} onComplete={complete} onPostpone={(id) => postpone(id, 1)}
      onTaskDone={(id, taskId) => save(id, () => api.applicationTasks(id, { action: "complete", taskId }), refresh)} />
      : view === "responses" ? <EmployerResponseInbox jobs={jobs} responses={groups.responses} reads={reads} />
      : view === "deadlines" ? <ApplicationDeadlines jobs={groups.deadlines} openDetail={openDetail} refresh={refresh} />
      : !list.length ? <div className="h-vacio"><b>{familyCopy(...empty)}</b></div>
      : <table className="h-tabla tabla-fija seguimiento">
        <colgroup><col style={{ width: view === "interviews" ? 236 : 176 }} /><col /><col className="solo-ancho" style={{ width: 180 }} /><col className="solo-ancho" style={{ width: 110 }} /><col style={{ width: 250 }} /></colgroup>
        <thead><tr><th>{view === "interviews" ? familyCopy("Día y hora", "Day and time") : familyCopy("Volver a mirarla", "Look again")}</th><th>{familyCopy("Puesto", "Role")}</th><th className="solo-ancho">{familyCopy("Empresa", "Company")}</th><th className="solo-ancho">{familyCopy("Estado", "Status")}</th><th /></tr></thead>
        <tbody>{list.map((job) => <tr key={job.id} data-hoard-thing={jobUri(job.id)} data-hoard-type="task" data-hoard-title={[job.title, job.company].filter(Boolean).join(", ")} tabIndex={0} onDoubleClick={() => openDetail(job.id, "activity")}>
          <td>{view === "interviews" ? <InterviewSchedule job={job} busy={busy[job.id]} onSave={(interviewAt) => patch(job.id, { interviewAt })} />
            : <input className="h-campo" type="date" aria-label={familyCopy("Próxima revisión de ", "Next review of ") + (job.company || job.title)} disabled={busy[job.id]} value={localDateValue(job.nextActionAt)} onChange={(e) => patch(job.id, { nextActionAt: e.target.value ? e.target.value + "T09:00:00" : null })} />}</td>
          <td><button type="button" className="enlace" onClick={() => openDetail(job.id, view === "interviews" ? "interview" : "activity")}><b>{job.title}</b></button></td>
          <td className="solo-ancho">{job.company}</td><td className="solo-ancho tenue">{statusLabel(job.status)}</td>
          <td className="h-num">
            {view === "due" && <><button type="button" className="h-btn h-btn-s" disabled={busy[job.id]} onClick={() => complete(job.id)}>{familyCopy("Hecha", "Done")}</button><button type="button" className="h-btn h-btn-0 h-btn-s" disabled={busy[job.id]} onClick={() => postpone(job.id, 5)}>{familyCopy("En 5 días", "In 5 days")}</button><button type="button" className="h-btn h-btn-0 h-btn-s solo-ancho" disabled={busy[job.id]} onClick={() => draft(job)}>{familyCopy("Escribir", "Write")}</button></>}
            {view === "unplanned" && <button type="button" className="h-btn h-btn-s" disabled={busy[job.id]} onClick={() => postpone(job.id, 1)}>{familyCopy("Mañana", "Tomorrow")}</button>}
            {view === "interviews" && <button type="button" className="h-btn h-btn-s" onClick={() => openDetail(job.id, "interview", interviewNotesLocator)}>{familyCopy("Preparar", "Prepare")}</button>}
          </td></tr>)}</tbody></table>}
    </div>
  </div>;
}
