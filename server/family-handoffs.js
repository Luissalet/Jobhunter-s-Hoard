import { randomUUID } from "node:crypto";
import { z } from "zod";
import { parse } from "./hoard-commons/fam-open.js";
import { getJob, listJobs, updateJob } from "./store.js";
import { agendaMilestone, milestoneFields } from "./agenda-milestone.js";
import { jobUri } from "../client/src/family-address.js";

const text = z.string().trim().min(1);
export const ref = z.object({ uri: text, locator: text.optional(), revision: text });
export const handoff = {
  v: z.literal(1), request_id: text, flow_id: text, origin: ref,
  scope: z.object({ sphere: text, project: text.optional(), world: text.optional() }), project: ref,
};
const readAnnotations = { readOnlyHint: true, idempotentHint: true, openWorldHint: false };
export const writeAnnotations = { ...readAnnotations, readOnlyHint: false };
const fail = (request_id, code) => ({ status: "failed", request_id, code, retryable: false });

function findReceipt(requestId) {
  for (const job of listJobs()) {
    const found = job.familyReceipts?.find((receipt) => receipt.requestId === requestId);
    if (found) return found;
  }
  return null;
}

export function receiveHandoff(tool, args, target, makeChange) {
  const { request_id } = args;
  const fingerprint = JSON.stringify([tool, args]);
  const existing = findReceipt(request_id);
  if (existing) return existing.fingerprint === fingerprint ? existing.reply : fail(request_id, "request_mismatch");

  const address = parse(target.uri);
  if (address?.app !== "jobhunter" || address.kind !== "job") return fail(request_id, "application_not_found");
  const job = getJob(address.id);
  if (!job) return fail(request_id, "application_not_found");
  const change = makeChange(job);
  if (change.error) return fail(request_id, change.error);
  const revision = randomUUID();
  const result = { uri: jobUri(job.id), locator: change.locator || "section:offer", revision };
  const reply = { status: "done", request_id, result, outputs: [result], details: change.details };
  updateJob(job.id, {
    ...change.patch, familyRevision: revision,
    familyReceipts: [...(job.familyReceipts || []), { requestId: request_id, fingerprint, reply }],
  }, { rollbackOnFailure: true });
  return reply;
}

function linkedRecords(job, record) {
  const records = (job.familyRecords || []).slice();
  const index = records.findIndex(({ document }) => document.uri === record.document.uri
    && (document.locator || null) === (record.document.locator || null));
  records[index < 0 ? records.length : index] = {
    ...records[index], ...record, document: { ...records[index]?.document, ...record.document },
  };
  return records;
}

export const linkApplicationReference = {
  name: "link_application_reference",
  description: "Vincular una referencia de familia a una candidatura desde su ficha. Link a result to the current application.",
  schema: z.object({ jobId: z.string(), document: ref.partial({ revision: true }), purpose: text.optional() }),
  annotations: writeAnnotations,
  run({ jobId, document, purpose }) {
    const job = getJob(jobId);
    if (!job) throw Object.assign(new Error("La candidatura no existe."), { status: 404, expose: true });
    const parsed = parse(document.uri);
    if (!parsed) throw new Error("Indica una dirección de familia.");
    const target = { ...document, uri: parsed.uri, ...(parsed.locator && !document.locator && { locator: parsed.locator }) };
    const records = linkedRecords(job, { document: target, ...(purpose && { purpose }) });
    if (JSON.stringify(records) !== JSON.stringify(job.familyRecords)) {
      updateJob(jobId, { familyRecords: records }, { rollbackOnFailure: true });
    }
    return { state: "linked", document: target, application: { uri: jobUri(jobId), locator: "section:offer" } };
  },
};

export const attachApplicationRecord = {
  name: "application_attach_record",
  description: "Vincular un documento de otra aplicación a una candidatura. Attach a family document reference without copying contents.",
  schema: z.object({ ...handoff, payload: z.object({ application: ref, document: ref, purpose: text }) }),
  annotations: writeAnnotations,
  run(args) {
    const { application, document, purpose } = args.payload;
    return receiveHandoff(this.name, args, application, (job) => {
      if (!parse(document.uri)) return { error: "invalid_document_address" };
      const record = { document, purpose, origin: args.origin, project: args.project, scope: args.scope };
      return { patch: { familyRecords: linkedRecords(job, record) }, details: { document, purpose } };
    });
  },
};

export const familyDeliveryGet = {
  name: "family_delivery_get",
  description: "Recuperar una entrega por su identificador de petición. Recover a confirmed family delivery.",
  schema: z.object({ request_id: text }),
  annotations: readAnnotations,
  run: ({ request_id }) => findReceipt(request_id)?.reply || { status: "missing", request_id },
};

const moment = z.iso.datetime({ offset: true });
export const applyAgendaChange = {
  name: "agenda_apply_change",
  description: "Aplicar la reprogramación o cierre de una revisión o entrevista desde la agenda. Apply a family agenda correction to its original application.",
  schema: z.object({ ...handoff, payload: z.object({
    key: z.enum(["review", "interview"]), start: moment, end: moment.optional(),
    state: z.enum(["planned", "done", "cancelled"]), original: ref,
  }) }),
  annotations: writeAnnotations,
  run(args) {
    const { key, start, end, state, original } = args.payload;
    return receiveHandoff(this.name, args, original, (job) => {
      const field = milestoneFields[key];
      const patch = {
        [field]: state === "planned" ? start : null,
        familyAgendaChanges: { ...job.familyAgendaChanges, [key]: { start, end, state } },
      };
      const target = parse(args.origin.uri);
      if (target?.app === "people" && target.kind === "reminder") {
        patch.familyAgendaLinks = { ...job.familyAgendaLinks, [key]: {
          requestId: args.request_id, reference: args.origin, project: args.project, scope: args.scope,
          milestone: agendaMilestone({ ...job, ...patch }, key),
        } };
      }
      return {
        locator: "section:activity",
        patch,
        details: { key, start, end, state, original },
      };
    });
  },
};
