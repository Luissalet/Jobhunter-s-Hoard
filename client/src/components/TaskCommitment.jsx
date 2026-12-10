import { useState } from "react";
import { api } from "../api.js";
import { familyCopy, FamilyLinks } from "../family.js";

export default function TaskCommitment({ jobId, task, contacts, refresh }) {
  const [chosen, setChosen] = useState("");
  const [direction, setDirection] = useState("i_owe");
  const [result, setResult] = useState(null);
  const personId = contacts.some(({ id }) => id === chosen) ? chosen : contacts[0]?.id;
  const references = task.commitments || [];
  const visible = result?.reference && !references.some(({ uri }) => uri === result.reference.uri)
    ? [...references, result.reference] : references;
  if (!contacts.length && !visible.length) return null;

  async function share(event) {
    event.preventDefault();
    setResult({ state: "sending" });
    try {
      const path = "/api/jobs/" + encodeURIComponent(jobId) + "/tasks/" + encodeURIComponent(task.id) + "/commitment";
      const outcome = await api.workspace(path, "POST", { personId, direction });
      setResult(outcome);
      if (outcome.state === "shared") void refresh().catch(() => {});
    } catch {
      setResult({ state: "unconfirmed" });
    }
  }

  return <>
    {!!contacts.length && <details>
      <summary className="job-task-share">{familyCopy("Compartir como compromiso", "Share as a commitment")}</summary>
      <form className="inline-panel" onSubmit={share}>
        <label className="field">
          <span>{familyCopy("Contacto", "Contact")}</span>
          <select value={personId} onChange={(event) => setChosen(event.target.value)}>
            {contacts.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
          </select>
        </label>
        <label className="field">
          <span>{familyCopy("Quién se compromete", "Who made the commitment")}</span>
          <select value={direction} onChange={(event) => setDirection(event.target.value)}>
            <option value="i_owe">{familyCopy("Yo", "Me")}</option>
            <option value="owed_to_me">{familyCopy("El contacto", "The contact")}</option>
          </select>
        </label>
        <button type="submit" className="btn-primary min-h-11" disabled={result?.state === "sending"}>
          {result?.state === "sending" ? familyCopy("Compartiendo…", "Sharing…") : familyCopy("Guardar compromiso", "Save commitment")}
        </button>
      </form>
    </details>}
    {result?.state === "shared" && <p role="status">{familyCopy("Compromiso guardado.", "Commitment saved.")}</p>}
    {result && ["missing", "unconfirmed"].includes(result.state) && <p role="alert">
      {familyCopy("No se pudo confirmar el compromiso.", "The commitment could not be confirmed.")}
    </p>}
    {!!visible.length && <ul>
      {visible.map(({ personId: id, uri }) => <li key={uri} className="break-all">
        {contacts.find((contact) => contact.id === id)?.name || familyCopy("Compromiso", "Commitment")}{" "}
        <FamilyLinks as="span">{uri}</FamilyLinks>
      </li>)}
    </ul>}
  </>;
}
