import { randomUUID } from "node:crypto";
import { z } from "zod";
import { jobTaskAddress } from "../client/src/family-address.js";
import { getJob, updateJob } from "./store.js";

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
