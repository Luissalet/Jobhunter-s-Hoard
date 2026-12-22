import { useState } from "react";
import { api } from "../api.js";
import { familyCopy } from "../family.js";
import ThingLink from "./ThingLink.jsx";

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

  const waiting = sync === "pending" && !sending;
  return <div className="hito">
    <span className="h-crece truncar tenue">{label}</span>
    {address && <ThingLink uri={address} title={familyCopy("En la agenda", "In the agenda")} />}
    {!(link && sync === "saved") && <button type="button" className="h-btn h-btn-s" disabled={sending} onClick={send}>{sending ? familyCopy("Enviando", "Sending") : waiting ? familyCopy("Reintentar", "Retry") : link ? familyCopy("Actualizar", "Refresh") : familyCopy("Enviar a la agenda", "Send to the agenda")}</button>}
    {status === "unavailable" && <span role="alert">{familyCopy("La agenda no admite todavía estas fechas.", "The agenda does not take these dates yet.")}</span>}
    {(status === "pending" || waiting) && <span role="status" className="tenue">{familyCopy("Se enviará cuando la agenda conteste.", "It will be sent when the agenda answers.")}</span>}
    {["error", "missing", "no_date"].includes(status) && <span role="alert">{familyCopy("No se ha podido enviar.", "It could not be sent.")}</span>}
  </div>;
}
