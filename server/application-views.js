import { z } from "zod";
import { getSettings, updateSettings } from "./store.js";

const filtersSchema = z.object({
  list: z.string().default("all"),
  status: z.string().default("all"),
  mode: z.string().default("all"),
  order: z.string().default("recent"),
  query: z.string().default(""),
  label: z.string().optional(),
});

export const applicationViews = {
  name: "application_views",
  description: "Mostrar, guardar o quitar vistas de candidaturas de un contexto. List, save or remove saved application filters.",
  schema: z.object({ contextId: z.string(), action: z.enum(["list", "save", "remove"]).default("list"),
    name: z.string().trim().optional(), filters: filtersSchema.optional() }),
  annotations: { readOnlyHint: false, idempotentHint: true, openWorldHint: false },
  run({ contextId, action, name, filters }) {
    const all = getSettings().applicationViews || [];
    if (action === "list") return { views: all.filter((view) => view.contextId === contextId) };
    if (!name) throw new Error("Indica el nombre de la vista.");
    const remaining = all.filter((view) => view.contextId !== contextId || view.name.toLowerCase() !== name.toLowerCase());
    if (action === "save") remaining.push({ contextId, name, filters: filters || filtersSchema.parse({}) });
    updateSettings({ applicationViews: remaining });
    return { views: remaining.filter((view) => view.contextId === contextId) };
  },
};
