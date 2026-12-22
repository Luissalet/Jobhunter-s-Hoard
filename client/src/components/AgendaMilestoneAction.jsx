import { useState } from "react";
import { api } from "../api.js";
import { FamilyLinks, familyCopy } from "../family.js";

const labels = {
  review: ["Revisión", "Review"],
  interview: ["Entrevista", "Interview"],
  deadline: ["Plazo de presentación", "Application deadline"],
};
const fields = { review: "nextActionAt", interview: "interviewAt", deadline: "deadlineAt" };
export const milestoneLabel = (kind) => familyCopy(...labels[kind]);

export default function AgendaMilestoneAction({ job, kind, refresh }) {
  const [status, setStatus] = useState("");
  const link = job.familyAgendaLinks?.[kind];
  const sync = job.agendaSync?.[kind];
  const sending = status === "sending" || sync === "sending";
  const date = job[fields[kind]];
  if (!date && !link && !sync) return null;

  const label = milestoneLabel(kind);
  const send = async () => {
    setStatus("sending");
    try {
      const result = await api.workspace("/api/jobs/" + encodeURIComponent(job.id) + "/agenda", "POST", { key: kind });
      await refresh().catch(() => {});
      setStatus(result.state);
    } catch {
      setStatus("error");
    }
  };
  const reference = link?.reference;
  const address = reference?.locator ? reference.uri + "#" + encodeURIComponent(reference.locator) : reference?.uri;

  return <div className="grid gap-1">
    <strong>{label}</strong>
    <div className="form-actions">
      <button type="button" className="btn-ghost min-h-11" disabled={sending} onClick={send}>
        {sending ? familyCopy("Enviando…", "Sending…") : link
          ? familyCopy("Actualizar en la agenda", "Update in agenda")
          : familyCopy("Enviar a la agenda", "Send to agenda")}
      </button>
      {address && <FamilyLinks as="span">{address}</FamilyLinks>}
    </div>
    {sync === "pending" && !sending && <span role="status">
      {familyCopy("Cambios pendientes de enviar. Puedes reintentarlo.", "Changes pending. You can retry.")}
    </span>}
    {sync === "saved" && status !== "saved" && <span role="status">{familyCopy("Sincronizado.", "Synced.")}</span>}
    {status === "saved" && sync !== "pending" && !sending && <span role="status">{familyCopy("Agenda actualizada.", "Agenda updated.")}</span>}
    {status === "pending" && <span role="status">{familyCopy("Envío pendiente. Puedes consultar de nuevo.", "Delivery pending. You can check again.")}</span>}
    {status === "unavailable" && <span role="alert">{familyCopy("La agenda de destino aún no admite este envío.", "The destination agenda does not support this delivery yet.")}</span>}
    {["error", "missing", "no_date"].includes(status) && <span role="alert">{familyCopy("No se pudo actualizar la agenda. Puedes reintentarlo.", "The agenda could not be updated. You can retry.")}</span>}
  </div>;
}
