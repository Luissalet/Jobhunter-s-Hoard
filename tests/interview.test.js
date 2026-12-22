import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { json, post, scratch, serve, startServer } from "./helpers.js";

const OFFER = "Qué harás\n- Mantener los hornos de la panadería.\n\nQué pedimos\n- Dos años con masa madre.\n- Manejo de laminadora.\n\nSe valora\n- Carné de manipulador.";
const agent = (app, token) => (name, args = {}, extra = {}, headers = {}) =>
  post(app.base + "/api/agent/call", { name, arguments: args, ...extra }, { Authorization: "Bearer " + token, "X-Agent-Id": "faustus", "X-Agent-Session": "s1", ...headers });

test("the questions come from the offer, with the line of the profile that answers each one", async (t) => {
  const data = await scratch(), calls = [];
  let drifted = false;
  const hub = await serve(async (req, res) => {
    let raw = ""; for await (const chunk of req) raw += chunk;
    const body = raw ? JSON.parse(raw) : {};
    res.setHeader("Content-Type", "application/json");
    const tool = body.tool || body.name;
    if (!tool) return res.end(JSON.stringify({ ok: true, service: "hoard-hub" }));
    calls.push([tool, body.arguments || body.args]);
    const result = { cards_import: { saved: true, subject: { id: "sub-1", name: body.arguments?.subject || body.args?.subject } }, subject_create: { subject: { id: "sub-1" } },
      study_stats: { subjects: [{ id: "sub-1", questions: 3, seenPct: 33.3, accuracy: 0.5, dueToday: 2 }] }, study_origins: { origins: drifted ? [{ state: "changed" }] : [], changed: drifted ? 1 : 0 } }[tool];
    res.end(JSON.stringify({ ok: true, result }));
  });
  t.after(() => hub.close());
  const app = await startServer({ data, env: { HOARD_HUB_URL: hub.base } });
  t.after(async () => { await app.stop(); await fs.rm(data, { recursive: true, force: true }); });
  const call = agent(app, (await fs.readFile(path.join(data, "mcp-token"), "utf8")).trim());
  await json(app.base + "/api/profile", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ markdown: "# Perfil\n\n- Cuatro años con masa madre en el obrador de Tahona Nueva.\n- Hornos de solera." }) });
  const job = (await post(app.base + "/api/jobs", { title: "Panadera", company: "Horno Sol", description: OFFER, workMode: "onsite" })).body;

  const made = (await call("interview_prepare", { jobId: job.id })).body;
  const find = (part) => made.questions.find((q) => q.question.includes(part));
  assert.equal(find("masa madre").answer, "Cuatro años con masa madre en el obrador de Tahona Nueva.");
  assert.equal(find("masa madre").kind, "offer");
  assert.deepEqual([find("laminadora").kind, find("laminadora").answer], ["gap", ""]);
  assert.ok(find("banda salarial"), "the offer says no salary, so that is one to ask");
  assert.equal(made.unanswered, made.questions.filter((q) => q.kind !== "ask" && !q.answer).length);

  // What is written by hand stays when the questions are worked out again; what was taken out does not come back.
  await call("interview_prepare", { jobId: job.id, questions: [{ id: find("laminadora").id, question: find("laminadora").question, answer: "He usado una pequeña en casa." }, { id: find("banda").id, question: find("banda").question, remove: true }, { question: "¿Trabajas de noche?", answer: "Sí" }] });
  const again = (await call("interview_prepare", { jobId: job.id })).body;
  assert.equal(again.questions.find((q) => q.id === find("laminadora").id).answer, "He usado una pequeña en casa.");
  assert.equal(again.questions.some((q) => q.id === find("banda").id), false);
  assert.equal(again.questions.find((q) => q.question === "¿Trabajas de noche?").kind, "own");

  await json(app.base + "/api/jobs/" + job.id, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ interviewAt: "2027-02-03T10:00:00Z" }) });
  const practice = (await call("interview_practise", { jobId: job.id })).body;
  assert.equal(practice.state, "ready");
  assert.deepEqual(practice.progress, { questions: 3, seenPct: 33.3, accuracy: 0.5, dueToday: 2 });
  const sent = calls.find(([tool]) => tool === "cards_import")[1];
  assert.equal(sent.source_ref, "hoard://jobhunter/job/" + job.id);
  assert.match(sent.text, /masa madre/); assert.doesNotMatch(sent.text, /Con quién trabajaría/);
  assert.equal(calls.find(([tool]) => tool === "subject_create")[1].exam_date, "2027-02-03");
  drifted = true;
  assert.equal((await call("interview_practise", { jobId: job.id })).body.changed, true);
  assert.equal(calls.filter(([tool]) => tool === "cards_import").length, 1, "the second time the study app compares, nothing is copied twice");
  assert.equal((await call("interview_practise", { jobId: job.id, look: true })).body.practice.subjectId, "sub-1");
});

test("an agent's draft and questions wait as changes, and each one is kept or discarded", async (t) => {
  const data = await scratch();
  const app = await startServer({ data });
  t.after(async () => { await app.stop(); await fs.rm(data, { recursive: true, force: true }); });
  const call = agent(app, (await fs.readFile(path.join(data, "mcp-token"), "utf8")).trim());
  const job = (await post(app.base + "/api/jobs", { title: "Panadera", company: "Horno Sol", description: OFFER })).body;
  const uri = "hoard://jobhunter/job/" + job.id;
  const stored = async () => (await json(app.base + "/api/state")).body.jobs.find((j) => j.id === job.id);
  await call("save_application_draft", { jobId: job.id, draft: { cvMarkdown: "# Vera\n\nHe llevado un obrador.", letterMarkdown: "Hola:\n\nMe gusta el pan.", missing: ["Turno"], answers: [{ question: "¿Turno?", answer: "" }] } });
  const pid = (await call("proposal_open", { uri, request: "Ajusta el CV a la oferta" })).body.id;
  assert.ok(pid);
  await call("save_application_draft", { jobId: job.id, draft: { cvMarkdown: "# Vera\n\nHe llevado un obrador con masa madre.", letterMarkdown: "Hola:\n\nMe gusta el pan.", answers: [{ question: "¿Turno?", answer: "Noche" }] } }, { reason: "La oferta pide masa madre" });
  await call("interview_prepare", { jobId: job.id, questions: [{ question: "¿Trabajas de noche?", answer: "Sí" }] });
  await call("update_job_facts", { jobId: job.id, workMode: "onsite" });
  assert.equal((await stored()).application.draft.cvMarkdown, "# Vera\n\nHe llevado un obrador.", "nothing is written before it is kept");
  assert.equal((await stored()).workMode, "unknown");
  const proposal = (await json(`${app.base}/api/family/proposals/${pid}`)).body;
  const at = (start) => proposal.changes.find((c) => c.path.startsWith(start));
  assert.ok(at("draft/cvMarkdown") && at("draft/answers/") && at("interview/questions/") && at("workMode"), JSON.stringify(proposal.changes.map((c) => c.path)));
  assert.equal(at("draft/cvMarkdown").reason, "La oferta pide masa madre");
  assert.equal(at("draft/cvMarkdown").label, "CV");

  await post(`${app.base}/api/family/proposals/${pid}/decide`, { keep: [at("draft/cvMarkdown").id, at("interview/questions/").id], discard: [at("workMode").id] });
  let now = await stored();
  assert.equal(now.application.draft.cvMarkdown, "# Vera\n\nHe llevado un obrador con masa madre.");
  assert.equal(now.application.draft.answers[0].answer, "", "what is still waiting stays apart");
  assert.equal(now.interviewQuestions.length, 1);
  assert.equal(now.workMode, "unknown");
  await post(`${app.base}/api/family/proposals/${pid}/undo`, {});
  now = await stored();
  assert.equal(now.application.draft.cvMarkdown, "# Vera\n\nHe llevado un obrador.");
});

test("undoing a proposed status brings back the review and the day it changed by the way", async (t) => {
  const app = await startServer();
  t.after(() => app.stop());
  const job = (await post(app.base + "/api/jobs", { title: "Panadera", company: "Horno Sol", description: OFFER })).body;
  const state = async () => { const j = (await json(app.base + "/api/state")).body.jobs.find((x) => x.id === job.id); return [j.status, j.nextActionAt || null, j.appliedAt || null, j.notes]; };
  const change = async (path, after) => {
    const pid = (await post(app.base + "/api/family/proposals", { uri: `hoard://jobhunter/job/${job.id}`, request: "x", changes: [{ path, after }] })).body;
    const id = pid.id || pid.proposal.id;
    await post(`${app.base}/api/family/proposals/${id}/decide`, { keep: "all" });
    return () => post(`${app.base}/api/family/proposals/${id}/undo`, {});
  };
  const first = await state();
  const undoApplied = await change("status", "applied");
  const applied = await state();
  assert.ok(applied[1] && applied[2]);
  const undoRejected = await change("status", "rejected");
  assert.equal((await state())[1], null);
  await undoRejected();
  assert.deepEqual(await state(), applied);
  await undoApplied();
  assert.deepEqual((await state()).slice(0, 2), first.slice(0, 2));
  await (await change("notes", "Preguntar por el turno"))();
  assert.equal((await state())[3], "");
});

test("applications, their documents and their questions can be seen and taken by the other apps", async (t) => {
  const data = await scratch();
  const app = await startServer({ data });
  t.after(async () => { await app.stop(); await fs.rm(data, { recursive: true, force: true }); });
  const call = agent(app, (await fs.readFile(path.join(data, "mcp-token"), "utf8")).trim());
  const token = (await fs.readFile(path.join(data, "mcp-token"), "utf8")).trim(), headers = { Authorization: "Bearer " + token };
  const added = (await call("import_applications", { text: "EMPRESA,PUESTO,ESTADO,LINK\nHorno Sol,Panadera,enviada,https://pan.example/1\n" })).body;
  assert.deepEqual([added.added, added.jobs[0].status], [1, "applied"]);
  const id = added.jobs[0].id;
  await json(app.base + "/api/jobs/" + id, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ description: OFFER, tailored: { cvMarkdown: "# Vera", letterMarkdown: "Hola" } }) });
  await json(app.base + "/api/profile", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ markdown: "- Cuatro años con masa madre." }) });
  const things = (await json(app.base + "/api/family/things", { headers })).body.things;
  assert.deepEqual([...new Set(things.map((x) => x.kind))].sort(), ["context", "cover", "cv", "job"]);
  const cards = await json(`${app.base}/api/family/material?uri=${encodeURIComponent("hoard://jobhunter/job/" + id)}&type=card/csv`, { headers });
  assert.match(cards.body.text, /^front,back,topic\r?\nPiden «Dos años con masa madre».+Cuatro años con masa madre/s);
  assert.equal((await json(app.base + "/api/state")).body.jobs[0].interviewQuestions, undefined, "looking at the cards writes nothing");
  const html = await json(`${app.base}/api/family/material?uri=${encodeURIComponent("hoard://jobhunter/cv/" + id)}&type=document/html`, { headers });
  assert.match(html.body.text, /<h1/);
});
