import { FamilyLinks, familyCopy as t, familyLanguage, useFamilyArrival } from "../family.js";
import { useEffect, useRef, useState } from "react";
import { api } from "../api.js";
import Icon from "./Icon.jsx";

export default function SourceReader({ contextId, contextName, source, onClose, arrival }) {
  const request = useRef(0);
  const [file, setFile] = useState(source.kind === "folder" ? null : "");
  const [listing, setListing] = useState(null), [page, setPage] = useState(null);
  const [busy, setBusy] = useState(false), [failure, setFailure] = useState(null);
  const arrived = useFamilyArrival(arrival?.offset === undefined || source.kind === "folder" ? arrival : null, source.label);
  const fragment = useFamilyArrival(page && page.offset === arrival?.offset ? arrival : null, source.label);
  const base = `/api/contexts/${encodeURIComponent(contextId)}/sources/${encodeURIComponent(source.id)}`;

  async function load(target) {
    const ticket = ++request.current;
    setBusy(true); setFailure(null);
    try {
      const data = await api.workspace(target.kind === "files" ? `${base}/files`
        : `${base}/read?${new URLSearchParams({ file: target.file, offset: String(target.offset) })}`);
      if (ticket !== request.current) return;
      if (target.kind === "files") setListing(data);
      else setPage({ ...data, fileSelected: target.file, history: target.history });
    } catch (error) {
      if (ticket === request.current) setFailure({ message: error.message, target });
    } finally {
      if (ticket === request.current) setBusy(false);
    }
  }
  useEffect(() => {
    void load(source.kind === "folder" ? { kind: "files" } : { kind: "read", file: "", offset: arrival?.offset ?? 0, history: [] });
    return () => { request.current++; };
  }, [contextId, source.id]);

  function choose(nextFile) {
    setFile(nextFile); setPage(null);
    void load({ kind: "read", file: nextFile, offset: 0, history: [] });
  }
  function backToFiles() {
    request.current++; setFile(null); setPage(null); setFailure(null); setBusy(false);
  }
  const n = value => value.toLocaleString(familyLanguage() === "en" ? "en-GB" : "es-ES");
  return <section className="source-preview" ref={arrived.ref} {...arrived.props} aria-label={source.label + ", " + contextName}>
    <span className="sr-only" role="status">{arrived.message || fragment.message}</span>
    <div className="fila">
      {source.kind === "folder" && file !== null && <button type="button" className="h-btn h-btn-0 h-btn-i" aria-label={t("Volver a los archivos", "Back to the files")} title={t("Volver a los archivos", "Back to the files")} onClick={backToFiles}><Icon name="back" /></button>}
      <h3 className="h-crece romper">{file || source.label}</h3>
      <button type="button" className="h-btn h-btn-0 h-btn-i" aria-label={t("Cerrar", "Close")} title={t("Cerrar", "Close")} onClick={onClose}><Icon name="close" /></button>
    </div>
    {busy && <p role="status" className="tenue">{t("Leyendo", "Reading")}</p>}
    {failure && <div role="alert">
      <p>{failure.message}{page ? t(" Se conserva el fragmento anterior.", " The earlier passage stays.") : ""}</p>
      <button type="button" className="h-btn h-btn-s" disabled={busy} onClick={() => void load(failure.target)}>{t("Reintentar", "Retry")}</button>
    </div>}
    {file === null && listing && <>
      <ul className="llana">{listing.files.map(name => <li key={name}><button type="button" className="enlace" onClick={() => choose(name)}>{name}</button></li>)}</ul>
      {listing.truncated && <p className="tenue">{t("Hay más archivos de los que caben en la lista", "There are more files than fit in the list")}</p>}
      {!!listing.errors?.length && <p className="aviso">{t("No se han podido leer: ", "Could not be read: ")}{listing.errors.join(", ")}</p>}
    </>}
    {page && <>
      <p className="tenue romper">{[page.file || page.url, page.modifiedAt && new Date(page.modifiedAt).toLocaleString(familyLanguage() === "en" ? "en-GB" : "es-ES", { dateStyle: "medium", timeStyle: "short" }), page.extractedBy, page.notice, ...(page.extractionNotes || [])].filter(Boolean).join(". ")}</p>
      <div ref={fragment.ref} {...fragment.props}><pre data-look="content">{page.content?.includes("hoard://") ? <FamilyLinks as="span">{page.content}</FamilyLinks> : page.content || t("Aquí no hay texto.", "There is no text here.")}</pre></div>
      <div className="fila">
        <span className="h-crece tenue">{t(`Del carácter ${n(page.offset)}, de ${n(page.totalChars)}`, `From character ${n(page.offset)} of ${n(page.totalChars)}`)}</span>
        <button type="button" className="h-btn h-btn-s" disabled={busy || !page.history.length} onClick={() => void load({ kind: "read", file: page.fileSelected, offset: page.history.at(-1), history: page.history.slice(0, -1) })}>{t("Anterior", "Previous")}</button>
        <button type="button" className="h-btn h-btn-s" disabled={busy || page.nextOffset === null} onClick={() => void load({ kind: "read", file: page.fileSelected, offset: page.nextOffset, history: [...page.history, page.offset] })}>{t("Siguiente", "Next")}</button>
      </div>
    </>}
  </section>;
}
