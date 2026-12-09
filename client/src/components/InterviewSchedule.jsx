import { useState } from "react";
import { localDateTimeValue } from "../job-insights.js";
import { familyCopy } from "../family.js";

export default function InterviewSchedule({ job, busy, onSave }) {
  const [draft, setDraft] = useState(null);
  const saved = localDateTimeValue(job.interviewAt);
  const date = draft ?? saved;
  const submit = async (event) => {
    event.preventDefault();
    if (date && date !== saved && await onSave(date)) setDraft(null);
  };

  return <form className="agenda-date" onSubmit={submit}>
    <label>
      <span>{familyCopy("Fecha y hora de entrevista", "Interview date and time")}</span>
      <input type="datetime-local" value={date} onChange={(event) => setDraft(event.target.value)} disabled={busy}
        aria-label={familyCopy("Entrevista en ", "Interview at ") + (job.company || job.title)} required />
    </label>
    {date !== saved && <div className="form-actions">
      <button type="submit" className="btn-primary min-h-11" disabled={busy || !date}>
        {busy ? familyCopy("Guardando…", "Saving…") : familyCopy("Guardar fecha", "Save date")}
      </button>
      <button type="button" className="btn-ghost min-h-11" disabled={busy} onClick={() => setDraft(null)}>
        {familyCopy("Cancelar edición", "Cancel editing")}
      </button>
    </div>}
  </form>;
}
