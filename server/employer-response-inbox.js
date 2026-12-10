import { z } from "zod";
import { getJob, listJobs, updateJob } from "./store.js";
import { applicationResponses } from "../client/src/employer-response.js";

export const listEmployerResponses = {
  name: "list_employer_responses",
  description: "Consultar las respuestas registradas, de más reciente a más antigua, y abrir cada una por su dirección. List recorded employer messages in chronological order.",
  schema: z.object({ contextId: z.string().optional(), unread: z.boolean().optional(), query: z.string().optional() }),
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  run: ({ contextId, unread, query }) => ({
    items: applicationResponses(listJobs().filter((job) => !contextId || job.contextId === contextId), { unread, query }),
  }),
};

export const setEmployerResponseRead = {
  name: "set_employer_response_read",
  description: "Marcar una respuesta de empresa como leída o sin leer. Mark an employer response as read or unread.",
  schema: z.object({ jobId: z.string(), responseId: z.string(), read: z.boolean() }),
  annotations: { readOnlyHint: false, idempotentHint: true, openWorldHint: false },
  run({ jobId, responseId, read }) {
    const job = getJob(jobId);
    const response = job?.responses?.find(({ id }) => id === responseId);
    if (!response) throw Object.assign(new Error("La respuesta no existe."), { status: 404, expose: true });
    if (Boolean(response.readAt) === read) return job;
    const readAt = read ? new Date().toISOString() : null;
    const responses = job.responses.map((entry) => entry.id === responseId ? { ...entry, readAt } : entry);
    return updateJob(jobId, { responses }, { rollbackOnFailure: true });
  },
};
