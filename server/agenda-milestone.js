import { agendaParseWhen } from "./hoard-link.js";

export const milestoneFields = { review: "nextActionAt", interview: "interviewAt" };

function instant(value) {
  const date = agendaParseWhen(value);
  if (!date) return undefined;
  const valueAt = new Date(date.time ? date.ms : date.day + "T09:00:00");
  return Number.isFinite(valueAt.getTime()) ? valueAt.toISOString() : undefined;
}

export function agendaMilestone(job, key) {
  const date = job[milestoneFields[key]];
  const change = job.familyAgendaChanges?.[key];
  const previous = job.familyAgendaPending?.[key]?.milestone || job.familyAgendaLinks?.[key]?.milestone;
  const start = instant(date) || instant(change?.start) || previous?.start;
  if (!start) return null;
  const end = (date && date === change?.start) || !date ? instant(change?.end) : undefined;
  const label = key === "review" ? "Revisión" : "Entrevista";
  const caption = [label, job.title, job.company].filter(Boolean).join(" · ");
  return { key, caption, start, ...(end && { end }), state: date ? "planned" : change?.state === "done" ? "done" : "cancelled" };
}
