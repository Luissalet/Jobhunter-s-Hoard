export const submittedStatuses = ["applied", "answered", "interview", "offer", "rejected"];
export const closedStatuses = ["rejected", "discarded", "offer"];
export const validDate = (value) => !!value && Number.isFinite(new Date(value).getTime());
export function searchResultsByFreshness(results, ageDays = 0, sortBy = 'recent', now = new Date()) {
  const today = now.getTime();
  const limit = ageDays ? today - ageDays * 86_400_000 : -Infinity;
  const dated = results.map((job, index) => {
    const parsed = job.postedAt ? new Date(job.postedAt).getTime() : NaN;
    const timestamp = Number.isFinite(parsed) && parsed <= today + 86_400_000 ? Math.min(parsed, today) : null;
    return { job, index, timestamp };
  }).filter(({ timestamp }) => timestamp === null || timestamp >= limit);
  if (sortBy === 'recent') {
    dated.sort((a, b) => (b.timestamp ?? -Infinity) - (a.timestamp ?? -Infinity) || a.index - b.index);
  }
  return dated;
}
export const wasSubmitted = (job) => submittedStatuses.includes(job.status) || validDate(job.appliedAt) || job.history?.some((entry) => submittedStatuses.includes(entry.status));
export const hasResponse = (job) => ["answered", "interview", "offer", "rejected"].includes(job.status) || job.history?.some((entry) => ["answered", "interview", "offer", "rejected"].includes(entry.status));
export const hasOpenDeadline = (job) => /^\d{4}-\d{2}-\d{2}$/.test(job.deadlineAt || "")
  && validDate(job.deadlineAt) && !closedStatuses.includes(job.status) && !wasSubmitted(job);

export function deadlineLabel(value, language) {
  return new Date(value + "T12:00:00").toLocaleDateString(language === "en" ? "en-GB" : "es-ES",
    { day: "numeric", month: "short", year: "numeric" });
}

export function agendaGroups(jobs, now = new Date()) {
  const today = new Date(now); today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today); tomorrow.setDate(tomorrow.getDate() + 1);
  const horizon = new Date(today); horizon.setDate(horizon.getDate() + 15);
  const active = jobs.filter((j) => !closedStatuses.includes(j.status));
  const ordered = (list, field) => [...list].sort((a, b) => new Date(a[field]) - new Date(b[field]));
  return {
    deadlines: ordered(active.filter(hasOpenDeadline), "deadlineAt"),
    due: ordered(active.filter((j) => validDate(j.nextActionAt) && new Date(j.nextActionAt) < tomorrow), "nextActionAt"),
    future: ordered(active.filter((j) => validDate(j.nextActionAt) && new Date(j.nextActionAt) >= tomorrow), "nextActionAt"),
    interviews: ordered(active.filter((j) => validDate(j.interviewAt) && new Date(j.interviewAt) >= today && new Date(j.interviewAt) < horizon), "interviewAt"),
    unplanned: active.filter((j) => ["applied", "answered", "interview"].includes(j.status) && !validDate(j.nextActionAt) && !(validDate(j.interviewAt) && new Date(j.interviewAt) >= today)),
  };
}
export function jobInsights(jobs) {
  const submitted = jobs.filter(wasSubmitted);
  const responses = submitted.filter(hasResponse);
  return { submitted, responses, missingDates: submitted.filter((j) => !validDate(j.appliedAt)),
    interviews: jobs.filter((j) => ["interview", "offer"].includes(j.status) || j.history?.some((h) => ["interview", "offer"].includes(h.status))),
    offers: jobs.filter((j) => j.status === "offer" || j.history?.some((h) => h.status === "offer")),
  };
}
export function localDateValue(value) {
  if (!validDate(value)) return "";
  const date = new Date(value);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function localDateTimeValue(value) {
  if (!validDate(value)) return "";
  const date = new Date(value);
  const time = [date.getHours(), date.getMinutes()].map((part) => String(part).padStart(2, "0")).join(":");
  return localDateValue(date) + "T" + time;
}

const en = () => globalThis.document?.documentElement.lang.startsWith("en");
/** "vie 26 dic": the year only when it is another one. */
export function shortDay(value) {
  const date = new Date(String(value).length === 10 ? value + "T12:00:00" : value);
  return date.toLocaleDateString(en() ? "en-GB" : "es-ES", { weekday: "short", day: "numeric", month: "short", ...(date.getFullYear() !== new Date().getFullYear() && { year: "2-digit", weekday: undefined }) }).replace(",", "");
}
/** What comes next in an application: its interview, its deadline or its review, whichever is first. */
export function nextDate(job, now = new Date()) {
  if (["rejected", "discarded"].includes(job.status)) return null;
  const today = localDateValue(now), found = [];
  if (validDate(job.interviewAt) && localDateValue(job.interviewAt) >= today) found.push([en() ? "Interview" : "Entrevista", job.interviewAt]);
  if (hasOpenDeadline(job)) found.push([en() ? "Deadline" : "Plazo", job.deadlineAt]);
  if (validDate(job.nextActionAt)) found.push([en() ? "Review" : "Revisar", job.nextActionAt]);
  const [first] = found.sort((a, b) => localDateValue(a[1]).localeCompare(localDateValue(b[1])));
  if (!first) return null;
  const day = localDateValue(first[1]), days = Math.round((new Date(day + "T12:00:00") - new Date(today + "T12:00:00")) / 86400000);
  return { label: first[0], at: first[1], late: days < 0, soon: days <= 2, day: days === 0 ? (en() ? "today" : "hoy") : days === 1 ? (en() ? "tomorrow" : "mañana") : shortDay(first[1]) };
}
