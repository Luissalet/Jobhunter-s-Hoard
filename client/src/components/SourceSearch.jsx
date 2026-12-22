import { useEffect, useRef, useState } from "react";
import { api } from "../api.js";
import { familyCopy as t } from "../family.js";
import { shortDay } from "../job-insights.js";

export default function SourceSearch({ context }) {
  const [query, setQuery] = useState("");
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const request = useRef(0);
  useEffect(() => () => { request.current++; }, []);

  function changeQuery(value) {
    request.current++;
    setQuery(value);
    setResult(null);
    setError("");
    setBusy(false);
  }
  async function search(event) {
    event.preventDefault();
    const current = ++request.current, applied = query.trim();
    setResult(null);
    setError("");
    setBusy(true);
    try {
      const data = await api.workspace(`/api/contexts/${encodeURIComponent(context.id)}/search?query=${encodeURIComponent(applied)}`);
      if (current === request.current) setResult({ ...data, query: applied });
    } catch (e) {
      if (current === request.current) setError(e.message);
    } finally {
      if (current === request.current) setBusy(false);
    }
  }
  const found = result?.matches.length;
  return <section className="source-search" aria-label={t("Buscar en las fuentes", "Search the sources")}>
    <form onSubmit={search} className="fila">
      <input type="search" className="h-campo h-crece" aria-label={t("Buscar en las fuentes", "Search the sources")} placeholder={t("Buscar en las fuentes", "Search the sources")} value={query} minLength={2} maxLength={200} required onChange={e => changeQuery(e.target.value)} />
      <button className="h-btn" disabled={busy || query.trim().length < 2}>{busy ? t("Buscando", "Searching") : t("Buscar", "Search")}</button>
    </form>
    {error && <p role="alert">{error}</p>}
    {result && <div aria-live="polite">
      <p className="tenue">{found ? t(`${found} de ${result.scanned} archivos`, `${found} of ${result.scanned} files`) : t(`Nada sobre «${result.query}» en ${result.scanned} archivos`, `Nothing about “${result.query}” in ${result.scanned} files`)}{result.truncated && t(". Hay más de los que se han podido mirar", ". There are more than could be looked at")}</p>
      <ul className="llana source-search-results">{result.matches.map((match, index) => <li key={`${match.sourceId}:${match.relativePath}:${index}`}>
        <b>{match.relativePath || match.label}</b> <span className="tenue">{match.relativePath && match.label}{match.modifiedAt && <time dateTime={match.modifiedAt}>{match.relativePath && ", "}{shortDay(match.modifiedAt)}</time>}</span>
        <p className="preserve-lines" data-look="content">{match.excerpt}</p></li>)}</ul>
      {!!result.errors.length && <details open><summary className="aviso">{result.errors.length === 1 ? t("1 no se ha podido leer", "1 could not be read") : t(`${result.errors.length} no se han podido leer`, `${result.errors.length} could not be read`)}</summary>
        <ul className="llana">{result.errors.map((item, index) => <li key={index}>{[context.sources?.find(source => source.id === item.sourceId)?.label || item.sourceId, item.file].filter(Boolean).join(", ")}: {item.error}</li>)}</ul></details>}
    </div>}
  </section>;
}
