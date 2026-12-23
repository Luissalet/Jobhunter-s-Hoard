import { useEffect, useRef, useState } from "react";
import { api } from "../api.js";
import { FamilyLinks, familyCopy } from "../family.js";

const GROUPS = [
  [["gap"], "No sale en tu perfil", "Not in your profile"], [["offer", "model"], "Por lo que piden", "From what they ask for"],
  [["you", "own"], "Sobre ti", "About you"], [["ask"], "Para preguntar tú", "For you to ask"],
];

function Question({ item, save, remove, disabled }) {
  const [text, setText] = useState(item.answer || "");
  const kept = useRef(item.answer || "");
  useEffect(() => {
    const next = item.answer || "";
    if (next === kept.current) return;
    setText((now) => (now === kept.current ? next : now));
    kept.current = next;
  }, [item.answer]);
  const keep = async () => {
    if (text !== kept.current && await save(text)) kept.current = text;
  };
  return <div className="activity-entry">
    <strong>{item.question}</strong>
    {item.note && <p>{item.note}</p>}
    {item.kind !== "ask" && <label className="field">
      <span>{familyCopy("Tu respuesta", "Your answer")}</span>
      <textarea rows={Math.min(8, Math.max(2, Math.ceil(text.length / 70)))} value={text} onChange={(event) => setText(event.target.value)} onBlur={keep} />
    </label>}
    <div className="form-actions">
      <button type="button" className="btn-ghost" disabled={disabled} onClick={remove} aria-label={familyCopy("Quitar la pregunta: ", "Remove the question: ") + item.question}>
        {familyCopy("Quitar", "Remove")}
      </button>
    </div>
  </div>;
}

/** What they will probably ask, the answer written for each one, and the way to practise them. */
export default function InterviewQuestions({ job, refresh }) {
  const title = familyCopy("Preguntas de la entrevista", "Interview questions");
  const [busy, setBusy] = useState(false), [adding, setAdding] = useState(""), [message, setMessage] = useState(""), [progress, setProgress] = useState(null);
  const url = "/api/jobs/" + encodeURIComponent(job.id) + "/interview/";
  const questions = (job.interviewQuestions || []).filter((q) => !q.removed);
  const cards = questions.filter((q) => q.kind !== "ask" && q.answer).length;
  const open = questions.filter((q) => q.kind !== "ask" && !q.answer).length;
  const practice = job.interviewPractice;

  useEffect(() => {
    if (!practice) return undefined;
    let live = true;
    api.workspace(url + "practise", "POST", { look: true }).then((reply) => live && setProgress(reply.progress)).catch(() => {});
    return () => { live = false; };
  }, [job.id, practice?.subjectId]);

  const run = async (fn) => {
    setBusy(true);
    setMessage("");
    try {
      const out = await fn();
      await refresh();
      return out || true;
    } catch (error) {
      setMessage(error.message);
      return null;
    } finally {
      setBusy(false);
    }
  };
  const put = (list) => run(() => api.workspace(url + "questions", "POST", { questions: list }));
  const practise = async () => {
    const out = await run(() => api.workspace(url + "practise", "POST", {}));
    if (!out) return;
    if (out.state === "empty") return setMessage(familyCopy("Escribe antes alguna respuesta.", "Write an answer first."));
    if (out.state === "unavailable") return setMessage(familyCopy("La app de estudio no responde. Las preguntas siguen aquí.", "The study app does not answer. The questions are still here."));
    setProgress(out.progress);
    setMessage(out.changed
      ? familyCopy("Las correcciones esperan en la app de estudio.", "The corrections are waiting in the study app.")
      : familyCopy(`${out.practice.name} está al día en la app de estudio.`, `${out.practice.name} is up to date in the study app.`));
  };

  return <section aria-label={title}>
    <h3>{title}</h3>
    <div className="form-actions">
      <button type="button" className="btn-ghost" disabled={busy} onClick={() => run(() => api.workspace(url + "questions", "POST", {}))}>
        {questions.length ? familyCopy("Actualizar con la oferta", "Update from the offer") : familyCopy("Preparar las preguntas", "Prepare the questions")}
      </button>
      {cards > 0 && <button type="button" className="btn-ghost" disabled={busy} onClick={practise}>
        {practice ? familyCopy("Poner al día la práctica", "Bring practice up to date") : familyCopy(`Practicar ${cards}`, `Practise ${cards}`)}
      </button>}
      {practice?.uri && <FamilyLinks as="span">{practice.uri}</FamilyLinks>}
    </div>
    {progress && <p>{familyCopy(`${progress.questions} en práctica, ${progress.dueToday} para hoy`, `${progress.questions} in practice, ${progress.dueToday} due today`)}
      {progress.accuracy != null && familyCopy(`, ${Math.round(progress.accuracy * 100)} % de acierto`, `, ${Math.round(progress.accuracy * 100)}% right`)}</p>}
    {message && <p role="status">{message}</p>}
    {open > 0 && <p>{open === 1 ? familyCopy("Falta una respuesta", "One answer is missing") : familyCopy(`Faltan ${open} respuestas`, `${open} answers are missing`)}</p>}
    {GROUPS.map(([kinds, es, en]) => {
      const list = questions.filter((q) => kinds.includes(q.kind));
      return list.length > 0 && <div key={es}>
        <h4>{familyCopy(es, en)}</h4>
        {list.map((q) => <Question key={q.id} item={q} disabled={busy}
          save={(answer) => put([{ id: q.id, question: q.question, answer }])}
          remove={() => put([{ id: q.id, question: q.question, remove: true }])} />)}
      </div>;
    })}
    <form className="inline-panel" onSubmit={async (event) => {
      event.preventDefault();
      if (adding.trim() && await put([{ question: adding.trim(), answer: "" }])) setAdding("");
    }}>
      <label className="field"><span>{familyCopy("Otra pregunta que esperas", "Another question you expect")}</span>
        <input value={adding} onChange={(event) => setAdding(event.target.value)} /></label>
      <button type="submit" className="btn-ghost min-h-11" disabled={!adding.trim() || busy}>{familyCopy("Añadir pregunta", "Add question")}</button>
    </form>
  </section>;
}
