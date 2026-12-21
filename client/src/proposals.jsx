// What an agent proposes for an application, shown where it goes: kept or discarded one by one. The store is the family's.
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { familyCopy } from "./family.js";

let loading = null, shared = null;
const load = () => (loading ??= import(/* @vite-ignore */ new URL("/api/family/proposals.js", window.location.origin).href)
  .then((m) => (shared = m.default)).catch((error) => { loading = null; throw error; }));

/** `at("draft/cvMarkdown")` gives the waiting changes of one place. `onApplied` runs after something is kept or undone; `onSelect(path)` follows J and K. */
export function useProposals(uri, { onApplied, onSelect } = {}) {
  const [store, setStore] = useState(null), [turn, setTurn] = useState(0);
  const heard = useRef({}); heard.current = { onApplied, onSelect };
  useEffect(() => {
    if (!uri) { setStore(null); return; }
    let off = () => {}, gone = false;
    load().then((made) => { if (gone) return; const s = made.store(uri); setStore(s); off = s.subscribe(() => setTurn((n) => n + 1)); }).catch(() => {});
    const applied = () => heard.current.onApplied?.();
    const selected = (event) => heard.current.onSelect?.(event.detail?.change?.path || "");
    document.addEventListener("hoard-proposal-applied", applied);
    document.addEventListener("hoard-proposal-select", selected);
    return () => { gone = true; off(); document.removeEventListener("hoard-proposal-applied", applied); document.removeEventListener("hoard-proposal-select", selected); };
  }, [uri]);
  return useMemo(() => {
    const waiting = (store?.changes ?? []).filter((c) => c.status === "pending" || c.status === "stale");
    return {
      list: (store?.proposals ?? []).filter((p) => p.changes.length && (["open", "ready"].includes(p.status) || p.fresh)), waiting,
      busy: !!store?.busy, error: store?.error ?? "",
      at: (place) => waiting.filter((c) => c.path === place || c.path.startsWith(place + "/")),
      keep: (ids) => void store?.decide({ keep: ids }), discard: (ids) => void store?.decide({ discard: ids }), undo: () => void store?.undo(),
    };
  }, [store, turn]);
}

const name = (agent) => (agent ? agent[0].toUpperCase() + agent.slice(1) : familyCopy("Un agente", "An agent"));

export function ProposalsBar({ changes }) {
  return changes.list.map((p) => {
    const left = p.changes.filter((c) => c.status === "pending").map((c) => c.id), n = p.counts.total;
    return <div key={p.id} className="h-aviso" role="status">
      <span className="h-crece"><b>{familyCopy(`${name(p.agent)} propone ${n} ${n === 1 ? "cambio" : "cambios"}`, `${name(p.agent)} suggests ${n} ${n === 1 ? "change" : "changes"}`)}</b>
        {left.length !== n && ", " + (left.length ? familyCopy(`quedan ${left.length}`, `${left.length} left`) : familyCopy("ya decididos", "all decided"))}
        {(p.summary || p.request) && <span className="solo-ancho tenue">. {p.summary || p.request}</span>}
        {changes.error && <span className="mal">. {changes.error}</span>}</span>
      {left.length > 0 && <button type="button" className="h-btn h-btn-s" disabled={changes.busy} onClick={() => changes.keep(left)}>{familyCopy("Conservar todo", "Keep all")}</button>}
      {left.length > 0 && <button type="button" className="h-btn h-btn-0 h-btn-s" disabled={changes.busy} onClick={() => changes.discard(left)}>{familyCopy("Descartar todo", "Discard all")}</button>}
      {p.counts.kept + p.counts.discarded > 0 && <button type="button" className="h-btn h-btn-0 h-btn-s" disabled={changes.busy} onClick={changes.undo}>{familyCopy("Deshacer", "Undo")}</button>}
    </div>;
  });
}

const WHY = { changed: ["Ha cambiado después de la propuesta", "It changed after the proposal"], gone: ["Ya no existe", "It no longer exists"], ambiguous: ["El texto aparece en varios sitios", "The text is in several places"],
  already: ["Ya está así", "It is already like this"], dependency: ["Depende de un cambio que ya no encaja", "It depends on a change that no longer fits"] };

export function Decide({ list, changes }) {
  const pending = list.filter((c) => c.status === "pending").map((c) => c.id), stale = list.find((c) => c.status === "stale");
  return <div className="decidir">
    {[...new Set(list.map((c) => c.reason).filter(Boolean))].map((r) => <p key={r}>{r}</p>)}
    {stale && <p className="mal">{familyCopy(...(WHY[stale.stale_reason] ?? WHY.changed))}</p>}
    {pending.length > 0 && <div className="fila">
      <button type="button" className="h-btn h-btn-s" disabled={changes.busy} onClick={() => changes.keep(pending)}>{familyCopy("Conservar", "Keep")}</button>
      <button type="button" className="h-btn h-btn-0 h-btn-s" disabled={changes.busy} onClick={() => changes.discard(pending)}>{familyCopy("Descartar", "Discard")}</button></div>}
  </div>;
}

/** A text with what goes struck through and what comes beside it. */
export function Marked({ text = "", list }) {
  if (!shared || !list.length) return text;
  const whole = list.length === 1 && !list[0].anchor && typeof (list[0].after ?? "") === "string";
  const pieces = whole ? shared.words(text, list[0].after ?? "") : shared.segments(text, list).flatMap((p, i, all) => {
    const next = all[i + 1], before = all[i - 1];
    if (p.type === "del" && next?.type === "ins" && next.change === p.change) return shared.words(p.text, next.text);
    return p.type === "ins" && before?.type === "del" && before.change === p.change ? [] : [p];
  });
  return pieces.map((p, i) => (p.type === "same" ? <Fragment key={i}>{p.text}</Fragment> : p.type === "del" ? <del key={i}>{p.text}</del> : <ins key={i}>{p.text}</ins>));
}

/** A short value that would change: before struck, after beside it, and the decision. */
export function ChangedValue({ list, changes, show = String }) {
  if (!list.length) return null;
  const c = list[0], say = (v) => (v === null || v === undefined || v === "" ? "" : show(v));
  return <div className="cambio">{say(c.before) && <del>{say(c.before)}</del>} {c.op !== "delete" && <ins>{say(c.after)}</ins>}<Decide list={list} changes={changes} /></div>;
}
