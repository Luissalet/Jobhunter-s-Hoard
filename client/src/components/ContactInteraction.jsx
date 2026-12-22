import { useState } from "react";
import { api } from "../api.js";
import { familyCopy } from "../family.js";
import ThingLink from "./ThingLink.jsx";

const channels = {
  email: ["Correo", "Email"],
  call: ["Llamada", "Call"],
  meet: ["Reunión", "Meeting"],
  message: ["Mensaje", "Message"],
  whatsapp: ["WhatsApp", "WhatsApp"],
  other: ["Otro", "Other"],
};

export default function ContactInteraction({ jobId, personId, previous, refresh, open: expanded, onClose }) {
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
        onClose();
        void refresh().catch(() => {});
      }
    } catch {
      setOutcome({ state: "unconfirmed" });
    }
  }

  if (!expanded && !reference && !outcome) return null;
  return <div className="conversacion">
    {expanded && <form className="inline-panel" onSubmit={save}>
      <label className="field"><span>{familyCopy("Cómo", "How")}</span>
        <select value={channel} disabled={pending} onChange={(event) => setChannel(event.target.value)}>{Object.entries(channels).map(([id, label]) => <option key={id} value={id}>{familyCopy(...label)}</option>)}</select></label>
      <label className="field"><span>{familyCopy("De qué hablasteis", "What you talked about")}</span><input autoFocus value={summary} disabled={pending} onChange={(event) => setSummary(event.target.value)} /></label>
      <div className="fila"><button className="h-btn h-btn-s" disabled={pending || !summary.trim()}>{familyCopy("Guardar", "Save")}</button><button type="button" className="h-btn h-btn-0 h-btn-s" onClick={onClose}>{familyCopy("Cancelar", "Cancel")}</button></div>
    </form>}
    {outcome?.state === "unconfirmed" && <p role="alert">{familyCopy("People no ha confirmado que lo guardara.", "People has not confirmed that it was saved.")}</p>}
    {reference && <small className="tenue"><ThingLink uri={reference.uri} title={familyCopy("Última conversación", "Last conversation")} /></small>}
  </div>;
}
