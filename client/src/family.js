// The family pieces of the application sheet, both served by this app's own server:
//   - «Related across the family»: the shared <hoard-related> element, fed with the job's URI only. The server builds
//     the question itself (server/related.js: the company name and nothing else), so the page sends no text.
//   - «Family links»: hoard://app/type/id written in a description or an activity note becomes a link to that item.
//   - jobFromHash: the job named by the address (#/job/<id>), which is where hoard://jobhunter/job/<id> opens.
// Plain React.createElement (no JSX) so the Node tests can render it without a build.
import { createElement, useEffect, useRef } from "react";

export const RELATED_SCRIPT = "/api/family/related.js";
export const LINKS_SCRIPT = "/api/family/uri-links.js";
export const RELATED_TAG = "hoard-related";

/** The URI of a job in the family (the same text server/related.js builds). */
export const jobUri = (id) => "hoard://jobhunter/job/"
  + encodeURIComponent(String(id)).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);

/** The job id in an address hash such as "#/job/abc", else null. */
export function jobFromHash(hash = globalThis.location?.hash || "") {
  const match = /^#\/job\/([^/?#]+)$/.exec(String(hash));
  if (!match) return null;
  try { return decodeURIComponent(match[1]) || null; } catch { return null; }
}

/** The hash that opens a job. */
export const jobHash = (id) => `#/job/${encodeURIComponent(String(id))}`;

/** The element's attributes: the URI, the language and how many entries; nothing about the job. */
export const relatedAttributes = (jobId) => ({ uri: jobUri(jobId), lang: "es", limit: "6" });

/** Loads the element's script once. */
export function loadRelatedElement(doc = globalThis.document) {
  if (!doc || globalThis.customElements?.get(RELATED_TAG)) return false;
  if (doc.querySelector(`script[src="${RELATED_SCRIPT}"]`)) return false;
  const script = doc.createElement("script");
  script.type = "module";
  script.src = RELATED_SCRIPT;
  doc.head.append(script);
  return true;
}

let links = null;
/** The family-links module ({ enhance }), loaded once; null when this server does not serve it. The address is built at run time so the bundler leaves it alone. */
export function loadFamilyLinks() {
  if (!links) links = import(/* @vite-ignore */ LINKS_SCRIPT.slice(0)).catch(() => { links = null; return null; });
  return links;
}

/** The block of the offer tab; a job without a company shows nothing (there is nothing to ask about). */
export function FamilyRelated({ job }) {
  useEffect(() => { loadRelatedElement(); }, []);
  if (!job || !String(job.company || "").trim()) return null;
  return createElement("section", { className: "family-related", "data-testid": "family-related" },
    createElement("h3", null, "En otras apps sobre esta empresa"),
    createElement(RELATED_TAG, relatedAttributes(job.id)));
}

/** Wraps static text; every family URI written in it turns into a link. `as` picks the tag. */
export function FamilyLinks({ as = "div", children, ...rest }) {
  const ref = useRef(null);
  useEffect(() => {
    let alive = true;
    loadFamilyLinks().then((module) => { if (alive && module?.enhance && ref.current) module.enhance(ref.current); });
    return () => { alive = false; };
  }, []);
  return createElement(as, { ...rest, ref, "data-family-links": "" }, children);
}
