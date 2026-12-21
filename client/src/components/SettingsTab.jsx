import { useEffect, useRef, useState } from "react";
import { api } from "../api.js";
import { Field } from "./WorkspaceTab.jsx";
import { familyCopy } from "../family.js";
import { useCopilotContext } from "../copilot-hooks.js";
import { changedFields, rebaseForm, scrubSettings } from "../copilot-context.js";
const presets = {
  mistral: ["Mistral", "https://api.mistral.ai/v1", "mistral-small-latest"],
  groq: ["Groq", "https://api.groq.com/openai/v1", "llama-3.3-70b-versatile"],
  openrouter: ["OpenRouter", "https://openrouter.ai/api/v1", ""],
  custom: ["Personalizado", "", ""],
};
export default function SettingsTab({ state, setState, notify }) {
  const [s, setS] = useState(state.settings),
    [busy, setBusy] = useState(false);
  const set = (k, v) => setS((p) => ({ ...p, [k]: v }));
  // The settings as the server had them when the form was last in step: a reload moves the fields the user has not touched, and
  // saving sends only the ones changed (the server merges them, so a saved search or a key set elsewhere is not overwritten).
  const base = useRef(state.settings);
  useEffect(() => {
    const next = state.settings,
      prev = base.current;
    if (JSON.stringify(next) === JSON.stringify(prev)) return;
    base.current = next;
    setS((p) => rebaseForm(prev, next, p));
  }, [state.settings]);
  const unsaved = () => {
    const { personal: _personal, ...options } = s;
    const { personal: _before, ...before } = base.current || {};
    return changedFields(before, options);
  };
  // The Faustus copilot: the fields being edited (the keys of the providers are never sent, only that one changed).
  useCopilotContext(() => {
    const changed = unsaved();
    return {
      view: { page: "settings" },
      editors: Object.keys(changed).length ? [{ kind: "app-settings", object_id: null, dirty: true, changed: Object.keys(changed), fields: scrubSettings(changed) }] : [],
    };
  });
  const save = async () => {
    setBusy(true);
    try {
      const options = unsaved();
      const settings = Object.keys(options).length ? await api.saveSettings(options) : state.settings;
      setState((prev) => ({ ...prev, settings }));
      notify("Ajustes guardados.", "info");
    } catch (e) {
      notify(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="flex-col lleno">
      <div className="h-herr"><h1 className="h-crece">{familyCopy("Ajustes", "Settings")}</h1>{Object.keys(unsaved()).length > 0 && <button type="button" className="h-btn h-btn-1" disabled={busy} onClick={save}>{familyCopy("Guardar", "Save")}</button>}</div>
      <div className="h-rueda cuerpo settings-editor">
      <section>
        <h2>{familyCopy("El modelo de esta app", "The model of this app")}</h2>
        <p>{familyCopy("Lo usan los botones que analizan y escriben. Un asistente conectado trae el suyo.", "Used by the buttons that analyse and write. A connected assistant brings its own.")}</p>
        <Field label="Motor de IA">
          <select
            value={s.provider}
            onChange={(e) => set("provider", e.target.value)}
          >
            <option value="openai">
              API compatible (Mistral, Groq, OpenRouter…)
            </option>
            <option value="ollama">Ollama en este equipo</option>
            <option value="gemini">Gemini</option>
          </select>
        </Field>
        {s.provider === "openai" && (
          <>
            <Field label="Proveedor">
              <select
                value={s.oaiPreset || "mistral"}
                onChange={(e) => {
                  const id = e.target.value,
                    p = presets[id];
                  setS((prev) => ({
                    ...prev,
                    oaiPreset: id,
                    ...(id === "custom"
                      ? {}
                      : { oaiBaseUrl: p[1], oaiModel: p[2] }),
                  }));
                }}
              >
                {Object.entries(presets).map(([id, p]) => (
                  <option value={id} key={id}>
                    {p[0]}
                  </option>
                ))}
              </select>
            </Field>
            <div className="form-grid">
              <Field
                label="URL de la API"
                value={s.oaiBaseUrl}
                onChange={(e) => set("oaiBaseUrl", e.target.value)}
              />
              <Field
                label="Modelo"
                value={s.oaiModel}
                onChange={(e) => set("oaiModel", e.target.value)}
              />
            </div>
            <Field
              label="Clave de API"
              type="password"
              autoComplete="off"
              value={s.oaiKey}
              onChange={(e) => set("oaiKey", e.target.value)}
            />
          </>
        )}
        {s.provider === "ollama" && (
          <div className="form-grid">
            <Field
              label="URL de Ollama"
              value={s.ollamaUrl}
              onChange={(e) => set("ollamaUrl", e.target.value)}
            />
            <Field
              label="Modelo local"
              value={s.ollamaModel}
              onChange={(e) => set("ollamaModel", e.target.value)}
            />
          </div>
        )}
        {s.provider === "gemini" && (
          <div className="form-grid">
            <Field
              label="Clave de Gemini"
              type="password"
              value={s.geminiKey}
              onChange={(e) => set("geminiKey", e.target.value)}
            />
            <Field
              label="Modelo de Gemini"
              value={s.geminiModel}
              onChange={(e) => set("geminiModel", e.target.value)}
            />
          </div>
        )}
        <p className="tenue">{familyCopy("Un proveedor externo recibe el perfil y las referencias de esa candidatura.", "An outside provider receives the profile and references of that application.")}</p>
      </section>
      <section>
        <h2>{familyCopy("Buscar ofertas", "Finding offers")}</h2>
        <div className="form-grid">
          <Field
            label="Adzuna App ID"
            value={s.adzunaAppId}
            onChange={(e) => set("adzunaAppId", e.target.value)}
          />
          <Field
            label="Adzuna App Key"
            type="password"
            value={s.adzunaAppKey}
            onChange={(e) => set("adzunaAppKey", e.target.value)}
          />
          <Field
            label="País de Adzuna"
            value={s.adzunaCountry}
            onChange={(e) => set("adzunaCountry", e.target.value)}
          />
          <Field
            label="Objetivo semanal de candidaturas"
            type="number"
            min="0"
            value={s.weeklyGoal}
            onChange={(e) => set("weeklyGoal", Number(e.target.value))}
          />
        </div>
      </section>
      <section>
        <h2>{familyCopy("Copia de seguridad", "Backup")}</h2>
        <p>{familyCopy("Lleva todo menos los archivos enlazados, que siguen en su carpeta.", "It has everything but the linked files, which stay in their folder.")}</p>
        <div className="form-actions">
          <a className="btn-ghost" href="/api/backup">
            Descargar copia
          </a>
          <label className="btn-ghost">
            Restaurar copia
            <input
              type="file"
              className="hidden"
              accept=".json"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                if (
                  !window.confirm(
                    "Restaurar sustituye los datos actuales por los de esta copia. ¿Continuar?",
                  )
                ) {
                  e.target.value = "";
                  return;
                }
                try {
                  await api.restore(JSON.parse(await file.text()));
                  window.location.reload();
                } catch (err) {
                  notify(err.message);
                }
                e.target.value = "";
              }}
            />
          </label>
        </div>
      </section>
      </div>
    </div>
  );
}
