import { useState } from "react";
import { api } from "../api.js";
import { familyCopy as t } from "../family.js";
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

  const done = result && [t(`${result.updated.length} con fecha nueva`, `${result.updated.length} with a new date`), result.unchanged.length && t(`${result.unchanged.length} ya la tenían`, `${result.unchanged.length} already had it`), result.missing.length && t(`${result.missing.length} ya no existen`, `${result.missing.length} no longer exist`)].filter(Boolean).join(", ");
  return <section className="inline-panel" aria-label={t("Volver a mirarlas", "Look at them again")}>
    <form onSubmit={submit} className="fila">
      <label className="fila">{jobs.length === 1 ? t("Volver a mirarla el", "Look at it again on") : t(`Volver a mirar las ${jobs.length} el`, `Look at the ${jobs.length} again on`)}
        <input type="date" className="h-campo" value={date} onChange={(event) => { setDate(event.target.value); setResult(null); }} required disabled={busy} /></label>
      <button className="h-btn h-btn-1" disabled={busy || !date}>{t("Guardar", "Save")}</button>
      {result && <button type="button" className="h-btn h-btn-0" onClick={openAgenda}>{t("Ver el seguimiento", "See the follow-up")}</button>}
      {error && <span role="alert">{error}</span>}
      {result && <span role="status" className="tenue">{done}{refreshError && t(". Recarga la página para verlo", ". Refresh the page to see it")}</span>}
    </form>
  </section>;
}
