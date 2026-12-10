import { z } from "zod";
import { agendaAnswer, agendaParseWhen } from "./hoard-link.js";
import { getJob, listJobs, updateJob } from "./store.js";
import { isPrivateJob, jobAddress } from "../client/src/family-address.js";
import { closedStatuses, hasOpenDeadline } from "../client/src/job-insights.js";

function provideAgenda(from, to, sphere) {
  if (sphere && sphere !== "personal") return [];
  const items = [];
  for (const job of listJobs()) {
    if (closedStatuses.includes(job.status) || isPrivateJob(job)) continue;
    const caption = [job.title, job.company].filter(Boolean).join(" · ");
    for (const [field, key, kind, label] of [
      ["nextActionAt", "review", "followup", "Revisión"],
      ["interviewAt", "interview", "other", "Entrevista"],
      ["deadlineAt", "deadline", "deadline", "Plazo de presentación"],
    ]) {
      if (key === "deadline" && !hasOpenDeadline(job)) continue;
      const start = agendaParseWhen(job[field]);
      if (!start || start.day < from || start.day > to) continue;
      const change = job.familyAgendaChanges?.[key];
      items.push({
        id: "jobhunter:" + job.id + ":" + field,
        title: label + " · " + caption,
        start: job[field],
        end: change?.start === job[field] ? change.end : undefined,
        kind,
        url: jobAddress(job.id, { review: "activity", interview: "interview", deadline: "offer" }[key]),
        sphere: "personal",
      });
    }
  }
  return items.sort((a, b) => agendaParseWhen(a.start).ms - agendaParseWhen(b.start).ms);
}

export const familyAgendaTool = {
  name: "list_family_agenda",
  description: "Consultar revisiones, entrevistas y plazos de presentación de candidaturas abiertas. List shared reviews, interviews and deadlines.",
  schema: z.object({ from: z.string().optional(), to: z.string().optional(), sphere: z.string().optional() }),
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  run: ({ from, to, sphere }) => agendaAnswer(provideAgenda, from, to, sphere),
};

export const rescheduleJobInterview = {
  name: "reschedule_job_interview",
  description: "Guardar la fecha y hora de entrevista de una candidatura. Reschedule an interview or clear its date.",
  schema: z.object({ jobId: z.string(), interviewAt: z.string().nullable() }),
  annotations: { readOnlyHint: false, idempotentHint: true, openWorldHint: false },
  run({ jobId, interviewAt }) {
    const job = getJob(jobId);
    if (!job) throw Object.assign(new Error("La candidatura no existe."), { status: 404, expose: true });
    if (interviewAt !== null && !agendaParseWhen(interviewAt)?.time) throw new Error("Indica una fecha y hora de entrevista.");
    return job.interviewAt === interviewAt ? job : updateJob(jobId, { interviewAt });
  },
};

export const setJobDeadline = {
  name: "set_job_deadline",
  description: "Guardar o quitar el último día para presentar una candidatura. Set or clear an application deadline.",
  schema: z.object({ jobId: z.string(), deadlineAt: z.iso.date().nullable() }),
  annotations: { readOnlyHint: false, idempotentHint: true, openWorldHint: false },
  run({ jobId, deadlineAt }) {
    const job = getJob(jobId);
    if (!job) throw Object.assign(new Error("La candidatura no existe."), { status: 404, expose: true });
    return (job.deadlineAt || null) === deadlineAt ? job : updateJob(jobId, { deadlineAt });
  },
};
