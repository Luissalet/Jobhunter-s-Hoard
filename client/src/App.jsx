import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "./api.js";
import { every } from "../../server/hoard-commons/fast.js";
import SearchTab from "./components/SearchTab.jsx";
import AgendaTab from "./components/AgendaTab.jsx";
import StatsTab from "./components/StatsTab.jsx";
import SettingsTab from "./components/SettingsTab.jsx";
import WorkspaceTab from "./components/WorkspaceTab.jsx";
import ApplicationsTab from "./components/ApplicationsTab.jsx";
import ConnectionTab from "./components/ConnectionTab.jsx";
import ApplicationDetail from "./components/ApplicationDetail.jsx";
import AddJob from "./components/AddJob.jsx";
import Icon from "./components/Icon.jsx";
import { confirmDiscard } from "./useUnsavedChanges.js";
import { useCopilotContext, useCopilotRefresh } from "./copilot-hooks.js";
import { FamilyMissing, familyCopy } from "./family.js";
import { useGestures } from "./useGestures.js";
import { agendaGroups, validDate, wasSubmitted } from "./job-insights.js";
import { applicationResponses } from "./employer-response.js";
import { followupToday } from "./followup-today.js";
import { agendaHash, jobHash, targetFromHash } from "./family-address.js";
function tabForAddress(address) {
  if (address?.agendaView) return "agenda";
  return address && address.kind !== "job" ? "context" : "pipeline";
}

export default function App() {
  const [address, setAddress] = useState(targetFromHash);
  const [state, setState] = useState(null),
    [tab, setTab] = useState(() => tabForAddress(address)),
    [agendaView, setAgendaView] = useState(() => address?.agendaView || "today"),
    [detailId, setDetailId] = useState(() => address?.kind === "job" ? address.id : null),
    [adding, setAdding] = useState(false),
    [toast, setToast] = useState(null),
    [error, setError] = useState("");
  const notify = useCallback(
    (msg, type = "error") => setToast({ msg, type }),
    [],
  );
  const [side, setSide] = useState(false);
  const [pending, setPending] = useState(false);
  const [detailPending, setDetailPending] = useState(false);
  const lastHash = useRef(window.location.hash);
  const setHash = (hash = "") => {
    if (lastHash.current === hash) return;
    history.replaceState(null, "", location.pathname + location.search + hash);
    lastHash.current = hash;
    setAddress(targetFromHash(hash));
  };
  const clearAddress = () => setHash();
  const selectAgendaView = (view) => {
    setAgendaView(view);
    setHash(agendaHash(view));
  };
  const navigate = (id) => {
    if (id === tab) return;
    if (confirmDiscard(pending)) {
      setPending(false);
      if (id === "agenda") selectAgendaView(agendaView);
      else clearAddress();
      setTab(id);
    }
  };
  const seen = useRef("");
  const refresh = useCallback(async () => {
    const s = await api.state();
    seen.current = s.rev;
    setState(s);
    return s;
  }, []);
  useEffect(() => {
    refresh().catch((e) => setError(e.message));
    // Somebody else may add an application: only what changed comes back, and only while the window is on show.
    return every(8000, async () => {
      const s = await api.state(seen.current);
      if (s.same) return;
      seen.current = s.rev;
      setState(s);
    }, { first: false });
  }, [refresh]);
  // The Faustus copilot: which tab and dialog are open, a reload when its turn ends, and a nudge when the search in use changes.
  useCopilotContext(() => ({ view: { tab, job_id: detailId, adding } }));
  useCopilotRefresh(() => { refresh().catch(() => {}); });
  const activeContextId = state?.activeContextId;
  useEffect(() => {
    window.dispatchEvent(new Event("hoard:copilot-context-changed"));
  }, [activeContextId]);
  useEffect(() => {
    const onHash = () => {
      const hash = window.location.hash;
      if (hash === lastHash.current) return;
      if (!confirmDiscard(pending || detailPending)) {
        history.replaceState(null, "", location.pathname + location.search + lastHash.current);
        return;
      }
      lastHash.current = hash;
      setSide(false);
      const target = targetFromHash(hash);
      setAddress(target);
      setDetailPending(false);
      setDetailId(target?.kind === "job" ? target.id : null);
      if (target?.agendaView) setAgendaView(target.agendaView);
      if (target) setTab(tabForAddress(target));
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, [pending, detailPending]);
  const closeDetail = () => {
    setDetailId(null);
    setDetailPending(false);
    if (address?.kind === "job") setHash(tab === "agenda" ? agendaHash(agendaView) : "");
  };
  const openDetail = (id, section, locator) => {
    if (section || tab === "agenda") {
      const query = new URLSearchParams(tab === "agenda" ? { from: agendaView } : {});
      query.set("at", locator || "section:" + (section || "offer"));
      setHash(jobHash(id) + "?" + query);
    } else {
      clearAddress();
    }
    setDetailId(id);
  };
  useEffect(() => {
    if (toast) {
      const t = setTimeout(() => setToast(null), 6000);
      return () => clearTimeout(t);
    }
  }, [toast]);
  const replaceJob = (j) =>
    setState((s) => ({
      ...s,
      jobs: s.jobs.map((x) => (x.id === j.id ? j : x)),
    }));
  const [creating, setCreating] = useState(false);
  const [theme, setTheme] = useState(() => localStorage.getItem("jobhunter-theme") || document.documentElement.dataset.theme || "dark");
  useEffect(() => { document.documentElement.dataset.theme = theme; localStorage.setItem("jobhunter-theme", theme); }, [theme]);
  const go = (id, view) => {
    if (!confirmDiscard(pending || detailPending)) return;
    setPending(false); setDetailPending(false); setDetailId(null); setSide(false);
    if (id === "agenda") selectAgendaView(view || agendaView); else clearAddress();
    setTab(id);
  };
  const find = () => { if (tab !== "pipeline" || detailId) go("pipeline"); setTimeout(() => document.getElementById("buscar-candidaturas")?.focus(), 60); };
  useGestures({ state, go, find, add: () => setAdding(true), openDetail });
  if (!state)
    return (
      <div className="startup">
        <h1>JobHunter</h1>
        <p>{error || familyCopy("Abriendo", "Opening")}</p>
        {error && <button className="h-btn h-btn-1" onClick={() => refresh().catch((e) => setError(e.message))}>{familyCopy("Reintentar", "Retry")}</button>}
      </div>
    );
  const linkedContext = address?.contextId && state.contexts.find((c) => c.id === address.contextId);
  const linkedItem = address?.kind === "job" ? state.jobs.find((job) => job.id === address.id)
    : address?.kind === "context" ? linkedContext
    : linkedContext?.[{ source: "sources", answer: "answers", letter: "letters" }[address?.kind]]?.find((item) => item.id === address.id);
  const missing = address && address.kind !== "agenda" && !linkedItem;
  const context = linkedContext || state.contexts.find((c) => c.id === state.activeContextId) || state.contexts[0],
    jobs = state.jobs.filter((j) => j.contextId === context.id);
  const changeContext = async (id, alreadySaved = false) => {
    if (!alreadySaved && !confirmDiscard(pending)) return;
    try {
      await api.workspace(`/api/contexts/${id}/activate`, "POST", {});
      await refresh();
      setPending(false);
      closeDetail();
      setHash(tab === "agenda" ? agendaHash(agendaView) : "");
    } catch (e) {
      notify(e.message);
    }
  };
  const groups = agendaGroups(jobs), responses = applicationResponses(jobs), today = followupToday(jobs, groups, responses);
  const todo = ["interviews", "deadlines", "tasks", "responses", "reviews"].reduce((n, k) => n + today[k].length, 0);
  const sent = jobs.filter(wasSubmitted).length, monday = new Date();
  monday.setDate(monday.getDate() - (monday.getDay() + 6) % 7); monday.setHours(0, 0, 0, 0);
  const thisWeek = jobs.filter((j) => validDate(j.appliedAt) && new Date(j.appliedAt) >= monday).length;
  const row = (key, label, count, on, act) => <button key={key} type="button" className="h-fila" aria-current={on ? "true" : undefined} onClick={act}><span className="h-crece">{label}</span>{count ? <small>{count}</small> : null}</button>;
  const view = (id, label, count) => row(id, label, count, tab === "agenda" && agendaView === id && !detailId, () => go("agenda", id));
  const page = (id, label, count) => row(id, label, count, tab === id && !detailId, () => go(id));
  const detail = detailId && state.jobs.find((j) => j.id === detailId);
  return (
    <div className="h-app" data-sin="inspector" data-ve={side ? "lateral" : undefined}>
      <header className="h-barra">
        <button type="button" className="h-btn h-btn-0 h-btn-i solo-movil" aria-label={familyCopy("Menú", "Menu")} aria-expanded={side} onClick={() => setSide(!side)}><Icon name={side ? "close" : "menu"} /></button>
        <button type="button" className="marca" onClick={() => go("pipeline")}><i className="h-canal" /><b>JobHunter</b></button>
        <button type="button" className="buscador" onClick={() => (window.hoardGestures?.palette ? window.hoardGestures.palette({ things: [] }) : find())} aria-label={familyCopy("Buscar o hacer", "Search or do")}><Icon name="search" /><span className="h-crece">{familyCopy("Ir a una candidatura, o hacer algo", "Go to an application, or do something")}</span><kbd className="h-tecl solo-ancho">Ctrl K</kbd></button>
        <span className="h-crece" />
        <button type="button" className="h-btn" onClick={() => setAdding(true)}><Icon name="plus" /><span className="solo-ancho">{familyCopy("Añadir oferta", "Add an offer")}</span></button>
        <button type="button" className="h-btn h-btn-0 h-btn-i" onClick={() => setTheme(theme === "dark" ? "light" : "dark")} aria-label={familyCopy("Cambiar entre claro y oscuro", "Switch light and dark")} title={theme === "dark" ? familyCopy("Tema claro", "Light theme") : familyCopy("Tema oscuro", "Dark theme")}><Icon name="light" /></button>
      </header>
      <nav className="h-lateral h-panel" aria-label="JobHunter">
        {view("today", familyCopy("Hoy", "Today"), todo)}
        {page("pipeline", familyCopy("Candidaturas", "Applications"), jobs.length)}
        {page("search", familyCopy("Buscar ofertas", "Find offers"))}
        {page("stats", familyCopy("Resultados", "Results"))}
        <div className="grupo"><span>{familyCopy("Seguimiento", "Follow-up")}</span></div>
        {view("interviews", familyCopy("Entrevistas", "Interviews"), groups.interviews.length)}
        {view("responses", familyCopy("Respuestas", "Responses"), responses.filter((r) => !r.readAt).length)}
        {view("deadlines", familyCopy("Plazos", "Deadlines"), groups.deadlines.length)}
        {view("due", familyCopy("Por revisar", "To review"), groups.due.length)}
        {view("future", familyCopy("Más adelante", "Later"), groups.future.length)}
        {view("unplanned", familyCopy("Sin fecha", "No date"), groups.unplanned.length)}
        <div className="grupo"><span>{familyCopy("Búsquedas", "Searches")}</span>
          <button type="button" className="h-btn h-btn-0 h-btn-s h-btn-i" aria-label={familyCopy("Nueva búsqueda", "New search")} title={familyCopy("Nueva búsqueda", "New search")} onClick={() => { go("context"); setCreating(true); }}><Icon name="plus" size={14} /></button></div>
        {state.contexts.map((c) => row(c.id, c.name, state.jobs.filter((j) => j.contextId === c.id).length, c.id === context.id, () => { setSide(false); if (c.id !== context.id) void changeContext(c.id); }))}
        {page("context", familyCopy("Perfil y preferencias", "Profile and preferences"))}
        <div className="abajo">
          {page("connection", familyCopy("Conectar un asistente", "Connect an assistant"))}
          {page("settings", familyCopy("Ajustes", "Settings"))}
        </div>
      </nav>
      <main className="h-centro pagina" id="main-content">
        {missing && <FamilyMissing onBack={() => {
          closeDetail();
          if (tab !== "agenda") { clearAddress(); setTab("pipeline"); }
        }} />}
        {detail && <ApplicationDetail key={detailId} job={detail} close={closeDetail} replaceJob={replaceJob} arrival={address?.kind === "job" ? address : null}
          onDirty={setDetailPending} notify={notify} refresh={refresh} />}
        <div className="contenido" hidden={!!detail || missing}>
          {tab === "pipeline" && (
            <ApplicationsTab key={context.id} jobs={jobs} views={(state.settings.applicationViews || []).filter((view) => view.contextId === context.id)} context={context}
              add={() => setAdding(true)} openDetail={openDetail} navigate={navigate} replaceJob={replaceJob} refresh={refresh} notify={notify} />
          )}
          {tab === "context" && (
            <WorkspaceTab key={context.id} context={context} address={address} onClearAddress={clearAddress} state={state} refresh={refresh} notify={notify}
              changeContext={changeContext} onDirty={setPending} creating={creating} onCreating={setCreating} />
          )}
          {tab === "connection" && <ConnectionTab notify={notify} />}
          {tab === "agenda" && <AgendaTab key={context.id} view={agendaView} setView={selectAgendaView} jobs={jobs} replaceJob={replaceJob} refresh={refresh} contextId={context.id} openDetail={openDetail} notify={notify} />}
          {tab === "search" && <SearchTab settings={state.settings} sources={state.sources} addJobs={refresh} notify={notify} saveSearches={(savedSearches) => api.saveSettings({ savedSearches }).then(refresh)} add={() => setAdding(true)} />}
          {tab === "stats" && <StatsTab jobs={jobs} settings={state.settings} openDetail={openDetail} />}
          {tab === "settings" && <SettingsTab state={state} setState={setState} notify={notify} />}
        </div>
      </main>
      <footer className="h-estado h-barra">
        <span>{jobs.length} {jobs.length === 1 ? familyCopy("candidatura", "application") : familyCopy("candidaturas", "applications")}, {sent} {familyCopy(sent === 1 ? "enviada" : "enviadas", "sent")}</span>
        <span>{state.settings.weeklyGoal ? familyCopy(`${thisWeek} de ${state.settings.weeklyGoal} esta semana`, `${thisWeek} of ${state.settings.weeklyGoal} this week`) : familyCopy(`${thisWeek} esta semana`, `${thisWeek} this week`)}</span>
        <span className="h-crece" />
      </footer>
      {adding && (
        <AddJob
          contextId={context.id}
          close={() => setAdding(false)}
          notify={notify}
          onCreated={(j) => {
            refresh();
            setAdding(false);
            openDetail(j.id);
          }}
        />
      )}
      {toast && <div className="aviso-flotante"><div className="h-toast h-suelto" role={toast.type === "error" ? "alert" : "status"}>{toast.msg}
        <button type="button" className="h-btn h-btn-0 h-btn-s" onClick={() => setToast(null)}>{familyCopy("Cerrar", "Close")}</button></div></div>}
    </div>
  );
}
