import { z } from "zod";
import { scheduleJobReviews } from "./store.js";

export const scheduleJobReviewsTool = {
  name: "schedule_job_reviews",
  description: "Programar la próxima revisión de varias candidaturas a las 09:00 de la fecha elegida. Schedule reviews for saved applications. Devuelve los IDs actualizados, sin cambios y no encontrados.",
  schema: z.object({ jobIds: z.array(z.string()), date: z.iso.date() }),
  annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  run: ({ jobIds, date }) => scheduleJobReviews(jobIds, date + "T09:00:00"),
};
