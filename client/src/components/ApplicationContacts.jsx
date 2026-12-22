import { useState } from "react";
import { api } from "../api.js";
import { familyCopy as t } from "../family.js";
import { MenuButton } from "./Menu.jsx";
import Icon from "./Icon.jsx";
import ThingLink from "./ThingLink.jsx";
import ContactInteraction from "./ContactInteraction.jsx";

export default function ApplicationContacts({ job, refresh, notify }) {
  const [adding, setAdding] = useState(false);
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState(null);
  const [saving, setSaving] = useState(false);
  const [talking, setTalking] = useState("");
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
    setSaving(true);
    try {
      await api.workspace("/api/jobs/" + encodeURIComponent(job.id) + "/contacts", "POST", { action, id, name });
      await refresh();
    } catch (error) {
      notify(error.message);
    } finally {
      setSaving(false);
    }
  }

  return <section aria-label={t("Contactos", "Contacts")}>
    <div className="fila"><h3 className="h-crece">{t("Contactos", "Contacts")}</h3>
      <button type="button" className="h-btn h-btn-0 h-btn-i" aria-expanded={adding} aria-label={t("Añadir contacto", "Add contact")} title={t("Añadir contacto", "Add contact")} onClick={() => setAdding(!adding)}><Icon name="plus" /></button></div>
    {adding && <div className="inline-panel">
      <form onSubmit={find} className="fila">
        <input type="search" autoFocus className="h-campo h-crece" aria-label={t("Nombre", "Name")} placeholder={t("Nombre de la persona", "Name of the person")} value={query} onChange={(event) => setQuery(event.target.value)} />
        <button className="h-btn h-btn-s" disabled={!query.trim() || search?.state === "loading"}>{t("Buscar", "Search")}</button>
      </form>
      {search?.state === "loading" && <p role="status" className="tenue">{t("Buscando", "Searching")}</p>}
      {search?.state === "unavailable" && <p role="alert">{t("People no contesta. Ábrela y busca otra vez.", "People does not answer. Open it and search again.")}</p>}
      {search?.state === "ready" && (search.items.length ? <ul className="cosas">
        {search.items.map((person) => <li key={person.id}>
          <span className="h-crece truncar">{person.name}{person.nickname && <small className="tenue">{person.nickname}</small>}</span>
          {linked.some(({ id }) => id === person.id) ? <span className="tenue">{t("Ya está", "Already here")}</span>
            : <button type="button" className="h-btn h-btn-s" disabled={saving} onClick={() => void change("link", person)}>{t("Añadir", "Add")}</button>}
        </li>)}
      </ul> : <p role="status" className="tenue">{t("Nadie con ese nombre", "Nobody by that name")}</p>)}
    </div>}
    {linked.length > 0 && <ul className="cosas">
      {linked.map((person) => <li key={person.id}>
        <span className="h-crece truncar"><ThingLink uri={person.uri} title={person.name} /></span>
        <MenuButton label={t("Más acciones de", "More actions for") + " " + person.name} items={[
          { label: t("Anotar una conversación", "Note a conversation"), onSelect: () => setTalking(person.id) },
          { label: t("Quitar", "Remove"), danger: true, disabled: saving, onSelect: () => void change("unlink", person) }]} />
        <ContactInteraction jobId={job.id} personId={person.id} previous={job.familyContactActivity?.[person.id]} refresh={refresh} open={talking === person.id} onClose={() => setTalking("")} />
      </li>)}
    </ul>}
  </section>;
}
