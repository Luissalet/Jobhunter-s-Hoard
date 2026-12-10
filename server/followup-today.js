import { z } from "zod";
import { applicationResponses } from "../client/src/employer-response.js";
import { followupToday } from "../client/src/followup-today.js";
import { agendaGroups } from "../client/src/job-insights.js";
import { listJobs } from "./store.js";

export const listFollowupToday = {
  name: "list_followup_today",
  description: "Consultar las entrevistas del día, plazos próximos, tareas con fecha, respuestas sin leer y revisiones pendientes. List today's follow-up priorities with exact family addresses.",
  schema: z.object({ contextId: z.string().optional(), day: z.iso.date().optional() }),
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  run({ contextId, day }) {
    const now = day ? new Date(day + "T12:00:00") : new Date();
    const jobs = listJobs().filter((job) => !contextId || job.contextId === contextId);
    return followupToday(jobs, agendaGroups(jobs, now), applicationResponses(jobs), now);
  },
};
