import { useState } from "react";
import { api } from "../api.js";
import { isPrivateJob } from "../family-address.js";
import { familyCopy } from "../family.js";

export default function PublishJobToMemory({ job }) {
  const [state, setState] = useState("");
  if (isPrivateJob(job)) return null;

  const publish = async () => {
    setState("saving");
    try {
      const result = await api.workspace("/api/jobs/" + encodeURIComponent(job.id) + "/publish", "POST", {});
      setState(result.state);
    } catch {
      setState("error");
    }
  };

  const saving = state === "saving";
  return <section aria-label={familyCopy("Memoria central", "Central memory")}>
    <p>{familyCopy("Comparte el puesto y la empresa en la memoria central.", "Share the job title and company in central memory.")}</p>
    <button className="btn-ghost min-h-11" type="button" disabled={saving} onClick={publish}>
      {saving ? familyCopy("Guardando…", "Saving…") : familyCopy("Guardar oferta en la memoria central", "Save job to central memory")}
    </button>
    {state === "published" && <p role="status">{familyCopy("Oferta guardada en la memoria central.", "Job saved to central memory.")}</p>}
    {state === "queued" && <p role="status">{familyCopy("Envío pendiente. Puedes reintentarlo desde aquí.", "Delivery pending. You can retry here.")}</p>}
    {["error", "missing", "private"].includes(state) && <p role="alert">{familyCopy("No se pudo guardar la oferta.", "The job could not be saved.")}</p>}
  </section>;
}
