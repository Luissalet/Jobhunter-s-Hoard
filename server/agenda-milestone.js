import { agendaParseWhen } from "./hoard-link.js";
import { closedStatuses, localDateValue, wasSubmitted } from "../client/src/job-insights.js";
import { interviewNotesLocator } from "../client/src/family-address.js";

export const milestoneFields = { review: "nextActionAt", interview: "interviewAt", deadline: "deadlineAt" };
export const milestoneKeys = Object.keys(milestoneFields);
const labels = { review: "Revisión", interview: "Entrevista", deadline: "Plazo de presentación" };
/** The part of the application where each milestone is edited. */
export const milestoneLocators = { review: "section:activity", interview: interviewNotesLocator, deadline: "section:offer" };
/** The stored value of a date that comes from the agenda: deadlines are whole days. */
export const milestoneValue = (key, start) => key === "deadline" ? localDateValue(start) : start;

function instant(value) {
  const date = agendaParseWhen(value);
  if (!date) return undefined;
  const valueAt = new Date(date.time ? date.ms : date.day + "T09:00:00");
  return Number.isFinite(valueAt.getTime()) ? valueAt.toISOString() : undefined;
}

// A closed application leaves no open appointment: what was already due happened, what was still ahead is called off.
function milestoneState(job, key, date, start, change) {
  if (!date) return change?.state === "done" ? "done" : "cancelled";
  if (key === "deadline" && wasSubmitted(job)) return "done";
  if (!closedStatuses.includes(job.status)) return "planned";
  const closedAt = job.history?.findLast((entry) => closedStatuses.includes(entry.status))?.at || job.updatedAt;
  return new Date(start) <= new Date(closedAt) ? "done" : "cancelled";
}

export function agendaMilestone(job, key) {
  const date = job[milestoneFields[key]];
  const change = job.familyAgendaChanges?.[key];
  const previous = job.familyAgendaPending?.[key]?.milestone || job.familyAgendaLinks?.[key]?.milestone;
  const start = instant(date) || instant(change?.start) || previous?.start;
  if (!start) return null;
  const end = (date && date === change?.start) || !date ? instant(change?.end) : undefined;
  const caption = [labels[key], job.title, job.company].filter(Boolean).join(" · ");
  return { key, caption, start, ...(end && { end }), state: milestoneState(job, key, date, start, change) };
}
