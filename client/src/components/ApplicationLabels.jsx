import { useState } from "react";
import { api } from "../api.js";
import { familyCopy } from "../family.js";
import Icon from "./Icon.jsx";

export default function ApplicationLabels({ job, replaceJob, notify }) {
  const [label, setLabel] = useState("");
  const [busy, setBusy] = useState(false);

  async function change(action, text) {
    setBusy(true);
    try {
      replaceJob(await api.workspace("/api/jobs/" + encodeURIComponent(job.id) + "/labels", "POST", { action, label: text }));
      if (action === "add") setLabel("");
    } catch {
      notify(familyCopy("No se pudo actualizar la etiqueta.", "Could not update the label."));
    } finally {
      setBusy(false);
    }
  }

  return <section aria-label={familyCopy("Etiquetas", "Labels")}>
    <h3>{familyCopy("Etiquetas", "Labels")}</h3>
    {!!job.labels?.length && <ul className="application-labels">
      {job.labels.map((value) => <li key={value} className="application-label"><span>{value}</span>
        <button type="button" className="icon-button" disabled={busy} aria-label={familyCopy("Quitar etiqueta", "Remove label") + " " + value} title={familyCopy("Quitar", "Remove")} onClick={() => void change("remove", value)}><Icon name="close" size={12} /></button></li>)}
    </ul>}
    <form onSubmit={(event) => { event.preventDefault(); if (label.trim()) void change("add", label); }}>
      <input className="h-campo" aria-label={familyCopy("Nueva etiqueta", "New label")} placeholder={familyCopy("Nueva etiqueta", "New label")} disabled={busy} value={label} onChange={(event) => setLabel(event.target.value)} /></form>
  </section>;
}
