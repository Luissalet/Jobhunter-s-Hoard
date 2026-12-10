import { agendaAddress, interviewNotesLocator, jobAddress } from "./family-address.js";
import { localDateValue } from "./job-insights.js";

function datedEntry(job, date, section) {
  return { jobId: job.id, title: job.title, company: job.company, date, section, uri: jobAddress(job.id, section) };
}

export function followupToday(agenda, responses, now = new Date()) {
  const day = localDateValue(now);
  const end = new Date(now);
  end.setDate(end.getDate() + 6);
  const lastDay = localDateValue(end);
  return {
    day,
    uri: agendaAddress("today"),
    interviews: agenda.interviews.filter((job) => localDateValue(job.interviewAt) === day)
      .map((job) => ({
        ...datedEntry(job, job.interviewAt, "activity"),
        locator: interviewNotesLocator,
        uri: jobAddress(job.id, "interview"),
      })),
    deadlines: agenda.deadlines.filter((job) => job.deadlineAt <= lastDay)
      .map((job) => datedEntry(job, job.deadlineAt, "offer")),
    responses: responses.filter((response) => !response.readAt),
    reviews: agenda.due.map((job) => datedEntry(job, job.nextActionAt, "activity")),
  };
}
