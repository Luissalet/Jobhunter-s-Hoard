import { createHash, randomUUID } from "node:crypto";
import { z } from "zod";
import { parse } from "./hoard-commons/fam-open.js";
import { agendaParseWhen } from "./hoard-link.js";
import { addJob, findDuplicate, getJob, listJobs, updateJob } from "./store.js";
import { employerResponseSchema, jobSchema, planEmployerResponse } from "./applications.js";
import { agendaMilestone, milestoneFields, milestoneKeys, milestoneLocators, milestoneValue } from "./agenda-milestone.js";
import { documentLocator, jobUri, responseLocator } from "../client/src/family-address.js";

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

function replayReceipt(requestId, fingerprint) {
  const existing = findReceipt(requestId);
  if (!existing) return null;
  return existing.fingerprint === fingerprint ? existing.reply : fail(requestId, "request_mismatch");
}

function makeReceipt(job, requestId, fingerprint, { locator = "section:offer", details }) {
  const revision = randomUUID();
  const result = { uri: jobUri(job.id), locator, revision };
  const reply = { status: "done", request_id: requestId, result, outputs: [result], details };
  const fields = {
    familyRevision: revision,
    familyReceipts: [...(job.familyReceipts || []), { requestId, fingerprint, reply }],
  };
  return { reply, fields };
}

export function receiveHandoff(tool, args, target, makeChange) {
  const { request_id } = args;
  const fingerprint = JSON.stringify([tool, args]);
  const previous = replayReceipt(request_id, fingerprint);
  if (previous) return previous;

  const address = parse(target.uri);
  if (address?.app !== "jobhunter" || address.kind !== "job") return fail(request_id, "application_not_found");
  const job = getJob(address.id);
  if (!job) return fail(request_id, "application_not_found");
  const change = makeChange(job);
  if (change.error) return fail(request_id, change.error);
  const { reply, fields } = makeReceipt(job, request_id, fingerprint, change);
  updateJob(job.id, { ...change.patch, ...fields }, { rollbackOnFailure: true });
  return reply;
}

export const captureFamilyOffer = {
  name: "application_capture_offer",
  description: "Recibir una oferta de otra aplicación y conservar su referencia de origen. Capture a job offer with its family source.",
  schema: z.object({ ...handoff, project: ref.optional(), payload: z.object({ offer: jobSchema }) }),
  annotations: writeAnnotations,
  run(args) {
    const { request_id, origin, project, scope, payload: { offer } } = args;
    const fingerprint = JSON.stringify([this.name, args]);
    const previous = replayReceipt(request_id, fingerprint);
    if (previous) return previous;
    const address = parse(origin.uri);
    if (!address) return fail(request_id, "invalid_offer_address");
    const reference = { ...origin, uri: address.uri, ...(address.locator && !origin.locator && { locator: address.locator }) };
    const source = { reference, project, scope };
    const sameOrigin = (entry) => entry.reference.uri === reference.uri
      && (entry.reference.locator || null) === (reference.locator || null);
    const duplicate = listJobs().find((job) => job.familyOfferSources?.some(sameOrigin)) || findDuplicate(offer);
    const fieldsFor = (job) => {
      const sources = [...(job.familyOfferSources || []).filter((entry) => !sameOrigin(entry)), source];
      const { fields } = makeReceipt(job, request_id, fingerprint, { details: { origin: reference, existing: Boolean(duplicate) } });
      return { ...fields, familyOfferSources: sources };
    };
    const saved = duplicate
      ? updateJob(duplicate.id, fieldsFor(duplicate), { rollbackOnFailure: true })
      : addJob({ ...offer, source: address.app }, fieldsFor);
    return saved.familyReceipts.at(-1).reply;
  },
};

export function linkedRecords(job, record) {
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
    return { state: "linked", document: target, application: { uri: jobUri(jobId), locator: documentLocator(target) } };
  },
};

export const unlinkApplicationReference = {
  name: "unlink_application_reference",
  description: "Quitar un vínculo de la candidatura. Remove a family reference from the application.",
  schema: z.object({ jobId: z.string(), document: ref.pick({ uri: true, locator: true }) }),
  annotations: writeAnnotations,
  run({ jobId, document }) {
    const job = getJob(jobId);
    if (!job) throw Object.assign(new Error("La candidatura no existe."), { status: 404, expose: true });
    const parsed = parse(document.uri);
    if (!parsed) throw new Error("Indica una dirección de familia.");
    const locator = document.locator || parsed.locator;
    const records = (job.familyRecords || []).filter(({ document: linked }) => {
      const address = parse(linked.uri);
      return address?.uri !== parsed.uri || (linked.locator || address?.locator) !== locator;
    });
    if (records.length !== (job.familyRecords?.length || 0)) {
      updateJob(jobId, { familyRecords: records }, { rollbackOnFailure: true });
    }
    return { state: "unlinked", application: { uri: jobUri(jobId), locator: "section:offer" } };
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
      return { locator: documentLocator(document), patch: { familyRecords: linkedRecords(job, record) },
        details: { document, purpose } };
    });
  },
};

export const captureFamilyResponse = {
  name: "application_capture_response",
  description: "Recibir una respuesta de empresa y devolver la dirección del mensaje exacto. Capture an employer response from its source.",
  schema: z.object({ ...handoff,
    payload: z.object({ application: ref, response: employerResponseSchema.omit({ externalId: true }) }) }),
  annotations: writeAnnotations,
  run(args) {
    const { application, response } = args.payload;
    return receiveHandoff(this.name, args, application, (job) => {
      const parsed = parse(args.origin.uri);
      if (!parsed) return { error: "invalid_response_address" };
      const locator = args.origin.locator || parsed.locator;
      const source = { uri: parsed.uri, revision: args.origin.revision, ...(locator && { locator }) };
      const externalId = "family:" + createHash("sha256").update(JSON.stringify([source.uri, locator])).digest("hex");
      const change = planEmployerResponse(job, { ...response, externalId }, source);
      return { patch: change.patch || {}, locator: responseLocator(change.response.id),
        details: { source: change.response.source, applied: change.applied } };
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

// The agenda sends instants with their offset and, when the person types an hour there, local time without one.
const moment = text.refine((value) => Boolean(agendaParseWhen(value)), "Invalid date and time");
export const applyAgendaChange = {
  name: "agenda_apply_change",
  description: "Aplicar la reprogramación o cierre de una revisión, una entrevista o un plazo desde la agenda. Apply a family agenda correction to its original application.",
  schema: z.object({ ...handoff, payload: z.object({
    key: z.enum(milestoneKeys), start: moment, end: moment.optional(),
    state: z.enum(["planned", "done", "cancelled"]), original: ref,
  }) }),
  annotations: writeAnnotations,
  run(args) {
    const { key, start, end, state, original } = args.payload;
    return receiveHandoff(this.name, args, original, (job) => {
      const field = milestoneFields[key];
      const patch = {
        [field]: state === "planned" ? milestoneValue(key, start) : null,
        familyAgendaChanges: { ...job.familyAgendaChanges, [key]: { start, end, state } },
      };
      const target = parse(args.origin.uri);
      if (target?.app === "people" && target.kind === "reminder") {
        if (job.familyAgendaPending?.[key]) {
          patch.familyAgendaPending = { ...job.familyAgendaPending };
          delete patch.familyAgendaPending[key];
        }
        patch.familyAgendaLinks = { ...job.familyAgendaLinks, [key]: {
          requestId: args.request_id, reference: args.origin, project: args.project, scope: args.scope,
          milestone: agendaMilestone({ ...job, ...patch }, key),
        } };
      }
      return {
        locator: original.locator || milestoneLocators[key],
        patch,
        details: { key, start, end, state, original },
      };
    });
  },
};
