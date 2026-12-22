import { useState } from "react";
import { api } from "../api.js";
import { familyCopy } from "../family.js";

export default function ShareAgendaDates({ jobs, kind, refresh }) {
  const [delivery, setDelivery] = useState(null);
  async function share() {
    setDelivery({ loading: true });
    try {
      const result = await api.workspace("/api/agenda/share", "POST", {
        jobIds: jobs.map(({ id }) => id), key: kind,
      });
      await refresh().catch(() => {});
      setDelivery({ result });
    } catch {
      setDelivery({ error: true });
    }
  }

  return <div className="agenda-share grid gap-1">
    <button type="button" className="btn-ghost min-h-11" disabled={!jobs.length || delivery?.loading} onClick={share}>
      {delivery?.loading ? familyCopy("Compartiendo…", "Sharing…") : familyCopy("Compartir fechas en la agenda familiar", "Share dates in the family agenda")}
    </button>
    {delivery?.result && <p role="status">{familyCopy(
      delivery.result.sent + " sincronizadas · " + delivery.result.pending + " pendientes · " + delivery.result.omitted + " omitidas",
      delivery.result.sent + " synced · " + delivery.result.pending + " pending · " + delivery.result.omitted + " skipped",
    )}</p>}
    {delivery?.error && <p role="alert">{familyCopy("No se pudieron compartir las fechas.", "The dates could not be shared.")}</p>}
  </div>;
}
