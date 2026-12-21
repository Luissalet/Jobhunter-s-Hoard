import { useEffect } from "react";
import { api, STATUSES } from "./api.js";
import { jobSearchTerms, matchesJobSearch } from "./job-search.js";

const mine = (kind) => (things) => things.length > 0 && things.every((t) => t.app === "jobhunter" && t.kind === kind);
const none = (things) => !things.length;

let offered = false, current = { jobs: [], openDetail: () => {} };
/** The applications whose role or company has what is being typed, whatever is selected. */
const jobRows = (text) => {
  const terms = jobSearchTerms(text);
  if (!terms.length) return [];
  return current.jobs.filter((j) => matchesJobSearch(terms, j.title, j.company)).slice(0, 8)
    .map((j) => ({ id: "job-" + j.id, group: { es: "Candidaturas", en: "Applications" }, title: j.title, detail: j.company, icon: "task", always: true, weight: 8, run: () => current.openDetail(j.id) }));
};

/** What Ctrl K can do here with what is selected, and the places it can go to. */
export function useGestures({ state, go, find, add, openDetail }) {
  useEffect(() => {
    if (!state) return;
    const patch = async (things, body) => { for (const t of things) await api.patchJob(t.id, body); };
    const places = [["today", "Hoy", "Today", () => go("agenda", "today")], ["pipeline", "Candidaturas", "Applications", () => go("pipeline")], ["interviews", "Entrevistas", "Interviews", () => go("agenda", "interviews")],
      ["responses", "Respuestas", "Responses", () => go("agenda", "responses")], ["deadlines", "Plazos", "Deadlines", () => go("agenda", "deadlines")], ["search", "Buscar ofertas", "Find offers", () => go("search")],
      ["context", "Perfil y preferencias", "Profile and preferences", () => go("context")], ["stats", "Resultados", "Results", () => go("stats")], ["settings", "Ajustes", "Settings", () => go("settings")]];
    window.hoardGestures = Object.assign(window.hoardGestures || {}, {
      ctrlK: true,
      open: (thing) => { if (thing.app !== "jobhunter" || !["job", "cv", "cover"].includes(thing.kind)) return false; openDetail(thing.id, thing.kind === "job" ? undefined : "draft"); return true; },
      actions: [
        { id: "interview", title: { es: "Preparar la entrevista", en: "Prepare the interview" }, icon: "chart", keywords: "preguntas practicar questions", when: (t) => t.length === 1 && mine("job")(t), run: ([t]) => openDetail(t.id, "interview") },
        { id: "draft", title: { es: "CV y carta", en: "CV and letter" }, icon: "document", keywords: "redactar write", when: (t) => t.length === 1 && mine("job")(t), run: ([t]) => openDetail(t.id, "draft") },
        ...STATUSES.map((s) => ({ id: "status-" + s.id, title: { es: "Estado: " + s.label, en: "Status: " + s.label }, icon: "ok", keywords: "cambiar mover change", when: mine("job"), run: (things) => patch(things, { status: s.id }) })),
        { id: "add", title: { es: "Añadir oferta", en: "Add an offer" }, icon: "plus", when: none, run: add },
        { id: "find", title: { es: "Buscar candidaturas", en: "Search applications" }, icon: "search", when: none, run: find },
        ...places.map(([id, es, en, run]) => ({ id: "go-" + id, title: { es, en }, icon: "open", when: none, run })),
      ],
    });
    current = { jobs: state.jobs, openDetail };
    const offer = () => { if (!offered && window.hoardGestures.provide) { offered = true; window.hoardGestures.provide("applications", jobRows); } };
    offer();
    document.addEventListener("hoard-gestures", offer);
    return () => document.removeEventListener("hoard-gestures", offer);
  });
}
