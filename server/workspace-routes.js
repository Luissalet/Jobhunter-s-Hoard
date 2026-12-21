import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import * as store from "./store.js";
import {
  contextSchema,
  addSource,
  editSource,
  buildContext,
  listSourceFiles,
  contextFor,
} from "./context.js";
import {
  previewSheet,
  importSheet,
  prepareApplication,
  saveDraft,
  recordEmployerResponse,
} from "./applications.js";
import { presentAgendaSync } from "./agenda-send.js";
import { callTool, TOOLS, AGENT_INSTRUCTIONS, LINK_HEALTH } from "./agent-tools.js";
import * as family from "./hoard-link.js";
import { makeAgentRoutes } from "./hoard-commons/express.js";
import { readOrCreateToken } from "./hoard-commons/server.js";
import {
  rememberAnswer,
  listAnswers,
  updateAnswer,
  deleteAnswer,
  mergeAnswers,
  recoverHistoricalAnswers,
  ConflictError,
} from "./answer-library.js";
import { extractFromFiles } from "./answer-recovery.js";
import { pickSource } from "./source-picker.js";

export function installWorkspaceRoutes(app, port, { proposals = null } = {}) {
  fs.mkdirSync(store.DATA_DIR, { recursive: true });
  const tokenFile = path.join(store.DATA_DIR, "mcp-token");
  // The token is created once and kept: a bridge that is already running keeps working across restarts of the app.
  const token = readOrCreateToken(tokenFile);
  // The Hoard family: events on the hub's bus (agent.call per call) and the
  // hoard_link block in /api/health; the token above is this app's voice there.
  family.configure({ app: "jobhunter", dataDir: store.DATA_DIR, tokenFile });
  let lastCallAt = null;
  const route = (fn) => async (req, res, next) => {
    try {
      res.json(await fn(req));
    } catch (e) {
      next(e);
    }
  };
  // The family's two agent routes (catalogue and call, Bearer token, result cap, error envelope, agent.call audit event).
  makeAgentRoutes({
    app: "jobhunter",
    tools: TOOLS,
    callTool,
    z,
    token,
    instructions: AGENT_INSTRUCTIONS,
    proposals,
    capLimit: 500_000,
    recordCall(tool, ok, ms, details) {
      if (tool === LINK_HEALTH) return;
      if (ok) lastCallAt = new Date().toISOString();
      family.recordCall(tool, ok, ms, details);
    },
  }).install(app);
  app.get(
    "/api/agent/config",
    route(() => ({
      config: {
        mcpServers: {
          "jubhunters-hoard": {
            command: process.execPath,
            args: [
              path.join(path.dirname(fileURLToPath(import.meta.url)), "mcp.js"),
            ],
            env: {
              JOBHUNT_URL: `http://127.0.0.1:${port}`,
              JOBHUNT_TOKEN_FILE: tokenFile,
            },
          },
        },
      },
      toolCount: TOOLS.length,
      lastCallAt,
      transport: "stdio",
      requiresRunningApp: true,
    })),
  );
  app.post(
    "/api/sources/pick",
    route((req) => {
      const { kind } = z.object({ kind: z.enum(["file", "folder"]) }).parse(req.body);
      return pickSource(kind);
    }),
  );
  app.post(
    "/api/contexts",
    route((req) => store.saveContext(contextSchema.parse(req.body))),
  );
  // Reemplazo completo del contexto, salvo `answers`: si el body no trae
  // `answers`, no se toca (evita el bug de sobrescritura ciega). Si lo
  // trae, se fusiona por id (edita existentes, nunca borra los ausentes;
  // el borrado real es solo por DELETE /answers/:answerId) y las entradas
  // sin id se añaden con la misma deduplicación que remember_answer.
  app.put(
    "/api/contexts/:id",
    route((req) => {
      const hadAnswers = Object.prototype.hasOwnProperty.call(
        req.body || {},
        "answers",
      );
      const data = contextSchema.parse({ ...req.body, id: req.params.id });
      if (hadAnswers) data.answers = mergeAnswers(req.params.id, data.answers);
      else delete data.answers;
      // Context edits invalidate pending approvals, never active attempts.
      for (const job of store
        .listJobs()
        .filter(
          (j) => j.contextId === data.id && j.application?.approvedDraftAt,
        ))
        store.updateJob(job.id, {
          application: { ...job.application, approvedDraftAt: null },
        });
      return store.saveContext(data);
    }),
  );
  app.get(
    "/api/contexts/:id/answers",
    route((req) => listAnswers(req.params.id)),
  );
  app.post("/api/contexts/:id/answers", (req, res, next) => {
    try {
      const result = rememberAnswer(req.params.id, req.body?.entry);
      res.status(201).json(result);
    } catch (e) {
      next(e);
    }
  });
  app.patch("/api/contexts/:id/answers/:answerId", (req, res, next) => {
    try {
      const answer = updateAnswer(
        req.params.id,
        req.params.answerId,
        req.body || {},
      );
      res.json({ answer });
    } catch (e) {
      if (e instanceof ConflictError)
        return res.status(409).json({ conflict: true, current: e.current });
      next(e);
    }
  });
  app.delete("/api/contexts/:id/answers/:answerId", (req, res, next) => {
    try {
      deleteAnswer(req.params.id, req.params.answerId);
      res.status(204).end();
    } catch (e) {
      next(e);
    }
  });
  app.post(
    "/api/contexts/:id/answers/recover",
    route((req) =>
      recoverHistoricalAnswers({
        contextId: req.params.id,
        force: req.query.force === "1",
      }),
    ),
  );
  app.post(
    "/api/answers/recover",
    route((req) => recoverHistoricalAnswers({ force: req.query.force === "1" })),
  );
  app.post(
    "/api/answers/recover-files",
    route((req) => {
      const { dir } = z.object({ dir: z.string().min(1).max(4000) }).parse(
        req.body,
      );
      if (!path.isAbsolute(dir) || dir.split(/[\\/]/).includes(".."))
        throw new Error("Indica una ruta absoluta sin '..'.");
      if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory())
        throw new Error("La carpeta no existe.");
      const contextId = req.body?.contextId || store.activeContextId();
      const extraction = extractFromFiles(dir);
      let added = 0,
        skipped = 0;
      for (const candidate of extraction.candidates) {
        const result = rememberAnswer(contextId, {
          question: candidate.question,
          answer: candidate.answer,
          source: candidate.source,
          scope: "application",
          needsReview: true,
        });
        if (result.added) added++;
        else skipped++;
      }
      return {
        filesScanned: extraction.filesScanned,
        candidates: extraction.candidates.length,
        added,
        skipped,
        unparsed: extraction.unparsed,
      };
    }),
  );
  app.post(
    "/api/contexts/:id/activate",
    route((req) => ({ activeContextId: store.selectContext(req.params.id) })),
  );
  app.get(
    "/api/contexts/:id/preview",
    route((req) => buildContext(req.params.id)),
  );
  app.post(
    "/api/contexts/:id/sources",
    route((req) => addSource(req.params.id, req.body)),
  );
  app.patch(
    "/api/contexts/:id/sources/:sourceId",
    route((req) => editSource(req.params.id, req.params.sourceId, req.body)),
  );
  app.delete(
    "/api/contexts/:id/sources/:sourceId",
    route((req) => editSource(req.params.id, req.params.sourceId, null)),
  );
  app.get(
    "/api/contexts/:id/search",
    route((req) => callTool("search_context", { contextId: req.params.id, query: req.query.query })),
  );
  app.get(
    "/api/contexts/:id/sources/:sourceId/files",
    route((req) => listSourceFiles(req.params.id, req.params.sourceId)),
  );
  app.get(
    "/api/contexts/:id/sources/:sourceId/read",
    route((req) =>
      callTool("read_source", {
        contextId: req.params.id,
        sourceId: req.params.sourceId,
        relativePath: String(req.query.file || ""),
        offset: req.query.offset === undefined ? 0 : Number(req.query.offset),
        limit: req.query.limit === undefined ? 12000 : Number(req.query.limit),
      }),
    ),
  );
  app.post(
    "/api/sheet/preview",
    route((req) => {
      const a = z
        .object({ text: z.string().max(2000000), contextId: z.string() })
        .parse(req.body);
      return previewSheet(a.text, a.contextId);
    }),
  );
  app.post(
    "/api/sheet/import",
    route((req) => {
      const a = z
        .object({ text: z.string().max(2000000), contextId: z.string() })
        .parse(req.body);
      return importSheet(a.text, a.contextId);
    }),
  );
  app.get(
    "/api/jobs/:id/application",
    route((req) => prepareApplication(req.params.id)),
  );
  app.post("/api/jobs/:id/review/complete", route(async (req) =>
    presentAgendaSync(await callTool("complete_job_review", { jobId: req.params.id }))));
  app.post("/api/jobs/:id/archive-draft", route((req) => callTool("archive_application_draft", {
    ...req.body, jobId: req.params.id,
  })));
  app.post("/api/jobs/:id/tasks/:taskId/commitment", route((req) => callTool("share_application_task", {
    ...req.body, jobId: req.params.id, taskId: req.params.taskId,
  })));
  app.get("/api/jobs/:id/tasks", route((req) => callTool("application_tasks", { jobId: req.params.id })));
  app.post("/api/jobs/:id/tasks", route((req) => callTool("application_tasks", { ...req.body, jobId: req.params.id })));
  app.post("/api/jobs/:id/labels", route(async (req) => presentAgendaSync(await callTool("set_application_label", {
    ...req.body, jobId: req.params.id,
  }))));
  app.post("/api/jobs/:id/pin", route(async (req) => presentAgendaSync(await callTool("set_job_pin", {
    jobId: req.params.id, pinned: req.body?.pinned,
  }))));
  app.post("/api/jobs/:id/deadline", route((req) => callTool("set_job_deadline", { ...req.body, jobId: req.params.id })));
  app.get("/api/jobs/:id/interview/notes", route((req) => callTool("application_interview_notes", { jobId: req.params.id })));
  app.post("/api/jobs/:id/interview/notes", route((req) => callTool("application_interview_notes", { ...req.body, jobId: req.params.id })));
  app.get("/api/jobs/:id/interview/questions", route((req) => callTool("interview_get", { jobId: req.params.id })));
  app.post("/api/jobs/:id/interview/questions", route((req) => callTool("interview_prepare", { ...req.body, jobId: req.params.id })));
  app.post("/api/jobs/:id/interview/practise", route((req) => callTool("interview_practise", { ...req.body, jobId: req.params.id })));
  app.post("/api/jobs/:id/interview", route(async (req) => presentAgendaSync(await callTool("reschedule_job_interview", { ...req.body, jobId: req.params.id }))));
  app.post("/api/jobs/:id/agenda", route((req) => callTool("send_agenda_milestone", { ...req.body, jobId: req.params.id })));
  app.get("/api/family/people", route((req) => callTool("find_application_contacts", { query: req.query.query })));
  app.post("/api/jobs/:id/contacts/:personId/interactions", route((req) => callTool("log_application_contact", {
    ...req.body, jobId: req.params.id, personId: req.params.personId,
  })));
  app.post("/api/jobs/:id/contacts", route((req) => callTool("set_application_contact", { ...req.body, jobId: req.params.id })));
  app.get("/api/employer-responses", route((req) => callTool("list_employer_responses", {
    contextId: req.query.contextId, query: req.query.query, unread: ["1", "true"].includes(req.query.unread),
  })));
  app.post("/api/jobs/:id/responses/:responseId/read", route((req) => callTool("set_employer_response_read", {
    jobId: req.params.id, responseId: req.params.responseId, read: req.body?.read,
  })));
  app.get("/api/application-views", route((req) => callTool("application_views", { ...req.query, action: "list" })));
  app.post("/api/application-views", route((req) => callTool("application_views", req.body)));
  app.post("/api/agenda/share", route((req) => callTool("share_agenda_dates", req.body)));
  app.get("/api/agenda/today", route((req) => callTool("list_followup_today", req.query)));
  app.get("/api/agenda/pending", route((req) => callTool("list_pending_agenda", req.query)));
  app.post("/api/agenda/pending/retry", route((req) => callTool("retry_pending_agenda", req.body)));
  app.post("/api/family/agenda/change", route((req) => callTool("agenda_apply_change", req.body)));
  app.post("/api/jobs/:id/references", route((req) => callTool("link_application_reference", { ...req.body, jobId: req.params.id })));
  app.delete("/api/jobs/:id/references", route((req) => callTool("unlink_application_reference", { ...req.body, jobId: req.params.id })));
  app.post("/api/family/application/capture", route((req) => callTool("application_capture_offer", req.body)));
  app.post("/api/offers/read", route((req) => callTool("read_offer_address", req.body)));
  app.post("/api/offers/capture", route((req) => callTool("capture_offer_address", req.body)));
  app.post("/api/family/application/response", route((req) => callTool("application_capture_response", req.body)));
  app.post("/api/family/application/attach", route((req) => callTool("application_attach_record", req.body)));
  app.get("/api/family/deliveries/:id", route((req) => callTool("family_delivery_get", { request_id: req.params.id })));
  app.get(family.AGENDA_PATH, route(async (req) => {
    const agenda = await callTool("list_family_agenda", req.query);
    const origin = req.protocol + "://" + req.get("host");
    return { ...agenda, items: agenda.items.map((item) => {
      const uri = item.url;
      const hash = new URL(uri);
      const query = new URLSearchParams({ at: decodeURIComponent(hash.hash.slice(1)) });
      return { ...item, uri, url: new URL("/#" + hash.pathname + "?" + query, origin).href };
    }) };
  }));
  app.get("/api/agenda/open-family", (_req, res) => res.redirect(new URL("/#hub/today", family.status().hub).href));
  app.post("/api/jobs/:id/publish", route((req) => callTool("publish_job_to_memory", { jobId: req.params.id })));
  app.post("/api/family/memory/search", route((req) => callTool("search_family_memory", req.body)));
  app.post('/api/jobs/compare', route(req => callTool('compare_jobs', req.body)));
  app.get("/api/jobs", route((req) => callTool("list_jobs", {
    contextId: req.query.contextId, status: req.query.status, label: req.query.label, query: req.query.query ?? "",
    ...(req.query.pinned === undefined ? {} : { pinned: ["true", "1"].includes(req.query.pinned) }),
    ...(req.query.offset === undefined ? {} : { offset: Number(req.query.offset) }),
    ...(req.query.limit === undefined ? {} : { limit: Number(req.query.limit) }),
  })));
  app.get('/api/jobs/:id/fit', route(req => callTool('get_job_fit', {
    jobId: req.params.id,
    ...(req.query.beforeRevision != null && { beforeRevision: Number(req.query.beforeRevision) }),
    ...(req.query.afterRevision != null && { afterRevision: Number(req.query.afterRevision) }),
  })));
  app.post('/api/jobs/fit/rank', route(req => callTool('rank_jobs_by_fit', req.body || {})));
  app.post('/api/jobs/:id/facts', route(req => callTool('update_job_facts', { ...req.body, jobId: req.params.id })));
  app.post('/api/jobs/calendar', route(req => callTool('export_job_calendar', req.body)));
  app.put(
    "/api/jobs/:id/draft",
    route((req) => saveDraft(req.params.id, req.body)),
  );
  app.post(
    "/api/jobs/:id/approve",
    route((req) => {
      const job = store.getJob(req.params.id);
      if (!job?.application?.draft) throw Error("Guarda primero el borrador.");
      if (job.application.draft.missing?.length)
        throw Error("Resuelve las respuestas pendientes antes de aprobar.");
      contextFor(job.contextId);
      return store.updateJob(job.id, {
        application: {
          ...job.application,
          approvedDraftAt: job.application.draft.savedAt,
        },
      });
    }),
  );
  // Equivalente REST de la herramienta MCP record_employer_response, para
  // que la propia UI pueda registrar un mensaje de la empresa.
  app.post(
    "/api/jobs/:id/responses",
    route((req) => recordEmployerResponse(req.params.id, req.body || {})),
  );
}
