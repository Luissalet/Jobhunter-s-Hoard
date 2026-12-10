import { useState } from "react";
import { api } from "../api.js";
import { familyCopy } from "../family.js";

const matches = (first, second) =>
  [...new Set([...Object.keys(first), ...Object.keys(second)])].every((key) => first[key] === second[key]);

export default function SavedApplicationViews({ contextId, filters, views, apply, refresh }) {
  const [name, setName] = useState(null);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [selectedName, setSelectedName] = useState("");
  const matching = views.filter((view) => matches(filters, view.filters));
  const active = matching.find((view) => view.name === selectedName) || matching[0];
  const options = views.map((view) => <option key={view.name} value={view.name}>{view.name}</option>);

  async function change(action, label) {
    setBusy(true);
    setStatus("");
    try {
      await api.workspace("/api/application-views", "POST", { contextId, action, name: label, filters });
      await refresh();
      setName(null);
      setSelectedName(action === "save" ? label : "");
      setStatus(action);
    } catch {
      setStatus("error");
    } finally {
      setBusy(false);
    }
  }

  return <section aria-label={familyCopy("Vistas guardadas", "Saved views")} className="list-controls">
    {options.length > 0 && <label className="list-control">
      <span>{familyCopy("Vistas guardadas", "Saved views")}</span>
      <select value={active?.name || ""} onChange={(event) => {
        const view = views.find((entry) => entry.name === event.target.value);
        if (view) {
          setSelectedName(view.name);
          apply(view.filters);
        }
        setStatus("");
      }}>
        <option value="">{familyCopy("Elegir vista", "Choose a view")}</option>
        {options}
      </select>
    </label>}
    {name === null ? <>
      <button type="button" className="btn-ghost min-h-11" disabled={busy}
        onClick={() => { setName(active?.name || filters.query.trim()); setStatus(""); }}>
        {familyCopy("Guardar vista", "Save view")}
      </button>
      {active && <button type="button" className="text-action min-h-11" disabled={busy} onClick={() => void change("remove", active.name)}>
        {familyCopy("Quitar esta vista", "Remove this view")}
      </button>}
    </> : <form className="flex items-end gap-2 flex-wrap" onSubmit={(event) => {
      event.preventDefault();
      void change("save", name.trim() || familyCopy("Mi vista", "My view"));
    }}>
      <label className="list-control">
        <span>{familyCopy("Nombre de la vista", "View name")}</span>
        <input value={name} onChange={(event) => setName(event.target.value)} />
      </label>
      <button type="submit" className="btn-primary min-h-11" disabled={busy}>{familyCopy("Guardar", "Save")}</button>
      <button type="button" className="text-action min-h-11" onClick={() => setName(null)}>{familyCopy("Cancelar", "Cancel")}</button>
    </form>}
    {status === "save" && <span role="status">{familyCopy("Vista guardada.", "View saved.")}</span>}
    {status === "remove" && <span role="status">{familyCopy("Vista eliminada.", "View removed.")}</span>}
    {status === "error" && <span role="alert">{familyCopy("No se pudo guardar el cambio. Puedes reintentarlo.", "The change could not be saved. You can try again.")}</span>}
  </section>;
}
