import { z } from "zod";
import { jobAddress } from "../client/src/family-address.js";
import { getJob, updateJob } from "./store.js";

export const interviewNotes = {
  name: "application_interview_notes",
  description: "Consultar o guardar la preparación y las notas de entrevista de una candidatura. Read or save application interview notes.",
  schema: z.object({ jobId: z.string(), preparation: z.string().optional(), debrief: z.string().optional() }),
  annotations: { readOnlyHint: false, idempotentHint: true, openWorldHint: false },
  run({ jobId, preparation, debrief }) {
    const job = getJob(jobId);
    if (!job) throw Object.assign(new Error("La candidatura no existe."), { status: 404, expose: true });
    const previous = { preparation: "", debrief: "", ...job.interviewNotes };
    const notes = { preparation: preparation ?? previous.preparation, debrief: debrief ?? previous.debrief };
    if (notes.preparation !== previous.preparation || notes.debrief !== previous.debrief) {
      updateJob(jobId, { interviewNotes: notes }, { rollbackOnFailure: true });
    }
    return { ...notes, uri: jobAddress(jobId, "interview") };
  },
};
