import { agendaAddress, interviewNotesLocator, jobAddress, jobTaskAddress, taskLocator } from "./family-address.js";
import { closedStatuses, localDateValue } from "./job-insights.js";

function datedEntry(job, date, section) {
  return { jobId: job.id, title: job.title, company: job.company, date, section, uri: jobAddress(job.id, section) };
}

export function followupToday(jobs, agenda, responses, now = new Date()) {
  const day = localDateValue(now);
  const end = new Date(now);
  end.setDate(end.getDate() + 6);
  const lastDay = localDateValue(end);
  return {
    day,
    uri: agendaAddress("today"),
    interviews: agenda.interviews.filter((job) => localDateValue(job.interviewAt) === day)
      .map((job) => ({
        ...datedEntry(job, job.interviewAt, "interview"),
        locator: interviewNotesLocator,
        uri: jobAddress(job.id, "interview"),
      })),
    deadlines: agenda.deadlines.filter((job) => job.deadlineAt <= lastDay)
      .map((job) => datedEntry(job, job.deadlineAt, "offer")),
    tasks: jobs.filter((job) => !job.archived && !closedStatuses.includes(job.status))
      .flatMap((job) => (job.applicationTasks || []).filter(({ doneAt, due }) => !doneAt && due && due <= day)
        .map((task) => ({ jobId: job.id, taskId: task.id, title: task.text, company: job.company,
          date: task.due, section: "activity", locator: taskLocator(task.id), uri: jobTaskAddress(job.id, task.id) })))
      .sort((a, b) => a.date.localeCompare(b.date)),
    responses: responses.filter((response) => !response.readAt),
    reviews: agenda.due.map((job) => datedEntry(job, job.nextActionAt, "activity")),
  };
}
