import { useState } from "react";
import { api } from "../api.js";
import { familyCopy as t, familyLanguage, useFamilyArrival } from "../family.js";
import FamilyMemorySearch from "./FamilyMemorySearch.jsx";
import { documentLocator, jobDocumentAddress } from "../family-address.js";
import { MenuButton } from "./Menu.jsx";
import Icon from "./Icon.jsx";
import ThingLink, { appName } from "./ThingLink.jsx";

export default function LinkedApplicationDocuments({ job, refresh, arrival, notify }) {
  const [panel, setPanel] = useState("");
  const [uri, setUri] = useState("");
  const [purpose, setPurpose] = useState("");
  const [busy, setBusy] = useState(false);
  const documents = job.familyRecords || [];
  const target = arrival?.documentLocator && documents.find(({ document }) => documentLocator(document) === arrival.documentLocator);
  const requested = useFamilyArrival(target ? arrival : null, target?.purpose || t("Documento de la candidatura", "Document of the application"));
  const endpoint = "/api/jobs/" + encodeURIComponent(job.id) + "/references";

  async function save(method, body) {
    setBusy(true);
    try {
      await api.workspace(endpoint, method, body);
      await refresh();
      return true;
    } catch (error) {
      notify(error.message);
      return false;
    } finally {
      setBusy(false);
    }
  }
  async function link(event) {
    event.preventDefault();
    if (await save("POST", { document: { uri: uri.trim() }, purpose: purpose.trim() || undefined })) { setUri(""); setPurpose(""); setPanel(""); }
  }
  const copy = (address) => navigator.clipboard.writeText(address).then(() => notify(t("Copiado", "Copied"), "info")).catch(() => notify(address, "info"));

  return <section aria-label={t("Documentos", "Documents")}>
    <div className="fila"><h3 className="h-crece">{t("Documentos", "Documents")}</h3>
      <MenuButton label={t("Añadir documento", "Add document")} items={[
        { label: t("Buscar en la memoria", "Search the memory"), onSelect: () => setPanel("memory") },
        { label: t("Con su dirección", "With its address"), onSelect: () => setPanel("address") }]}><Icon name="plus" /></MenuButton></div>
    {panel === "address" && <form className="inline-panel" onSubmit={link}>
      <label className="field"><span>{t("Dirección", "Address")}</span><input autoFocus placeholder="hoard://" value={uri} onChange={(event) => setUri(event.target.value)} /></label>
      <label className="field"><span>{t("Nombre", "Name")}</span><input value={purpose} onChange={(event) => setPurpose(event.target.value)} /></label>
      <div className="fila"><button className="h-btn h-btn-s" disabled={!uri.trim() || busy}>{t("Añadir", "Add")}</button><button type="button" className="h-btn h-btn-0 h-btn-s" onClick={() => setPanel("")}>{t("Cancelar", "Cancel")}</button></div>
    </form>}
    {panel === "memory" && <><FamilyMemorySearch language={familyLanguage()} application={job} onLinked={refresh} /><div className="fila"><button type="button" className="h-btn h-btn-0 h-btn-s" onClick={() => setPanel("")}>{t("Cerrar", "Close")}</button></div></>}
    {target && <span className="sr-only" role="status">{requested.message}</span>}
    {arrival?.documentLocator && !target && <p role="status">{t("Ese documento ya no está en la candidatura.", "That document is no longer in the application.")}</p>}
    {documents.length > 0 && <ul className="cosas">
      {documents.map((record) => {
        const { document, purpose: name } = record;
        const address = document.locator ? document.uri + "#" + encodeURIComponent(document.locator) : document.uri;
        return <li key={address} ref={record === target ? requested.ref : undefined} {...(record === target ? requested.props : {})}>
          <span className="h-crece truncar"><ThingLink uri={address} title={name || document.title} />{name && <small className="tenue">{appName(address)}</small>}</span>
          <MenuButton label={t("Más acciones de", "More actions for") + " " + (name || address)} items={[
            { label: t("Copiar la dirección", "Copy the address"), onSelect: () => void copy(jobDocumentAddress(job.id, document)) },
            { label: t("Quitar", "Remove"), danger: true, disabled: busy, onSelect: () => void save("DELETE", { document }) }]} />
        </li>;
      })}
    </ul>}
  </section>;
}
