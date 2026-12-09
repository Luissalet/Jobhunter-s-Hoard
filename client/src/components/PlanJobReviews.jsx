import { useState } from "react";
import { api } from "../api.js";
import { localDateValue } from "../job-insights.js";

export default function PlanJobReviews({ jobs, refresh, openAgenda }) {
  const [date, setDate] = useState(() => localDateValue(new Date()));
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [refreshError, setRefreshError] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setResult(null);
    setError("");
    setRefreshError(false);
    try {
      setResult(await api.workspace("/api/jobs/reviews", "POST", { jobIds: jobs.map(job => job.id), date }));
      try {
        await refresh();
      } catch {
        setRefreshError(true);
      }
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  };

  return <section className="inline-panel" aria-labelledby="job-review-heading">
    <h2 id="job-review-heading">Programar revisiones</h2>
    <p>{jobs.length === 1 ? "Se actualizará la próxima revisión de la candidatura seleccionada." :
      `${jobs.length} candidaturas seleccionadas. La fecha sustituirá las revisiones programadas.`}</p>
    <form onSubmit={submit}>
      <label className="field">
        <span>Fecha de revisión</span>
        <input type="date" value={date} onChange={(event) => { setDate(event.target.value); setResult(null); }}
          required disabled={busy} />
      </label>
      <div className="form-actions">
        <button type="submit" className="btn-primary min-h-11" disabled={busy || !date}>
          {busy ? "Programando…" : "Guardar fecha"}
        </button>
        {result && <button type="button" className="btn-ghost min-h-11" onClick={openAgenda}>Ir a Seguimiento</button>}
      </div>
    </form>
    {error && <p role="alert">No se pudieron programar las revisiones. {error}</p>}
    {result && <p role="status">{result.updated.length} actualizadas y {result.unchanged.length} ya programadas para esa fecha.
      {result.missing.length > 0 && ` No se encontraron ${result.missing.length} candidaturas.`}
      {refreshError && " Las fechas se guardaron. Recarga la página para verlas."}</p>}
  </section>;
}
