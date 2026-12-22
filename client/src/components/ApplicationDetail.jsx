import { useEffect, useRef, useState } from "react";
import { api, STATUSES, statusLabel } from "../api.js";
import SalaryRange from './SalaryRange.jsx';
import { Field } from "./WorkspaceTab.jsx";
import { modeLabel } from "./ApplicationsTab.jsx";
import Icon from "./Icon.jsx";
import { localDateValue, localDateTimeValue, nextDate, shortDay, wasSubmitted } from "../job-insights.js";
import { confirmDiscard, useUnsavedChanges } from "../useUnsavedChanges.js";
import { MenuButton } from "./Menu.jsx";
import ApplicationInterview from "./ApplicationInterview.jsx";
import { ChangedValue, Decide, Marked, ProposalsBar, useProposals } from "../proposals.jsx";
import { useCopilotContext } from "../copilot-hooks.js";
import { changedFields, rebaseForm, draftToSave, clip, clipFields } from "../copilot-context.js";
import EmployerResponseForm from './EmployerResponseForm.jsx';
import { newResponseDraft, responseLabel, responsePayload } from '../employer-response.js';
import ApplicationLabels from "./ApplicationLabels.jsx";
import ArchiveApplicationDraft from "./ArchiveApplicationDraft.jsx";
import PinApplication from "./PinApplication.jsx";
import ApplicationTasks from "./ApplicationTasks.jsx";
import FitComparison from "./FitComparison.jsx";
import AgendaMilestoneAction from "./AgendaMilestoneAction.jsx";
import { documentLocator, familyReferenceAddress, jobAddress, jobResponseAddress, jobUri } from "../family-address.js";
import CopyFamilyAddress from "./CopyFamilyAddress.jsx";
import ApplicationContacts from "./ApplicationContacts.jsx";
import LinkedApplicationDocuments from "./LinkedApplicationDocuments.jsx";
import PublishJobToMemory from "./PublishJobToMemory.jsx";
import { FamilyLinks, FamilyRelated, familyCopy, familyLanguage, useFamilyArrival, useRelatedCount } from "../family.js";


const IMPORTANCE_LABELS = { critical: familyCopy("Crítico", "Critical"), high: familyCopy("Alto", "High"), meaningful: familyCopy("Medio", "Medium"), preferred: familyCopy("Deseable", "Preferred"), low_signal: familyCopy("Bajo", "Low") };
const MATCH_LABELS = { strong: familyCopy("Sí", "Yes"), partial: familyCopy("En parte", "Partly"), missing: familyCopy("No", "No"), na: familyCopy("No aplica", "Not applicable") };

// The draft as the form shows it: the saved one, or the tailored texts when nothing was saved yet.
const draftOf = (job) =>
  job.application?.draft || {
    cvMarkdown: job.tailored?.cvMarkdown || "",
    letterMarkdown: job.tailored?.letterMarkdown || "",
    answers: [],
    missing: [],
    lang: job.lang || "es",
  };
const offerForm = (job) => ({ title: job.title, company: job.company || "", location: job.location || "", workMode: job.workMode || "unknown", salary: job.salary || "", url: job.url || "", description: job.description || "", appliedAt: localDateValue(job.appliedAt) });
export default function ApplicationDetail({ job, close, notify, refresh, replaceJob, arrival, onDirty }) {
  const relatedSection = useRef(null),
    [tab, setTab] = useState(arrival?.section || "offer"),
    [busy, setBusy] = useState(""),
    [notes, setNotes] = useState(job.notes || ""),
    [offerEdit, setOfferEdit] = useState(null),
    [draft, setDraft] = useState(() => draftOf(job)),
    [dirty, setDirty] = useState(false);
  const [responseDraft, setResponseDraft] = useState(newResponseDraft),
    [responseDirty, setResponseDirty] = useState(false),
    [responseError, setResponseError] = useState(''),
    [responseMessage, setResponseMessage] = useState('');
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  // What the server had when each form was last in step with it: a reload (the assistant worked meanwhile) moves the fields the
  // user has not touched to the new values and keeps the ones being edited; a save sends only what the user changed.
  const draftBase = useRef(draftOf(job)),
    notesBase = useRef(job.notes || ""),
    offerBase = useRef(null);
  const [salaryPending, setSalaryPending] = useState(false);
  const pending = dirty || notes !== (job.notes || "") || !!offerEdit || responseDirty || busy === 'response' || salaryPending;
  useUnsavedChanges(pending);
  const requestClose = () => {
    if (confirmDiscard(pending)) close();
  };
  useEffect(() => {
    const leave = (event) => { if (event.key === "Escape" && !event.defaultPrevented && !document.querySelector("dialog[open]") && !event.target.closest?.("input,textarea,select,[role=menu]")) requestClose(); };
    window.addEventListener("keydown", leave);
    return () => window.removeEventListener("keydown", leave);
  });
  useEffect(() => {
    onDirty?.(pending);
    return () => onDirty?.(false);
  }, [onDirty, pending]);
  useEffect(() => { if (arrival) setTab(arrival.section); }, [arrival]);
  const matchingResponse = arrival?.responseId && job.responses?.find(({ id }) => id === arrival.responseId);
  const matchingDocument = arrival?.documentLocator && job.familyRecords?.some(({ document }) =>
    documentLocator(document) === arrival.documentLocator);
  const matchingTask = arrival?.taskId && job.applicationTasks?.some(({ id }) => id === arrival.taskId);
  const arrived = useFamilyArrival(!matchingTask && !matchingResponse && !matchingDocument && !arrival?.interviewNotes && arrival?.section === tab ? arrival : null, job.title);
  const responseArrival = useFamilyArrival(matchingResponse && tab === "activity" ? arrival : null,
    matchingResponse ? responseLabel(matchingResponse.kind, familyLanguage()) : "");
  const relatedCount = useRelatedCount(relatedSection, tab === "offer" && !offerEdit);
  useEffect(() => {
    const next = draftOf(job),
      prev = draftBase.current;
    if (JSON.stringify(next) === JSON.stringify(prev)) return;
    draftBase.current = next;
    setDraft((d) => rebaseForm(prev, next, d));
  }, [job.application?.draft, job.tailored, job.lang]);
  useEffect(() => {
    const next = job.notes || "",
      prev = notesBase.current;
    if (next === prev) return;
    notesBase.current = next;
    setNotes((n) => (n === prev ? next : n));
  }, [job.notes]);
  useEffect(() => {
    if (!offerBase.current) return;
    const next = offerForm(job),
      prev = offerBase.current;
    if (JSON.stringify(next) === JSON.stringify(prev)) return;
    offerBase.current = next;
    setOfferEdit((o) => (o ? rebaseForm(prev, next, o) : o));
  }, [job]);
  // The Faustus copilot: this job, the dialog tab, and what has been typed and not saved yet.
  useCopilotContext(() => {
    const offerChanged = offerEdit ? Object.keys(changedFields(offerBase.current, offerEdit)) : [];
    const draftChanged = dirty ? Object.keys(changedFields(draftBase.current, draft)) : [];
    return {
      view: { job_id: job.id, detail_tab: tab },
      editors: [
        offerEdit && { kind: "job-offer", object_id: job.id, dirty: offerChanged.length > 0, changed: offerChanged, fields: clipFields(offerEdit) },
        notes !== (job.notes || "") && { kind: "job-notes", object_id: job.id, dirty: true, fields: { notes: clip(notes, 1500) } },
        dirty && { kind: "job-draft", object_id: job.id, dirty: true, changed: draftChanged, fields: { lang: draft.lang, cvMarkdown: clip(draft.cvMarkdown, 1500), letterMarkdown: clip(draft.letterMarkdown, 1500), answers: (draft.answers || []).map((a) => ({ question: a.question, answer: clip(a.answer, 300) })), missing: draft.missing } },
        responseDirty && { kind: 'employer-response', object_id: job.id, dirty: true, fields: clipFields({...responseDraft, timezone}) },
      ].filter(Boolean),
    };
  });
  const action = async (name, fn) => {
    setBusy(name);
    try {
      await fn();
      await refresh();
      notify(familyCopy("Guardado", "Saved"), "info");
    } catch (e) {
      notify(e.message);
    } finally {
      setBusy("");
    }
  };
  const edit = (key, value) => {
    setDraft((d) => ({ ...d, [key]: value }));
    setDirty(true);
  };
  async function saveResponse(event) {
    event.preventDefault();
    setBusy('response'); setResponseError(''); setResponseMessage('');
    try {
      const saved = await api.recordResponse(job.id, responsePayload(responseDraft, timezone));
      await refresh();
      setResponseDraft(newResponseDraft()); setResponseDirty(false);
      setResponseMessage(saved.applied ? familyCopy("Guardada", "Saved") : familyCopy("Ya estaba anotada con ese identificador.", "It was already noted with that identifier."));
    } catch (cause) {
      setResponseError(cause.message);
    } finally {
      setBusy('');
    }
  }
  const changes = useProposals(jobUri(job.id), { onApplied: refresh, onSelect: (path) => setTab(/^draft/.test(path) ? "draft" : /^interview/.test(path) ? "interview" : "offer") });
  const count = (start) => changes.waiting.filter((c) => start.some((s) => c.path === s || c.path.startsWith(s + "/"))).length;
  const proposed = { draft: count(["draft"]), interview: count(["interview", "interviewAt"]), activity: count(["tasks"]), offer: 0 };
  proposed.offer = changes.waiting.length - proposed.draft - proposed.interview - proposed.activity;
  const facts = changes.waiting.filter((c) => !/^(draft|interview|tasks)(\/|$)/.test(c.path));
  const status = (e) => action("status", () => api.patchJob(job.id, { status: e.target.value }));
  const next = nextDate(job), hasInterview = !!(job.interviewAt || job.interviewQuestions?.length || job.status === "interview" || proposed.interview);
  const tabs = [["offer", familyCopy("Oferta", "Offer")], ["draft", familyCopy("CV y carta", "CV and letter")], ["interview", familyCopy("Entrevista", "Interview")], ["activity", familyCopy("Actividad", "Activity")]];
  const text = (key, label, rows) => {
    const list = changes.at("draft/" + key);
    return <section className="escrito"><div className="fila"><h3 className="h-crece">{label}</h3>{!list.length && draft[key] && <small className="tenue">{draft[key].trim().split(/\s+/).length} {familyCopy("palabras", "words")}</small>}</div>
      {list.length ? <><Decide list={list} changes={changes} /><div className="h-hoja preserve-lines" data-look="content"><Marked text={draftOf(job)[key] || ""} list={list} /></div></>
        : <textarea className="h-hoja" data-look="content" aria-label={label} rows={rows} value={draft[key]} onChange={(e) => edit(key, e.target.value)} />}</section>;
  };
  return (
    <div className="flex-col lleno">
      <div className="h-herr" data-hoard-thing={jobUri(job.id)} data-hoard-type="task" data-hoard-title={[job.title, job.company].filter(Boolean).join(", ")}>
        <button type="button" className="h-btn h-btn-0 h-btn-i" onClick={requestClose} aria-label={familyCopy("Volver a la lista", "Back to the list")}><Icon name="back" /></button>
        <h1 className="h-crece truncar" id="application-title" ref={arrival?.section === "offer" ? arrived.ref : null} {...arrived.props} title={job.title}>{job.title}<span className="tenue">{job.company && "  " + job.company}</span></h1>
        <span className="sr-only" role="status">{arrived.message || responseArrival.message}</span>
        <select className="h-sel" aria-label={familyCopy("Estado de la candidatura", "Application status")} value={job.status} disabled={!!busy} onChange={status}>{STATUSES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</select>
        {(job.applyUrl || job.url) && <a className="h-btn" aria-label={familyCopy("Ver la oferta", "See the offer")} href={job.applyUrl || job.url} target="_blank" rel="noreferrer"><span className="solo-ancho">{familyCopy("Ver la oferta", "See the offer")}</span><Icon name="external" /></a>}
        <PinApplication job={job} replaceJob={replaceJob} notify={notify} />
        <MenuButton label={familyCopy("Más acciones", "More actions")} items={[
          { label: familyCopy("Editar los datos", "Edit the details"), onSelect: () => { setTab("offer"); offerBase.current = offerForm(job); setOfferEdit(offerForm(job)); } },
          { label: familyCopy("Copiar la dirección", "Copy the address"), onSelect: () => void navigator.clipboard.writeText(jobAddress(job.id, tab)).then(() => notify(familyCopy("Dirección copiada.", "Address copied."), "info")).catch(() => notify(jobAddress(job.id, tab), "info")) },
          { label: "", separator: true },
          { label: familyCopy("Eliminar la candidatura", "Delete the application"), danger: true, onSelect: async () => { if (!confirm(familyCopy(`¿Eliminar «${job.title}»? No se puede deshacer.`, `Delete “${job.title}”? This cannot be undone.`))) return; await api.deleteJob(job.id); close(); await refresh(); } }]} />
      </div>
      <ProposalsBar changes={changes} />
      <div className="h-tabs" role="tablist" aria-label={job.title}>
        {tabs.filter(([id]) => id !== "interview" || hasInterview || tab === "interview" || wasSubmitted(job)).map(([id, label]) => (
          <button key={id} type="button" role="tab" ref={arrival?.section === id && id !== "offer" ? arrived.ref : null} aria-selected={tab === id} onClick={() => setTab(id)}>{label}{proposed[id] > 0 && <span className="h-ins h-ins-on">{proposed[id]}</span>}</button>
        ))}
      </div>
      <div className="con-ficha">
        <div className="h-rueda cuerpo">
        <div hidden={tab !== "offer"}>
          {facts.map((c) => <section key={c.id} className="bloque"><h3>{c.label}</h3><ChangedValue list={[c]} changes={changes} show={(v) => c.path === "status" ? statusLabel(v) : c.path === "workMode" ? modeLabel(v) : Array.isArray(v) ? v.join(", ") : /At$/.test(c.path) ? shortDay(v) : typeof v === "boolean" ? familyCopy(v ? "sí" : "no", v ? "yes" : "no") : String(v)} /></section>)}
        </div>
        {tab === "offer" && (
          <>
            {tab === "offer" && relatedCount > 0 && <button type="button" className="h-btn h-btn-0" onClick={() => { relatedSection.current.scrollIntoView({ block: "center" }); relatedSection.current.focus({ preventScroll: true }); }}>{familyCopy("Lo que ya se sabe de la empresa", "What is already known about the company")} ({relatedCount})</button>}
            {offerEdit && <form className="bloque offer-editor" onSubmit={(e) => { e.preventDefault(); action("offer", async () => { const body = changedFields(offerBase.current, offerEdit); if ("appliedAt" in body) body.appliedAt = body.appliedAt ? body.appliedAt + "T12:00:00" : null; if (Object.keys(body).length) await api.patchJob(job.id, body); setOfferEdit(null); offerBase.current = null; }); }}>
              <div className="form-grid">
                <Field label={familyCopy("Puesto", "Role")} required value={offerEdit.title} onChange={(e) => setOfferEdit({ ...offerEdit, title: e.target.value })} />
                <Field label={familyCopy("Empresa", "Company")} value={offerEdit.company} onChange={(e) => setOfferEdit({ ...offerEdit, company: e.target.value })} />
                <Field label={familyCopy("Modalidad", "Work mode")}><select value={offerEdit.workMode} onChange={(e) => setOfferEdit({ ...offerEdit, workMode: e.target.value })}>{["remote", "hybrid", "onsite", "unknown"].map((mode) => <option key={mode} value={mode}>{modeLabel(mode)}</option>)}</select></Field>
                <Field label={familyCopy("Lugar", "Place")} value={offerEdit.location} onChange={(e) => setOfferEdit({ ...offerEdit, location: e.target.value })} />
                <Field label={familyCopy("Salario que publica", "Published salary")} value={offerEdit.salary} onChange={(e) => setOfferEdit({ ...offerEdit, salary: e.target.value })} />
                <Field label={familyCopy("Enviada el", "Sent on")} type="date" value={offerEdit.appliedAt} onChange={(e) => setOfferEdit({ ...offerEdit, appliedAt: e.target.value })} />
              </div>
              <Field label={familyCopy("Enlace", "Link")} type="url" value={offerEdit.url} onChange={(e) => setOfferEdit({ ...offerEdit, url: e.target.value })} />
              <Field label={familyCopy("Descripción", "Description")}><textarea rows="9" value={offerEdit.description} onChange={(e) => setOfferEdit({ ...offerEdit, description: e.target.value })} /></Field>
              <div className="fila"><button className="h-btn h-btn-1" disabled={!!busy || !offerEdit.title.trim()}>{familyCopy("Guardar", "Save")}</button><button className="h-btn h-btn-0" type="button" disabled={!!busy} onClick={() => { setOfferEdit(null); offerBase.current = null; }}>{familyCopy("Cancelar", "Cancel")}</button></div>
            </form>}
            {!offerEdit && <section className="bloque"><FamilyLinks as="p" className="preserve-lines">
                {job.description || familyCopy("Todavía sin descripción.", "No description yet.")}
              </FamilyLinks></section>}
            <section className="bloque">
              <div className="fila"><h3 className="h-crece">{familyCopy("Encaje", "Fit")}{job.fit && <b className="cifra">{job.fit.score}<small> / 100, {job.fit.decisionLabel.toLowerCase()}</small></b>}</h3>
                <button type="button" className="h-btn h-btn-s" disabled={!!busy} onClick={() => action("fit", () => api.fit(job.id))}>{busy === "fit" ? familyCopy("Analizando", "Analysing") : job.fit ? familyCopy("Volver a analizar", "Analyse again") : familyCopy("Analizar con el modelo", "Analyse with the model")}</button></div>
              {job.fit ? <>
                {job.fit.revision > 1 && <FitComparison key={job.id + ":" + job.fit.revision} jobId={job.id} matchLabels={MATCH_LABELS} />}
                <table className="h-tabla encaje"><colgroup><col style={{ width: "30%" }} /><col className="solo-ancho" style={{ width: 84 }} /><col style={{ width: 84 }} /><col /></colgroup>
                  <thead><tr><th>{familyCopy("Piden", "They ask for")}</th><th className="solo-ancho">{familyCopy("Peso", "Weight")}</th><th>{familyCopy("Cumples", "You meet it")}</th><th>{familyCopy("Lo que lo sostiene", "What supports it")}</th></tr></thead>
                  <tbody>{job.fit.criteria.map((c, n) => <tr key={n}><td title={c.jdSignal && `«${c.jdSignal}»`}>{c.requirement}</td><td className="tenue solo-ancho">{IMPORTANCE_LABELS[c.importance] || c.importance}</td>
                    <td className={{ strong: "bien", partial: "aviso", missing: "mal" }[c.match] || "tenue"}>{MATCH_LABELS[c.match] || c.match}</td><td>{c.cvEvidence}{c.gap && <span className="tenue">{c.cvEvidence && ". "}{c.gap}</span>}{c.mitigation && <span className="tenue">. {c.mitigation}</span>}</td></tr>)}</tbody></table>
                {job.fit.plan.length > 0 && <><h4>{familyCopy("Qué hacer", "What to do")}</h4><ol className="llana numerada">{job.fit.plan.map((s, n) => <li key={n}>{s}</li>)}</ol></>}
                {job.fit.downgraded.length > 0 && <p className="tenue">{familyCopy("Peso rebajado porque la oferta no lo dice: ", "Weight lowered because the offer does not say it: ")}{job.fit.downgraded.join(", ")}</p>}
              </> : job.scoreDetails ? <><p><b>{job.score} / 100</b>, {job.scoreDetails.verdict}</p><ul className="llana">{[...(job.scoreDetails.strengths || []), ...(job.scoreDetails.gaps || [])].map((s, n) => <li key={n}>{s}</li>)}</ul></>
                : <p className="tenue">{familyCopy("Cada cosa que piden, con lo que la sostiene en tu CV y lo que falta.", "Each thing they ask for, with what supports it in your CV and what is missing.")}</p>}
              {!job.fit && <button type="button" className="h-btn h-btn-0 h-btn-s" disabled={!!busy} onClick={() => action("score", () => api.score(job.id))}>{busy === "score" ? familyCopy("Puntuando", "Scoring") : familyCopy("Solo una nota rápida", "Just a quick score")}</button>}
            </section>
            {!offerEdit && <FamilyRelated job={job} container={relatedSection} />}
          </>
        )}
        <div hidden={tab !== "offer"}><SalaryRange key={job.id} job={job} refresh={refresh} onPending={setSalaryPending} /></div>
        {tab === "draft" && (
          <>
            <div className="h-herr dentro">
              <select className="h-sel" aria-label={familyCopy("Idioma", "Language")} value={draft.lang} onChange={(e) => edit("lang", e.target.value)}><option value="es">{familyCopy("En español", "In Spanish")}</option><option value="en">{familyCopy("En inglés", "In English")}</option></select>
              <button type="button" className="h-btn" disabled={!!busy || dirty} onClick={() => action("tailor", () => api.tailor(job.id, draft.lang))}>{busy === "tailor" ? familyCopy("Escribiendo", "Writing") : familyCopy("Escribir con el modelo", "Write with the model")}</button>
              <span className="h-crece" />
              {job.tailored?.cvMarkdown && <a className="h-btn h-btn-0" target="_blank" rel="noreferrer" href={`/api/jobs/${job.id}/cv.html`}>{familyCopy("Imprimir CV", "Print CV")}</a>}
              {job.tailored?.letterMarkdown && <a className="h-btn h-btn-0" target="_blank" rel="noreferrer" href={`/api/jobs/${job.id}/letter.html`}>{familyCopy("Imprimir carta", "Print letter")}</a>}
              {job.application?.draft && !dirty && <button type="button" className="h-btn" disabled={!!busy || !!draft.missing.length || job.application.approvedDraftAt === job.application.draft.savedAt} title={draft.missing.length ? familyCopy("Faltan datos por completar", "Some details are missing") : undefined} onClick={() => action("approve", () => api.workspace(`/api/jobs/${job.id}/approve`, "POST", {}))}>
                {job.application.approvedDraftAt === job.application.draft.savedAt ? familyCopy("Dada por buena", "Approved") : familyCopy("Dar por buena", "Approve")}</button>}
              {dirty && <button type="button" className="h-btn h-btn-1" disabled={!!busy} onClick={() => action("save", async () => {
                // The server replaces the whole draft: lay only the changed fields over the draft as it is now.
                const fresh = (await api.state()).jobs.find((j) => j.id === job.id) || job;
                await api.workspace(`/api/jobs/${job.id}/draft`, "PUT", draftToSave(draftOf(fresh), draftBase.current, draft));
                setDirty(false);
              })}>{familyCopy("Guardar", "Save")}</button>}
            </div>
            <div className="escritos">{text("cvMarkdown", "CV", 26)}{text("letterMarkdown", familyCopy("Carta", "Letter"), 16)}</div>
            <section className="bloque">
              <Field label={familyCopy("Lo que falta por saber, uno por línea", "What is still unknown, one per line")}><textarea rows="2" value={draft.missing.join("\n")} onChange={(e) => edit("missing", e.target.value.split("\n").filter(Boolean))} /></Field>
              {changes.at("draft/missing").length > 0 && <ChangedValue list={changes.at("draft/missing")} changes={changes} show={(v) => (Array.isArray(v) ? v.join(", ") : String(v))} />}
            </section>
            {(draft.answers.length > 0 || changes.at("draft/answers").length > 0) && <section className="bloque"><h3>{familyCopy("Preguntas del formulario", "Questions of the form")}</h3>
              {draft.answers.map((a, n) => <Field key={n} label={a.question} hint={a.source || undefined}><textarea rows="2" value={a.answer} onChange={(e) => edit("answers", draft.answers.map((x, k) => (k === n ? { ...x, answer: e.target.value } : x)))} /></Field>)}
              {changes.at("draft/answers").map((c) => <div key={c.id}><h4>{c.label}</h4><ChangedValue list={[c]} changes={changes} show={(v) => (v && typeof v === "object" ? v.answer : String(v))} /></div>)}
            </section>}
            <ArchiveApplicationDraft job={job} dirty={dirty} refresh={refresh} />
          </>
        )}
        {tab === "interview" && <ApplicationInterview job={job} refresh={refresh} notify={notify} arrival={arrival} changes={changes} busy={!!busy} onModel={() => action("prep", () => api.prep(job.id, draft.lang))} />}
        {tab === "activity" && (
          <>
            <ApplicationTasks job={job} refresh={refresh} arrival={arrival} />
            <section className="bloque"><h3>{familyCopy("Respuestas de la empresa", "Employer responses")}</h3>
              {!!arrival?.responseId && !matchingResponse && <p role="status">{familyCopy("La respuesta ya no está en esta candidatura.", "The response is no longer in this application.")}</p>}
              {(job.responses || []).map((r) => (
                <div className="activity-entry" key={r.id} ref={matchingResponse?.id === r.id ? responseArrival.ref : undefined} {...(matchingResponse?.id === r.id ? responseArrival.props : {})}>
                  <div className="fila"><b className="h-crece">{responseLabel(r.kind, familyLanguage())}</b><time className="tenue">{shortDay(r.receivedAt)}</time><CopyFamilyAddress address={jobResponseAddress(job.id, r.id)} actionLabel={familyCopy("Copiar enlace", "Copy link")} copiedLabel={familyCopy("Copiado", "Copied")} fieldLabel={familyCopy("Enlace de la respuesta", "Response address")} /></div>
                  <p className="preserve-lines" data-look="content">{r.evidence}</p>
                  {r.notes && <FamilyLinks as="p" className="tenue">{r.notes}</FamilyLinks>}
                  {r.source && <p className="tenue">{familyCopy("Origen", "Source")} <FamilyLinks as="span">{familyReferenceAddress(r.source)}</FamilyLinks></p>}
                </div>))}
              <EmployerResponseForm draft={responseDraft} timezone={timezone} busy={!!busy} error={responseError} message={responseMessage}
                onChange={value => {setResponseDraft(value); setResponseDirty(true); setResponseMessage('');}}
                onSubmit={saveResponse}/>
            </section>
            <section className="bloque"><div className="fila"><h3 className="h-crece">{familyCopy("Mensaje de seguimiento", "Follow-up message")}</h3><button type="button" className="h-btn h-btn-s" disabled={!!busy} onClick={() => action("followup", () => api.followup(job.id, draft.lang))}>{busy === "followup" ? familyCopy("Escribiendo", "Writing") : familyCopy("Escribir con el modelo", "Write with the model")}</button></div>
              {job.followup && <><h4>{job.followup.subject}</h4><p className="preserve-lines" data-look="content">{job.followup.body}</p></>}</section>
            {!!job.application?.attempts?.length && <section className="bloque"><h3>{familyCopy("Envíos del asistente", "Sendings by the assistant")}</h3>
              {job.application.attempts.map((a) => <div className="activity-entry" key={a.id}><div className="fila"><b className={"h-crece " + ({ blocked: "mal", unknown: "aviso" }[a.state] || "")}>{{ submitted: familyCopy("Enviada", "Sent"), blocked: familyCopy("Parada", "Blocked"), unknown: familyCopy("Por comprobar", "To be checked"), in_progress: familyCopy("En curso", "In progress") }[a.state]}</b><time className="tenue">{new Date(a.startedAt).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}</time></div>
                <p>{a.evidence || familyCopy("Sin resultado todavía. Antes de repetirlo, comprueba la web de la oferta.", "No result yet. Check the offer's site before trying again.")}</p>{a.notes && <FamilyLinks as="p">{a.notes}</FamilyLinks>}</div>)}</section>}
            <section className="bloque"><h3>{familyCopy("Recorrido", "History")}</h3><ul className="llana">{[...(job.history || [])].reverse().map((h, n) => <li key={n}><span className="fecha tenue">{shortDay(h.at)}</span>{statusLabel(h.status)}</li>)}</ul></section>
          </>
        )}
        </div>
        <aside className="ficha debajo h-panel">
          <section className="ficha-cuerpo"><h3>{familyCopy("Fechas", "Dates")}</h3>
            <Field label={familyCopy("Plazo para presentarte", "Application deadline")} type="date" value={job.deadlineAt || ""} disabled={!!busy} onChange={(event) => action("deadline", () => api.workspace("/api/jobs/" + encodeURIComponent(job.id) + "/deadline", "POST", { deadlineAt: event.target.value || null }))} />
            <Field label={familyCopy("Volver a mirarla", "Look at it again")} type="date" value={localDateValue(job.nextActionAt)} disabled={!!busy} onChange={(e) => action("date", () => api.patchJob(job.id, { nextActionAt: e.target.value || null }))} />
            <Field label={familyCopy("Entrevista", "Interview")} type="datetime-local" value={localDateTimeValue(job.interviewAt)} disabled={!!busy} onChange={(e) => action("interview", () => api.rescheduleInterview(job.id, e.target.value || null))} />
            {next?.late && <p className="mal">{next.label} {next.day}</p>}
            {(job.nextActionAt || job.interviewAt || job.deadlineAt || job.agendaSync) && <div className="enviar-agenda"><AgendaMilestoneAction job={job} kind="review" refresh={refresh} /><AgendaMilestoneAction job={job} kind="interview" refresh={refresh} /><AgendaMilestoneAction job={job} kind="deadline" refresh={refresh} /></div>}
          </section>
          <section className="ficha-cuerpo"><Field label={familyCopy("Notas", "Notes")}><textarea rows="4" value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
            {notes !== (job.notes || "") && <button type="button" className="h-btn h-btn-s" disabled={!!busy} onClick={() => action("notes", () => api.patchJob(job.id, { notes }))}>{familyCopy("Guardar notas", "Save notes")}</button>}</section>
          <div className="ficha-cuerpo"><ApplicationContacts job={job} refresh={refresh} notify={notify} /></div>
          <div className="ficha-cuerpo"><LinkedApplicationDocuments job={job} refresh={refresh} arrival={arrival} notify={notify} /></div>
          <div className="ficha-cuerpo"><ApplicationLabels job={job} replaceJob={replaceJob} notify={notify} /></div>
          {!!job.familyOfferSources?.length && <section className="ficha-cuerpo"><h3>{familyCopy("De dónde vino", "Where it came from")}</h3>
            <ul className="llana">{job.familyOfferSources.map(({ reference }) => { const address = reference.locator ? reference.uri + "#" + encodeURIComponent(reference.locator) : reference.uri; return <li key={address}><FamilyLinks as="span">{address}</FamilyLinks></li>; })}</ul></section>}
          <div className="ficha-cuerpo"><PublishJobToMemory job={job} /></div>
        </aside>
      </div>
    </div>
  );
}
