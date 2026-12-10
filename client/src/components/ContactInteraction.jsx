import { useState } from "react";
import { api } from "../api.js";
import { FamilyLinks, familyCopy } from "../family.js";

const channels = {
  email: ["Correo", "Email"],
  call: ["Llamada", "Call"],
  meet: ["Reunión", "Meeting"],
  message: ["Mensaje", "Message"],
  whatsapp: ["WhatsApp", "WhatsApp"],
  other: ["Otro", "Other"],
};

export default function ContactInteraction({ jobId, personId, previous, refresh }) {
  const [expanded, setExpanded] = useState(false);
  const [channel, setChannel] = useState("email");
  const [summary, setSummary] = useState("");
  const [outcome, setOutcome] = useState(null);
  const pending = outcome?.state === "saving";
  const reference = outcome?.reference || previous;

  async function save(event) {
    event.preventDefault();
    setOutcome({ state: "saving" });
    try {
      const endpoint = "/api/jobs/" + encodeURIComponent(jobId) + "/contacts/" + encodeURIComponent(personId) + "/interactions";
      const result = await api.workspace(endpoint, "POST", { channel, summary });
      setOutcome(result);
      if (result.state === "saved") {
        setSummary("");
        setExpanded(false);
        void refresh().catch(() => {});
      }
    } catch {
      setOutcome({ state: "unconfirmed" });
    }
  }

  return <div>
    <button type="button" className="text-action min-h-11" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
      {familyCopy("Registrar conversación", "Log conversation")}
    </button>
    {expanded && <form className="inline-panel" onSubmit={save}>
      <label className="field">
        <span>{familyCopy("Canal", "Channel")}</span>
        <select value={channel} disabled={pending} onChange={(event) => setChannel(event.target.value)}>
          {Object.entries(channels).map(([id, label]) => <option key={id} value={id}>{familyCopy(...label)}</option>)}
        </select>
      </label>
      <label className="field">
        <span>{familyCopy("Resumen de una línea", "One-line summary")}</span>
        <input value={summary} disabled={pending} onChange={(event) => setSummary(event.target.value)} />
      </label>
      <button type="submit" className="btn-primary min-h-11" disabled={pending || !summary.trim()}>
        {pending ? familyCopy("Registrando…", "Recording…") : familyCopy("Guardar en la agenda de contactos", "Save in the address book")}
      </button>
    </form>}
    {outcome?.state === "unconfirmed" && <p role="alert">
      {familyCopy("La agenda de contactos no confirmó el registro.", "The address book did not confirm the record.")}
    </p>}
    {outcome?.state === "saved" && <p role="status">{outcome.linked
      ? familyCopy("Conversación registrada.", "Conversation logged.")
      : familyCopy("Conversación registrada. El enlace solo está disponible en esta vista.", "Conversation logged. The address is available in this view.")}</p>}
    {reference && <p className="break-all">
      {familyCopy("Última conversación registrada", "Last conversation logged")}{" "}
      <FamilyLinks as="span">{reference.uri}</FamilyLinks>
    </p>}
  </div>;
}
