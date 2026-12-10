import { z } from "zod";
import { getJob, scheduleJobReviews, updateJob } from "./store.js";

export const scheduleJobReviewsTool = {
  name: "schedule_job_reviews",
  description: "Programar la próxima revisión de varias candidaturas a las 09:00 de la fecha elegida. Schedule reviews for saved applications. Devuelve los IDs actualizados, sin cambios y no encontrados.",
  schema: z.object({ jobIds: z.array(z.string()), date: z.iso.date() }),
  annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  run: ({ jobIds, date }) => scheduleJobReviews(jobIds, date + "T09:00:00"),
};

export const completeJobReview = {
  name: "complete_job_review",
  description: "Dar por hecha la próxima revisión de una candidatura y actualizar el hito enlazado. Complete an application review.",
  schema: z.object({ jobId: z.string() }),
  annotations: { readOnlyHint: false, idempotentHint: true },
  run({ jobId }) {
    const job = getJob(jobId);
    if (!job) throw Object.assign(new Error("La candidatura no existe."), { status: 404, expose: true });
    if (!job.nextActionAt) return job;
    return updateJob(jobId, { nextActionAt: null, reviewCompleted: true }, { rollbackOnFailure: true });
  },
};
