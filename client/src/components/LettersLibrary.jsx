import { FamilyLinks, familyCopy as t, useFamilyArrival } from "../family.js";
import { useState } from "react";
import { renderLetter } from "../letter-templates.js";
import Icon from "./Icon.jsx";
import { MenuButton } from "./Menu.jsx";

export default function LettersLibrary({ letters, onChange, notify, arrival }) {
  const [selectedId, setSelectedId] = useState(arrival?.id || letters[0]?.id || ""),
    [puesto, setPuesto] = useState(""), [empresa, setEmpresa] = useState("");
  const selected = letters.find((letter) => letter.id === selectedId) || letters[0];
  const arrived = useFamilyArrival(selected?.id === arrival?.id ? arrival : null, selected?.name);
  const result = renderLetter(selected?.body || "", { puesto, empresa });
  const update = (key, value) => onChange(letters.map((letter) => letter.id === selected.id ? { ...letter, [key]: value } : letter));
  const add = () => {
    const id = crypto.randomUUID();
    onChange([...letters, { id, name: t("Nueva carta", "New letter"), lang: "es", body: "" }]);
    setSelectedId(id);
  };
  const copy = async () => {
    try { await navigator.clipboard.writeText(result.text); notify(t("Copiado", "Copied"), "info"); }
    catch { notify(t("El navegador no deja copiar. Selecciona el texto.", "The browser does not allow copying. Select the text.")); }
  };
  return <section className="letters-library" ref={arrived.ref} {...arrived.props}>
    <span className="sr-only" role="status">{arrived.message}</span>
    {selected ? <>
      <div className="fila">
        <select className="h-sel h-crece" aria-label={t("Carta", "Letter")} value={selected.id} onChange={(e) => setSelectedId(e.target.value)}>{letters.map((letter) => <option key={letter.id} value={letter.id}>{letter.name || t("Sin título", "Untitled")}</option>)}</select>
        <button type="button" className="h-btn" onClick={add} disabled={letters.length >= 50}><Icon name="plus" />{t("Nueva carta", "New letter")}</button>
        <MenuButton label={t("Más acciones", "More actions")} items={[{ label: t("Quitar esta carta", "Remove this letter"), danger: true, onSelect: () => { onChange(letters.filter((letter) => letter.id !== selected.id)); setSelectedId(""); } }]} />
      </div>
      <div className="form-grid"><label className="field"><span>{t("Nombre", "Name")}</span><input required maxLength="160" value={selected.name} onChange={(e) => update("name", e.target.value)} /></label><label className="field"><span>{t("Idioma", "Language")}</span><select value={selected.lang} onChange={(e) => update("lang", e.target.value)}><option value="es">Español</option><option value="en">English</option></select></label></div>
      <label className="field"><span>{t("Texto. {{puesto}} y {{empresa}} se cambian por los de cada oferta", "Text. {{puesto}} and {{empresa}} become the role and company of each offer")}</span><textarea rows="12" maxLength="20000" value={selected.body} onChange={(e) => update("body", e.target.value)} /></label>
      <h2>{t("Para una oferta", "For one offer")}</h2>
      <div className="form-grid"><label className="field"><span>{t("Puesto", "Role")}</span><input value={puesto} onChange={(e) => setPuesto(e.target.value)} /></label><label className="field"><span>{t("Empresa", "Company")}</span><input value={empresa} onChange={(e) => setEmpresa(e.target.value)} /></label></div>
      <FamilyLinks as="pre" className="h-hoja preserve-lines" data-look="content">{result.text}</FamilyLinks>
      <div className="fila"><button type="button" className="h-btn" disabled={!!result.missing.length || !result.text.trim()} onClick={copy}>{t("Copiar la carta", "Copy the letter")}</button>{result.missing.length > 0 && <span role="status" className="tenue">{t("Falta: ", "Missing: ")}{result.missing.join(", ")}</span>}</div>
    </> : <div><p className="tenue">{t("Una carta que sirva de base para varias ofertas, con el puesto y la empresa por rellenar.", "A letter to start from for several offers, with the role and the company to fill in.")}</p><div className="fila"><button type="button" className="h-btn h-btn-1" onClick={add}>{t("Escribir una carta", "Write a letter")}</button></div></div>}
  </section>;
}
