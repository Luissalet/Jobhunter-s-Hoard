import { useState } from "react";
import { api } from "../api.js";
import { FamilyLinks, familyCopy, familyLanguage, useFamilyArrival } from "../family.js";
import FamilyMemorySearch from "./FamilyMemorySearch.jsx";
import CopyFamilyAddress from "./CopyFamilyAddress.jsx";
import { documentLocator, jobDocumentAddress } from "../family-address.js";

export default function LinkedApplicationDocuments({ job, refresh, arrival }) {
  const [panel, setPanel] = useState("");
  const [uri, setUri] = useState("");
  const [purpose, setPurpose] = useState("");
  const [busy, setBusy] = useState("");
  const [feedback, setFeedback] = useState(null);
  const documents = job.familyRecords || [];
  const target = arrival?.documentLocator && documents.find(({ document }) =>
    documentLocator(document) === arrival.documentLocator);
  const requested = useFamilyArrival(target ? arrival : null,
    target?.purpose || familyCopy("Documento vinculado", "Linked document"));
  const endpoint = "/api/jobs/" + encodeURIComponent(job.id) + "/references";

  async function save(method, body, action) {
    setFeedback(null);
    setBusy(action);
    try {
      await api.workspace(endpoint, method, body);
      await refresh();
      setFeedback({ success: true, added: method === "POST" });
      return true;
    } catch (error) {
      setFeedback({ success: false, message: error.message });
      return false;
    } finally {
      setBusy("");
    }
  }

  async function link(event) {
    event.preventDefault();
    if (await save("POST", { document: { uri }, purpose: purpose.trim() || undefined }, "add")) {
      setUri("");
      setPurpose("");
      setPanel("");
    }
  }

  return <section aria-label={familyCopy("Documentos vinculados", "Linked documents")}>
    <h3>{familyCopy("Documentos vinculados", "Linked documents")}</h3>
    <div className="form-actions">
      <button type="button" className="btn-ghost min-h-11" aria-expanded={panel === "address"}
        onClick={() => setPanel(panel === "address" ? "" : "address")}>
        {familyCopy("Vincular por dirección", "Link by address")}
      </button>
      <button type="button" className="btn-ghost min-h-11" aria-expanded={panel === "memory"}
        onClick={() => setPanel(panel === "memory" ? "" : "memory")}>
        {familyCopy("Vincular desde memoria", "Link from memory")}
      </button>
    </div>
    {panel === "address" && <form className="inline-panel" onSubmit={link}>
      <label className="field">
        <span>{familyCopy("Dirección de familia", "Family address")}</span>
        <input value={uri} onChange={(event) => setUri(event.target.value)} />
      </label>
      <label className="field">
        <span>{familyCopy("Para qué sirve (opcional)", "Purpose (optional)")}</span>
        <input value={purpose} onChange={(event) => setPurpose(event.target.value)} />
      </label>
      <button className="btn-primary min-h-11" disabled={!uri.trim() || !!busy}>
        {busy === "add" ? familyCopy("Vinculando…", "Linking…") : familyCopy("Vincular documento", "Link document")}
      </button>
    </form>}
    {panel === "memory" && <FamilyMemorySearch language={familyLanguage()} application={job} onLinked={refresh} />}
    {feedback?.success && <p role="status">{feedback.added
      ? familyCopy("Documento vinculado.", "Document linked.")
      : familyCopy("Documento desvinculado.", "Document unlinked.")}</p>}
    {feedback && !feedback.success && <p role="alert">{familyCopy("No se pudo actualizar el vínculo.", "Could not update the link.")} {feedback.message}</p>}
    {target && <span className="sr-only" role="status">{requested.message}</span>}
    {arrival?.documentLocator && !target && <p role="status">
      {familyCopy("Este documento ya no está vinculado.", "This document is no longer linked.")}
    </p>}
    {!documents.length && <p className="supporting-copy">
      {familyCopy("Todavía no hay documentos vinculados.", "No linked documents yet.")}
    </p>}
    {!!documents.length && <ul className="divide-y">
      {documents.map((record) => {
        const { document, purpose } = record;
        const address = document.locator ? document.uri + "#" + encodeURIComponent(document.locator) : document.uri;
        return <li key={address} className="min-w-0 py-2"
          ref={record === target ? requested.ref : undefined} {...(record === target ? requested.props : {})}>
          {purpose && <strong className="break-words">{purpose}</strong>}
          <div className="break-all"><FamilyLinks as="span">{address}</FamilyLinks></div>
          <div className="form-actions">
            <CopyFamilyAddress address={jobDocumentAddress(job.id, document)}
              actionLabel={familyCopy("Copiar enlace al vínculo", "Copy address of this attachment")}
              copiedLabel={familyCopy("Enlace del vínculo copiado.", "Attachment address copied.")}
              fieldLabel={familyCopy("Enlace del vínculo", "Attachment address")} />
            <button type="button" className="text-action min-h-11" disabled={!!busy}
              onClick={() => void save("DELETE", { document }, address)}>
              {busy === address ? familyCopy("Desvinculando…", "Unlinking…") : familyCopy("Desvincular", "Unlink")}
            </button>
          </div>
        </li>;
      })}
    </ul>}
  </section>;
}
