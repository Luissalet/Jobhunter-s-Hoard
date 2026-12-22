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

  const { sent, pending, omitted } = delivery?.result || {};
  return <>
    <button type="button" className="h-btn" disabled={!jobs.length || delivery?.loading} onClick={share}>{delivery?.loading ? familyCopy("Enviando", "Sending") : familyCopy("Enviar a la agenda", "Send to the agenda")}</button>
    {delivery?.result && <span role="status" className="tenue">{familyCopy(`${sent} enviadas${pending ? `, ${pending} en cola` : ""}${omitted ? `, ${omitted} sin fecha` : ""}`, `${sent} sent${pending ? `, ${pending} queued` : ""}${omitted ? `, ${omitted} with no date` : ""}`)}</span>}
    {delivery?.error && <span role="alert">{familyCopy("No se han podido enviar.", "They could not be sent.")}</span>}
  </>;
}
