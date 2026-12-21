import { useEffect, useState } from "react";
import { api, statusLabel, STATUSES } from "../api.js";
import Icon from "./Icon.jsx";
import { nextDate, shortDay, validDate } from "../job-insights.js";
import { useCopilotContext } from "../copilot-hooks.js";
import { clip } from "../copilot-context.js";
import JobComparison from './JobComparison.jsx';
import PlanJobReviews from "./PlanJobReviews.jsx";
import JobCard from "./JobCard.jsx";
import { MenuButton } from "./Menu.jsx";
import { jobUri } from "../family-address.js";
import SavedApplicationViews from "./SavedApplicationViews.jsx";
import FamilyMemorySearch, { memoryMessages } from "./FamilyMemorySearch.jsx";
import { hasJobLabel, labelKey, labelsInJobs } from "../application-labels.js";
import { jobSearchTerms, matchesJobSearch } from "../job-search.js";
import { familyCopy, familyLanguage } from "../family.js";
export const modeLabel = (m) =>
  ({
    remote: "Remoto",
    hybrid: "Híbrido",
    onsite: "Presencial",
    unknown: "Por confirmar",
  })[m] || "Por confirmar";
const filters = [
  ["all", "Todas", "All"],
  ["inbox", "Por explorar", "To explore"],
  ["prepared", "Preparadas", "Ready"],
  ["sent", "Enviadas", "Sent"],
  ["closed", "Cerradas", "Closed"],
  ["pinned", "Fijadas", "Pinned"],
  ["attention", "Con problemas", "With trouble"],
];
export default function ApplicationsTab({
  jobs,
  views,
  context,
  add,
  openDetail,
  navigate,
  refresh,
  replaceJob,
  notify,
}) {
  const [filter, setFilter] = useState("all"),
    [comparing, setComparing] = useState(false),
    [planning, setPlanning] = useState(false),
    [memoryOpen, setMemoryOpen] = useState(false),
    [memoryFocus, setMemoryFocus] = useState(0),
    [statusFilter, setStatusFilter] = useState("all"),
    [modeFilter, setModeFilter] = useState("all"),
    [labelFilter, setLabelFilter] = useState(""),
    [selected, setSelected] = useState([]),
    [bulkStatus, setBulkStatus] = useState(""),
    [bulkBusy, setBulkBusy] = useState(false),
    [sort, setSort] = useState("recent"),
    [saving, setSaving] = useState({}),
    [query, setQuery] = useState(""),
    [importing, setImporting] = useState(false),
    [raw, setRaw] = useState(""),
    [preview, setPreview] = useState(null),
    [busy, setBusy] = useState(false);
  const match = (j, f) =>
    f === "all" ||
    (f === "pinned" && Boolean(j.pinned)) ||
    (f === "inbox" && ["inbox", "interested"].includes(j.status)) ||
    (f === "prepared" && j.status === "tailored") ||
    (f === "sent" &&
      ["applied", "answered", "interview", "offer"].includes(j.status)) ||
    (f === "attention" &&
      ["unknown", "blocked"].includes(j.application?.state)) ||
    (f === "closed" && ["discarded", "rejected"].includes(j.status));
  const terms = jobSearchTerms(query);
  const labels = labelsInJobs(jobs, labelFilter);
  const visible = jobs.filter(
    (j) =>
      match(j, filter) &&
      (statusFilter === "all" || j.status === statusFilter) &&
      (modeFilter === "all" || (j.workMode || "unknown") === modeFilter) &&
      (!labelFilter || hasJobLabel(j, labelFilter)) &&
      matchesJobSearch(terms, j.title, j.company),
  ).sort((a, b) => {
    const recent = new Date(b.updatedAt) - new Date(a.updatedAt);
    if (sort === "recent") return recent;
    if (sort.startsWith("applied")) {
      if (!validDate(a.appliedAt)) return validDate(b.appliedAt) ? 1 : recent;
      if (!validDate(b.appliedAt)) return -1;
      return (new Date(a.appliedAt) - new Date(b.appliedAt)) * (sort.endsWith("desc") ? -1 : 1) || recent;
    }
    const order = sort.startsWith("mode")
      ? ["remote", "hybrid", "onsite", "unknown"]
      : STATUSES.map((s) => s.id);
    const field = sort.startsWith("mode") ? "workMode" : "status";
    const rank = (job) => order.includes(job[field]) ? order.indexOf(job[field]) : order.length;
    return (rank(a) - rank(b)) * (sort.endsWith("desc") ? -1 : 1) || recent;
  });
  const extraFilters = Number(!["all", "pinned"].includes(filter)) + Number(statusFilter !== "all") + Number(modeFilter !== "all") + Number(sort !== "recent") + Number(Boolean(labelFilter));
  const appliedView = { list: filter, status: statusFilter, mode: modeFilter, order: sort, query, ...(labelFilter && { label: labelFilter }) };
  const applyView = (filters) => {
    setFilter(filters.list);
    setStatusFilter(filters.status);
    setModeFilter(filters.mode);
    setLabelFilter(filters.label || "");
    setSort(filters.order);
    setQuery(filters.query);
  };
  const clearFilters = () => {
    setFilter("all");
    setStatusFilter("all");
    setModeFilter("all");
    setLabelFilter("");
    setSort("recent");
    setQuery("");
  };
  useEffect(() => { setSelected([]); setComparing(false); }, [filter, statusFilter, modeFilter, labelFilter, query, context.id]);
  useEffect(() => { if (selected.length < 2) setComparing(false); }, [selected.length]);
  useEffect(() => { if (!selected.length) setPlanning(false); }, [selected.length]);
  const language = familyLanguage();
  const selectedJobs = visible.filter((j) => selected.includes(j.id));
  // What the Faustus copilot sees: the filters in use, the rows ticked, and the sheet being pasted.
  useCopilotContext(() => ({
    view: {
      page: "applications",
      visible: visible.length,
      selected: selectedJobs.map((j) => j.id),
      filters: Object.fromEntries(Object.entries({ list: filter, status: statusFilter, mode: modeFilter, sort: sort === "recent" ? "all" : sort, query }).filter(([, v]) => v && v !== "all")),
    },
    editors: importing && (raw || preview) ? [{ kind: "sheet-import", object_id: null, dirty: !!raw, fields: { text: clip(raw, 1500), rows_checked: preview ? preview.length : 0 } }] : [],
  }));
  const applyBulk = async () => {
    if (!bulkStatus || !selectedJobs.length || bulkBusy) return;
    setBulkBusy(true);
    let changed = 0;
    const failed = [];
    for (const job of selectedJobs) {
      try { await api.patchJob(job.id, { status: bulkStatus }); changed++; }
      catch { failed.push(job.id); }
    }
    try { await refresh(); }
    catch { notify("Cambios enviados. No se pudo recargar la lista; vuelve a cargar la página."); }
    setSelected(failed);
    setBulkBusy(false);
    notify(failed.length ? `${changed} actualizadas; ${failed.length} no se pudieron guardar. Puedes reintentarlo.` : `${changed} candidaturas actualizadas.`, failed.length ? "error" : "info");
  };
  const changeStatus = async (job, status) => {
    if (saving[job.id] || status === job.status) return;
    setSaving((current) => ({ ...current, [job.id]: true }));
    try {
      await api.patchJob(job.id, { status });
      await refresh();
      notify(`${job.company || job.title}: ${statusLabel(status)}`, "info");
    } catch (error) {
      notify(`No se pudo actualizar el estado. ${error.message}`);
    } finally {
      setSaving((current) => ({ ...current, [job.id]: false }));
    }
  };
  const toggleSort = (field) => setSort(sort === `${field}-asc` ? `${field}-desc` : `${field}-asc`);
  const importAction = async (commit) => {
    setBusy(true);
    try {
      const out = await api.workspace(
        `/api/sheet/${commit ? "import" : "preview"}`,
        "POST",
        { text: raw, contextId: context.id },
      );
      if (commit) {
        await refresh();
        setImporting(false);
        setRaw("");
        setPreview(null);
        notify(
          `${out.added} candidaturas importadas. ${out.skipped} duplicadas omitidas.`,
          "info",
        );
      } else setPreview(out);
    } catch (e) {
      notify(e.message);
    } finally {
      setBusy(false);
    }
  };
  const [chosenId, setChosenId] = useState(null), [more, setMore] = useState(false);
  const chosen = visible.find((j) => j.id === chosenId) ?? visible[0];
  const narrowed = filter !== "all" || statusFilter !== "all" || modeFilter !== "all" || labelFilter || query;
  const pick = (j) => (matchMedia("(max-width:760px)").matches ? openDetail(j.id) : setChosenId(j.id));
  const tick = (id, on) => setSelected((ids) => (on ? [...ids, id] : ids.filter((x) => x !== id)));
  const keys = (e, at) => {
    if (e.target !== e.currentTarget) return;
    if (e.key === "Enter") { openDetail(visible[at].id); return; }
    if (e.key.toLowerCase() === "x" && !e.ctrlKey && !e.metaKey) { tick(visible[at].id, !selected.includes(visible[at].id)); return; }
    const next = visible[e.key === "ArrowDown" ? at + 1 : e.key === "ArrowUp" ? at - 1 : -1];
    if (next) { e.preventDefault(); setChosenId(next.id); document.getElementById("job-" + next.id)?.focus(); }
  };
  const head = (field, label, className) => <th className={className} aria-sort={sort.startsWith(field) ? (sort.endsWith("desc") ? "descending" : "ascending") : undefined}>
    <button type="button" onClick={() => (field === "applied" ? setSort(sort === "applied-desc" ? "applied-asc" : "applied-desc") : toggleSort(field))}>{label}{sort.startsWith(field) ? (sort.endsWith("desc") ? " ↓" : " ↑") : ""}</button></th>;
  return (
    <div className="flex-col lleno">
      <div className="h-herr">
        <label className="buscar"><Icon name="search" /><input id="buscar-candidaturas" className="h-campo" type="search" aria-label={familyCopy("Buscar candidaturas", "Search applications")} placeholder={familyCopy("Puesto o empresa", "Role or company")} value={query} onChange={(e) => setQuery(e.target.value)} /></label>
        <div className="h-seg" role="group" aria-label={familyCopy("Filtrar candidaturas", "Filter applications")}>
          {filters.filter(([id]) => ["all", "inbox", "prepared", "sent", "closed", filter].includes(id) || (jobs.some((j) => match(j, id)) && ["pinned", "attention"].includes(id))).map(([id, es, en]) => (
            <button key={id} type="button" aria-pressed={filter === id} onClick={() => { setFilter(id); setStatusFilter("all"); }}>{familyCopy(es, en)}<small>{jobs.filter((j) => match(j, id)).length}</small></button>
          ))}
        </div>
        <button type="button" className={"h-btn h-btn-0" + (extraFilters ? " aviso" : "")} aria-expanded={more} aria-controls="mas-filtros" onClick={() => setMore(!more)}>{familyCopy("Filtros", "Filters")}</button>
        <span className="h-crece" />
        <span className="tenue solo-ancho" role="status">{narrowed ? familyCopy(`${visible.length} de ${jobs.length}`, `${visible.length} of ${jobs.length}`) : ""}</span>
        {(narrowed || sort !== "recent") && <button type="button" className="h-btn h-btn-0" onClick={clearFilters}>{familyCopy("Quitar filtros", "Clear filters")}</button>}
        <MenuButton label={familyCopy("Más acciones", "More actions")} items={[
          { label: familyCopy("Importar una hoja", "Import a sheet"), onSelect: () => setImporting(true) },
          { label: memoryMessages[language].title, onSelect: () => { setMemoryOpen(true); setMemoryFocus((v) => v + 1); } },
          { label: familyCopy("Exportar CSV", "Export CSV"), href: "/api/export.csv" }]} />
      </div>
      {more && <div id="mas-filtros" className="h-herr filtros">
        <select className="h-sel" aria-label={familyCopy("Estado", "Status")} value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setFilter("all"); }}>
          <option value="all">{familyCopy("Todos los estados", "Every status")}</option>{STATUSES.map((s) => <option key={s.id} value={s.id}>{s.label} ({jobs.filter((j) => j.status === s.id).length})</option>)}</select>
        <select className="h-sel" aria-label={familyCopy("Modalidad", "Work mode")} value={modeFilter} onChange={(e) => setModeFilter(e.target.value)}>
          <option value="all">{familyCopy("Todas las modalidades", "Every work mode")}</option>{["remote", "hybrid", "onsite", "unknown"].map((mode) => <option key={mode} value={mode}>{modeLabel(mode)}</option>)}</select>
        {!!labels.length && <select className="h-sel" aria-label={familyCopy("Etiqueta", "Label")} value={labelFilter ? labelKey(labelFilter) : ""} onChange={(event) => setLabelFilter(labels.find((value) => labelKey(value) === event.target.value) || "")}>
          <option value="">{familyCopy("Todas las etiquetas", "All labels")}</option>{labels.map((value) => <option key={value} value={labelKey(value)}>{value}</option>)}</select>}
        <SavedApplicationViews contextId={context.id} filters={appliedView} views={views} apply={applyView} refresh={refresh} />
      </div>}
      {memoryOpen && <section className="bloque"><div className="fila"><h2 className="h-crece">{memoryMessages[language].title}</h2><button type="button" className="h-btn h-btn-0 h-btn-i" aria-label={familyCopy("Cerrar", "Close")} onClick={() => setMemoryOpen(false)}><Icon name="close" /></button></div>
        <FamilyMemorySearch language={language} focusRequest={memoryFocus} /></section>}
      {importing && (
        <section className="inline-panel">
          <div className="section-heading">
            <h2>Trae tu registro de candidaturas</h2>
            <button
              className="icon-button"
              aria-label="Cerrar importación"
              onClick={() => setImporting(false)}
            >
              <Icon name="close" />
            </button>
          </div>
          <p>
            Copia las celdas de Google Sheets con sus cabeceras, o carga un CSV.
            Reconocemos LINK, EMPRESA, PUESTO, TIPO y ESTADO.
          </p>
          <label className="field">
            <span>Contenido de la hoja</span>
            <textarea
              rows="5"
              value={raw}
              onChange={(e) => {
                setRaw(e.target.value);
                setPreview(null);
              }}
              placeholder="LINK&#9;EMPRESA&#9;PUESTO&#9;TIPO&#9;ESTADO"
            />
          </label>
          <label className="file-input">
            Cargar CSV o TSV
            <input
              type="file"
              accept=".csv,.tsv,.txt"
              onChange={async (e) => {
                try {
                  if (e.target.files[0]) {
                    setRaw(await e.target.files[0].text());
                    setPreview(null);
                  }
                } catch (err) {
                  notify(err.message);
                }
              }}
            />
          </label>
          {preview && (
            <div className="import-preview">
              <p>
                <strong>{preview.filter((r) => !r.duplicate).length}</strong>{" "}
                nuevas · {preview.filter((r) => r.duplicate).length} duplicadas
              </p>
              {preview.slice(0, 6).map((r) => (
                <div key={r.row}>
                  <span>
                    {r.item.company} · {r.item.title}
                  </span>
                  <span>
                    {r.duplicate ? "Ya registrada" : statusLabel(r.item.status)}
                  </span>
                  {r.warnings.length > 0 && (
                    <small>{r.warnings.join(" · ")}</small>
                  )}
                </div>
              ))}
              {preview.length > 6 && (
                <small>Y {preview.length - 6} filas más.</small>
              )}
            </div>
          )}
          <div className="form-actions">
            <button
              className="btn-ghost"
              disabled={busy || !raw.trim()}
              onClick={() => importAction(false)}
            >
              Comprobar filas
            </button>
            {preview && (
              <button
                className="btn-primary"
                disabled={busy || !preview.some((r) => !r.duplicate)}
                onClick={() => importAction(true)}
              >
                {busy ? "Importando…" : "Importar candidaturas"}
              </button>
            )}
          </div>
        </section>
      )}
      {selectedJobs.length > 0 && <div className="h-aviso" role="status">
        <span className="h-crece"><b>{selectedJobs.length}</b> {familyCopy(selectedJobs.length === 1 ? "elegida" : "elegidas", "selected")}</span>
        <select className="h-sel h-sel-s" aria-label={familyCopy("Estado para las elegidas", "Status for the selected")} value={bulkStatus} disabled={bulkBusy} onChange={(e) => setBulkStatus(e.target.value)}>
          <option value="">{familyCopy("Cambiar el estado", "Change the status")}</option>{STATUSES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</select>
        {bulkStatus && <button type="button" className="h-btn h-btn-s" disabled={bulkBusy} onClick={applyBulk}>{familyCopy("Aplicar", "Apply")}</button>}
        <button type="button" className="h-btn h-btn-s" disabled={selectedJobs.length < 2} aria-expanded={comparing} onClick={() => setComparing(!comparing)}>{familyCopy("Comparar", "Compare")}</button>
        <button type="button" className="h-btn h-btn-s" aria-expanded={planning} onClick={() => setPlanning(!planning)}>{familyCopy("Poner fecha", "Set a date")}</button>
        <button type="button" className="h-btn h-btn-0 h-btn-s" disabled={bulkBusy} onClick={() => setSelected([])}>{familyCopy("Soltar", "Clear")}</button>
      </div>}
      {planning && selectedJobs.length > 0 && <PlanJobReviews key={JSON.stringify(selectedJobs.map((job) => job.id).sort())} jobs={selectedJobs} refresh={refresh} openAgenda={() => navigate("agenda")} />}
      {comparing && selectedJobs.length >= 2 && <JobComparison jobs={selectedJobs} onClose={() => setComparing(false)} onOpen={openDetail} notify={notify} />}
      <div className="con-ficha">
        <div className="h-rueda">
          {!jobs.length ? !importing && <div className="h-vacio"><b>{familyCopy("Ninguna candidatura todavía", "No applications yet")}</b><p>{familyCopy("Añade una oferta por su enlace, o trae las que ya tengas en una hoja.", "Add an offer by its link, or bring the ones you already have in a sheet.")}</p>
            <div className="fila"><button type="button" className="h-btn h-btn-1" onClick={add}>{familyCopy("Añadir oferta", "Add an offer")}</button><button type="button" className="h-btn" onClick={() => setImporting(true)}>{familyCopy("Importar una hoja", "Import a sheet")}</button><button type="button" className="h-btn" onClick={() => navigate("context")}>{familyCopy("Contar quién eres", "Say who you are")}</button></div></div>
          : !visible.length ? <div className="h-vacio"><b>{familyCopy("Ninguna con esos filtros", "None with those filters")}</b><button type="button" className="h-btn" onClick={clearFilters}>{familyCopy("Ver todas", "See all")}</button></div>
          : <table className="h-tabla tabla-fija candidaturas">
            <colgroup><col style={{ width: 34 }} /><col /><col className="solo-ancho" style={{ width: 132 }} /><col style={{ width: 112 }} /><col className="solo-ancho" style={{ width: 86 }} /><col className="solo-ancho" style={{ width: 58 }} /><col style={{ width: 160 }} /><col className="solo-ancho" style={{ width: 90 }} /></colgroup>
            <thead><tr><th><input type="checkbox" className="h-cas" aria-label={familyCopy("Elegir todas", "Select all")} checked={selectedJobs.length === visible.length} disabled={bulkBusy} onChange={(e) => setSelected(e.target.checked ? visible.map((j) => j.id) : [])} /></th>
              <th>{familyCopy("Puesto", "Role")}</th><th className="solo-ancho">{familyCopy("Empresa", "Company")}</th>{head("status", familyCopy("Estado", "Status"))}{head("mode", familyCopy("Modalidad", "Work mode"), "solo-ancho")}<th className="h-num solo-ancho">{familyCopy("Encaje", "Fit")}</th><th>{familyCopy("Próximo", "Next")}</th>{head("applied", familyCopy("Enviada", "Sent"), "solo-ancho")}</tr></thead>
            <tbody>{visible.map((j, at) => {
              const next = nextDate(j), open = ["unknown", "blocked", "in_progress"].includes(j.application?.state);
              return <tr key={j.id} id={"job-" + j.id} tabIndex={0} aria-selected={chosen?.id === j.id} data-hoard-thing={jobUri(j.id)} data-hoard-type="task" data-hoard-title={[j.title, j.company].filter(Boolean).join(", ")}
                onClick={() => pick(j)} onDoubleClick={() => openDetail(j.id)} onKeyDown={(e) => keys(e, at)}>
                <td onClick={(e) => e.stopPropagation()}><input type="checkbox" className="h-cas" aria-label={familyCopy("Elegir", "Select") + ` ${j.title}, ${j.company}`} disabled={bulkBusy || saving[j.id]} checked={selected.includes(j.id)} onChange={(e) => tick(j.id, e.target.checked)} /></td>
                <td><button type="button" className="enlace" title={j.title} onClick={(e) => { e.stopPropagation(); openDetail(j.id); }}><b>{j.title}</b></button>{j.pinned && <Icon name="pin" size={12} className="tenue" />}<span className="solo-movil tenue">{j.company}</span></td>
                <td className="solo-ancho">{j.company || <span className="tenue">{familyCopy("Sin empresa", "No company")}</span>}</td>
                <td onClick={(e) => e.stopPropagation()}><select className="h-sel h-sel-s sin-caja" data-estado={j.status} aria-label={familyCopy("Estado de", "Status of") + ` ${j.title}, ${j.company}`} value={j.status} disabled={bulkBusy || saving[j.id]} onChange={(e) => changeStatus(j, e.target.value)}>{STATUSES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</select></td>
                <td className="solo-ancho tenue">{modeLabel(j.workMode)}</td>
                <td className="h-num solo-ancho">{j.fit?.score ?? j.score ?? ""}</td>
                <td>{open ? <span className="aviso">{{ unknown: familyCopy("Comprobar envío", "Check the sending"), blocked: familyCopy("Envío parado", "Sending stopped"), in_progress: familyCopy("Enviándose", "Sending") }[j.application.state]}</span> : next && <span className={next.late ? "mal" : next.soon ? "aviso" : ""}><span className="solo-ancho">{next.label} </span>{next.day}</span>}</td>
                <td className="solo-ancho tenue">{validDate(j.appliedAt) ? shortDay(j.appliedAt) : ""}</td>
              </tr>;
            })}</tbody>
          </table>}
        </div>
        {chosen && <JobCard job={chosen} openDetail={openDetail} replaceJob={replaceJob} notify={notify} onStatus={(status) => changeStatus(chosen, status)} busy={saving[chosen.id]} onLabel={setLabelFilter} />}
      </div>
    </div>
  );
}
