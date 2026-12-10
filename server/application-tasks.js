import { createHash, randomUUID } from "node:crypto";
import { z } from "zod";
import { jobTaskAddress } from "../client/src/family-address.js";
import { getJob, updateJob } from "./store.js";
import { call } from "./hoard-link.js";

export const applicationTasks = {
  name: "application_tasks",
  description: "Consultar, añadir, editar, completar, reabrir o quitar tareas de una candidatura. Manage tasks on an application.",
  schema: z.object({ jobId: z.string(), action: z.enum(["list", "add", "edit", "complete", "reopen", "remove"]).default("list"),
    taskId: z.string().optional(), text: z.string().trim().optional(), due: z.iso.date().nullable().optional() }),
  annotations: { readOnlyHint: false, idempotentHint: false, openWorldHint: false },
  run({ jobId, action, taskId, text, due }) {
    const job = getJob(jobId);
    if (!job) throw Object.assign(new Error("La candidatura no existe."), { status: 404, expose: true });
    const previous = job.applicationTasks || [];
    const result = (tasks) => ({ items: tasks.map((task) => ({ ...task, uri: jobTaskAddress(jobId, task.id) })) });
    if (action === "list") return result(previous);

    const tasks = [...previous];
    if (action === "add") {
      if (!text) throw new Error("Escribe la tarea.");
      tasks.push({ id: randomUUID(), text, due: due ?? null, doneAt: null });
    } else {
      const index = tasks.findIndex((task) => task.id === taskId);
      if (index < 0) return result(previous);
      const task = tasks[index];
      if (action === "remove") tasks.splice(index, 1);
      else if (action === "edit") tasks[index] = { ...task, text: text || task.text, due: due === undefined ? task.due : due };
      else tasks[index] = { ...task, doneAt: action === "complete" ? task.doneAt || new Date().toISOString() : null };
    }
    updateJob(jobId, { applicationTasks: tasks }, { rollbackOnFailure: true });
    return result(tasks);
  },
};

export const shareApplicationTask = {
  name: "share_application_task",
  description: "Enviar una tarea como compromiso a la agenda de contactos. Share an application task as an address-book commitment.",
  schema: z.object({ jobId: z.string(), taskId: z.string(), personId: z.string(),
    direction: z.enum(["i_owe", "owed_to_me"]) }),
  annotations: { readOnlyHint: false, idempotentHint: true, openWorldHint: true },
  async run({ jobId, taskId, personId, direction }) {
    const task = getJob(jobId)?.applicationTasks?.find(({ id }) => id === taskId);
    if (!task) return { state: "missing" };
    const same = (entry) => entry.personId === personId && entry.direction === direction;
    const former = task.commitments?.find(same);
    if (former) return { state: "shared", reference: former };
    const source = jobTaskAddress(jobId, taskId);
    const suffix = createHash("sha256").update(JSON.stringify([personId, direction])).digest("hex").slice(0, 20);
    const reply = await call("people", "commitment_add", {
      person: personId, direction, text: task.text + " · " + source,
      ...(task.due && { due: task.due }), source_kind: "manual", source_ref: source + "|" + suffix,
    }, { timeoutMs: 5000 });
    const id = reply.result?.commitment?.id;
    if (!reply.ok || !id) return { state: "unconfirmed" };
    const reference = { personId, direction, uri: "hoard://people/commitment/" + encodeURIComponent(id) };
    const job = getJob(jobId);
    if (job?.applicationTasks?.some((entry) => entry.id === taskId)) {
      const tasks = job.applicationTasks.map((entry) => entry.id === taskId
        ? { ...entry, commitments: [...(entry.commitments || []).filter((saved) => !same(saved)), reference] } : entry);
      updateJob(jobId, { applicationTasks: tasks }, { rollbackOnFailure: true });
    }
    return { state: "shared", reference };
  },
};
