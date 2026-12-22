// What an agent proposes for an application or for a search, kept apart until the person keeps or discards each change.
// The contract is docs/commons/proposals.md of the Hub.
import { createHash } from "node:crypto";
import * as store from "./store.js";
import { AFTER, createProposals, placeIn } from "./hoard-commons/fam-proposals.js";
import { draftSchema, saveDraft } from "./applications.js";

const JOB_FIELDS = ["title", "company", "location", "workMode", "salary", "salaryMin", "salaryMax", "salaryCurrency", "salaryPeriod",
  "requiresRelocation", "url", "applyUrl", "description", "status", "notes", "deadlineAt", "nextActionAt", "interviewAt", "labels", "pinned"];
const CONTEXT_FIELDS = ["name", "instructions", "preferences", "answers", "letters"];
/** Quick tools that only write the register: they run on a copy and their result becomes changes. */
const REHEARSE = ["save_application_draft", "update_job_facts", "application_interview_notes", "interview_prepare", "interview_get", "set_application_label", "set_job_pin",
  "set_job_deadline", "remember_answer", "list_jobs", "application_tasks"];
const LABELS = { title: "puesto", company: "empresa", location: "ubicación", workMode: "modalidad", salary: "salario", salaryMin: "salario mínimo", salaryMax: "salario máximo",
  description: "descripción", status: "estado", notes: "notas", deadlineAt: "plazo", nextActionAt: "próxima revisión", interviewAt: "entrevista", labels: "etiquetas", url: "enlace",
  applyUrl: "enlace para presentarse", pinned: "fijada", "draft/cvMarkdown": "CV", "draft/letterMarkdown": "carta", "draft/lang": "idioma", "draft/missing": "datos pendientes", "draft/answers": "respuestas",
  "draft/notes": "notas del borrador", "interview/preparation": "preparación", "interview/debrief": "notas de después", "interview/questions": "preguntas de la entrevista",
  name: "nombre", instructions: "instrucciones", preferences: "lo que busco", answers: "respuestas", letters: "cartas" };

const short = (text) => { const line = String(text || "").replace(/\s+/g, " ").trim(); return line.length > 60 ? line.slice(0, 57).trimEnd() + "…" : line; };
export const keyOf = (text) => createHash("sha1").update(String(text).trim().toLowerCase()).digest("hex").slice(0, 10);
const pick = (source, names) => Object.fromEntries(names.filter((n) => source[n] !== undefined && source[n] !== null && source[n] !== "").map((n) => [n, source[n]]));

export function loadJob(id) {
  const job = store.getJob(id);
  if (!job) return null;
  const draft = job.application?.draft;
  return {
    ...pick(job, JOB_FIELDS),
    draft: { ...pick(draft || { cvMarkdown: job.tailored?.cvMarkdown, letterMarkdown: job.tailored?.letterMarkdown }, ["cvMarkdown", "letterMarkdown", "lang", "notes"]),
      missing: draft?.missing || [], answers: (draft?.answers || []).map((a) => ({ id: keyOf(a.question), ...a })) },
    interview: { ...pick(job.interviewNotes || {}, ["preparation", "debrief"]), questions: job.interviewQuestions || [] },
    tasks: job.applicationTasks || [],
  };
}

function applyJob({ id, parts }, after) {
  const job = store.getJob(id);
  if (!job) throw Object.assign(new Error("La candidatura no existe."), { status: 404, code: "not_found", expose: true });
  if (parts.at(-1) === AFTER) return null; // a list keeps the order it has
  const [head, ...rest] = parts;
  if (head === "status") {
    // Changing the status also sets or clears the next review and the day of applying: taking it back brings those back too.
    const was = { from: job.status, to: after, nextActionAt: job.nextActionAt || null, appliedAt: job.appliedAt || null };
    const changes = job.statusChanges || [], last = changes.at(-1);
    if (last && last.from === after && last.to === job.status && last.left === (job.nextActionAt || null)) {
      store.updateJob(id, { status: after, nextActionAt: last.nextActionAt, appliedAt: last.appliedAt, statusChanges: changes.slice(0, -1) }, { rollbackOnFailure: true });
    } else {
      store.updateJob(id, { status: after }, { rollbackOnFailure: true });
      store.updateJob(id, { statusChanges: [...changes, { ...was, left: store.getJob(id).nextActionAt || null }].slice(-20) });
    }
    return null;
  }
  if (JOB_FIELDS.includes(head)) {
    const nothing = head === "labels" ? [] : head === "pinned" ? false : typeof job[head] === "string" && !/At$/.test(head) ? "" : null;
    store.updateJob(id, { [head]: rest.length ? placeIn(job[head], rest, after) : after ?? nothing }, { rollbackOnFailure: true });
    return null;
  }
  const doc = placeIn(loadJob(id), parts, after);
  if (head === "draft") saveDraft(id, draftSchema.parse({ ...doc.draft, answers: (doc.draft.answers || []).map(({ id: _id, ...a }) => a) }));
  else if (head === "interview") store.updateJob(id, { interviewNotes: { preparation: doc.interview.preparation || "", debrief: doc.interview.debrief || "" }, interviewQuestions: doc.interview.questions || [] }, { rollbackOnFailure: true });
  else if (head === "tasks") store.updateJob(id, { applicationTasks: doc.tasks }, { rollbackOnFailure: true });
  else throw new Error(`No se puede escribir en ${parts.join("/")}.`);
  return null;
}

const loadContext = (id) => { const c = store.getContext(id); return c ? pick(c, CONTEXT_FIELDS) : null; };
function applyContext({ id, parts }, after) {
  if (!store.getContext(id) || !CONTEXT_FIELDS.includes(parts[0])) throw new Error("No se puede escribir ahí.");
  if (parts.at(-1) === AFTER) return null;
  store.saveContext({ id, [parts[0]]: placeIn(loadContext(id), parts, after)[parts[0]] });
  store.invalidateApprovals(id);
  return null;
}

function label(doc, parts) {
  const where = parts.slice(0, ["draft", "interview"].includes(parts[0]) ? 2 : 1).join("/");
  const list = where === "draft/answers" ? doc?.draft?.answers : where === "interview/questions" ? doc?.interview?.questions : where === "answers" ? doc?.answers : null;
  const item = list?.find((x) => String(x.id) === parts[where.split("/").length]);
  if (item) return short(item.question || item.name);
  const name = LABELS[where] || parts.join(" ");
  return name[0].toUpperCase() + name.slice(1);
}

export function createJobProposals(tools) {
  const proposals = createProposals({ app: "jobhunter", dataDir: store.DATA_DIR, sandbox: store.sandbox });
  const describe = (doc, where) => label(doc, String(where).split("/").filter(Boolean));
  proposals.kind("job", { load: loadJob, apply: applyJob, label: describe,
    title: (id) => { const j = store.getJob(id); return j ? [j.title, j.company].filter(Boolean).join(", ") : ""; },
    url: (id, where) => `/#/job/${encodeURIComponent(id)}?at=section:${/^draft/.test(where) ? "draft" : /^interview/.test(where) ? "interview" : "offer"}` });
  proposals.kind("context", { load: loadContext, apply: applyContext, label: describe, title: (id) => store.getContext(id)?.name || "", url: (id) => `/#/context/${encodeURIComponent(id)}` });
  proposals.tools(tools, { rehearse: REHEARSE, things: (name, args) => {
    if (args.jobId) return [`hoard://jobhunter/job/${encodeURIComponent(args.jobId)}`];
    return args.contextId && name === "remember_answer" ? [`hoard://jobhunter/context/${encodeURIComponent(args.contextId)}`] : [];
  } });
  return proposals;
}
