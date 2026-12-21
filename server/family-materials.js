// What the other apps of the family can see and take from here: applications, with their CV and their letter, letter templates and searches.
import * as store from "./store.js";
import { content, facts, installMaterials, link, text, thing, url } from "./hoard-commons/materials.js";
import { itemUri, jobUri } from "../client/src/family-address.js";
import { submittedStatuses } from "../client/src/job-insights.js";
import { exportJobCalendar } from "./job-calendar.js";
import { cardsCsv, interviewCards, interviewPrepare } from "./interview.js";
import { renderDocPage } from "./render.js";
import { statusLabel } from "../client/src/api.js";

const MODES = { remote: "Remoto", hybrid: "Híbrido", onsite: "Presencial" };
const name = (job) => [job.title, job.company].filter(Boolean).join(", ");
const cvOf = (job) => job.application?.draft?.cvMarkdown || job.tailored?.cvMarkdown || "";
const letterOf = (job) => job.application?.draft?.letterMarkdown || job.tailored?.letterMarkdown || "";
const day = (value) => (value ? new Date(String(value).length === 10 ? value + "T12:00:00" : value).toLocaleDateString("es-ES", { day: "numeric", month: "long" }) : "");
const plain = (value) => String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

function summary(job) {
  if (job.interviewAt && new Date(job.interviewAt) > new Date()) return `Entrevista el ${day(job.interviewAt)}`;
  if (job.deadlineAt && !submittedStatuses.includes(job.status)) return `${statusLabel(job.status)}, plazo ${day(job.deadlineAt)}`;
  return job.appliedAt ? `${statusLabel(job.status)}, enviada el ${day(job.appliedAt)}` : statusLabel(job.status);
}

export function things(q) {
  const out = [], hit = (...t) => !q.text || plain(q.text).split(/\s+/).every((w) => plain(t.join(" ")).includes(w));
  for (const job of store.listJobs()) {
    if (q.id && q.id !== job.id && !q.wants("letter")) continue;
    const when = { updated: job.updatedAt, created: job.createdAt };
    if (q.wants("job") && hit(name(job), job.location, ...(job.labels || []))) out.push(thing("job", job.id, name(job), { ...when, summary: summary(job),
      formats: ["text/markdown", "task/json", ...(job.interviewAt || job.nextActionAt ? ["deadline/ics"] : []), ...(store.getProfile().trim() || interviewCards(job).length ? ["card/csv"] : []), ...(job.url || job.applyUrl ? ["link/url"] : [])] }));
    if (q.wants("cv") && cvOf(job) && hit("cv", name(job))) out.push(thing("cv", job.id, `CV para ${name(job)}`, { ...when, summary: `${cvOf(job).split(/\s+/).length} palabras` }));
    if (q.wants("cover") && letterOf(job) && hit("carta", name(job))) out.push(thing("cover", job.id, `Carta para ${name(job)}`, { ...when, summary: `${letterOf(job).split(/\s+/).length} palabras` }));
  }
  for (const c of store.listContexts()) {
    if (q.wants("context") && hit(c.name)) out.push(thing("context", c.id, c.name, { updated: c.updatedAt, summary: `${store.listJobs().filter((j) => j.contextId === c.id).length} candidaturas` }));
    if (q.wants("letter")) for (const l of c.letters || []) if (hit(l.name)) out.push(thing("letter", `${c.id}/${l.id}`, l.name || "Carta", { uri: itemUri("letter", c.id, l.id), updated: l.updatedAt || c.updatedAt, summary: `Plantilla de ${c.name}` }));
  }
  return out.sort((a, b) => String(b.updated || "").localeCompare(String(a.updated || ""))).filter((t) => !q.since || String(t.updated) > String(q.since?.toISOString?.() ?? q.since)).slice(0, q.limit);
}

export function jobMarkdown(job) {
  const line = (label, value) => (value ? `- ${label}: ${value}\n` : "");
  const parts = [`# ${name(job)}\n\n` + line("Estado", statusLabel(job.status)) + line("Modalidad", MODES[job.workMode]) + line("Lugar", job.location) + line("Salario", job.salary) + line("Plazo", day(job.deadlineAt))
    + line("Entrevista", job.interviewAt && new Date(job.interviewAt).toLocaleString("es-ES", { dateStyle: "long", timeStyle: "short" })) + line("Oferta", job.applyUrl || job.url)];
  if (job.fit) parts.push(`## Encaje, ${job.fit.score} de 100\n\n${job.fit.criteria.map((c) => `- ${c.requirement}: ${c.cvEvidence || c.gap || ""}`).join("\n")}`);
  if (job.notes) parts.push(`## Notas\n\n${job.notes}`);
  if (job.description) parts.push(`## La oferta\n\n${job.description}`);
  return parts.join("\n\n");
}

const letterAt = (id) => { const [context, letter] = id.split("/"); return store.getContext(context)?.letters?.find((l) => l.id === letter); };
const letterText = (l) => l.es || l.en || l.content || l.text || "";

function searchMarkdown(c) {
  const p = c.preferences || {}, line = (label, value) => (value ? `- ${label}: ${value}\n` : "");
  return `# ${c.name}\n\n` + line("Puestos", p.roles) + line("Lugares", p.locations) + line("Mínimo al año", p.salaryMin && `${p.salaryMin} ${p.currency || "EUR"}`) + line("Empresas que no", p.excludedCompanies)
    + (c.instructions ? `\n${c.instructions}\n` : "") + ((c.answers || []).some((a) => a.answer) ? `\n## Respuestas\n\n${c.answers.filter((a) => a.answer).map((a) => `**${a.question}**\n\n${a.answer}`).join("\n\n")}\n` : "");
}

export function preview(ref) {
  if (ref.kind === "letter") { const l = letterAt(ref.id); return l && [text(letterText(l), { format: "markdown" })]; }
  if (ref.kind === "context") { const c = store.getContext(ref.id); return c && [text(searchMarkdown(c), { format: "markdown" })]; }
  const job = store.getJob(ref.id);
  if (!job) return null;
  if (ref.kind === "cv") return cvOf(job) ? [text(cvOf(job), { format: "markdown" })] : null;
  if (ref.kind === "cover") return letterOf(job) ? [text(letterOf(job), { format: "markdown" })] : null;
  if (ref.kind !== "job") return null;
  const label = (es, en) => ({ es, en });
  return [facts([[label("Estado", "Status"), statusLabel(job.status)], [label("Modalidad", "Work mode"), MODES[job.workMode]], [label("Lugar", "Place"), job.location], [label("Salario", "Salary"), job.salary],
    [label("Encaje", "Fit"), job.fit ? `${job.fit.score} de 100` : ""], [label("Plazo", "Deadline"), day(job.deadlineAt)], [label("Entrevista", "Interview"), day(job.interviewAt)], [label("Próxima revisión", "Next review"), day(job.nextActionAt)]]),
    ...(job.description ? [text(job.description, { format: "markdown" })] : []), ...(job.applyUrl || job.url ? [link(job.applyUrl || job.url, name(job))] : [])];
}

function jobJson(job) {
  return { title: name(job), status: job.status, state: ["rejected", "discarded", "offer"].includes(job.status) ? "done" : "open", due: job.deadlineAt || job.nextActionAt || job.interviewAt || null,
    notes: job.notes || "", url: job.applyUrl || job.url || "", company: job.company, location: job.location, work_mode: job.workMode, salary: job.salary, uri: jobUri(job.id) };
}

export function material(ref, type) {
  if (ref.kind === "letter") { const l = letterAt(ref.id); return l && content(letterText(l)); }
  if (ref.kind === "context") { const c = store.getContext(ref.id); return c && content(searchMarkdown(c)); }
  const job = store.getJob(ref.id);
  if (!job) return null;
  if (ref.kind === "cv" || ref.kind === "cover") {
    const markdown = ref.kind === "cv" ? cvOf(job) : letterOf(job);
    return markdown ? content(type === "document/html" ? renderDocPage({ title: `${ref.kind === "cv" ? "CV" : "Carta"}: ${name(job)}`, subtitle: store.getSettings().personal.name, markdown }) : markdown) : null;
  }
  if (type === "link/url") return url(job.applyUrl || job.url);
  if (type === "task/json") return { json: jobJson(job), type };
  if (type === "card/csv") return content(cardsCsv(interviewCards(job.interviewQuestions?.length ? job : { ...job, interviewQuestions: store.sandbox(() => interviewPrepare.run({ jobId: job.id }).questions) })));
  if (type === "deadline/ics") {
    const made = job.interviewAt ? exportJobCalendar([job.id], "interview") : exportJobCalendar([job.id], "review");
    return content(made.ics || made.calendar || "");
  }
  return content(jobMarkdown(job));
}

export const installJobMaterials = (app) => installMaterials(app, { app: "jobhunter", things, preview, material });
