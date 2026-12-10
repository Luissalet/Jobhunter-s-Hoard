import { useRef, useState } from "react";
import { api } from "../api.js";
import { familyCopy, familyLanguage, useFamilyArrival } from "../family.js";
import TaskCommitment from "./TaskCommitment.jsx";
import { deadlineLabel } from "../job-insights.js";

const blank = { text: "", due: "" };

export default function ApplicationTasks({ job, refresh, arrival }) {
  const taskInput = useRef(null);
  const [form, setForm] = useState(blank);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const tasks = job.applicationTasks || [];
  const target = arrival?.taskId && tasks.find(({ id }) => id === arrival.taskId);
  const arrived = useFamilyArrival(target ? arrival : null, target?.text || "");

  async function change(body) {
    setSaving(true);
    setError(false);
    try {
      await api.applicationTasks(job.id, body);
      void refresh().catch(() => {});
      return true;
    } catch {
      setError(true);
      return false;
    } finally {
      setSaving(false);
    }
  }

  function cancelEdit() {
    setForm(blank);
    setEditing(null);
  }

  async function save(event) {
    event.preventDefault();
    if (await change({ action: editing ? "edit" : "add", taskId: editing || undefined,
      text: form.text, due: form.due || null })) cancelEdit();
  }

  return <section aria-label={familyCopy("Tareas de la candidatura", "Application tasks")}>
    <h3>{familyCopy("Tareas de la candidatura", "Application tasks")}</h3>
    <form className="form-grid" onSubmit={save}>
      <label className="field">
        <span>{familyCopy(editing ? "Editar tarea" : "Nueva tarea", editing ? "Edit task" : "New task")}</span>
        <input ref={taskInput} value={form.text} onChange={(event) => setForm({ ...form, text: event.target.value })} />
      </label>
      <label className="field">
        <span>{familyCopy("Fecha de la tarea (opcional)", "Task date (optional)")}</span>
        <input type="date" value={form.due} onChange={(event) => setForm({ ...form, due: event.target.value })} />
      </label>
      <div className="form-actions">
        <button type="submit" className="btn-ghost min-h-11" disabled={saving || !form.text.trim()}>
          {editing ? familyCopy("Guardar tarea", "Save task") : familyCopy("Añadir tarea", "Add task")}
        </button>
        {editing && <button type="button" className="text-action min-h-11" onClick={cancelEdit}>{familyCopy("Cancelar", "Cancel")}</button>}
      </div>
    </form>
    {error && <p role="alert">{familyCopy("No se pudo guardar el cambio de la tarea.", "Could not save the task change.")}</p>}
    {arrival?.taskId && !target && <p role="status">{familyCopy("Esta tarea ya no está en la candidatura.", "This task is no longer on the application.")}</p>}
    {target && <span className="sr-only" role="status">{arrived.message}</span>}
    {!tasks.length && <p className="supporting-copy">{familyCopy("Todavía no hay tareas.", "No tasks yet.")}</p>}
    <ul className="divide-y">
      {tasks.map((task) => <li className="py-2" key={task.id}
        ref={target === task ? arrived.ref : undefined} {...(target === task ? arrived.props : {})}>
        <div className="application-task-info">
          <label className="selection-toggle min-h-11">
            <input type="checkbox" checked={Boolean(task.doneAt)} disabled={saving}
              onChange={(event) => void change({ taskId: task.id, action: event.target.checked ? "complete" : "reopen" })} />
            <span className="break-words">{task.text}</span>
          </label>
          {task.due && <time dateTime={task.due}>{deadlineLabel(task.due, familyLanguage())}</time>}
        </div>
        <div className="form-actions">
          <button type="button" className="text-action min-h-11" disabled={saving} onClick={() => {
            setEditing(task.id);
            setForm({ text: task.text, due: task.due || "" });
            taskInput.current?.focus();
          }}>{familyCopy("Editar", "Edit")}</button>
          <button type="button" className="text-action min-h-11" disabled={saving} onClick={async () => {
            if (await change({ action: "remove", taskId: task.id }) && editing === task.id) cancelEdit();
          }}>{familyCopy("Quitar tarea", "Remove task")}</button>
        </div>
        <TaskCommitment jobId={job.id} task={task} contacts={job.familyContacts || []} refresh={refresh} />
      </li>)}
    </ul>
  </section>;
}
