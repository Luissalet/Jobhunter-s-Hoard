import express from "express";
import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import * as store from "./store.js";
import { createRequire } from "node:module";
import { searchAll, SOURCE_INFO } from "./sources.js";
import { ingestPosting } from "./ingest.js";
import {
  llmJson,
  scorePrompt,
  fitPrompt,
  tailorPrompt,
  followupPrompt,
  prepPrompt,
} from "./llm.js";
import { renderDocPage } from "./render.js";
import { installWorkspaceRoutes } from "./workspace-routes.js";
import * as family from "./hoard-link.js";
import { buildContext, contextPrompt, contextFor, CONTEXT_RULES } from "./context.js";
import { scoreJobFit } from "./fit-score.js";
import { captureJob } from "./applications.js";
import { callTool, TOOLS } from "./agent-tools.js";
import { createJobProposals } from "./proposals.js";
import { installProposals } from "./hoard-commons/fam-proposals.js";
import { installJobMaterials } from "./family-materials.js";
import { installKnown } from "./hoard-commons/fam-known.js";
import { keepAgendaInSync, presentAgendaSync, syncLinkedAgendaChanges, withdrawAgenda } from "./agenda-send.js";
import { scheduleJobReviewsTool } from "./job-review-tool.js";
import { createGuard, installSpa, installErrorHandlers, runServer } from "./hoard-commons/express.js";
import { userErrors } from "./errors.js";
import { findAvailablePort, validPort, envFlag } from "./hoard-commons/server.js";
import { installJobRelated } from "./related.js";
import { installOpen } from "./hoard-commons/fam-open.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
app.disable("x-powered-by");

const PREFERRED_PORT = validPort(process.env.PORT, 5178);
const PORT = envFlag("PORT_STRICT", false)
  ? PREFERRED_PORT
  : await findAvailablePort(PREFERRED_PORT, { span: 100 });
// Host, Origin and Sec-Fetch-Site checks of the shared guard; JOBHUNT_ALLOWED_HOSTS adds names (a LAN name, a tunnel) on top of
// localhost, 127.0.0.1 and [::1].
app.use(createGuard({ port: PORT, allowedHosts: process.env.JOBHUNT_ALLOWED_HOSTS }));
const readJson = express.json({ limit: "5mb" }), readBackup = express.json({ limit: "1gb" }); // a backup is as large as what it keeps
app.use((req, res, next) => (req.path === "/api/restore" ? readBackup : readJson)(req, res, next));

store.onJobScheduleChange(syncLinkedAgendaChanges);
store.onJobDeleted(withdrawAgenda);
keepAgendaInSync();
const proposals = createJobProposals(TOOLS);
installWorkspaceRoutes(app, PORT, { proposals });
installProposals(app, proposals);
installJobMaterials(app);
installKnown(app);
app.post("/api/jobs/reviews", async (req, res, next) => {
  try {
    res.json(await callTool(scheduleJobReviewsTool.name, req.body));
  } catch (error) {
    next(error);
  }
});

// ---------- Salud ----------
// Sin autenticación ni datos personales: permite distinguir "app apagada" de
// "adaptador roto" desde un cliente externo (p.ej. Faustus).
const require = createRequire(import.meta.url);
const { version } = require("../package.json");
app.get("/api/health", (req, res) => {
  res.json({
    service: "jubhunters-hoard",
    version,
    dataDirConfigured: !!process.env.JOBHUNT_DATA_DIR,
    hoard_link: family.healthBlock(),
  });
});

// ---------- Estado ----------
// `?rev=` with the mark of the last answer: `{same: true}` when nothing has changed since.
app.get("/api/state", (req, res) => {
  const state = {
    jobs: store.listJobs().map(presentAgendaSync),
    settings: store.getSettings(),
    profile: store.getProfile(),
    sources: SOURCE_INFO,
    contexts: store.listContexts(),
    activeContextId: store.activeContextId(),
  };
  const rev = createHash("sha1").update(JSON.stringify(state)).digest("hex").slice(0, 16);
  res.json(req.query.rev === rev ? { same: true, rev } : { ...state, rev });
});

// ---------- Jobs CRUD ----------
app.post("/api/jobs", (req, res) => {
  res.json(captureJob(req.body || {}).job);
});

app.post("/api/jobs/import", (req, res) => {
  const items = Array.isArray(req.body?.items) ? req.body.items : [];
  let added = 0,
    skipped = 0;
  const jobs = [];
  for (const item of items) {
    if (store.jobExists(item)) {
      skipped++;
      continue;
    }
    jobs.push(store.addJob(item));
    added++;
  }
  res.json({ added, skipped, jobs });
});

app.patch("/api/jobs/:id", (req, res) => {
  const job = store.updateJob(req.params.id, req.body || {});
  if (!job) return res.status(404).json({ error: "No existe" });
  res.json(presentAgendaSync(job));
});

app.delete("/api/jobs/:id", (req, res) => {
  res.json({ ok: store.deleteJob(req.params.id) });
});

// ---------- Búsqueda en fuentes ----------
app.post("/api/search", async (req, res) => {
  try {
    const { query = "", location = "", sources = [] } = req.body || {};
    if (!query.trim())
      return res.status(400).json({ error: "Pon algo que buscar" });
    const out = await searchAll({ query, location, sources });
    // marca las que ya están en el tracker
    out.results = out.results.map((r) => ({
      ...r,
      alreadyTracked: store.jobExists(r),
    }));
    res.json(out);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ---------- Ingesta manual (URL o texto pegado) ----------
app.post("/api/ingest", async (req, res) => {
  try {
    const { url = "", text = "" } = req.body || {};
    res.json(await ingestPosting({ url: String(url), text: String(text) }));
  } catch (e) {
    res.status(e.status === 400 ? 400 : 500).json({ error: e.message });
  }
});

// ---------- Scoring ----------
app.post("/api/jobs/:id/score", async (req, res) => {
  try {
    const job = store.getJob(req.params.id);
    if (!job) return res.status(404).json({ error: "No existe" });
    const profile = await contextPrompt(job.contextId);
    if (!profile.trim())
      return res
        .status(400)
        .json({ error: "Tu perfil está vacío. Rellénalo en Ajustes." });
    const details = await llmJson(scorePrompt(profile, job), {
      temperature: 0.3,
    });
    const updated = store.updateJob(job.id, {
      score: Math.max(0, Math.min(100, Number(details.score) || 0)),
      scoreDetails: details,
    });
    res.json(updated);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ---------- Encaje por criterio ----------
// El modelo solo describe requisitos, pesos y evidencia; la puntuación la calcula fit-score.js.
app.post("/api/jobs/:id/fit", async (req, res) => {
  try {
    const job = store.getJob(req.params.id);
    if (!job) return res.status(404).json({ error: "No existe" });
    const offer = { ...job };
    const context = await buildContext(job.contextId);
    const analysis = await llmJson(
      fitPrompt(JSON.stringify(context), offer, context.context.preferences),
      { temperature: 0.3 },
    );
    res.json(scoreJobFit(job.id, analysis, context, offer));
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ---------- Tailoring (CV + carta) ----------
app.post("/api/jobs/:id/tailor", async (req, res) => {
  try {
    const job = store.getJob(req.params.id);
    if (!job) return res.status(404).json({ error: "No existe" });
    const profile = await contextPrompt(job.contextId);
    if (!profile.trim())
      return res
        .status(400)
        .json({ error: "Tu perfil está vacío. Rellénalo en Ajustes." });
    const lang = req.body?.lang || job.lang || "es";
    const { personal } = store.getSettings();
    const out = await llmJson(tailorPrompt(profile, job, personal, lang), {
      temperature: 0.5,
    });
    if (!out.cvMarkdown)
      throw new Error("El LLM no devolvió el CV. Reintenta.");
    const patch = {
      tailored: {
        cvMarkdown: out.cvMarkdown,
        letterMarkdown: out.letterMarkdown || "",
        lang,
        generatedAt: new Date().toISOString(),
      },
    };
    if (job.status === "inbox" || job.status === "interested")
      patch.status = "tailored";
    res.json(store.updateJob(job.id, patch));
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ---------- Follow-up email ----------
app.post("/api/jobs/:id/followup", async (req, res) => {
  try {
    const job = store.getJob(req.params.id);
    if (!job) return res.status(404).json({ error: "No existe" });
    const profile = await contextPrompt(job.contextId);
    const lang = req.body?.lang || job.lang || "es";
    const { personal } = store.getSettings();
    const out = await llmJson(followupPrompt(profile, job, personal, lang), {
      temperature: 0.5,
    });
    if (!out.body) throw new Error("El LLM no devolvió el email. Reintenta.");
    res.json(
      store.updateJob(job.id, {
        followup: { ...out, lang, generatedAt: new Date().toISOString() },
      }),
    );
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ---------- Preparación de entrevista ----------
app.post("/api/jobs/:id/prep", async (req, res) => {
  try {
    const job = store.getJob(req.params.id);
    if (!job) return res.status(404).json({ error: "No existe" });
    const profile = await contextPrompt(job.contextId);
    if (!profile.trim())
      return res
        .status(400)
        .json({ error: "Tu perfil está vacío. Rellénalo en Ajustes." });
    const lang = req.body?.lang || job.lang || "es";
    const out = await llmJson(prepPrompt(profile, job, lang), {
      temperature: 0.5,
    });
    if (!out.questions?.length)
      throw new Error("El LLM no devolvió preguntas. Reintenta.");
    res.json(
      store.updateJob(job.id, {
        interviewPrep: { ...out, lang, generatedAt: new Date().toISOString() },
      }),
    );
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get("/api/jobs/:id/prep.html", (req, res) => {
  const job = store.getJob(req.params.id);
  const p = job?.interviewPrep;
  if (!p)
    return res.status(404).send("Genera primero la preparación de entrevista.");
  const md = [
    `# Preparación de entrevista — ${job.title} · ${job.company}`,
    "\n## Preguntas probables\n",
    ...(p.questions || []).map((x) => `**${x.q}**\n\n${x.a}\n`),
    "\n## Preguntas incómodas y cómo manejarlas\n",
    ...(p.tough || []).map((x) => `**${x.q}**\n\n${x.a}\n`),
    "\n## Preguntas para el entrevistador\n",
    ...(p.forInterviewer || []).map((q) => `- ${q}`),
    "\n## Consejos\n",
    ...(p.tips || []).map((t) => `- ${t}`),
  ].join("\n");
  res.send(
    renderDocPage({
      title: `Prep — ${job.company || job.title}`,
      subtitle: job.title,
      markdown: md,
    }),
  );
});

// ---------- Backup / restore ----------
app.get("/api/backup", (req, res) => {
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="jubhunters-hoard-backup-${new Date().toISOString().slice(0, 10)}.json"`,
  );
  res.json(store.exportAll());
});

app.post("/api/restore", (req, res) => {
  try {
    const before = store.listJobs().length ? store.backupNow() : null; // what there was stays beside, in case the file was not that one
    res.json({ ...store.importAll(req.body), ...(before ? { before } : {}) });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

// ---------- Documentos imprimibles ----------
app.get("/api/jobs/:id/cv.html", (req, res) => {
  const job = store.getJob(req.params.id);
  if (!job?.tailored?.cvMarkdown)
    return res.status(404).send("Genera primero el CV para esta oferta.");
  res.send(
    renderDocPage({
      title: `CV — ${job.company || job.title}`,
      subtitle: job.title,
      markdown: job.tailored.cvMarkdown,
    }),
  );
});

app.get("/api/jobs/:id/letter.html", (req, res) => {
  const job = store.getJob(req.params.id);
  if (!job?.tailored?.letterMarkdown)
    return res.status(404).send("Genera primero la carta para esta oferta.");
  res.send(
    renderDocPage({
      title: `Carta — ${job.company || job.title}`,
      subtitle: job.title,
      markdown: job.tailored.letterMarkdown,
    }),
  );
});

// ---------- Perfil y ajustes ----------
app.put("/api/profile", (req, res) => {
  if (
    typeof req.body?.markdown !== "string" ||
    req.body.markdown.length > 100000
  )
    return res
      .status(400)
      .json({ error: "El perfil debe ser texto de hasta 100.000 caracteres." });
  store.setProfile(req.body?.markdown ?? "");
  store.invalidateApprovals();
  res.json({ ok: true });
});

app.put("/api/settings", (req, res) => {
  if (req.body?.personal) store.invalidateApprovals();
  res.json(store.updateSettings(req.body || {}));
});

// ---------- Export CSV ----------
app.get("/api/export.csv", (req, res) => {
  const rows = [
    [
      "Fecha alta",
      "Puesto",
      "Empresa",
      "Ubicación",
      "Estado",
      "Aplicada",
      "Score",
      "URL",
      "Fuente",
      "Notas",
      "Tipo",
      "Contexto",
    ],
  ];
  for (const j of store.listJobs()) {
    rows.push([
      j.createdAt?.slice(0, 10),
      j.title,
      j.company,
      j.location,
      j.status,
      j.appliedAt?.slice(0, 10) || "",
      j.score ?? "",
      j.url,
      j.source,
      (j.notes || "").replace(/\n/g, " "),
      { remote: "Remoto", hybrid: "Híbrido", onsite: "Presencial" }[
        j.workMode
      ] || "",
      store.getContext(j.contextId)?.name || "",
    ]);
  }
  const csv = rows
    .map((r) =>
      r
        .map((c) => {
          let value = String(c ?? "");
          if (/^[\s]*[=+@-]/.test(value)) value = "'" + value;
          return `"${value.replace(/"/g, '""')}"`;
        })
        .join(","),
    )
    .join("\n");
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader(
    "Content-Disposition",
    'attachment; filename="jubhunters-hoard-export.csv"',
  );
  res.send("﻿" + csv);
});

// ---------- Frontend estático (npm run build && npm start) ----------
// «Related across the family» on an application (the question is built on the server: the company name only) and
// «family links» (hoard:// URIs written in descriptions and notes open the item in its own app). Before the SPA.
installJobRelated(app);
installOpen(app);

const DIST = path.join(__dirname, "..", "dist");
if (fs.existsSync(DIST)) installSpa(app, DIST, { express });
else app.all(/^\/api(\/.*)?$/, (req, res) => res.status(404).json({ error: "Ruta no encontrada.", code: "not_found" }));

app.use(userErrors);
installErrorHandlers(app);

try {
  const { port } = await runServer({ service: "Jubhunter's Hoard", createApp: () => app, port: PORT });
  if (port !== PREFERRED_PORT) console.log(`Puerto ${PREFERRED_PORT} ocupado; usando ${port}.`);
  console.log(`⚡ Jubhunter's Hoard server en http://127.0.0.1:${port}`);
} catch (error) {
  console.error(`No se pudo iniciar Jubhunter: ${error.message}`);
  process.exitCode = 1;
}
