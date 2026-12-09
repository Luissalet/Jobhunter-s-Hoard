import { createElement, useEffect, useRef, useState } from "react";
import { isPrivateJob, jobUri } from "./family-address.js";

export { jobUri, jobHash } from "./family-address.js";
export const RELATED_SCRIPT = "/api/family/related.js";
export const LINKS_SCRIPT = "/api/family/uri-links.js";
export const RELATED_TAG = "hoard-related";

export const familyLanguage = (doc = globalThis.document) => doc?.documentElement.lang?.toLowerCase().startsWith("en") ? "en" : "es";
export const familyCopy = (es, en) => familyLanguage() === "en" ? en : es;
export const relatedAttributes = (jobId, lang = familyLanguage()) => ({ uri: jobUri(jobId), lang, limit: "6" });

function scrollTo(element) {
  const reduced = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  element.scrollIntoView({ block: "center", behavior: reduced ? "instant" : "smooth" });
  element.focus({ preventScroll: true });
}

export function useFamilyArrival(active, title) {
  const ref = useRef(null);
  const [message, setMessage] = useState("");
  useEffect(() => {
    const element = ref.current;
    if (!active || !element) return;
    const frame = requestAnimationFrame(() => {
      element.setAttribute("data-hoard-arrived", "");
      scrollTo(element);
      setMessage(familyCopy("Abierto desde la familia: ", "Opened from the family: ") + title);
    });
    const timer = setTimeout(() => element.removeAttribute("data-hoard-arrived"), 4000);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      element.removeAttribute("data-hoard-arrived");
      setMessage("");
    };
  }, [active, title]);
  return { ref, props: { tabIndex: -1 }, message };
}

export function FamilyMissing({ onBack }) {
  const message = familyCopy("Este elemento ya no está", "This item is no longer available");
  const arrival = useFamilyArrival(true, message);
  return createElement("section", { className: "section-empty", ref: arrival.ref, ...arrival.props },
    createElement("h1", { role: "status" }, message),
    createElement("button", { className: "btn-primary", onClick: onBack },
      familyCopy("Volver a la lista", "Back to the list")));
}

let links;
export function loadFamilyLinks() {
  links ??= import(/* @vite-ignore */ LINKS_SCRIPT.slice(0)).catch(() => { links = null; return null; });
  return links;
}

export function loadRelatedElement(doc = globalThis.document) {
  if (!doc || globalThis.customElements?.get(RELATED_TAG) || doc.querySelector('script[src="' + RELATED_SCRIPT + '"]')) return;
  const script = doc.createElement("script");
  script.type = "module";
  script.src = RELATED_SCRIPT;
  script.addEventListener("error", () => script.remove(), { once: true });
  doc.head.append(script);
}

export function useRelatedCount(container, enabled) {
  const [count, setCount] = useState(0);
  useEffect(() => {
    const host = container.current;
    if (!enabled || !host) return;
    const update = (event) => {
      setCount(event.detail.state === "ready" ? event.target.shadowRoot?.querySelectorAll("a[data-uri]").length ?? 0 : 0);
    };
    host.addEventListener("hoard-related-state", update);
    return () => host.removeEventListener("hoard-related-state", update);
  }, [container, enabled]);
  return enabled ? count : 0;
}

export function FamilyRelated({ job, container }) {
  const widget = useRef(null);
  const [slow, setSlow] = useState(false);
  const title = job?.company?.trim();
  const privateJob = isPrivateJob(job);
  useEffect(() => {
    const host = widget.current;
    if (!host) return;
    let timer;
    let handle;
    let active = true;
    const state = (event) => {
      clearTimeout(timer);
      setSlow(false);
      if (event.detail.state === "loading") timer = setTimeout(() => setSlow(true), 1700);
      if (event.detail.state === "unavailable") {
        const note = host.shadowRoot?.querySelector(".note");
        if (note) note.textContent = host._data?.reason === "memory_unavailable"
          ? familyCopy("La memoria central no está en marcha.", "The central memory is not running.")
          : familyCopy("La memoria central no ha podido contestar.", "The central memory could not answer.");
      }
    };
    const open = async (event) => {
      const anchor = event.composedPath().find((node) => node.dataset?.uri);
      if (!anchor || event.button > 1 || event.altKey || event.shiftKey) return;
      event.preventDefault();
      event.stopPropagation();
      const module = await loadFamilyLinks();
      if (!active || !module || !anchor.isConnected) return;
      handle ??= module.enhance(host.shadowRoot, { describe: false, observe: false, lang: familyLanguage() });
      anchor.dataset.hoardUri = anchor.dataset.uri;
      const item = host._data?.items?.find(({ uri }) => uri === anchor.dataset.uri);
      if (item?.locator) anchor.dataset.hoardLocator = item.locator;
      await handle.open(anchor, { tab: event.ctrlKey || event.metaKey || event.button === 1 });
    };
    host.addEventListener("hoard-related-state", state);
    host.addEventListener("click", open, true);
    host.addEventListener("auxclick", open, true);
    loadRelatedElement();
    return () => {
      active = false;
      clearTimeout(timer);
      handle?.disconnect();
      host.removeEventListener("hoard-related-state", state);
      host.removeEventListener("click", open, true);
      host.removeEventListener("auxclick", open, true);
    };
  }, [title, privateJob]);
  if (!title) return null;
  return createElement("section", { className: "family-related", ref: container, tabIndex: -1, "data-testid": "family-related",
    ...(privateJob && { "data-private": "" }) },
    createElement(RELATED_TAG, { ...relatedAttributes(job.id), ref: widget, key: title, "private-label": familyCopy(
      "Elemento privado: no se consulta la memoria.", "Private item: the memory is not asked.") }),
    slow && createElement("p", { role: "status" }, familyCopy("Sigue buscando…", "Still looking…")));
}

function LinkedText({ as, text }) {
  const ref = useRef(null);
  useEffect(() => {
    if (!text.includes("hoard://")) return;
    let active = true;
    let handle;
    loadFamilyLinks().then((module) => {
      if (active && module && ref.current) handle = module.enhance(ref.current, { lang: familyLanguage(), observe: false });
    });
    return () => { active = false; handle?.disconnect(); };
  }, [text]);
  return createElement(as, { ref, "data-family-links": "", "data-hoard-links": "on" }, text);
}

export function FamilyLinks({ as = "div", children, ...rest }) {
  const text = String(children ?? "");
  return createElement(as, { ...rest, "data-family-links": "" },
    createElement(LinkedText, { key: text, as: "span", text }));
}
