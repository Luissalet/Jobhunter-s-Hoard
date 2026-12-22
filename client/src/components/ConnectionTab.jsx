import { useEffect, useState } from "react";
import { api } from "../api.js";
import { every } from "../../../server/hoard-commons/fast.js";
import { familyCopy } from "../family.js";
export default function ConnectionTab({ notify }) {
  const [connection, setConnection] = useState(null),
    [error, setError] = useState("");
  useEffect(() => {
    const load = () =>
      api
        .workspace("/api/agent/config")
        .then(setConnection)
        .catch((e) => setError(e.message));
    return every(8000, load);
  }, []);
  const copy = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
      notify(familyCopy("Copiado", "Copied"), "info");
    } catch {
      notify(familyCopy("El navegador no deja copiar. Selecciona el texto.", "The browser does not allow copying. Select the text."));
    }
  };
  const prompt = familyCopy(
    "Usa JobHunter para leer mis búsquedas, mi perfil y las fuentes que hagan falta. Busca ofertas que encajen, lee cada una en tu navegador y guárdalas sin repetir. Prepara el CV, la carta y las respuestas con mis datos de verdad. Respeta hasta dónde te deja llegar cada búsqueda. Anota cada intento y pon una candidatura como enviada solo cuando veas la confirmación. Si falta un dato, déjala pendiente y sigue con otra.",
    "Use JobHunter to read my searches, my profile and whatever sources you need. Find offers that fit, read each one in your browser and keep them without repeating any. Prepare the CV, the letter and the answers with my real details. Respect how far each search lets you go. Note every attempt and mark an application as sent only when you see the confirmation. If something is missing, leave it pending and go on with another.");
  return (
    <div className="flex-col lleno">
      <div className="h-herr"><h1 className="h-crece">{familyCopy("Conectar un asistente", "Connect an assistant")}</h1>
        {connection && <span className="tenue">{connection.lastCallAt ? familyCopy("Última consulta ", "Last call ") + new Date(connection.lastCallAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : familyCopy(`${connection.toolCount} herramientas`, `${connection.toolCount} tools`)}</span>}</div>
      <div className="h-rueda cuerpo">
        <section className="bloque"><div className="fila"><h2 className="h-crece">{familyCopy("Configuración MCP", "MCP configuration")}</h2>{connection && <button type="button" className="h-btn h-btn-1" onClick={() => copy(JSON.stringify(connection.config, null, 2))}>{familyCopy("Copiar", "Copy")}</button>}</div>
          <p className="tenue">{familyCopy("Se pega en cualquier asistente que admita servidores MCP locales. JobHunter tiene que estar abierto mientras trabaja.", "Paste it in any assistant that accepts local MCP servers. JobHunter has to be open while it works.")}</p>
          {error && <p role="alert" className="mal">{error}</p>}
          {connection ? <pre className="code-block">{JSON.stringify(connection.config, null, 2)}</pre> : <p className="h-carga">{familyCopy("Leyendo", "Reading")}</p>}</section>
        <section className="bloque"><div className="fila"><h2 className="h-crece">{familyCopy("Una petición para empezar", "A request to start with")}</h2><button type="button" className="h-btn" onClick={() => copy(prompt)}>{familyCopy("Copiar", "Copy")}</button></div>
          <p>{prompt}</p></section>
      </div>
    </div>
  );
}
