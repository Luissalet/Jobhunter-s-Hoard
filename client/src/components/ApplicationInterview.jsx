import { useEffect, useRef, useState } from "react";
import { api } from "../api.js";
import { familyCopy } from "../family.js";
import { shortDay } from "../job-insights.js";
import { Decide, Marked } from "../proposals.jsx";
import Icon from "./Icon.jsx";
import InterviewNotes from "./InterviewNotes.jsx";
import { MenuButton } from "./Menu.jsx";

const GROUPS = [
  [["gap"], "No sale en tu perfil", "Not in your profile"], [["offer", "model"], "Por lo que piden", "From what they ask for"],
  [["you", "own"], "Sobre ti", "About you"], [["ask"], "Para preguntar tú", "For you to ask"],
];

function Question({ item, save, remove, list, changes }) {
  const [text, setText] = useState(item.answer || "");
  const kept = useRef(item.answer || "");
  useEffect(() => { if (item.answer !== kept.current) { setText((t) => (t === kept.current ? item.answer || "" : t)); kept.current = item.answer || ""; } }, [item.answer]);
  const ask = item.kind === "ask", gone = list.some((c) => c.op === "delete");
  return <article className="pregunta" data-falta={!ask && !item.answer ? "" : undefined}>
    <div className="fila arriba"><h4 className="h-crece">{gone ? <del>{item.question}</del> : item.question}</h4>
      <MenuButton label={familyCopy("Acciones de la pregunta", "Question actions")} className="h-btn h-btn-0 h-btn-s h-btn-i" items={[{ label: familyCopy("Quitar", "Remove"), onSelect: remove }]} /></div>
    {item.note && <p className="tenue">{item.note}</p>}
    {list.length > 0 ? <><div className="preserve-lines"><Marked text={item.answer || ""} list={list.filter((c) => c.path.endsWith("/answer"))} /></div><Decide list={list} changes={changes} /></>
      : !ask && <textarea rows={Math.min(8, Math.max(text ? 1 : 2, Math.ceil(text.length / 110) + text.split("\n").length - 1))} aria-label={familyCopy("Tu respuesta", "Your answer")} placeholder={familyCopy("Tu respuesta", "Your answer")} value={text} data-look="content"
        onChange={(e) => setText(e.target.value)} onBlur={() => { if (text !== kept.current) { kept.current = text; void save(text); } }} />}
  </article>;
}

/** What they will ask, with what in the profile answers it, and the way to practise it. */
export default function ApplicationInterview({ job, refresh, notify, arrival, changes, busy: outside, onModel }) {
  const [busy, setBusy] = useState(""), [adding, setAdding] = useState(""), [practice, setPractice] = useState(null);
  const url = "/api/jobs/" + encodeURIComponent(job.id) + "/interview/";
  const questions = (job.interviewQuestions || []).filter((q) => !q.removed);
  const added = changes.at("interview/questions").filter((c) => c.op === "insert");
  const cards = questions.filter((q) => q.kind !== "ask" && q.answer).length, open = questions.filter((q) => q.kind !== "ask" && !q.answer).length;
  const run = async (name, fn) => { setBusy(name); try { const out = await fn(); await refresh(); return out; } catch (e) { notify(e.message); return null; } finally { setBusy(""); } };
  const put = (list) => run("put", () => api.workspace(url + "questions", "POST", { questions: list }));
  useEffect(() => {
    if (!job.interviewPractice) return;
    let live = true;
    api.workspace(url + "practise", "POST", { look: true }).then((r) => live && setPractice(r.progress)).catch(() => {});
    return () => { live = false; };
  }, [job.id, job.interviewPractice?.subjectId]);
  const practise = async () => {
    const out = await run("practise", () => api.workspace(url + "practise", "POST", {}));
    if (!out) return;
    if (out.state === "empty") return notify(familyCopy("Escribe antes alguna respuesta.", "Write some answer first."));
    if (out.state === "unavailable") return notify(familyCopy("Hypatia no responde. Las preguntas siguen aquí.", "Hypatia does not answer. The questions are still here."));
    setPractice(out.progress);
    notify(out.changed ? familyCopy("Hypatia tiene las correcciones, para que las conserves o no.", "Hypatia has the corrections, for you to keep or not.") : familyCopy(`${out.practice.name} está al día en Hypatia.`, `${out.practice.name} is up to date in Hypatia.`), "info");
  };
  const uri = job.interviewPractice?.uri;
  return <>
    <div className="h-herr dentro">
      <button type="button" className={"h-btn" + (questions.length ? "" : " h-btn-1")} disabled={!!busy || outside} onClick={() => run("make", () => api.workspace(url + "questions", "POST", {}))}>{questions.length ? familyCopy("Actualizar con la oferta", "Update from the offer") : familyCopy("Preparar las preguntas", "Prepare the questions")}</button>
      <button type="button" className="h-btn h-btn-0" disabled={!!busy || outside} onClick={onModel}>{familyCopy("Más con el modelo", "More with the model")}</button>
      <span className="h-crece" />
      {practice && <span className="tenue solo-ancho">{familyCopy(`${practice.questions} en Hypatia, ${practice.dueToday} para hoy`, `${practice.questions} in Hypatia, ${practice.dueToday} due today`)}{practice.accuracy != null && familyCopy(`, ${Math.round(practice.accuracy * 100)} % de acierto`, `, ${Math.round(practice.accuracy * 100)}% right`)}</span>}
      {job.interviewPrep && <a className="h-btn h-btn-0" href={"/api/jobs/" + encodeURIComponent(job.id) + "/prep.html"} target="_blank" rel="noopener">{familyCopy("Guía para imprimir", "Guide to print")}</a>}
      {uri && <a className="h-btn h-btn-0" href={uri} data-hoard-thing={uri} data-hoard-title={job.interviewPractice.name} onClick={(e) => { e.preventDefault(); window.hoardGestures?.openThing?.({ uri }); }}>{familyCopy("Abrir en Hypatia", "Open in Hypatia")}</a>}
      {cards > 0 && <button type="button" className="h-btn h-btn-1" disabled={!!busy || outside} onClick={practise}>{uri ? familyCopy("Poner al día", "Bring up to date") : familyCopy(`Practicar ${cards}`, `Practise ${cards}`)}</button>}
    </div>
    {questions.length === 0 && added.length === 0 ? <div className="h-vacio"><b>{job.interviewAt ? familyCopy(`Entrevista ${shortDay(job.interviewAt)}`, `Interview ${shortDay(job.interviewAt)}`) : familyCopy("Sin preguntas todavía", "No questions yet")}</b><p>{familyCopy("Salen de lo que pide la oferta, con la línea de tu perfil que responde a cada una.", "They come from what the offer asks for, each with the line of your profile that answers it.")}</p></div>
      : <div className="entrevista">
        {open > 0 && <p className="aviso">{familyCopy(open === 1 ? "Falta una respuesta" : `Faltan ${open} respuestas`, open === 1 ? "One answer is missing" : `${open} answers are missing`)}</p>}
        {added.map((c) => <article key={c.id} className="pregunta"><h4><ins>{c.after?.question}</ins></h4><p className="preserve-lines">{c.after?.answer}</p><Decide list={[c]} changes={changes} /></article>)}
        {GROUPS.map(([kinds, es, en]) => { const list = questions.filter((q) => kinds.includes(q.kind)); return list.length > 0 && <section key={es}><h3>{familyCopy(es, en)}</h3>
          {list.map((q) => <Question key={q.id} item={q} list={changes.at("interview/questions/" + q.id)} changes={changes} save={(answer) => put([{ id: q.id, question: q.question, answer }])} remove={() => put([{ id: q.id, question: q.question, remove: true }])} />)}</section>; })}
        <form className="fila" onSubmit={(e) => { e.preventDefault(); if (adding.trim()) void put([{ question: adding.trim(), answer: "" }]).then(() => setAdding("")); }}>
          <input className="h-campo h-crece" value={adding} onChange={(e) => setAdding(e.target.value)} aria-label={familyCopy("Otra pregunta", "Another question")} placeholder={familyCopy("Otra pregunta que esperas", "Another question you expect")} />
          <button className="h-btn" disabled={!adding.trim() || !!busy}><Icon name="plus" />{familyCopy("Añadir", "Add")}</button></form>
      </div>}
    <InterviewNotes key={job.id} job={job} refresh={refresh} arrival={null} />
  </>;
}
