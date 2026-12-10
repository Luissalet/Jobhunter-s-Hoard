import { useState } from "react";
import { api } from "../api.js";
import { familyCopy } from "../family.js";
import Icon from "./Icon.jsx";

export default function PinApplication({ job, replaceJob, notify }) {
  const [saving, setSaving] = useState(false);
  const pinned = Boolean(job.pinned);
  const label = pinned ? familyCopy("Desfijar candidatura", "Unpin application") : familyCopy("Fijar candidatura", "Pin application");

  async function toggle() {
    setSaving(true);
    try {
      replaceJob(await api.workspace("/api/jobs/" + encodeURIComponent(job.id) + "/pin", "POST", { pinned: !pinned }));
    } catch {
      notify(familyCopy("No se pudo actualizar la candidatura fijada.", "Could not update the pinned application."));
    } finally {
      setSaving(false);
    }
  }

  return <button type="button" className="icon-button job-pin" title={label} aria-label={label + " " + job.title}
    aria-pressed={pinned} disabled={saving} onClick={toggle}>
    <Icon name="pin" fill={pinned ? "currentColor" : "none"} />
  </button>;
}
