import { useState } from "react";
import { api } from "../api.js";
import { familyCopy } from "../family.js";
import { milestoneLabel } from "./AgendaMilestoneAction.jsx";

export default function PendingAgenda({ jobs, contextId, refresh, openDetail }) {
  const [delivery, setDelivery] = useState(null);
  const items = jobs.flatMap((job) => Object.entries(job.agendaSync || {})
    .filter(([, state]) => state !== "saved")
    .map(([key, state]) => ({ job, key, state })));
  const state = delivery?.contextId === contextId ? delivery : null;
  if (!items.length && !state) return null;

  async function retry() {
    setDelivery({ contextId, busy: true });
    try {
      const result = await api.workspace("/api/agenda/pending/retry", "POST", { contextId });
      await refresh().catch(() => {});
      setDelivery({ contextId, result });
    } catch {
      setDelivery({ contextId, failed: true });
    }
  }

  return <section className="inline-panel" aria-label={familyCopy("Envíos de agenda", "Agenda deliveries")}>
    <div className="section-heading">
      <h2>{familyCopy("Envíos de agenda", "Agenda deliveries")}</h2>
      <button type="button" className="btn-ghost min-h-11" disabled={state?.busy || !items.some(({ state }) => state === "pending")} onClick={retry}>
        {state?.busy ? familyCopy("Reintentando…", "Retrying…") : familyCopy("Reintentar pendientes", "Retry pending")}
      </button>
    </div>
    {!!items.length && <ul className="grid gap-2">
      {items.map(({ job, key, state }) => <li key={job.id + ":" + key}>
        <button type="button" className="text-action min-h-11 text-left" onClick={() => openDetail(job.id, key === "deadline" ? "offer" : "activity")}>
          {job.title} · {milestoneLabel(key)}
        </button>
        <span className="ml-2">{state === "sending" ? familyCopy("En curso", "Sending") : familyCopy("Pendiente", "Pending")}</span>
      </li>)}
    </ul>}
    {state?.result && <p role="status">{familyCopy(
      state.result.sent + " sincronizados · " + state.result.items.length + " pendientes",
      state.result.sent + " synced · " + state.result.items.length + " pending",
    )}</p>}
    {state?.failed && <p role="alert">{familyCopy("No se pudieron reintentar los envíos.", "Deliveries could not be retried.")}</p>}
  </section>;
}
