import { createHash } from "node:crypto";
import { z } from "zod";
import { call } from "./hoard-link.js";
import { agendaWithdrawals, getContext, getJob, listJobs, saveAgendaWithdrawals, updateJob } from "./store.js";
import { itemUri, jobUri } from "../client/src/family-address.js";
import { agendaMilestone, milestoneKeys, milestoneLocators } from "./agenda-milestone.js";
import { ref, writeAnnotations } from "./family-handoffs.js";

const inflight = new Map();
const deliveryKey = (jobId, key) => jobId + ":" + key;
const sameMilestone = (first, second) => JSON.stringify(first) === JSON.stringify(second);

export function syncLinkedAgendaChanges(job, before) {
  for (const key of milestoneKeys) {
    const previous = before.familyAgendaLinks?.[key] || before.familyAgendaPending?.[key];
    const current = job.familyAgendaLinks?.[key] || job.familyAgendaPending?.[key];
    if (previous && previous === current && !sameMilestone(agendaMilestone(before, key), agendaMilestone(job, key))) {
      void sendAgendaMilestone.run({ jobId: job.id, key }).catch(() => {});
    }
  }
}

export function presentAgendaSync(job) {
  const agendaSync = {};
  for (const key of milestoneKeys) {
    const link = job.familyAgendaLinks?.[key];
    const pending = job.familyAgendaPending?.[key];
    if (!link && !pending) continue;
    agendaSync[key] = inflight.has(deliveryKey(job.id, key)) ? "sending"
      : !pending && link && sameMilestone(agendaMilestone(job, key), link.milestone) ? "saved" : "pending";
  }
  return Object.keys(agendaSync).length ? { ...job, agendaSync } : job;
}

async function send(jobId, key, project) {
  const job = getJob(jobId);
  if (!job) return { state: "missing" };
  const milestone = agendaMilestone(job, key);
  if (!milestone) return { state: "no_date" };
  const previous = job.familyAgendaLinks?.[key];
  const existing = job.familyAgendaPending?.[key];
  const context = getContext(job.contextId);
  const scope = existing?.scope || previous?.scope || { sphere: "personal" };
  project ??= existing?.project || previous?.project || job.familyRecords?.at(-1)?.project || {
    uri: itemUri("context", job.contextId), revision: context?.updatedAt || job.contextId,
  };
  if (!existing && previous && sameMilestone([previous.milestone, previous.project], [milestone, project])) {
    return { state: "saved", reference: previous.reference };
  }
  const revision = createHash("sha256").update(JSON.stringify([jobId, previous?.requestId, milestone, project])).digest("hex");
  if (existing?.requestId !== revision) {
    updateJob(jobId, {
      familyAgendaPending: { ...job.familyAgendaPending, [key]: { requestId: revision, milestone, project, scope } },
    }, { rollbackOnFailure: true });
  }
  const source = { uri: jobUri(jobId), locator: milestoneLocators[key], revision };
  const forwarded = await call("people", "agenda_put_milestone", {
    v: 1, request_id: revision, flow_id: "jobhunter:" + jobId + ":" + key,
    origin: source, scope, project, payload: milestone,
  }, { timeoutMs: 5000 });
  if (!forwarded.ok) return { state: forwarded.status === 404 ? "unavailable" : "error" };
  const reply = forwarded.result;
  if (reply?.status === "pending") return { state: "pending" };
  const reference = ref.safeParse(reply?.result);
  if (reply?.status !== "done" || !reference.success) return { state: "error" };
  const current = getJob(jobId);
  if (current && current.familyAgendaLinks?.[key] === previous
    && current.familyAgendaPending?.[key]?.requestId === revision) {
    const pending = { ...current.familyAgendaPending };
    delete pending[key];
    updateJob(jobId, {
      familyAgendaPending: pending,
      familyAgendaLinks: { ...current.familyAgendaLinks, [key]: {
        requestId: revision, milestone, project, scope, reference: reference.data,
      } },
    }, { rollbackOnFailure: true });
  }
  return { state: "saved", reference: reference.data };
}

export const sendAgendaMilestone = {
  name: "send_agenda_milestone",
  description: "Enviar la revisión, la entrevista o el plazo de presentación de una candidatura a la agenda y devolver el recordatorio. Send or update a shared agenda milestone.",
  schema: z.object({ jobId: z.string(), key: z.enum(milestoneKeys), project: ref.optional() }),
  annotations: { ...writeAnnotations, openWorldHint: true },
  async run({ jobId, key, project }) {
    const id = deliveryKey(jobId, key);
    const next = (inflight.get(id) || Promise.resolve()).catch(() => {}).then(() => send(jobId, key, project));
    inflight.set(id, next);
    try {
      return await next;
    } finally {
      if (inflight.get(id) === next) inflight.delete(id);
    }
  },
};

/** A deleted application takes its open milestones out of the agenda; what could not be sent waits for the next retry. */
export function withdrawAgenda(job) {
  const entries = milestoneKeys.flatMap((key) => {
    const link = job.familyAgendaLinks?.[key];
    if (!link || link.milestone.state !== "planned") return [];
    const milestone = { ...link.milestone, state: "cancelled" };
    const requestId = createHash("sha256").update(JSON.stringify([job.id, link.requestId, milestone, "deleted"])).digest("hex");
    return [{ requestId, jobId: job.id, key, milestone, project: link.project, scope: link.scope }];
  });
  if (!entries.length) return;
  saveAgendaWithdrawals([...agendaWithdrawals(), ...entries]);
  void sendWithdrawals().catch(() => {});
}

async function sendWithdrawals() {
  await Promise.all(agendaWithdrawals().map(async ({ requestId, jobId, key, milestone, project, scope }) => {
    const sent = await call("people", "agenda_put_milestone", {
      v: 1, request_id: requestId, flow_id: "jobhunter:" + jobId + ":" + key,
      origin: { uri: jobUri(jobId), locator: milestoneLocators[key], revision: requestId }, scope, project, payload: milestone,
    }, { timeoutMs: 5000 });
    if (sent.ok && sent.result?.status === "done") saveAgendaWithdrawals(agendaWithdrawals().filter((entry) => entry.requestId !== requestId));
  }));
}

/** Pending deliveries go out on their own while the app runs: shortly after it starts and every few minutes. */
export function keepAgendaInSync({ firstMs = 15_000, everyMs = 300_000 } = {}) {
  const run = () => {
    if (pendingAgenda().length || agendaWithdrawals().length) void retryPendingAgenda.run({}).catch(() => {});
  };
  setTimeout(run, firstMs).unref();
  setInterval(run, everyMs).unref();
}

function pendingAgenda(contextId) {
  return listJobs().filter((job) => !contextId || job.contextId === contextId).flatMap((job) =>
    Object.entries(presentAgendaSync(job).agendaSync || {}).filter(([, state]) => state !== "saved")
      .map(([key, state]) => ({ jobId: job.id, key, state, title: job.title, company: job.company,
        uri: jobUri(job.id) + "#section:activity" })));
}

const agendaScope = z.object({ contextId: z.string().optional() });

export const listPendingAgenda = {
  name: "list_pending_agenda",
  description: "Consultar los envíos de agenda pendientes y sus candidaturas. List pending agenda deliveries.",
  schema: agendaScope,
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  run: ({ contextId }) => ({ items: pendingAgenda(contextId) }),
};

export const retryPendingAgenda = {
  name: "retry_pending_agenda",
  description: "Reintentar los envíos pendientes de la agenda. Retry pending agenda deliveries.",
  schema: agendaScope,
  annotations: { ...writeAnnotations, openWorldHint: true },
  async run({ contextId }) {
    const pending = pendingAgenda(contextId).filter(({ state }) => state === "pending");
    await sendWithdrawals().catch(() => {});
    const results = await Promise.all(pending.map(({ jobId, key }) =>
      sendAgendaMilestone.run({ jobId, key }).catch(() => ({ state: "error" }))));
    return { sent: results.filter(({ state }) => state === "saved").length, items: pendingAgenda(contextId) };
  },
};

export const shareAgendaDates = {
  name: "share_agenda_dates",
  description: "Compartir las revisiones, las entrevistas o los plazos seleccionados en la agenda familiar. Share selected dates in the family agenda.",
  schema: z.object({ jobIds: z.array(z.string()), key: z.enum(milestoneKeys) }),
  annotations: { ...writeAnnotations, openWorldHint: true },
  async run({ jobIds, key }) {
    const items = await Promise.all([...new Set(jobIds)].map(async (jobId) => {
      const result = await sendAgendaMilestone.run({ jobId, key }).catch(() => ({ state: "error" }));
      return { jobId, ...result };
    }));
    const sent = items.filter(({ state }) => state === "saved").length;
    const omitted = items.filter(({ state }) => state === "missing" || state === "no_date").length;
    return { sent, omitted, pending: items.length - sent - omitted, items };
  },
};
