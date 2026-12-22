import { FamilyLinks, familyCopy as t, useFamilyArrival } from "../family.js";
import { useEffect, useRef, useState } from "react";
import { useUnsavedChanges } from "../useUnsavedChanges.js";
import { api } from "../api.js";
import { shortDay } from "../job-insights.js";
import Icon from "./Icon.jsx";
import { MenuButton } from "./Menu.jsx";
import LettersLibrary from "./LettersLibrary.jsx";
import SourceSearch from "./SourceSearch.jsx";
import SourceReader from "./SourceReader.jsx";
import { useCopilotContext, useCopilotRefresh } from "../copilot-hooks.js";
import { changedFields, rebaseForm, rebaseContext, contextToSave, clip, clipFields } from "../copilot-context.js";
export function Field({ label, children, hint, ...props }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children || <input {...props} />} {hint && <small>{hint}</small>}
    </label>
  );
}
const defaults = {
  roles: "",
  locations: "",
  remote: "preferred",
  hybrid: "ask",
  onsite: "ask",
  relocate: "ask",
  salaryMin: null,
  salaryTarget: null,
  currency: "EUR",
  excludedCompanies: "",
  automation: "review",
  dailyLimit: 10,
  extra: "",
};
const emptySource = {
  kind: "folder",
  label: "",
  path: "",
  url: "",
  content: "",
  summary: "",
  role: "reference",
  enabled: true,
};
function AnswerRow({
  answer: a,
  arrival,
  job,
  editing,
  edit,
  setEdit,
  conflict,
  onStartEdit,
  onCancelEdit,
  onSaveEdit,
  onDiscardConflict,
  onRemove,
  onCopy,
}) {
  const arrived = useFamilyArrival(arrival, a.question);
  const pending = a.needsReview || !a.answer?.trim();
  const when = a.updatedAt || a.learnedAt;
  if (editing) return (
    <form className="answer-row una" onSubmit={(e) => { e.preventDefault(); onSaveEdit(); }}>
      <Field label={t("Pregunta", "Question")} value={edit.question} onChange={(e) => setEdit((d) => ({ ...d, question: e.target.value }))} />
      <Field label={t("Respuesta", "Answer")}><textarea rows="4" autoFocus value={edit.answer} onChange={(e) => setEdit((d) => ({ ...d, answer: e.target.value }))} /></Field>
      <label><input type="checkbox" className="h-cas" checked={edit.scope === "profile"} onChange={(e) => setEdit((d) => ({ ...d, scope: e.target.checked ? "profile" : "application" }))} />{t("Vale para cualquier candidatura", "Good for any application")}</label>
      {conflict && <p className="aviso">{t("Ha cambiado mientras la editabas. Ahora dice: ", "It changed while you were editing it. It now says: ")}{conflict.current.answer || t("nada", "nothing")} <button type="button" className="h-btn h-btn-s" onClick={onDiscardConflict}>{t("Dejar esa", "Keep that one")}</button></p>}
      <div className="fila"><button className="h-btn h-btn-1">{t("Guardar", "Save")}</button><button className="h-btn h-btn-0" type="button" onClick={onCancelEdit}>{t("Cancelar", "Cancel")}</button></div>
    </form>
  );
  return (
    <div className="answer-row" ref={arrived.ref} {...arrived.props}>
      <span className="sr-only" role="status">{arrived.message}</span>
      <div>
        <strong>{a.question}</strong>
        <FamilyLinks as="p">{a.answer || t("Sin respuesta", "No answer")}</FamilyLinks>
        <div className="answer-meta">
          {pending && <span className="aviso">{t("Por revisar", "To review")}</span>}
          <span>{a.scope === "profile" ? t("Para cualquier candidatura", "For any application") : job ? [job.title, job.company].filter(Boolean).join(", ") : t("De una candidatura", "From one application")}</span>
          {a.source && <span>{a.source}</span>}
          {when && <span>{shortDay(when)}</span>}
        </div>
      </div>
      <div className="answer-actions">
        <button type="button" className="h-btn h-btn-0 h-btn-s" onClick={onStartEdit}>{t("Editar", "Edit")}</button>
        <MenuButton label={t("Más acciones", "More actions")} items={[{ label: t("Copiar la respuesta", "Copy the answer"), onSelect: onCopy }, { label: "", separator: true }, { label: t("Eliminar", "Delete"), danger: true, onSelect: onRemove }]} />
      </div>
    </div>
  );
}
// The context as the form edits it (answers have their own endpoints and never travel in the draft).
const draftFromContext = (context) => {
  const { answers: _omit, ...rest } = context;
  return {
    ...rest,
    preferences: { ...defaults, ...context.preferences },
    letters: context.letters || [],
  };
};
const sections = [
  ["profile", "Quién soy", "Who I am"],
  ["preferences", "Lo que busco", "What I want"],
  ["instructions", "Instrucciones", "Instructions"],
  ["sources", "Fuentes", "Sources"],
  ["answers", "Respuestas", "Answers"],
  ["letters", "Cartas", "Letters"],
];
const ROLES = { cv: ["CV", "CV"], project: ["Proyecto", "Project"], education: ["Formación", "Education"], experience: ["Experiencia", "Work experience"], profile: ["Perfil profesional", "Professional profile"], reference: ["Otra referencia", "Other reference"] };
const PERSONAL = [["name", "Nombre completo", "Full name"], ["email", "Correo", "Email"], ["phone", "Teléfono", "Phone"], ["location", "Ciudad y país", "City and country"], ["linkedin", "LinkedIn", "LinkedIn"], ["portfolio", "Portfolio", "Portfolio"], ["github", "GitHub", "GitHub"], ["address", "Dirección", "Address"], ["postalCode", "Código postal", "Postcode"], ["workAuthorization", "Permiso de trabajo", "Work permit"], ["noticePeriod", "Cuándo puedes empezar", "When you can start"], ["languages", "Idiomas y nivel", "Languages and level"]];
export default function WorkspaceTab({
  context,
  address,
  onClearAddress,
  state,
  refresh,
  notify,
  changeContext,
  onDirty,
  creating,
  onCreating,
}) {
  const linkedSection = { source: "sources", answer: "answers", letter: "letters" }[address?.kind] || "profile";
  const [section, setSection] = useState(linkedSection),
    // answers ya no viaja dentro de `draft`: cada respuesta se añade, edita
    // o borra con su propio endpoint (ver más abajo) para que un "Guardar
    // cambios" nunca reenvíe una copia obsoleta por encima de una edición
    // más reciente hecha desde otra pestaña o por el asistente.
    [draft, setDraft] = useState(() => draftFromContext(context)),
    [answers, setAnswers] = useState([]),
    [answersLoading, setAnswersLoading] = useState(false),
    [onlyPending, setOnlyPending] = useState(false),
    [editingAnswerId, setEditingAnswerId] = useState(null),
    [answerEdit, setAnswerEdit] = useState(null),
    [answerConflict, setAnswerConflict] = useState(null),
    [recovering, setRecovering] = useState(false),
    [recoverReport, setRecoverReport] = useState(null),
    [personal, setPersonal] = useState(state.settings.personal),
    [profile, setProfile] = useState(state.profile),
    [dirty, setDirty] = useState(false),
    [busy, setBusy] = useState(false),
    [picking, setPicking] = useState(false),
    [source, setSource] = useState(emptySource),
    [showSource, setShowSource] = useState(false),
    [sourcePreview, setSourcePreview] = useState(null),
    [newName, setNewName] = useState(""),
    [newOpen, setNewOpen] = useState(!!creating),
    [question, setQuestion] = useState(""),
    [answerQuery, setAnswerQuery] = useState(""),
    [answer, setAnswer] = useState("");
  useEffect(() => { if (creating) { setNewOpen(true); onCreating?.(false); } }, [creating]);
  const linkedSource = address?.kind === "source" && context.sources?.find((item) => item.id === address.id);
  const previewSource = linkedSource?.enabled ? linkedSource : sourcePreview?.source;
  const arrived = useFamilyArrival(address?.kind === "context" ? address : null, context.name);
  const disabledSource = useFamilyArrival(linkedSource && !linkedSource.enabled ? address : null, linkedSource?.label);
  useEffect(() => {
    if (!address) return;
    setSection(linkedSection);
    setOnlyPending(false);
    setAnswerQuery("");
    setSourcePreview(null);
  }, [address, linkedSection]);
  const pendingSource = !!(
    source.label ||
    source.path ||
    source.url ||
    source.content ||
    source.summary
  );
  const pending =
    dirty || pendingSource || !!question || !!answer || !!newName || !!editingAnswerId;
  useUnsavedChanges(pending);
  useEffect(() => {
    onDirty(pending);
    return () => onDirty(false);
  }, [pending, onDirty]);
  // What the server had when the forms were last in step with it. A reload (the assistant worked meanwhile) moves the fields the
  // user has not touched to the new values and keeps the ones being edited; saving sends only what the user changed.
  const ctxBase = useRef(draftFromContext(context)),
    personalBase = useRef(state.settings.personal),
    profileBase = useRef(state.profile);
  useEffect(() => {
    const next = draftFromContext(context),
      prev = ctxBase.current;
    if (JSON.stringify(next) === JSON.stringify(prev)) return;
    ctxBase.current = next;
    setDraft((d) => rebaseContext(prev, next, d));
  }, [context]);
  useEffect(() => {
    const next = state.settings.personal,
      prev = personalBase.current;
    if (JSON.stringify(next) === JSON.stringify(prev)) return;
    personalBase.current = next;
    setPersonal((p) => rebaseForm(prev, next, p));
  }, [state.settings.personal]);
  useEffect(() => {
    const next = state.profile,
      prev = profileBase.current;
    if (next === prev) return;
    profileBase.current = next;
    setProfile((p) => (p === prev ? next : p));
  }, [state.profile]);
  useCopilotRefresh(() => { loadAnswers(); });
  // The Faustus copilot: the context and section open, and the fields being edited and not saved.
  useCopilotContext(() => {
    const changed = changedFields(ctxBase.current, draft);
    if (changed.preferences) changed.preferences = changedFields(ctxBase.current.preferences, draft.preferences);
    if (changed.letters) changed.letters = `${draft.letters.length} letters`;
    if (changed.sources) delete changed.sources;
    const personalChanged = changedFields(personalBase.current, personal);
    const profileChanged = profile !== profileBase.current;
    const unsaved = {
      ...clipFields(changed),
      ...(Object.keys(personalChanged).length ? { personal: clipFields(personalChanged) } : {}),
      ...(profileChanged ? { profile: clip(profile, 1500) } : {}),
    };
    const original = answers.find((a) => a.id === editingAnswerId);
    return {
      view: { page: "context", section, ...(editingAnswerId ? { answer_id: editingAnswerId } : {}) },
      editors: [
        dirty && Object.keys(unsaved).length && { kind: "context-edit", object_id: context.id, dirty: true, changed: Object.keys(unsaved), fields: unsaved },
        (question || answer) && { kind: "answer-new", object_id: null, dirty: true, fields: clipFields({ question, answer }) },
        editingAnswerId && answerEdit && { kind: "answer-edit", object_id: editingAnswerId, dirty: !original || JSON.stringify(changedFields(original, answerEdit)) !== "{}", fields: clipFields(answerEdit) },
        pendingSource && { kind: "source-new", object_id: null, dirty: true, fields: clipFields(source) },
        newName && { kind: "context-new", object_id: null, dirty: true, fields: { name: newName } },
      ].filter(Boolean),
    };
  });
  const set = (key, value) => {
    setDraft((d) => ({ ...d, [key]: value }));
    setDirty(true);
  };
  const pref = (key, value) =>
    set("preferences", { ...draft.preferences, [key]: value });
  // Respuestas: cada operación pasa por su propio endpoint y recarga la
  // lista; nunca viajan dentro del guardado general del contexto.
  const loadAnswers = async () => {
    setAnswersLoading(true);
    try {
      const res = await api.workspace(`/api/contexts/${context.id}/answers`);
      setAnswers(res.answers || []);
    } catch (e) {
      notify(e.message);
    } finally {
      setAnswersLoading(false);
    }
  };
  useEffect(() => {
    loadAnswers();
    setEditingAnswerId(null);
    setAnswerConflict(null);
    setRecoverReport(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [context.id]);
  const addAnswer = async () => {
    try {
      const res = await api.workspace(`/api/contexts/${context.id}/answers`, "POST", {
        entry: { question, answer },
      });
      setQuestion("");
      setAnswer("");
      await loadAnswers();
      notify(
        res.added ? t("Respuesta añadida", "Answer added") : t("Esa respuesta ya estaba", "That answer was already there"),
        "info",
      );
    } catch (e) {
      notify(e.message);
    }
  };
  const startAnswerEdit = (a) => {
    setEditingAnswerId(a.id);
    setAnswerEdit({ question: a.question, answer: a.answer, scope: a.scope });
    setAnswerConflict(null);
  };
  const saveAnswerEdit = async (a) => {
    try {
      await api.workspace(`/api/contexts/${context.id}/answers/${a.id}`, "PATCH", {
        ...answerEdit,
        ifRevision: a.revision ?? 0,
      });
      setEditingAnswerId(null);
      setAnswerEdit(null);
      setAnswerConflict(null);
      await loadAnswers();
      notify(t("Guardado", "Saved"), "info");
    } catch (e) {
      if (e.status === 409 && e.body?.conflict) {
        setAnswerConflict({ answerId: a.id, current: e.body.current });
      } else notify(e.message);
    }
  };
  const discardConflict = async () => {
    setAnswerConflict(null);
    setEditingAnswerId(null);
    await loadAnswers();
  };
  const removeAnswer = async (a) => {
    try {
      await api.workspace(`/api/contexts/${context.id}/answers/${a.id}`, "DELETE");
      await loadAnswers();
      notify(t("Eliminada", "Deleted"), "info");
    } catch (e) {
      notify(e.message);
    }
  };
  const runRecover = async (force) => {
    setRecovering(true);
    try {
      const report = await api.workspace(
        `/api/contexts/${context.id}/answers/recover${force ? "?force=1" : ""}`,
        "POST",
        {},
      );
      setRecoverReport(report);
      await loadAnswers();
      notify(report.added === 1 ? t("1 respuesta nueva", "1 new answer") : t(`${report.added || "Ninguna"} ${report.added ? "respuestas nuevas" : "respuesta nueva"}`, `${report.added || "No"} new answers`), "info");
    } catch (e) {
      notify(e.message);
    } finally {
      setRecovering(false);
    }
  };
  const answerKey = (s) =>
    String(s || "")
      .normalize("NFKC")
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLocaleLowerCase()
      .replace(/[¿?*]/g, "")
      .replace(/\s+/g, " ")
      .trim();
  const answerGroups = (() => {
    const q = answerQuery.toLocaleLowerCase();
    const visible = answers.filter((a) => {
      if (onlyPending && !(a.needsReview || !a.answer?.trim())) return false;
      return `${a.question} ${a.answer}`.toLocaleLowerCase().includes(q);
    });
    const byKey = new Map();
    for (const a of visible) {
      const k = answerKey(a.question);
      if (!byKey.has(k)) byKey.set(k, []);
      byKey.get(k).push(a);
    }
    return [...byKey.values()];
  })();
  const save = async () => {
    setBusy(true);
    try {
      // The context is replaced as a whole by the server: send the context as it is now with only the changed fields on top,
      // so an edit the assistant made meanwhile to a field the user did not touch survives.
      const fresh = (await api.state()).contexts.find((c) => c.id === context.id) || context;
      const { body, changed } = contextToSave(fresh, ctxBase.current, draft);
      if (changed.length) await api.workspace(`/api/contexts/${context.id}`, "PUT", body);
      const personalChanged = changedFields(personalBase.current, personal);
      if (Object.keys(personalChanged).length) await api.saveSettings({ personal: personalChanged });
      if (profile !== profileBase.current) await api.saveProfile(profile);
      await refresh();
      setDirty(false);
      notify(t("Guardado", "Saved"), "info");
    } catch (e) {
      notify(e.message);
    } finally {
      setBusy(false);
    }
  };
  const addSource = async (e) => {
    e.preventDefault();
    if (["file", "folder"].includes(source.kind) && !source.path.trim()) {
      notify(t("Elige antes un archivo o una carpeta.", "Choose a file or a folder first."));
      return;
    }
    setBusy(true);
    try {
      await api.workspace(
        `/api/contexts/${context.id}/sources`,
        "POST",
        source,
      );
      await refresh();
      setSource(emptySource);
      setShowSource(false);
      notify(t("Fuente añadida", "Source added"), "info");
    } catch (e) {
      notify(e.message);
    } finally {
      setBusy(false);
    }
  };
  const browseSource = async () => {
    setPicking(true);
    const kind = source.kind;
    try {
      const selected = await api.workspace("/api/sources/pick", "POST", { kind });
      if (!selected.cancelled) {
        setSource((s) => s.kind === kind ? {
          ...s,
          path: selected.path,
          label: s.label || selected.label,
        } : s);
      }
    } catch (e) {
      notify(e.message);
    } finally {
      setPicking(false);
    }
  };
  const sourceAction = async (s, action) => {
    try {
      if (action === "read")
        setSourcePreview(previous => ({ source: s, revision: (previous?.revision || 0) + 1 }));
      else {
        await api.workspace(
          `/api/contexts/${context.id}/sources/${s.id}`,
          action === "remove" ? "DELETE" : "PATCH",
          action === "remove" ? undefined : { enabled: !s.enabled },
        );
        await refresh();
      }
    } catch (e) {
      notify(e.message);
    }
  };
  const create = async (e) => {
    e.preventDefault();
    if (dirty || pendingSource || question || answer) {
      notify(t("Guarda tus cambios antes de crear otra búsqueda.", "Save your changes before creating another search."));
      return;
    }
    try {
      const c = await api.workspace("/api/contexts", "POST", { name: newName });
      await refresh();
      await changeContext(c.id, true);
    } catch (e) {
      notify(e.message);
    }
  };
  return (
    <div className="flex-col lleno">
      <div className="h-herr">
        <h1 className="h-crece truncar" ref={arrived.ref} {...arrived.props}>{context.name}</h1>
        <span className="sr-only" role="status">{arrived.message}</span>
        {dirty && <button type="button" className="h-btn h-btn-1" disabled={busy} onClick={save}>{t("Guardar", "Save")}</button>}
        <button type="button" className="h-btn" onClick={() => setNewOpen(!newOpen)}><Icon name="plus" />{t("Nueva búsqueda", "New search")}</button>
      </div>
      {newOpen && <form className="h-herr" onSubmit={create}>
        <input className="h-campo h-crece" autoFocus required aria-label={t("Nombre de la búsqueda", "Name of the search")} placeholder={t("Nombre, por ejemplo «Datos en Madrid»", "Name, for example “Data in Madrid”")} value={newName} onChange={(e) => setNewName(e.target.value)} />
        <button className="h-btn">{t("Crear", "Create")}</button><button type="button" className="h-btn h-btn-0" onClick={() => { setNewOpen(false); setNewName(""); }}>{t("Cancelar", "Cancel")}</button></form>}
      <div className="h-tabs" role="tablist" aria-label={t("Secciones", "Sections")}>
        {sections.map(([id, es, en]) => <button role="tab" type="button" aria-selected={section === id} key={id} onClick={() => { onClearAddress(); setSection(id); }}>{t(es, en)}{id === "sources" && context.sources?.length > 0 && ` (${context.sources.length})`}</button>)}
      </div>
      <div className="h-rueda cuerpo">
      <div className="context-editor" role="tabpanel">
        {section === "letters" && <LettersLibrary key={address?.kind === "letter" ? address.id : "library"} arrival={address?.kind === "letter" ? address : null} letters={draft.letters} onChange={(letters) => set("letters", letters)} notify={notify} />}
        {section === "profile" && (
          <>
            <div className="form-grid">
              {PERSONAL.map(([key, es, en]) => <Field key={key} label={t(es, en)} type={key === "email" ? "email" : "text"} value={personal[key] || ""} onChange={(e) => { setPersonal((p) => ({ ...p, [key]: e.target.value })); setDirty(true); }} />)}
            </div>
            <Field label={t("Trayectoria", "Career")}>
              <textarea rows="18" value={profile} onChange={(e) => { setProfile(e.target.value); setDirty(true); }} placeholder={t("Dónde has trabajado, qué hiciste y con qué resultado", "Where you have worked, what you did and with what result")} />
            </Field>
          </>
        )}
        {section === "preferences" && (
          <>
            <div className="form-grid">
              <Field label={t("Puestos", "Roles")} value={draft.preferences.roles} onChange={(e) => pref("roles", e.target.value)} placeholder={t("Ingeniera de datos, analista", "Data engineer, analyst")} />
              <Field label={t("Ciudades y países", "Cities and countries")} value={draft.preferences.locations} onChange={(e) => pref("locations", e.target.value)} placeholder={t("España, Unión Europea", "Spain, European Union")} />
              <Field label={t("En remoto", "Remote")}><select value={draft.preferences.remote} onChange={(e) => pref("remote", e.target.value)}>
                <option value="preferred">{t("Mejor en remoto", "Remote if possible")}</option><option value="only">{t("Solo en remoto", "Remote only")}</option><option value="any">{t("Me da igual", "Either way")}</option></select></Field>
              {[["hybrid", "Híbrido", "Hybrid"], ["onsite", "Presencial", "On site"], ["relocate", "Mudarte", "Moving home"]].map(([key, es, en]) => <Field label={t(es, en)} key={key}><select value={draft.preferences[key]} onChange={(e) => pref(key, e.target.value)}>
                <option value="ask">{t("Preguntarme", "Ask me")}</option><option value="yes">{t("Sí", "Yes")}</option><option value="no">No</option></select></Field>)}
              <Field label={t("Salario mínimo, bruto al año", "Lowest salary, gross per year")} type="number" min="0" value={draft.preferences.salaryMin ?? ""} onChange={(e) => pref("salaryMin", e.target.value === "" ? null : Number(e.target.value))} />
              <Field label={t("Salario al que aspiras", "Salary you aim for")} type="number" min="0" value={draft.preferences.salaryTarget ?? ""} onChange={(e) => pref("salaryTarget", e.target.value === "" ? null : Number(e.target.value))} />
              <Field label={t("Moneda", "Currency")}><select value={draft.preferences.currency} onChange={(e) => pref("currency", e.target.value)}>{["EUR", "USD", "GBP"].map((c) => <option key={c}>{c}</option>)}</select></Field>
              <Field label={t("Empresas que no quieres", "Companies you do not want")} value={draft.preferences.excludedCompanies} onChange={(e) => pref("excludedCompanies", e.target.value)} placeholder={t("Separadas por comas", "Separated by commas")} />
            </div>
            <Field label={t("Lo demás que importa", "Anything else that matters")}><textarea rows="3" value={draft.preferences.extra} onChange={(e) => pref("extra", e.target.value)} placeholder={t("Jornada, sectores, tecnologías, viajes", "Hours, sectors, technologies, travel")} /></Field>
            <h2>{t("Hasta dónde llega el asistente", "How far the assistant goes")}</h2>
            <div className="choice-list">
              {[["review", t("Revisar antes de enviar", "Review before sending"), t("Prepara los documentos y espera a que des cada candidatura por buena.", "It prepares the documents and waits for you to approve each application.")],
                ["automatic", t("Enviar sin preguntar", "Send without asking"), t("Envía las que cumplen lo que buscas y no tienen respuestas por revisar.", "It sends those that match what you want and have no answers to review.")]].map(([value, label, description]) => (
                <label className="choice" key={value}><input type="radio" name="automation" value={value} checked={draft.preferences.automation === value} onChange={() => pref("automation", value)} /><span><strong>{label}</strong><small>{description}</small></span></label>
              ))}
            </div>
            <div className="form-grid"><Field label={t("Como mucho, al día", "At most, per day")} type="number" min="1" max="100" value={draft.preferences.dailyLimit} onChange={(e) => pref("dailyLimit", Number(e.target.value))} /></div>
          </>
        )}
        {section === "instructions" && (
          <>
            <Field label={t("Nombre de la búsqueda", "Name of the search")} value={draft.name} onChange={(e) => set("name", e.target.value)} />
            <Field label={t("Instrucciones para el asistente", "Instructions for the assistant")}><textarea rows="18" value={draft.instructions} onChange={(e) => set("instructions", e.target.value)} placeholder={t("Qué puestos van antes, cómo contar tus proyectos, el tono de las cartas, qué evitar", "Which roles come first, how to tell your projects, the tone of the letters, what to avoid")} /></Field>
          </>
        )}
        {section === "answers" && (
          <>
            <div className="fila">
              <input type="search" className="h-campo h-crece" aria-label={t("Buscar respuestas", "Search answers")} placeholder={t("Buscar respuestas", "Search answers")} value={answerQuery} onChange={(e) => setAnswerQuery(e.target.value)} />
              <label><input type="checkbox" className="h-cas" checked={onlyPending} onChange={(e) => setOnlyPending(e.target.checked)} />{t("Solo por revisar", "Only to review")}</label>
              <button type="button" className="h-btn" disabled={recovering} title={t("Busca en los borradores guardados respuestas que no estén aquí", "Looks in the saved drafts for answers that are not here")} onClick={() => runRecover(false)}>{recovering ? t("Buscando", "Looking") : t("Traer de los borradores", "Bring from the drafts")}</button>
            </div>
            {recoverReport && (
              <section className="inline-panel">
                <p>{t(`${recoverReport.added} nuevas, ${recoverReport.skippedDuplicates} ya estaban y ${recoverReport.skippedDeleted} las habías eliminado. Miradas ${recoverReport.draftsScanned} de ${recoverReport.jobsScanned} candidaturas.`, `${recoverReport.added} new, ${recoverReport.skippedDuplicates} already here and ${recoverReport.skippedDeleted} you had deleted. Looked at ${recoverReport.draftsScanned} of ${recoverReport.jobsScanned} applications.`)}</p>
                {recoverReport.backup && <p className="tenue romper">{t("Copia de antes: ", "Copy from before: ")}{recoverReport.backup}</p>}
                {recoverReport.added === 0 && <div className="fila"><button type="button" className="h-btn h-btn-s" disabled={recovering} onClick={() => runRecover(true)}>{t("Mirar otra vez todas", "Look at all of them again")}</button></div>}
              </section>
            )}
            <div>
            {answerGroups.map((group) => {
              const rows = group.map((a) => (
                <AnswerRow key={a.id} answer={a} arrival={address?.kind === "answer" && address.id === a.id ? address : null} job={a.jobId ? state.jobs.find((j) => j.id === a.jobId) : null}
                  editing={editingAnswerId === a.id} edit={answerEdit} setEdit={setAnswerEdit} conflict={answerConflict?.answerId === a.id ? answerConflict : null}
                  onStartEdit={() => startAnswerEdit(a)} onCancelEdit={() => { setEditingAnswerId(null); setAnswerConflict(null); }} onSaveEdit={() => saveAnswerEdit(a)} onDiscardConflict={discardConflict} onRemove={() => removeAnswer(a)}
                  onCopy={async () => { try { await navigator.clipboard.writeText(a.answer); notify(t("Copiado", "Copied"), "info"); } catch { notify(t("El navegador no deja copiar. Selecciona el texto.", "The browser does not allow copying. Select the text.")); } }} />
              ));
              if (group.length === 1) return rows[0];
              return <details className="answer-variants" key={group[0].id} open={address?.kind === "answer" && group.some((a) => a.id === address.id) ? true : undefined}><summary>{group[0].question}<span className="tenue">, {t(`${group.length} versiones`, `${group.length} versions`)}</span></summary>{rows}</details>;
            })}
            {!answerGroups.length && <p className="tenue">{answersLoading ? t("Cargando…", "Loading…") : answers.length ? t("Ninguna respuesta coincide", "No answer matches") : t("Aquí van las preguntas que se repiten en los formularios.", "The questions that forms keep asking go here.")}</p>}
            </div>
            <form className="nueva-respuesta" onSubmit={(e) => { e.preventDefault(); void addAnswer(); }}>
              <Field label={t("Pregunta nueva", "New question")} value={question} onChange={(e) => setQuestion(e.target.value)} placeholder={t("¿Cuándo puedes empezar?", "When can you start?")} />
              <Field label={t("Tu respuesta", "Your answer")}><textarea rows="3" value={answer} onChange={(e) => setAnswer(e.target.value)} /></Field>
              <div className="fila"><button className="h-btn" disabled={!question.trim() || !answer.trim()}>{t("Añadir", "Add")}</button></div>
            </form>
          </>
        )}
        {section === "sources" && (
          <>
            <div className="fila"><h2 className="h-crece">{t("Lo que respalda tu trayectoria", "What backs up your career")}</h2>
              <button type="button" className="h-btn" aria-expanded={showSource} onClick={() => setShowSource(!showSource)}><Icon name="plus" />{t("Añadir fuente", "Add source")}</button></div>
            {showSource && (
              <form className="source-form" onSubmit={addSource}>
                <div className="form-grid">
                  <Field label={t("Tipo", "Type")}><select value={source.kind} disabled={picking} onChange={(e) => setSource((s) => ({ ...s, kind: e.target.value, path: "" }))}>
                    <option value="folder">{t("Carpeta", "Folder")}</option><option value="file">{t("Archivo", "File")}</option><option value="url">{t("Página web", "Web page")}</option><option value="note">{t("Nota", "Note")}</option></select></Field>
                  <Field label={t("Nombre", "Name")} required value={source.label} onChange={(e) => setSource((s) => ({ ...s, label: e.target.value }))} placeholder={t("CV en español", "CV in English")} />
                  <Field label={t("Qué es", "What it is")}><select value={source.role} onChange={(e) => setSource((s) => ({ ...s, role: e.target.value }))}>{Object.entries(ROLES).map(([v, l]) => <option key={v} value={v}>{t(...l)}</option>)}</select></Field>
                </div>
                {["file", "folder"].includes(source.kind) && (
                  <>
                    <div className="fila"><button type="button" className="h-btn" onClick={browseSource} disabled={picking}><Icon name={source.kind === "folder" ? "folder" : "file"} />{picking ? t("Elígelo en la ventana que se ha abierto", "Choose it in the window that has opened") : source.path ? t("Cambiar…", "Change…") : source.kind === "folder" ? t("Elegir carpeta…", "Choose folder…") : t("Elegir archivo…", "Choose file…")}</button><span className="tenue romper" role="status">{source.path}</span></div>
                    <details><summary>{t("Escribir la ruta", "Type the path")}</summary><Field label={t("Ruta en este PC", "Path on this PC")} value={source.path} disabled={picking} onChange={(e) => setSource((s) => ({ ...s, path: e.target.value }))} hint={t("PDF, DOCX, Markdown, texto y código", "PDF, DOCX, Markdown, text and code")} /></details>
                  </>
                )}
                {source.kind === "url" && <Field label={t("Enlace", "Link")} type="url" required value={source.url} onChange={(e) => setSource((s) => ({ ...s, url: e.target.value }))} placeholder="https://" />}
                {["note", "url"].includes(source.kind) && <Field label={source.kind === "url" ? t("Texto de la página", "Text of the page") : t("Nota", "Note")} hint={source.kind === "url" ? t("Pégalo aquí: la página no se descarga.", "Paste it here: the page is not downloaded.") : undefined}><textarea rows="6" required={source.kind === "note"} value={source.content} onChange={(e) => setSource((s) => ({ ...s, content: e.target.value }))} /></Field>}
                <Field label={t("Qué aporta", "What it adds")} value={source.summary} onChange={(e) => setSource((s) => ({ ...s, summary: e.target.value }))} />
                <div className="fila"><button className="h-btn h-btn-1" disabled={busy || picking}>{t("Guardar", "Save")}</button><button type="button" className="h-btn h-btn-0" onClick={() => setShowSource(false)}>{t("Cancelar", "Cancel")}</button></div>
              </form>
            )}
            {!context.sources?.length && !showSource && <p className="tenue">{t("Una carpeta de proyectos, un CV o el texto de tu perfil. El asistente las consulta cuando las necesita.", "A folder of projects, a CV or the text of your profile. The assistant looks at them when it needs to.")}</p>}
            <div>{context.sources?.map((s) => (
              <div className="source-row" key={s.id} ref={linkedSource?.id === s.id && !s.enabled ? disabledSource.ref : null} {...disabledSource.props}>
                {linkedSource?.id === s.id && <span className="sr-only" role="status">{disabledSource.message}</span>}
                <div><strong>{s.label}</strong> <span className="tenue">{t(...(ROLES[s.role] || ROLES.reference))}{!s.enabled && t(", apagada", ", off")}</span><small className="tenue romper">{s.path || s.url || t("Nota", "Note")}</small></div>
                <div className="source-actions">
                  <button type="button" className="h-btn h-btn-0 h-btn-s" disabled={!s.enabled} onClick={() => { onClearAddress(); sourceAction(s, "read"); }}>{t("Leer", "Read")}</button>
                  <MenuButton label={t("Más acciones", "More actions")} items={[{ label: s.enabled ? t("Apagar", "Turn off") : t("Encender", "Turn on"), onSelect: () => sourceAction(s, "toggle") }, { label: "", separator: true }, { label: t("Quitar", "Remove"), danger: true, onSelect: () => sourceAction(s, "remove") }]} />
                </div>
              </div>
            ))}</div>
            {context.sources?.length > 0 && <SourceSearch key={context.id} context={context} />}
            {previewSource && (
              <SourceReader key={previewSource.id + ":" + (linkedSource ? address.offset ?? "link" : sourcePreview.revision)}
                contextId={context.id} contextName={context.name} source={previewSource}
                arrival={linkedSource?.enabled ? address : null}
                onClose={() => { onClearAddress(); setSourcePreview(null); }} />
            )}
          </>
        )}
      </div>
      </div>
    </div>
  );
}
