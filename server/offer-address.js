// Offers that live in another app or on a page: the person pastes the address and gets the form filled in, with the source kept.
import { createHash } from "node:crypto";
import { z } from "zod";
import { describe, parse } from "./hoard-commons/fam-open.js";
import { call } from "./hoard-link.js";
import { findDuplicate, getJob, listJobs } from "./store.js";
import { jobSchema } from "./applications.js";
import { captureFamilyOffer, ref, writeAnnotations } from "./family-handoffs.js";
import { readPosting, webAddress } from "./ingest.js";
import { jobUri, itemUri } from "../client/src/family-address.js";

const clean = (value) => String(value ?? "").replace(/\s+/g, " ").trim();
const isWeb = (value) => /^https?:\/\//i.test(value);
const known = (job) => job ? { id: job.id, title: job.title, company: job.company, uri: jobUri(job.id) } : null;
const fields = Object.keys(jobSchema.shape);

/** Only the fields the form has, with the shapes the tracker accepts; a wrong optional value is left out instead of failing. */
function tidy(offer) {
  const out = {};
  for (const key of fields) {
    const value = offer[key];
    if (value === undefined || value === null || value === "") continue;
    const parsed = jobSchema.shape[key].safeParse(key === "title" ? clean(value).slice(0, 300) : value);
    if (parsed.success) out[key] = parsed.data;
  }
  if (!out.workMode && offer.remote === true) out.workMode = "remote";
  return out;
}

async function savedLink(id) {
  const answer = await call("links", "read_link", { id, max_chars: 20000 }, { timeoutMs: 30_000 });
  const found = answer.ok ? answer.result : null;
  const link = found?.link || found;
  return link && isWeb(link.url || "") ? { url: link.url, title: clean(link.title), company: clean(link.site),
    description: String(found.text || link.text || link.excerpt || "").slice(0, 12_000) } : null;
}

async function evidence(uri) {
  const answer = await call("magellan", "magellan_evidence", { ref: uri }, { timeoutMs: 30_000 });
  const found = answer.ok ? answer.result : null;
  const url = found?.final_url || found?.url;
  return isWeb(url || "") ? { url, title: clean(found.title), description: String(found.excerpt || found.text || "").slice(0, 12_000) } : null;
}

async function fromFamily(address) {
  const record = address.app === "links" ? await savedLink(address.id)
    : address.app === "magellan" ? await evidence(address.uri) : null;
  if (record) {
    try {
      const page = await readPosting(record.url);
      if (page.read_from !== "page") return page;
    } catch { /* the saved copy still has the text */ }
    return { offer: { ...record, source: address.app }, read_from: "record" };
  }
  const about = await describe(address.uri);
  const title = clean(about?.title);
  if (!title) return null;
  return { offer: { title, source: address.app }, read_from: "record" };
}

export const readOfferAddress = {
  name: "read_offer_address",
  description: "Leer una oferta desde su enlace web o desde la dirección de otra aplicación (un enlace guardado, una lectura) y devolver sus datos sin guardarla. Read a job offer from a web or family address without saving it.",
  schema: z.object({ address: z.string().trim().min(1).max(3000) }),
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true },
  async run({ address }) {
    const family = parse(address);
    if (!family) {
      const url = webAddress(address);
      if (!isWeb(url)) return { state: "unreadable", reason: "invalid_address" };
      const existing = known(findDuplicate({ url }));
      const read = await readPosting(url);
      return { state: "read", offer: tidy(read.offer), read_from: read.read_from, existing };
    }
    const reference = { uri: family.uri, ...(family.locator && { locator: family.locator }), revision: family.id };
    const linked = listJobs().find((job) => job.familyOfferSources?.some((entry) => entry.reference.uri === family.uri));
    const read = await fromFamily(family);
    if (!read) return { state: "unreadable", reason: "record_unavailable", reference };
    const offer = tidy(read.offer);
    return { state: "read", offer, read_from: read.read_from, reference, existing: known(linked || findDuplicate(offer)) };
  },
};

export const captureOfferAddress = {
  name: "capture_offer_address",
  description: "Guardar como candidatura la oferta de un enlace web o de una dirección de otra aplicación, conservando su origen. Save the offer at a web or family address as an application. Los campos de offer sustituyen a los leídos.",
  schema: z.object({ address: z.string().trim().min(1).max(3000), contextId: z.string().optional(),
    offer: z.record(z.string(), z.unknown()).optional(), reference: ref.optional() }),
  annotations: { ...writeAnnotations, openWorldHint: true },
  async run({ address, contextId, offer: edited, reference }) {
    const complete = edited && clean(edited.title);
    const read = complete ? null : await readOfferAddress.run({ address });
    if (read && read.state !== "read") return read;
    const offer = { ...read?.offer, ...edited, ...(contextId && { contextId }) };
    const family = parse(address);
    const origin = reference || read?.reference || (family
      ? { uri: family.uri, ...(family.locator && { locator: family.locator }), revision: family.id }
      : { uri: itemUri("context", contextId || "default"), revision: webAddress(address) });
    const requestId = "offer:" + createHash("sha256").update(JSON.stringify([origin, offer])).digest("hex");
    const reply = captureFamilyOffer.run({ v: 1, request_id: requestId, flow_id: requestId, origin,
      scope: { sphere: "personal" }, payload: { offer: jobSchema.parse(tidy(offer)) } });
    if (reply.status !== "done") return { state: "error", code: reply.code };
    const job = getJob(reply.result.uri.split("/").at(-1));
    return { state: "saved", existing: reply.details.existing, job: known(job), result: reply.result };
  },
};
