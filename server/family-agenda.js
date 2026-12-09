import { z } from "zod";
import { agendaAnswer, agendaParseWhen } from "./hoard-link.js";
import { listJobs } from "./store.js";
import { isPrivateJob, jobUri } from "../client/src/family-address.js";
import { closedStatuses } from "../client/src/job-insights.js";

function provideAgenda(from, to, sphere) {
  if (sphere && sphere !== "personal") return [];
  const items = [];
  for (const job of listJobs()) {
    if (closedStatuses.includes(job.status) || isPrivateJob(job)) continue;
    const caption = [job.title, job.company].filter(Boolean).join(" · ");
    for (const [field, key, kind, label] of [
      ["nextActionAt", "review", "followup", "Revisión"],
      ["interviewAt", "interview", "other", "Entrevista"],
    ]) {
      const start = agendaParseWhen(job[field]);
      if (!start || start.day < from || start.day > to) continue;
      const change = job.familyAgendaChanges?.[key];
      items.push({
        id: "jobhunter:" + job.id + ":" + field,
        title: label + " · " + caption,
        start: job[field],
        end: change?.start === job[field] ? change.end : undefined,
        kind,
        url: jobUri(job.id) + "#section:activity",
        sphere: "personal",
      });
    }
  }
  return items.sort((a, b) => agendaParseWhen(a.start).ms - agendaParseWhen(b.start).ms);
}

export const familyAgendaTool = {
  name: "list_family_agenda",
  description: "Consultar las revisiones y entrevistas de candidaturas abiertas en la agenda familiar. List shared job reviews and interviews.",
  schema: z.object({ from: z.string().optional(), to: z.string().optional(), sphere: z.string().optional() }),
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  run: ({ from, to, sphere }) => agendaAnswer(provideAgenda, from, to, sphere),
};
