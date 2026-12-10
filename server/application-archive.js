import { createHash } from "node:crypto";
import { z } from "zod";
import { jobAddress } from "../client/src/family-address.js";
import { getJob, updateJob } from "./store.js";
import { linkedRecords } from "./family-handoffs.js";
import { call } from "./hoard-link.js";

const drafts = {
  cv: { field: "cvMarkdown", title: "CV adaptado", purpose: "Copia de CV" },
  letter: { field: "letterMarkdown", title: "Carta de presentación", purpose: "Copia de carta" },
};

export const archiveApplicationDraft = {
  name: "archive_application_draft",
  description: "Archivar una copia guardada del CV o la carta y devolver la referencia enlazada. Archive the saved CV or cover letter.",
  schema: z.object({ jobId: z.string(), kind: z.enum(["cv", "letter"]) }),
  annotations: { readOnlyHint: false, idempotentHint: true, openWorldHint: true },
  async run({ jobId, kind }) {
    const job = getJob(jobId);
    if (!job) throw Object.assign(new Error("La candidatura no existe."), { status: 404, expose: true });
    const details = drafts[kind];
    const draft = job.application?.draft || job.tailored;
    const content = draft?.[details.field]?.trim();
    if (!content) return { state: "empty" };
    const source = jobAddress(jobId, "draft");
    const text = details.title + "\n\n" + content + "\n\nCandidatura: " + source;
    const revision = createHash("sha256").update(text).digest("hex");
    const archived = job.familyRecords?.find(({ draftKind, document }) => draftKind === kind && document.revision === revision);
    if (archived) return { state: "archived", reference: archived.document };
    const title = [details.title, job.title, job.company].filter(Boolean).join(" · ").slice(0, 160);
    const reply = await call("kafka", "doc_add_text", { title, text }, { timeoutMs: 12000 });
    const id = reply.result?.documents?.[0]?.id || reply.result?.duplicate_of;
    if (!reply.ok || !id) return { state: "unconfirmed" };
    const reference = { uri: "hoard://kafka/document/" + encodeURIComponent(id), revision };
    const current = getJob(jobId);
    if (current) updateJob(jobId, { familyRecords: linkedRecords(current, {
      document: reference, purpose: details.purpose, draftKind: kind, archivedAt: new Date().toISOString(),
    }) }, { rollbackOnFailure: true });
    return { state: "archived", reference };
  },
};
