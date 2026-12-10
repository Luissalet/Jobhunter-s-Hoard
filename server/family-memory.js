import { createHash } from "node:crypto";
import { z } from "zod";
import { parse } from "./hoard-commons/fam-open.js";
import { knowRecall, knowRemember } from "./hoard-commons/fam-services.js";
import { status } from "./hoard-link.js";
import { getJob } from "./store.js";
import { isPrivateJob, jobUri } from "../client/src/family-address.js";

export const searchFamilyMemory = {
  name: "search_family_memory",
  description: "Buscar ofertas, empresas y otros elementos en la memoria central personal. Search central memory and return family addresses.",
  schema: z.object({ query: z.string().trim().min(1) }),
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  async run({ query }) {
    const hubUrl = new URL("/", status().hub);
    hubUrl.hash = "hub/search?" + new URLSearchParams({ q: query });
    const hubSearch = hubUrl.href;
    const reply = await knowRecall(query, { scope: { sphere: "personal" }, match: "all", limit: 12, timeoutS: 5 });
    if (!reply.ok) {
      return { state: ["app_down", "app_missing"].includes(reply.kind) ? "unavailable" : "error", items: [], hubSearch };
    }
    const items = new Map();
    for (const hit of reply.result?.hits ?? []) {
      const target = parse(hit?.uri);
      if (!target) continue;
      const locator = hit.locator || target.locator || null;
      const key = JSON.stringify([target.uri, locator]);
      if (!items.has(key)) {
        const revision = hit.revision ?? hit.recorded_from;
        const snippet = typeof hit.snippet === "string" ? hit.snippet.trim() : "";
        items.set(key, { uri: target.uri, locator, title: hit.title || null, app: target.app,
          ...(revision != null && { revision: String(revision) }),
          ...(snippet && { snippet }),
        });
      }
    }
    return { state: "ready", cached: Boolean(reply.cached), items: [...items.values()], hubSearch };
  },
};

export const publishJobToMemory = {
  name: "publish_job_to_memory",
  description: "Guardar en la memoria central el puesto y la empresa de una oferta elegida, con el enlace a su ficha. Publish a job's title and company to central memory.",
  schema: z.object({ jobId: z.string() }),
  annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  async run({ jobId }) {
    const job = getJob(jobId);
    if (!job) return { state: "missing" };
    if (isPrivateJob(job)) return { state: "private" };
    const uri = jobUri(jobId);
    const item = {
      uri, kind: "job", title: [job.title, job.company].filter(Boolean).join(" · ") || "Oferta",
      scope: { sphere: "personal" },
    };
    const idempotencyKey = createHash("sha256").update(JSON.stringify(item)).digest("hex");
    const result = await knowRemember(item, { idempotencyKey, timeoutS: 5 });
    return { state: result.ok ? "published" : result.queued ? "queued" : "error", uri };
  },
};
