import { useEffect, useId, useRef, useState } from "react";
import { api } from "../api.js";
import { loadFamilyLinks } from "../family.js";

const messages = {
  es: {
    title: "Buscar en la memoria central", field: "Empresa o tema", search: "Buscar",
    loading: "Buscando en la memoria central…", retry: "Reintentar",
    empty: "No hay resultados para esta búsqueda.", unnamed: "Elemento sin título",
    unavailable: "La memoria central no está disponible.", error: "La memoria central no ha podido contestar.",
    preview: "Ver extracto", openHub: "Continuar en el Hub",
    cached: "Se muestran los últimos resultados disponibles.", linkError: "No se pudieron cargar los enlaces.",
  },
  en: {
    title: "Search central memory", field: "Company or topic", search: "Search",
    loading: "Searching central memory…", retry: "Retry",
    empty: "No results for this search.", unnamed: "Untitled item",
    unavailable: "Central memory is unavailable.", error: "Central memory could not answer.",
    preview: "Preview excerpt", openHub: "Continue in the Hub",
    cached: "Showing the last available results.", linkError: "Links could not be loaded.",
  },
};

export { messages as memoryMessages };

export default function FamilyMemorySearch({ language, application, onLinked, focusRequest = 0 }) {
  const text = messages[language];
  const heading = useId();
  const [query, setQuery] = useState("");
  const [state, setState] = useState(null);
  const [linksReady, setLinksReady] = useState(null);
  const [delivery, setDelivery] = useState(null);
  const input = useRef(null);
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
  useEffect(() => { if (focusRequest) input.current?.focus(); }, [focusRequest]);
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

  const attach = async (item, address) => {
    setDelivery({ address, status: "loading" });
    try {
      const { uri, locator, revision, title } = item;
      await api.workspace("/api/jobs/" + encodeURIComponent(application.id) + "/references", "POST", {
        document: { uri, ...(locator && { locator }), ...(revision && { revision }) },
        purpose: title || undefined,
      });
      setDelivery({ address, status: "linked" });
      void onLinked().catch(() => {});
    } catch {
      setDelivery({ address, status: "error" });
    }
  };

  const failure = state?.status === "unavailable" || state?.status === "error";
  return <section className="inline-panel" aria-labelledby={heading}>
    <h2 id={heading}>{text.title}</h2>
    <form onSubmit={(event) => { event.preventDefault(); void search(query.trim()); }}>
      <label className="field">
        <span>{text.field}</span>
        <input ref={input} type="search" value={query} onChange={(event) => setQuery(event.target.value)} required />
      </label>
      <button type="submit" className="btn-primary min-h-11" disabled={!query.trim()}>{text.search}</button>
    </form>
    {state?.reply?.hubSearch && <a className="text-action inline-flex min-h-11 items-center"
      href={state.reply.hubSearch} target="_blank" rel="noopener">{text.openHub}</a>}
    {state?.status === "loading" && <p role="status">{text.loading}</p>}
    {failure && <div>
      <p role="alert">{text[state.status]}</p>
      <button type="button" className="btn-ghost min-h-11" onClick={() => void search(state.term)}>{text.retry}</button>
    </div>}
    {state?.status === "ready" && <>
      {state.reply.cached && <p role="status">{text.cached}</p>}
      {items.length === 0 && <p role="status">{text.empty}</p>}
      {linksReady === false && <p role="alert">{text.linkError}</p>}
      {items.length > 0 && <ul className="grid gap-2 mt-4" ref={results}>{items.map((item) => {
        const { uri, locator, title, app, snippet } = item;
        const address = locator ? uri + "#" + encodeURIComponent(locator) : uri;
        return <li key={address} className="break-words">
          <a className="inline-flex min-h-11 items-center" href={address} onClick={linksReady ? undefined : (event) => event.preventDefault()}>{title || text.unnamed}</a>
          <span className="text-sm ml-2">{app}</span>
          {snippet && <details>
            <summary className="text-action py-3">{text.preview}</summary>
            <p className="preserve-lines">{snippet}</p>
          </details>}
          {application && <div>
            {application.familyRecords?.some(({ document }) => document.uri === uri
              && (document.locator || null) === locator) || (delivery?.address === address && delivery.status === "linked") ? (
              <span role="status">{language === "en" ? "Linked" : "Vinculado"}</span>
            ) : <button type="button" className="btn-ghost min-h-11" disabled={delivery?.status === "loading"}
              onClick={() => void attach(item, address)}>
              {delivery?.address === address && delivery.status === "loading"
                ? language === "en" ? "Linking…" : "Vinculando…"
                : language === "en" ? "Link to application" : "Vincular a la candidatura"}
            </button>}
            {delivery?.address === address && delivery.status === "error" && (
              <p role="alert">{language === "en" ? "Could not link the item. Try again." : "No se pudo vincular. Vuelve a intentarlo."}</p>
            )}
          </div>}
        </li>;
      })}</ul>}
    </>}
  </section>;
}
