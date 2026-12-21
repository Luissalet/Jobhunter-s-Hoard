// The questions of an interview, worked out from what the application already says: each thing the offer asks for, with the line of the
// profile that answers it, and what is missing said plainly. No model is needed; one, or an agent, can add more.
import { createHash } from "node:crypto";
import Papa from "papaparse";
import { z } from "zod";
import * as store from "./store.js";
import { call } from "./hoard-link.js";
import { jobUri } from "../client/src/family-address.js";

const keyOf = (text) => createHash("sha1").update(String(text).trim().toLowerCase()).digest("hex").slice(0, 10);
const fold = (text) => String(text || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const clean = (text) => String(text || "").replace(/^\s*(?:[-*•·–]|\d+[.)])\s*/, "").replace(/\*\*|__|`/g, "").replace(/\s+/g, " ").trim();
const bare = (text) => clean(text).replace(/[.;:]+$/, "");

const SAY = {
  es: {
    tell: (x) => `Piden «${x}». Cuéntame un caso tuyo`, missing: (x) => `Piden «${x}» y no sale en tu perfil. ¿Cómo lo llevas?`, duty: (x) => `Aquí te tocaría «${x}». ¿Por dónde empezarías?`,
    why: (c) => `¿Por qué ${c}?`, change: "¿Por qué quieres cambiar de trabajo?", path: "Cuéntame tu trayectoria en dos minutos",
    askPay: "¿Qué banda salarial manejáis para el puesto?", askMode: "¿Cuántos días a la semana hay que ir a la oficina?", askTeam: "¿Con quién trabajaría cada día y quién lleva el equipo?",
    askStart: "¿Qué debería estar resuelto dentro de seis meses?", askNext: "¿Qué pasos quedan y cuándo sabré algo?", subject: (c) => `Entrevista: ${c}`, topic: "Entrevista",
  },
  en: {
    tell: (x) => `They ask for “${x}”. Tell me about a time you did it`, missing: (x) => `They ask for “${x}” and your profile does not mention it. How do you handle that?`, duty: (x) => `You would be in charge of “${x}”. Where would you start?`,
    why: (c) => `Why ${c}?`, change: "Why do you want to change jobs?", path: "Walk me through your career in two minutes",
    askPay: "What salary range do you have for the position?", askMode: "How many days a week are at the office?", askTeam: "Who would I work with every day, and who leads the team?",
    askStart: "What should be solved in six months?", askNext: "What steps are left, and when will I hear from you?", subject: (c) => `Interview: ${c}`, topic: "Interview",
  },
};
const sayOf = (job) => SAY[String(job.lang || "es").startsWith("en") ? "en" : "es"];

const WANTS = /pedimos|requisit|buscamos|necesit|imprescindible|perfil|requirement|looking for|you have|must have|qualification|what you bring/;
const NICE = /valora|deseable|plus|nice to have|preferred|bonus/;
const DUTIES = /haras|funciones|responsabilidad|tareas|tu dia|what you.ll do|responsibilit|you will|role/;
const EXTRAS = /ofrecemos|beneficios|condiciones|we offer|benefits|perks/;

/** The lists of an offer: what it asks for, what it would like and what the work is. */
export function readOffer(description) {
  const out = { wants: [], nice: [], duties: [] };
  let into = null;
  for (const line of String(description || "").split(/\r?\n/)) {
    if (!line.trim()) continue;
    if (/^\s*(?:[-*•·–]|\d+[.)])\s+/.test(line)) { if (into) out[into].push(bare(line)); continue; }
    const head = fold(line);
    if (line.trim().length > 90) continue;
    into = NICE.test(head) ? "nice" : EXTRAS.test(head) ? null : WANTS.test(head) ? "wants" : DUTIES.test(head) ? "duties" : null;
  }
  return out;
}

const COMMON = new Set("para como con una uno unos unas los las del por que este esta desde hasta sobre entre anos experiencia tener haber trabajo equipo with and the for from have years experience work team your".split(" "));
const words = (text) => new Set((fold(text).match(/[a-z0-9+#.]{3,}/g) || []).map((w) => w.replace(/\.+$/, "")).filter((w) => w.length > 2 && !COMMON.has(w)).map((w) => (w.length > 6 ? w.slice(0, 6) : w)));

/** The line of the profile that says most about `wanted`, or "". */
export function evidenceFor(wanted, profile) {
  const need = words(wanted);
  let best = "", score = 0;
  for (const line of String(profile || "").split(/\r?\n/)) {
    if (/^\s*#/.test(line)) continue;
    for (const sentence of clean(line).split(/(?<=[.!?])\s+/)) {
      const have = words(sentence);
      const hits = [...need].filter((w) => have.has(w)).length;
      if (hits > score) { score = hits; best = sentence; }
    }
  }
  return score >= Math.min(2, need.size) ? best : "";
}

function draftQuestions(job) {
  const say = sayOf(job), out = [], profile = store.getProfile();
  const add = (question, answer = "", kind = "offer", note = "") => { if (question && !out.some((q) => fold(q.question) === fold(question))) out.push({ id: keyOf(question), question, answer: String(answer || "").trim(), kind, ...(note && { note }) }); };
  const company = String(job.company || "").trim();
  add(say.path, "", "you");
  if (company) add(say.why(company), String(job.application?.draft?.letterMarkdown || job.tailored?.letterMarkdown || "").split(/\n\s*\n/).map((p) => p.trim()).filter((p) => p.length > 40)[0] || "", "you");
  add(say.change, "", "you");
  if (job.fit?.criteria?.length) {
    for (const c of job.fit.criteria) {
      if (c.match === "na") continue;
      const wanted = bare(c.requirement);
      if (c.match === "missing") add(say.missing(wanted), c.mitigation, "gap", c.gap);
      else add(say.tell(wanted), c.cvEvidence, "offer", c.match === "partial" ? c.gap : "");
    }
  } else {
    const { wants, nice } = readOffer(job.description);
    for (const wanted of [...wants, ...nice].slice(0, 12)) {
      const found = evidenceFor(wanted, profile);
      add(found || !profile.trim() ? say.tell(wanted) : say.missing(wanted), found, found ? "offer" : "gap");
    }
  }
  for (const duty of readOffer(job.description).duties.slice(0, 3)) add(say.duty(duty), evidenceFor(duty, profile), "offer");
  for (const a of store.getContext(job.contextId)?.answers || []) if (a.answer && a.scope !== "application" && out.length < 26) add(clean(a.question), a.answer, "you");
  for (const p of [...(job.interviewPrep?.questions || []), ...(job.interviewPrep?.tough || [])]) add(clean(p.q), p.a, "model");
  if (!job.salary && job.salaryMin == null) add(say.askPay, "", "ask");
  if (job.workMode === "hybrid" || job.workMode === "unknown") add(say.askMode, "", "ask");
  for (const q of [...(job.interviewPrep?.forInterviewer || []), say.askTeam, say.askStart, say.askNext]) add(clean(q), "", "ask");
  return out;
}

const jobOf = (id) => { const job = store.getJob(id); if (!job) throw Object.assign(new Error("La candidatura no existe."), { status: 404, expose: true }); return job; };
const questionSchema = z.object({ id: z.string().max(100).optional(), question: z.string().trim().min(1).max(2000), answer: z.string().max(15000).optional(),
  kind: z.enum(["offer", "gap", "you", "ask", "model", "own"]).optional(), remove: z.boolean().optional() });

/** What was written by hand stays; what came from the offer follows the offer. */
export function mergeQuestions(before, fresh) {
  const kept = before.filter((q) => q.edited || q.kind === "own");
  const known = new Map(kept.map((q) => [q.id, q]));
  const out = fresh.map((q) => known.get(q.id) ? { ...q, ...known.get(q.id) } : q);
  return [...out, ...kept.filter((q) => !fresh.some((f) => f.id === q.id))].filter((q) => !q.removed || known.has(q.id));
}

function view(job) {
  const all = job.interviewQuestions || [];
  const questions = all.filter((q) => !q.removed);
  return { jobId: job.id, uri: jobUri(job.id) + "#section:interview", title: job.title, company: job.company, interviewAt: job.interviewAt || null, people: job.familyContacts || [],
    questions, unanswered: questions.filter((q) => q.kind !== "ask" && !q.answer).length, practice: job.interviewPractice || null, preparation: job.interviewNotes?.preparation || "", debrief: job.interviewNotes?.debrief || "" };
}

export const interviewGet = {
  name: "interview_get",
  description: "Leer la preparación de una entrevista: preguntas con su respuesta, lo que falta, personas y fecha. Read the interview preparation of an application.",
  schema: z.object({ jobId: z.string().min(1).max(100) }),
  annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  run: ({ jobId }) => view(jobOf(jobId)),
};

export const interviewPrepare = {
  name: "interview_prepare",
  description: "Preparar las preguntas de la entrevista con la oferta y el perfil, sin modelo. Prepare the interview questions.\nSin questions, las saca de los requisitos de la oferta y pone la línea del perfil que responde a cada una; las que no tienen respaldo quedan sin respuesta y nunca se inventan. "
    + "Con questions, añade o cambia las indicadas (id para cambiar una, remove para quitarla). Lo escrito a mano se conserva al volver a prepararlas. Responde solo con hechos del perfil o de sus fuentes.",
  schema: z.object({ jobId: z.string().min(1).max(100), questions: z.array(questionSchema).max(60).optional() }),
  annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  run({ jobId, questions }) {
    const job = jobOf(jobId);
    let list = structuredClone(job.interviewQuestions || []);
    if (!questions) list = mergeQuestions(list, draftQuestions(job));
    for (const { id, remove, ...given } of questions || []) {
      const key = id || keyOf(given.question);
      const at = list.findIndex((q) => q.id === key);
      if (remove) { if (at >= 0) list[at] = { ...list[at], removed: true, edited: true }; continue; }
      const next = { ...(at >= 0 ? list[at] : { id: key, answer: "", kind: "own" }), ...given, edited: true, removed: undefined };
      if (at >= 0) list[at] = next; else list.push(next);
    }
    list = JSON.parse(JSON.stringify(list));
    if (JSON.stringify(list) !== JSON.stringify(job.interviewQuestions || [])) store.updateJob(jobId, { interviewQuestions: list }, { rollbackOnFailure: true });
    return view(jobOf(jobId));
  },
};

/** The questions with an answer, as study cards. */
export function interviewCards(job) {
  const topic = sayOf(job).topic;
  return (job.interviewQuestions || []).filter((q) => !q.removed && q.kind !== "ask" && q.answer).map((q) => ({ front: q.question, back: q.answer, topic }));
}
export const cardsCsv = (cards) => (cards.length ? Papa.unparse(cards, { columns: ["front", "back", "topic"] }) : "front,back,topic") + "\n";

export const interviewPractise = {
  name: "interview_practise",
  description: "Llevar las preguntas de la entrevista a la app de estudio para practicarlas, y leer cómo va. Practise the interview.\nCrea la asignatura con la fecha de la entrevista como examen. Si ya estaba, le hace mirar qué ha cambiado: las correcciones quedan allí como propuesta. Con look solo lee el avance.",
  schema: z.object({ jobId: z.string().min(1).max(100), look: z.boolean().default(false) }),
  annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: true },
  async run({ jobId, look }) {
    const job = jobOf(jobId), say = sayOf(job);
    const ask = async (tool, args) => { const reply = await call("hypatia", tool, args, { timeoutMs: 30_000 }); return reply.ok ? reply.result : null; };
    const progress = async (subject) => {
      const found = (await ask("study_stats", { subject }))?.subjects?.[0];
      return found ? { questions: found.questions, seenPct: found.seenPct, accuracy: found.accuracy, dueToday: found.dueToday } : null;
    };
    const before = job.interviewPractice;
    if (look) return before ? { state: "ready", practice: before, progress: await progress(before.subjectId) } : { state: "none" };
    const cards = interviewCards(job);
    if (!cards.length) return { state: "empty" };
    const exam = job.interviewAt ? { exam_date: String(job.interviewAt).slice(0, 10) } : {};
    const name = before?.name || say.subject(job.company || job.title);
    if (before) {
      const found = await ask("study_origins", { subject: before.subjectId, uri: jobUri(jobId) });
      if (found?.origins?.length) {
        if (exam.exam_date) await ask("subject_create", { name, ...exam });
        return { state: "ready", practice: before, changed: found.changed > 0, progress: await progress(before.subjectId) };
      }
    }
    const made = await ask("cards_import", { subject: name, text: cardsCsv(cards), topic: say.topic, source_ref: jobUri(jobId), source_title: [job.title, job.company].filter(Boolean).join(", ") });
    if (!made?.subject?.id) return { state: "unavailable" };
    if (exam.exam_date) await ask("subject_create", { name: made.subject.name, ...exam });
    const practice = { subjectId: made.subject.id, name: made.subject.name, uri: `hoard://hypatia/subject/${made.subject.id}`, sentAt: new Date().toISOString(), cards: cards.length };
    store.updateJob(jobId, { interviewPractice: practice }, { rollbackOnFailure: true });
    return { state: "ready", practice, progress: await progress(practice.subjectId) };
  },
};
