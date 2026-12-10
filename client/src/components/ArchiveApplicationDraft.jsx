import { useState } from "react";
import { api } from "../api.js";
import { familyCopy, FamilyLinks } from "../family.js";

const parts = {
  cv: ["Archivar CV guardado", "Archive saved CV", "cvMarkdown"],
  letter: ["Archivar carta guardada", "Archive saved cover letter", "letterMarkdown"],
};

export default function ArchiveApplicationDraft({ job, dirty, refresh }) {
  const [delivery, setDelivery] = useState(null);
  const draft = job.application?.draft || job.tailored;
  const copies = (job.familyRecords || []).filter(({ draftKind }) => draftKind)
    .sort((a, b) => b.archivedAt.localeCompare(a.archivedAt));

  async function archive(kind) {
    setDelivery({ state: "sending" });
    try {
      const result = await api.workspace("/api/jobs/" + encodeURIComponent(job.id) + "/archive-draft", "POST", { kind });
      setDelivery(result);
      if (result.state === "archived") void refresh().catch(() => {});
    } catch {
      setDelivery({ state: "unconfirmed" });
    }
  }

  return <section aria-label={familyCopy("Copias en el archivo de documentos", "Copies in the document archive")}>
    <h3>{familyCopy("Copias en el archivo de documentos", "Copies in the document archive")}</h3>
    {dirty && <p className="supporting-copy">{familyCopy("Se archiva la versión guardada.", "The saved version will be archived.")}</p>}
    <div className="form-actions">
      {Object.entries(parts).map(([kind, [es, en, field]]) => <button key={kind} type="button" className="btn-ghost min-h-11"
        disabled={delivery?.state === "sending" || !draft?.[field]?.trim()} onClick={() => void archive(kind)}>
        {familyCopy(es, en)}
      </button>)}
    </div>
    {delivery?.state === "sending" && <p role="status">{familyCopy("Archivando…", "Archiving…")}</p>}
    {delivery?.state === "archived" && <p role="status">
      {familyCopy("Copia archivada.", "Copy archived.")}
      {!copies.some(({ document }) => document.uri === delivery.reference.uri) && <>
        {" "}<FamilyLinks as="span">{delivery.reference.uri}</FamilyLinks>
      </>}
    </p>}
    {delivery?.state === "empty" && <p role="status">{familyCopy("Guarda el borrador para archivar una copia.", "Save the draft to archive a copy.")}</p>}
    {delivery?.state === "unconfirmed" && <p role="alert">
      {familyCopy("El archivo de documentos no confirmó la copia.", "The document archive did not confirm the copy.")}
    </p>}
    {!!copies.length && <ul>
      {copies.map(({ document, draftKind }) => <li className="break-all" key={document.uri}>
        <strong>{draftKind === "cv" ? familyCopy("CV", "CV") : familyCopy("Carta", "Cover letter")}</strong>{" "}
        <FamilyLinks as="span">{document.uri}</FamilyLinks>
      </li>)}
    </ul>}
  </section>;
}
