import { z } from "zod";
import { listJobs } from "./store.js";
import { applicationResponses } from "../client/src/employer-response.js";

export const listEmployerResponses = {
  name: "list_employer_responses",
  description: "Consultar las respuestas registradas, de más reciente a más antigua, y abrir cada una por su dirección. List recorded employer messages in chronological order.",
  schema: z.object({ contextId: z.string().optional() }),
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  run: ({ contextId }) => ({
    items: applicationResponses(listJobs().filter((job) => !contextId || job.contextId === contextId)),
  }),
};
