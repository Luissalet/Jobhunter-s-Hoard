// What an agent proposes and nobody has decided yet, on the page it is about: an application or a search profile.
// The list of changes is the shared script's element, served by this app.
import { useEffect, useRef, useState } from "react";
import { statusLabel } from "../api.js";
import { familyCopy, familyLanguage } from "../family.js";
import { deadlineLabel } from "../job-insights.js";

const SCRIPT = "/api/family/proposals.js";
const MODES = { remote: ["Remoto", "Remote"], hybrid: ["Híbrido", "Hybrid"], onsite: ["Presencial", "On site"], unknown: ["Por confirmar", "Not stated"] };

function describe(value, change) {
  const field = (change?.path || "").split("/").pop();
  if (value === null || value === undefined || value === "") return null;
  if (field === "status") return statusLabel(value);
  if (field === "workMode" && MODES[value]) return familyCopy(...MODES[value]);
  if (typeof value === "boolean") return value ? familyCopy("Sí", "Yes") : "No";
  if (Array.isArray(value)) return value.map((v) => (typeof v === "object" ? v.question || v.text || v.title : v)).filter(Boolean).join(", ") || null;
  if (typeof value === "object") return [value.question || value.text || value.title, value.answer].filter(Boolean).join("\n") || null;
  if (/^\d{4}-\d{2}-\d{2}/.test(value)) return deadlineLabel(value.slice(0, 10), familyLanguage());
  return null;
}

export default function Proposals({ uri, refresh }) {
  const [waiting, setWaiting] = useState(false);
  const reload = useRef(refresh);
  reload.current = refresh;
  useEffect(() => {
    let live = true;
    setWaiting(false);
    const read = () => fetch("/api/family/proposals").then((r) => r.json()).then(({ proposals = [] }) => {
      if (!live || !proposals.some((p) => p.uri === uri && p.counts?.pending)) return;
      import(/* @vite-ignore */ SCRIPT.slice(0)).then(() => { if (window.hoardProposals) window.hoardProposals.describe = describe; }).catch(() => {});
      setWaiting(true); // once shown it stays, so that the last decision can still be undone
    }).catch(() => {});
    read();
    const timer = setInterval(() => { if (!document.hidden) read(); }, 20000);
    const applied = (event) => { if (event.detail?.uri === uri) void reload.current?.(); };
    document.addEventListener("hoard-proposal-applied", applied);
    return () => { live = false; clearInterval(timer); document.removeEventListener("hoard-proposal-applied", applied); };
  }, [uri]);
  if (!waiting) return null;
  return <section className="inline-panel" data-testid="proposals">
    <h3>{familyCopy("Propuestas", "Proposals")}</h3>
    <hoard-proposal uri={uri} lang={familyLanguage()} />
  </section>;
}
