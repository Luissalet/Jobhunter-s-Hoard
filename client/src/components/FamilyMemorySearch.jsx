import { useEffect, useRef, useState } from "react";
import { api } from "../api.js";
import { loadFamilyLinks } from "../family.js";

const messages = {
  es: {
    title: "Buscar en la memoria central", field: "Empresa o tema", search: "Buscar",
    loading: "Buscando en la memoria central…", retry: "Reintentar",
    empty: "No hay resultados para esta búsqueda.", unnamed: "Elemento sin título",
    unavailable: "La memoria central no está disponible.", error: "La memoria central no ha podido contestar.",
    cached: "Se muestran los últimos resultados disponibles.", linkError: "No se pudieron cargar los enlaces.",
  },
  en: {
    title: "Search central memory", field: "Company or topic", search: "Search",
    loading: "Searching central memory…", retry: "Retry",
    empty: "No results for this search.", unnamed: "Untitled item",
    unavailable: "Central memory is unavailable.", error: "Central memory could not answer.",
    cached: "Showing the last available results.", linkError: "Links could not be loaded.",
  },
};

export { messages as memoryMessages };

export default function FamilyMemorySearch({ language }) {
  const text = messages[language];
  const [query, setQuery] = useState("");
  const [state, setState] = useState(null);
  const [linksReady, setLinksReady] = useState(null);
  const results = useRef(null);
  const request = useRef(0);

  const search = async (term) => {
    const id = ++request.current;
    setState({ status: "loading", term });
    try {
      const reply = await api.workspace("/api/family/memory/search", "POST", { query: term });
      if (request.current === id) setState({ status: reply.state, term, reply });
    } catch {
      if (request.current === id) setState({ status: "error", term });
    }
  };

  useEffect(() => () => { request.current++; }, []);
  const items = state?.reply?.items;
  useEffect(() => {
    if (!items?.length || !results.current) return;
    let active = true;
    let handle;
    setLinksReady(null);
    loadFamilyLinks().then((module) => {
      if (!active) return;
      if (module) handle = module.enhance(results.current, { lang: language, describe: false, observe: false });
      setLinksReady(Boolean(handle));
    });
    return () => { active = false; handle?.disconnect(); };
  }, [items, language]);

  const failure = state?.status === "unavailable" || state?.status === "error";
  return <section className="inline-panel" aria-labelledby="family-memory-heading">
    <h2 id="family-memory-heading">{text.title}</h2>
    <form onSubmit={(event) => { event.preventDefault(); void search(query.trim()); }}>
      <label className="field">
        <span>{text.field}</span>
        <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} required />
      </label>
      <button type="submit" className="btn-primary min-h-11" disabled={!query.trim()}>{text.search}</button>
    </form>
    {state?.status === "loading" && <p role="status">{text.loading}</p>}
    {failure && <div>
      <p role="alert">{text[state.status]}</p>
      <button type="button" className="btn-ghost min-h-11" onClick={() => void search(state.term)}>{text.retry}</button>
    </div>}
    {state?.status === "ready" && <>
      {state.reply.cached && <p role="status">{text.cached}</p>}
      {items.length === 0 && <p role="status">{text.empty}</p>}
      {linksReady === false && <p role="alert">{text.linkError}</p>}
      {items.length > 0 && <ul className="grid gap-2 mt-4" ref={results}>{items.map(({ uri, locator, title, app }) => {
        const address = locator ? uri + "#" + encodeURIComponent(locator) : uri;
        return <li key={address} className="break-words">
          <a className="inline-flex min-h-11 items-center" href={address} onClick={linksReady ? undefined : (event) => event.preventDefault()}>{title || text.unnamed}</a>
          <span className="text-sm ml-2">{app}</span>
        </li>;
      })}</ul>}
    </>}
  </section>;
}
