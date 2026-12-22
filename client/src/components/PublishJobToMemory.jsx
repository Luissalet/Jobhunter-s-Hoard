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
  return <section aria-label={familyCopy("Memoria", "Memory")}>
    <div className="fila"><button className="h-btn h-btn-s" type="button" disabled={saving} title={familyCopy("Guarda el puesto y la empresa en la memoria de todas las apps", "Keeps the role and the company in the memory of every app")} onClick={publish}>{familyCopy("Guardar en la memoria", "Save to the memory")}</button>
      {state === "published" && <span role="status" className="tenue">{familyCopy("Guardado", "Saved")}</span>}
      {state === "queued" && <span role="status" className="tenue">{familyCopy("Se guardará cuando conteste.", "It will be saved when it answers.")}</span>}
      {["error", "missing", "private"].includes(state) && <span role="alert">{familyCopy("No se ha podido guardar.", "It could not be saved.")}</span>}</div>
  </section>;
}
