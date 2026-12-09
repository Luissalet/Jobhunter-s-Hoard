import { createHash } from "node:crypto";
import { z } from "zod";
import { call } from "./hoard-link.js";
import { getContext, getJob, updateJob } from "./store.js";
import { itemUri, jobUri } from "../client/src/family-address.js";
import { agendaMilestone, milestoneFields } from "./agenda-milestone.js";
import { ref, writeAnnotations } from "./family-handoffs.js";

const inflight = new Map();
const deliveryKey = (jobId, key) => jobId + ":" + key;
const sameMilestone = (first, second) => JSON.stringify(first) === JSON.stringify(second);

export function syncLinkedAgendaChanges(job, before) {
  for (const [key, field] of Object.entries(milestoneFields)) {
    const link = before.familyAgendaLinks?.[key];
    if (link && link === job.familyAgendaLinks?.[key] && before[field] !== job[field]) {
      void sendAgendaMilestone.run({ jobId: job.id, key }).catch(() => {});
    }
  }
}

export function presentAgendaSync(job) {
  if (!job.familyAgendaLinks) return job;
  const agendaSync = {};
  for (const [key, link] of Object.entries(job.familyAgendaLinks)) {
    agendaSync[key] = sameMilestone(agendaMilestone(job, key), link.milestone) ? "saved"
      : inflight.has(deliveryKey(job.id, key)) ? "sending" : "pending";
  }
  return { ...job, agendaSync };
}

async function send(jobId, key, project) {
  const job = getJob(jobId);
  if (!job) return { state: "missing" };
  const milestone = agendaMilestone(job, key);
  if (!milestone) return { state: "no_date" };
  const previous = job.familyAgendaLinks?.[key];
  const context = getContext(job.contextId);
  const scope = previous?.scope || { sphere: "personal" };
  project ??= previous?.project || job.familyRecords?.at(-1)?.project || {
    uri: itemUri("context", job.contextId), revision: context?.updatedAt || job.contextId,
  };
  if (previous && sameMilestone([previous.milestone, previous.project], [milestone, project])) {
    return { state: "saved", reference: previous.reference };
  }
  const revision = createHash("sha256").update(JSON.stringify([jobId, previous?.requestId, milestone, project])).digest("hex");
  const source = { uri: jobUri(jobId), locator: "section:activity", revision };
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
  if (current && current.familyAgendaLinks?.[key] === previous) {
    updateJob(jobId, {
      familyAgendaLinks: { ...current.familyAgendaLinks, [key]: {
        requestId: revision, milestone, project, scope, reference: reference.data,
      } },
    }, { rollbackOnFailure: true });
  }
  return { state: "saved", reference: reference.data };
}

export const sendAgendaMilestone = {
  name: "send_agenda_milestone",
  description: "Enviar una revisión o entrevista de una candidatura a la agenda y devolver el recordatorio. Send or update a shared agenda milestone.",
  schema: z.object({ jobId: z.string(), key: z.enum(["review", "interview"]), project: ref.optional() }),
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
