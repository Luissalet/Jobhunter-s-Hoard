import { useState } from 'react';
import { api, daysAgo } from '../api.js';
import { searchResultsByFreshness } from '../job-insights.js';
import { familyCopy } from '../family.js';
import { MenuButton } from './Menu.jsx';
import { useCopilotContext } from '../copilot-hooks.js';

export default function SearchTab({ settings, sources, addJobs, notify, saveSearches, add }) {
  const [query, setQuery] = useState('');
  const [location, setLocation] = useState('');
  const [chosen, setChosen] = useState(() => new Set(sources.filter((s) => !s.needsKey || settings.adzunaAppId).map((s) => s.id)));
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState([]);
  const [ageDays, setAgeDays] = useState(0);
  const [sortBy, setSortBy] = useState('recent');
  const [errors, setErrors] = useState([]);
  const [selected, setSelected] = useState(new Set());
  const [importing, setImporting] = useState(false);

  const savedSearches = settings.savedSearches || [];
  const visibleResults = searchResultsByFreshness(results, ageDays, sortBy);
  useCopilotContext(() => ({
    view: { page: "search", filters: { ...(query ? { query } : {}), ...(location ? { location } : {}), sources: [...chosen], ...(ageDays ? { max_age_days: ageDays } : {}), results: results.length, ticked: selected.size } },
    editors: query.trim() ? [{ kind: "job-search", object_id: null, dirty: true, fields: { query, location } }] : [],
  }));

  const runSearch = async (q, loc, srcs) => {
    setLoading(true);
    setResults([]); setErrors([]); setSelected(new Set());
    try {
      const out = await api.search({ query: q, location: loc, sources: srcs });
      setResults(out.results);
      setErrors(out.errors || []);
      if (!out.results.length) notify(familyCopy("Sin resultados. Prueba con menos palabras, o en inglés.", "No results. Try fewer words."), "info");
    } catch (e2) {
      notify(e2.message);
    } finally {
      setLoading(false);
    }
  };

  const applySaved = (s) => {
    setQuery(s.query);
    setLocation(s.location || '');
    setChosen(new Set(s.sources || []));
    runSearch(s.query, s.location || '', s.sources || []);
  };

  const saveCurrent = () => {
    const name = window.prompt(familyCopy("Nombre de la búsqueda", "Name of the search"), query.slice(0, 30));
    if (!name) return;
    saveSearches([...savedSearches, { name, query, location, sources: [...chosen] }]).catch((e) => notify(e.message));
  };

  const deleteSaved = (i) => {
    saveSearches(savedSearches.filter((_, idx) => idx !== i)).catch((e) => notify(e.message));
  };

  const toggleSource = (id) => {
    setChosen((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const doSearch = (e) => {
    e?.preventDefault();
    if (!query.trim()) return;
    runSearch(query, location, [...chosen]);
  };

  const toggleSel = (i) => {
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(i) ? next.delete(i) : next.add(i);
      return next;
    });
  };

  const importItems = async (items) => {
    setImporting(true);
    try {
      const out = await api.importJobs(items);
      addJobs(out.jobs);
      notify(familyCopy(`${out.added} guardadas${out.skipped ? `, ${out.skipped} ya estaban` : ""}`, `${out.added} kept${out.skipped ? `, ${out.skipped} already here` : ""}`), 'info');
      setResults((rs) => rs.map((r) => (items.includes(r) ? { ...r, alreadyTracked: true } : r)));
      setSelected(new Set());
    } catch (e) {
      notify(e.message);
    } finally {
      setImporting(false);
    }
  };

  const table = visibleResults.length > 0;
  return (
    <div className="flex-col lleno">
      <form onSubmit={doSearch} className="h-herr">
        <input className="h-campo h-crece" aria-label={familyCopy("Puesto o palabras clave", "Role or keywords")} placeholder={familyCopy("Puesto o palabras clave", "Role or keywords")} value={query} onChange={(e) => setQuery(e.target.value)} autoFocus />
        <input className="h-campo solo-ancho" style={{ width: 170 }} aria-label={familyCopy("Lugar", "Place")} placeholder={familyCopy("Lugar", "Place")} value={location} onChange={(e) => setLocation(e.target.value)} />
        <button className="h-btn h-btn-1" disabled={loading || !query.trim()}>{loading ? familyCopy("Buscando", "Searching") : familyCopy("Buscar", "Search")}</button>
        <MenuButton label={familyCopy("Búsquedas guardadas", "Saved searches")} className="h-btn h-btn-0" items={[
          ...savedSearches.map((x) => ({ label: x.name, onSelect: () => applySaved(x) })), ...(savedSearches.length ? [{ label: "", separator: true }] : []),
          { label: familyCopy("Guardar esta", "Save this one"), disabled: !query.trim(), onSelect: saveCurrent },
          ...savedSearches.map((x, k) => ({ label: familyCopy(`Quitar «${x.name}»`, `Remove “${x.name}”`), onSelect: () => deleteSaved(k) }))]}>{familyCopy("Guardadas", "Saved")}</MenuButton>
      </form>
      <div className="h-herr filtros">
        {sources.map((x) => { const off = x.needsKey && !settings.adzunaAppId; return <label key={x.id} className="casilla" title={off ? familyCopy("Necesita una clave, en Ajustes", "Needs a key, in Settings") : undefined}><input type="checkbox" className="h-cas" disabled={off} checked={!off && chosen.has(x.id)} onChange={() => toggleSource(x.id)} />{x.label}</label>; })}
        <span className="h-crece" />
        {results.length > 0 && <>
          <select className="h-sel h-sel-s" aria-label={familyCopy("Publicadas", "Posted")} value={ageDays} onChange={(e) => setAgeDays(Number(e.target.value))}><option value={0}>{familyCopy("Cualquier fecha", "Any date")}</option><option value={7}>{familyCopy("Últimos 7 días", "Last 7 days")}</option><option value={30}>{familyCopy("Últimos 30 días", "Last 30 days")}</option></select>
          <select className="h-sel h-sel-s" aria-label={familyCopy("Orden", "Order")} value={sortBy} onChange={(e) => setSortBy(e.target.value)}><option value="recent">{familyCopy("Más recientes", "Most recent")}</option><option value="source">{familyCopy("Orden de la fuente", "Order of the source")}</option></select>
        </>}
      </div>
      {errors.map((e) => <p key={e.source} className="h-aviso"><b>{e.source}</b> {e.error}</p>)}
      {selected.size > 0 && <div className="h-aviso"><span className="h-crece"><b>{selected.size}</b> {familyCopy(selected.size === 1 ? "elegida" : "elegidas", "selected")}</span><button type="button" className="h-btn h-btn-s" disabled={importing} onClick={() => importItems([...selected].map((k) => results[k]))}>{familyCopy("Guardar como candidaturas", "Keep as applications")}</button></div>}
      <div className="h-rueda">
        {table ? <table className="h-tabla tabla-fija ofertas">
          <colgroup><col style={{ width: 34 }} /><col /><col style={{ width: 180 }} /><col className="solo-ancho" style={{ width: 170 }} /><col className="solo-ancho" style={{ width: 130 }} /><col className="solo-ancho" style={{ width: 80 }} /><col style={{ width: 96 }} /></colgroup>
          <thead><tr><th /><th>{familyCopy("Puesto", "Role")}</th><th>{familyCopy("Empresa", "Company")}</th><th className="solo-ancho">{familyCopy("Lugar", "Place")}</th><th className="solo-ancho">{familyCopy("Salario", "Salary")}</th><th className="solo-ancho">{familyCopy("Publicada", "Posted")}</th><th /></tr></thead>
          <tbody>{visibleResults.map(({ job: r, index: k }) => <tr key={k} className={r.alreadyTracked ? "tenue" : ""}>
            <td><input type="checkbox" className="h-cas" aria-label={familyCopy("Elegir", "Select") + ` ${r.title}, ${r.company}`} disabled={r.alreadyTracked} checked={selected.has(k)} onChange={() => toggleSel(k)} /></td>
            <td title={r.description || r.title}>{r.url ? <a className="enlace" href={r.url} target="_blank" rel="noopener"><b>{r.title}</b></a> : <b>{r.title}</b>}</td><td>{r.company}</td>
            <td className="solo-ancho tenue">{r.location}</td><td className="solo-ancho tenue">{r.salary}</td><td className="solo-ancho tenue" title={r.source}>{r.postedAt && daysAgo(r.postedAt) != null ? familyCopy(`${daysAgo(r.postedAt)} d`, `${daysAgo(r.postedAt)} d`) : ""}</td>
            <td className="h-num">{r.alreadyTracked ? familyCopy("Guardada", "Kept") : <button type="button" className="h-btn h-btn-s" disabled={importing} onClick={() => importItems([r])}>{familyCopy("Guardar", "Keep")}</button>}</td></tr>)}</tbody>
        </table> : <div className="h-vacio">{loading ? <span className="h-carga">{familyCopy("Buscando", "Searching")}</span> : results.length ? <b>{familyCopy("Ninguna en ese periodo", "None in that period")}</b>
          : <><b>{familyCopy("Ofertas de fuentes públicas", "Offers from public sources")}</b><p>{familyCopy("Las de otras webs se añaden por su enlace.", "Those of other sites are added by their link.")}</p><button type="button" className="h-btn" onClick={add}>{familyCopy("Añadir por enlace", "Add by link")}</button></>}</div>}
      </div>
    </div>
  );
}
