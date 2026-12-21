import { useEffect, useState } from "react";
import { api } from "../api.js";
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
    load();
    const t = setInterval(load, 8000);
    return () => clearInterval(t);
  }, []);
  const copy = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
      notify("Copiado al portapapeles.", "info");
    } catch {
      notify("No se pudo copiar. Selecciona el texto y cópialo manualmente.");
    }
  };
  const prompt =
    "Usa Jubhunter's Hoard para consultar mis contextos y preferencias. Lee mi perfil y las fuentes pertinentes. Busca ofertas que encajen, lee su descripción con tu navegador y regístralas sin duplicados. Prepara cartas y respuestas basadas en mis datos reales. Respeta el modo de revisión del contexto. Registra cada intento y marca enviada solo cuando veas la confirmación del portal. Si falta información, deja la candidatura pendiente y continúa con otra.";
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
