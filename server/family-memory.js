import { z } from "zod";
import { parse } from "./hoard-commons/fam-open.js";
import { knowRecall } from "./hoard-commons/fam-services.js";

export const searchFamilyMemory = {
  name: "search_family_memory",
  description: "Buscar ofertas, empresas y otros elementos en la memoria central personal. Search central memory and return family addresses.",
  schema: z.object({ query: z.string().trim().min(1) }),
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  async run({ query }) {
    const reply = await knowRecall(query, { scope: { sphere: "personal" }, match: "all", limit: 12, timeoutS: 5 });
    if (!reply.ok) {
      return { state: ["app_down", "app_missing"].includes(reply.kind) ? "unavailable" : "error", items: [] };
    }
    const items = new Map();
    for (const hit of reply.result?.hits ?? []) {
      const target = parse(hit?.uri);
      if (!target) continue;
      const locator = hit.locator || target.locator || null;
      const key = JSON.stringify([target.uri, locator]);
      if (!items.has(key)) {
        items.set(key, { uri: target.uri, locator, title: hit.title || null, app: target.app });
      }
    }
    return { state: "ready", cached: Boolean(reply.cached), items: [...items.values()] };
  },
};
