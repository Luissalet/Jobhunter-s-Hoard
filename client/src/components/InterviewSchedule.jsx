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

  return <form className="fila" onSubmit={submit}>
    <input className="h-campo" type="datetime-local" value={date} onChange={(event) => setDraft(event.target.value)} disabled={busy}
      aria-label={familyCopy("Entrevista en ", "Interview at ") + (job.company || job.title)} required />
    {date !== saved && <button type="submit" className="h-btn h-btn-s" disabled={busy || !date}>{familyCopy("Guardar", "Save")}</button>}
  </form>;
}
