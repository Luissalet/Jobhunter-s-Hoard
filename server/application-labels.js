import { z } from "zod";
import { cleanLabel, labelKey } from "../client/src/application-labels.js";
import { getJob, updateJob } from "./store.js";

export const setApplicationLabel = {
  name: "set_application_label",
  description: "Añadir o quitar una etiqueta de una candidatura. Add or remove an application label.",
  schema: z.object({ jobId: z.string(), action: z.enum(["add", "remove"]), label: z.string().trim().min(1) }),
  annotations: { readOnlyHint: false, idempotentHint: true, openWorldHint: false },
  run({ jobId, action, label }) {
    const job = getJob(jobId);
    if (!job) throw Object.assign(new Error("La candidatura no existe."), { status: 404, expose: true });
    const previous = job.labels || [];
    const key = labelKey(label);
    const index = previous.findIndex((entry) => labelKey(entry) === key);
    if (action === "add" && index < 0) return updateJob(jobId, { labels: [...previous, cleanLabel(label)] }, { rollbackOnFailure: true });
    if (action === "remove" && index >= 0) return updateJob(jobId, { labels: previous.filter((_, position) => position !== index) },
      { rollbackOnFailure: true });
    return job;
  },
};
