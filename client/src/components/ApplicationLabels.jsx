import { useState } from "react";
import { api } from "../api.js";
import { familyCopy } from "../family.js";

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

  return <section aria-label={familyCopy("Etiquetas de la candidatura", "Application labels")}>
    <h3>{familyCopy("Etiquetas", "Labels")}</h3>
    <form className="list-controls" onSubmit={(event) => {
      event.preventDefault();
      void change("add", label);
    }}>
      <label className="list-control">
        <span>{familyCopy("Nueva etiqueta", "New label")}</span>
        <input value={label} onChange={(event) => setLabel(event.target.value)} />
      </label>
      <button type="submit" className="btn-ghost min-h-11" disabled={busy || !label.trim()}>
        {familyCopy("Añadir etiqueta", "Add label")}
      </button>
    </form>
    {!!job.labels?.length && <ul className="application-labels" aria-label={familyCopy("Etiquetas añadidas", "Assigned labels")}>
      {job.labels.map((value) => <li key={value} className="application-label">
        <span>{value}</span>
        <button type="button" className="text-action min-h-11" disabled={busy}
          aria-label={familyCopy("Quitar etiqueta", "Remove label") + " " + value}
          onClick={() => void change("remove", value)}>×</button>
      </li>)}
    </ul>}
  </section>;
}
