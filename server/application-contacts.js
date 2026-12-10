import { z } from "zod";
import { call } from "./hoard-link.js";
import { getJob, updateJob } from "./store.js";

const personAddress = (id) => "hoard://people/person/" + encodeURIComponent(id);

export const findApplicationContacts = {
  name: "find_application_contacts",
  description: "Buscar personas para una candidatura y devolver enlaces a sus fichas. Find contacts for an application.",
  schema: z.object({ query: z.string().trim().min(1) }),
  annotations: { readOnlyHint: true, idempotentHint: true },
  async run({ query }) {
    const reply = await call("people", "find_people", { query, limit: 8 }, { timeoutMs: 4000 });
    if (!reply.ok) return { state: "unavailable", items: [] };
    const people = reply.result?.candidates;
    if (!Array.isArray(people)) return { state: "unavailable", items: [] };
    return { state: "ready", items: people.map(({ id, name, nickname }) => ({
      id, name, nickname, uri: personAddress(id),
    })) };
  },
};

export const setApplicationContact = {
  name: "set_application_contact",
  description: "Vincular o quitar una persona de una candidatura. Link or unlink a contact from an application.",
  schema: z.discriminatedUnion("action", [
    z.object({ action: z.literal("link"), jobId: z.string(), id: z.string(), name: z.string() }),
    z.object({ action: z.literal("unlink"), jobId: z.string(), id: z.string() }),
  ]),
  annotations: { readOnlyHint: false, idempotentHint: true, openWorldHint: false },
  run({ action, jobId, id, name }) {
    const job = getJob(jobId);
    if (!job) throw Object.assign(new Error("La candidatura no existe."), { status: 404, expose: true });
    const previous = job.familyContacts || [];
    const linked = [...previous];
    const index = linked.findIndex((person) => person.id === id);
    if (action === "link") linked[index < 0 ? linked.length : index] = { id, name, uri: personAddress(id) };
    else if (index >= 0) linked.splice(index, 1);
    if (JSON.stringify(previous) !== JSON.stringify(linked)) {
      updateJob(jobId, { familyContacts: linked }, { rollbackOnFailure: true });
    }
    return { items: linked };
  },
};
