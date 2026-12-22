import { useEffect, useRef, useState } from "react";
import { api } from "../api.js";
import { familyCopy } from "../family.js";
import Icon from "./Icon.jsx";
import { confirmDiscard, useUnsavedChanges } from "../useUnsavedChanges.js";
import { useOpenDialog } from "../useDialog.js";
import { useCopilotContext } from "../copilot-hooks.js";
import { clip } from "../copilot-context.js";
// What the form says after reading the pasted address, by how the fields were obtained.
const readNotes = {
  posting: ["Datos tomados de la ficha de la oferta. Revísalos antes de guardar.", "Filled in from the posting's own data. Check it before saving."],
  model: ["Datos extraídos del texto de la página por el modelo. Revísalos antes de guardar.", "Extracted from the page text by the model. Check it before saving."],
  page: ["La página no declara los datos de la oferta. Se ha copiado su título y su texto.", "The page does not state the posting's data. Its title and text were copied."],
  record: ["Datos tomados del registro de la otra aplicación. Completa lo que falte.", "Taken from the other app's record. Fill in what is missing."],
};

export default function AddJob({ contextId, close, onCreated, notify }) {
  const dialog = useRef(null),
    [job, setJob] = useState({
      title: "",
      company: "",
      url: "",
      description: "",
      deadlineAt: "",
      workMode: "unknown",
      contextId,
      source: "manual",
    }),
    [busy, setBusy] = useState(false),
    [reading, setReading] = useState(null);
  const pending = !!(job.title || job.company || job.url || job.description || job.deadlineAt);
  useUnsavedChanges(pending);
  const requestClose = () => {
    if (confirmDiscard(pending)) close();
  };
  useOpenDialog(dialog, requestClose);
  useEffect(() => {
    dialog.current.querySelector("input")?.focus();
  }, []);
  // A creation form: the typed fields reach the Faustus copilot, no object does.
  useCopilotContext(() => ({ editors: [{ kind: "job-new", object_id: null, dirty: pending, fields: { title: job.title, company: job.company, url: job.url, workMode: job.workMode, description: clip(job.description, 1500) } }] }));
  const set = (k, v) => setJob((s) => ({ ...s, [k]: v }));
  const address = job.url.trim();
  const familyAddress = address.startsWith("hoard://");
  const read = async () => {
    setReading({ loading: true });
    try {
      const result = await api.workspace("/api/offers/read", "POST", { address });
      if (result.state !== "read") {
        setReading({ error: familyCopy("No se encontró una oferta en esa dirección.", "No posting was found at that address.") });
        return;
      }
      // what the person already typed stays
      setJob((current) => ({ ...current, ...result.offer, contextId: current.contextId,
        ...Object.fromEntries(Object.entries(current).filter(([key, value]) => value && value !== "unknown" && value !== "manual" && key !== "url")),
        url: result.offer.url || "" }));
      setReading({ note: result.read_from, existing: result.existing, reference: result.reference });
    } catch (error) {
      setReading({ error: error.message });
    }
  };
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const fields = { ...job, url: familyAddress ? "" : job.url, applyUrl: familyAddress ? "" : job.applyUrl || job.url, deadlineAt: job.deadlineAt || null };
      const reference = reading?.reference;
      if (reference || familyAddress) {
        const saved = await api.workspace("/api/offers/capture", "POST", { address: reference?.uri || address, offer: fields, contextId, ...(reference && { reference }) });
        if (saved.state !== "saved") throw new Error(familyCopy("No se pudo guardar la oferta.", "The offer could not be saved."));
        onCreated(saved.job);
        return;
      }
      const j = await api.addJob(fields);
      onCreated(j);
    } catch (e) {
      notify(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
    <div className="dialog-scrim" aria-hidden="true" />
    <dialog
      ref={dialog}
      className="job-dialog"
      aria-labelledby="add-job-title"
      onCancel={(e) => {
        e.preventDefault();
        requestClose();
      }}
    >
      <form onSubmit={submit}>
        <div className="section-heading">
          <h2 id="add-job-title">Añadir una oferta</h2>
          <button
            type="button"
            className="icon-button"
            aria-label="Cerrar"
            onClick={requestClose}
          >
            <Icon name="close" />
          </button>
        </div>
        <p>
          Guarda la oferta. Tu asistente podrá leerla y preparar la candidatura
          desde aquí.
        </p>
        <div className="form-grid">
          <label className="field">
            <span>Puesto</span>
            <input
              required
              autoFocus
              value={job.title}
              onChange={(e) => set("title", e.target.value)}
            />
          </label>
          <label className="field">
            <span>Empresa</span>
            <input
              value={job.company}
              onChange={(e) => set("company", e.target.value)}
            />
          </label>
        </div>
        <label className="field">
          <span>Enlace a la oferta</span>
          <input
            type="text"
            inputMode="url"
            placeholder="https://… / hoard://links/link/…"
            value={job.url}
            onChange={(e) => { setReading(null); set("url", e.target.value); }}
          />
        </label>
        <div className="form-actions">
          <button type="button" className="btn-ghost min-h-11" disabled={!address || reading?.loading || busy} onClick={read}>
            {reading?.loading ? familyCopy("Leyendo la oferta…", "Reading the posting…") : familyCopy("Rellenar desde el enlace", "Fill in from the link")}
          </button>
          <span className="supporting-copy">{familyCopy("Acepta una página web o la dirección de un enlace guardado en otra aplicación.", "Takes a web page or the address of a link saved in another app.")}</span>
        </div>
        {reading?.note && <p role="status">{familyCopy(...readNotes[reading.note])}</p>}
        {reading?.existing && <p role="status">{familyCopy("Ya tienes esta oferta: ", "You already have this offer: ")}<strong>{reading.existing.title}</strong>. {familyCopy("Al guardar se abrirá la que ya existe.", "Saving opens the existing one.")}</p>}
        {reading?.error && <p role="alert">{reading.error}</p>}
        <label className="field">
          <span>Modalidad</span>
          <select
            value={job.workMode}
            onChange={(e) => set("workMode", e.target.value)}
          >
            <option value="unknown">Por confirmar</option>
            <option value="remote">Remoto</option>
            <option value="hybrid">Híbrido</option>
            <option value="onsite">Presencial</option>
          </select>
        </label>
        <label className="field">
          <span>{familyCopy("Fecha límite para presentarte", "Application deadline")}</span>
          <input type="date" value={job.deadlineAt} onChange={(event) => set("deadlineAt", event.target.value)} />
        </label>
        <label className="field">
          <span>Descripción de la oferta</span>
          <textarea
            rows="7"
            value={job.description}
            onChange={(e) => set("description", e.target.value)}
            placeholder="Responsabilidades, requisitos y condiciones…"
          />
        </label>
        <div className="form-actions">
          <button type="button" className="btn-ghost" onClick={requestClose}>
            Cancelar
          </button>
          <button className="btn-primary" disabled={busy}>
            {busy ? "Guardando…" : "Guardar oferta"}
          </button>
        </div>
      </form>
    </dialog>
    </>
  );
}
