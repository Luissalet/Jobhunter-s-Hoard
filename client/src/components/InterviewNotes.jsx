import { useState } from "react";
import { api } from "../api.js";
import { familyCopy, useFamilyArrival } from "../family.js";

const fields = {
  preparation: ["Qué quieres preparar o preguntar", "What you want to prepare or ask"],
  debrief: ["Qué pasó y próximos pasos", "What happened and next steps"],
};

export default function InterviewNotes({ job, refresh, arrival }) {
  const title = familyCopy("Notas de entrevista", "Interview notes");
  const arrived = useFamilyArrival(arrival?.interviewNotes ? arrival : null, title);
  const [edits, setEdits] = useState({});
  const [state, setState] = useState("");
  const draft = { ...job.interviewNotes, ...edits };
  const dirty = Object.keys(edits).length > 0;
  const saving = state === "saving";

  async function save(event) {
    event.preventDefault();
    setState("saving");
    try {
      await api.workspace("/api/jobs/" + encodeURIComponent(job.id) + "/interview/notes", "POST", edits);
      await refresh();
      setEdits({});
      setState("saved");
    } catch {
      setState("error");
    }
  }

  return <section ref={arrived.ref} {...arrived.props} aria-label={title}>
    <h3>{title}</h3>
    <span className="sr-only" role="status">{arrived.message}</span>
    <form className="inline-panel" onSubmit={save}>
      {Object.entries(fields).map(([field, label]) => <label className="field" key={field}>
        <span>{familyCopy(...label)}</span>
        <textarea rows={3} value={draft[field] ?? ""} disabled={saving} onChange={(event) => {
          setEdits((previous) => ({ ...previous, [field]: event.target.value }));
          setState("");
        }} />
      </label>)}
      <button type="submit" className="btn-ghost min-h-11" disabled={!dirty || saving}>
        {saving ? familyCopy("Guardando…", "Saving…") : familyCopy("Guardar notas de entrevista", "Save interview notes")}
      </button>
      {state === "saved" && <p role="status">{familyCopy("Notas de entrevista guardadas.", "Interview notes saved.")}</p>}
      {state === "error" && <p role="alert">{familyCopy("No se pudieron guardar las notas.", "Could not save interview notes.")}</p>}
    </form>
  </section>;
}
