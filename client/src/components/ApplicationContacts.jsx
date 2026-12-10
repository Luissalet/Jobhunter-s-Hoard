import { useState } from "react";
import { api } from "../api.js";
import { FamilyLinks, familyCopy } from "../family.js";
import ContactInteraction from "./ContactInteraction.jsx";

export default function ApplicationContacts({ job, refresh }) {
  const [expanded, setExpanded] = useState(false);
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState(null);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState("");
  const linked = job.familyContacts || [];

  async function find(event) {
    event.preventDefault();
    setSearch({ state: "loading" });
    try {
      setSearch(await api.workspace("/api/family/people?" + new URLSearchParams({ query: query.trim() })));
    } catch {
      setSearch({ state: "unavailable" });
    }
  }

  async function change(action, { id, name }) {
    setFeedback("");
    setSaving(true);
    try {
      await api.workspace("/api/jobs/" + encodeURIComponent(job.id) + "/contacts", "POST", { action, id, name });
      await refresh();
      setFeedback(action);
    } catch {
      setFeedback("error");
    } finally {
      setSaving(false);
    }
  }

  return <section aria-label={familyCopy("Contactos de la candidatura", "Application contacts")}>
    <h3>{familyCopy("Contactos de la candidatura", "Application contacts")}</h3>
    <div className="form-actions">
      <button type="button" className="btn-ghost min-h-11" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
        {familyCopy("Buscar en la agenda de contactos", "Search the address book")}
      </button>
    </div>
    {expanded && <div className="inline-panel">
      <form onSubmit={find}>
        <label className="field">
          <span>{familyCopy("Nombre o alias", "Name or alias")}</span>
          <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} />
        </label>
        <button type="submit" className="btn-primary min-h-11" disabled={!query.trim() || search?.state === "loading"}>
          {familyCopy("Buscar contacto", "Find contact")}
        </button>
      </form>
      {search?.state === "loading" && <p role="status">{familyCopy("Buscando contactos…", "Searching contacts…")}</p>}
      {search?.state === "unavailable" && <p role="alert">
        {familyCopy("No se pudo consultar la agenda. Puedes volver a buscar.", "Could not reach the address book. You can search again.")}
      </p>}
      {search?.state === "ready" && (search.items.length ? <ul>
        {search.items.map((person) => <li key={person.id} className="min-w-0 py-2">
          <strong className="break-words">{person.name}</strong>
          {person.nickname && <span className="ml-2">{person.nickname}</span>}
          <div>{linked.some(({ id }) => id === person.id) ? <span>{familyCopy("Vinculado", "Linked")}</span>
            : <button type="button" className="text-action min-h-11" disabled={saving} onClick={() => void change("link", person)}>
              {familyCopy("Vincular contacto", "Link contact")}
            </button>}</div>
        </li>)}
      </ul> : <p role="status">{familyCopy("No hay contactos con ese nombre.", "No contacts matched that name.")}</p>)}
    </div>}
    {feedback === "link" && <p role="status">{familyCopy("Contacto vinculado.", "Contact linked.")}</p>}
    {feedback === "unlink" && <p role="status">{familyCopy("Contacto desvinculado.", "Contact unlinked.")}</p>}
    {feedback === "error" && <p role="alert">{familyCopy("No se pudo actualizar este contacto.", "Could not update this contact.")}</p>}
    {linked.length ? <ul className="divide-y">
      {linked.map((person) => <li key={person.id} className="min-w-0 py-2">
        <strong className="break-words">{person.name}</strong>
        <div className="break-all"><FamilyLinks as="span">{person.uri}</FamilyLinks></div>
        <ContactInteraction jobId={job.id} personId={person.id} previous={job.familyContactActivity?.[person.id]} refresh={refresh} />
        <button type="button" className="text-action min-h-11" disabled={saving} onClick={() => void change("unlink", person)}>
          {familyCopy("Desvincular contacto", "Unlink contact")}
        </button>
      </li>)}
    </ul> : <p className="supporting-copy">{familyCopy("Todavía no hay contactos vinculados.", "No linked contacts yet.")}</p>}
  </section>;
}
