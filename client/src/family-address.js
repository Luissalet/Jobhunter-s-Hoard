const PARTS = { job: 1, agenda: 1, context: 1, source: 2, answer: 2, letter: 2 };
const AGENDA_VIEWS = new Set(["today", "due", "interviews", "responses", "deadlines", "future", "unplanned"]);
const JOB_SECTIONS = new Set(["offer", "draft", "activity", "interview"]);
const FILE_OFFSET = /^offset:(0|[1-9]\d{0,14})$/;
const encode = (value) => encodeURIComponent(value).replace(/[!'()*]/g, (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase());
const validId = (id) => id && !/[\/\\\x00-\x1f]/.test(id) && id !== "." && id !== "..";

export const itemUri = (kind, ...ids) => "hoard://jobhunter/" + [kind, ...ids.map(encode)].join("/");
export const jobUri = (id) => itemUri("job", id);
export const interviewNotesLocator = "section:interview";
export const jobAddress = (id, section) => jobUri(id) + (JOB_SECTIONS.has(section) ? "#section:" + section : "");
export const responseLocator = (id) => "response:" + id;
export const jobResponseAddress = (jobId, responseId) => jobUri(jobId) + "#" + responseLocator(responseId);
export function documentLocator(document) {
  const bytes = new TextEncoder().encode(JSON.stringify([document.uri, document.locator || null]));
  const key = btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(""))
    .replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
  return "document:" + key;
}

export const jobDocumentAddress = (jobId, document) => jobUri(jobId) + "#" + documentLocator(document);
export const taskLocator = (id) => "task:" + id;
export const jobTaskAddress = (jobId, taskId) => jobUri(jobId) + "#" + taskLocator(taskId);
export const familyReferenceAddress = ({ uri, locator }) => locator ? uri + "#" + encodeURIComponent(locator) : uri;
export const jobHash = (id) => "#/job/" + encode(id);
export const agendaHash = (view) => "#/agenda/" + encode(view);
export const agendaAddress = (view) => itemUri("agenda", view);

export function targetFromHash(hash = globalThis.location?.hash || "") {
  const match = /^#\/([^/?#]+)\/([^?#]+)(?:\?([^#]*))?$/.exec(hash);
  if (!match || !Object.hasOwn(PARTS, match[1])) return null;
  const [, kind, path, search] = match;
  const query = new URLSearchParams(search);
  try {
    const ids = path.split("/").map(decodeURIComponent);
    if (ids.length !== PARTS[kind] || !ids.every(validId)) return null;
    const locator = query.get("at");
    if (kind === "agenda") return AGENDA_VIEWS.has(ids[0]) ? { kind, id: ids[0], agendaView: ids[0] } : null;
    if (kind === "job") {
      const from = query.get("from");
      const job = { kind, id: ids[0], ...(AGENDA_VIEWS.has(from) && { agendaView: from }) };
      if (locator?.startsWith("document:")) return { ...job, section: "offer", documentLocator: locator };
      const responseId = locator?.startsWith("response:") && locator.slice(9);
      if (validId(responseId)) return { ...job, section: "activity", responseId };
      const taskId = locator?.startsWith("task:") && locator.slice(5);
      if (validId(taskId)) return { ...job, section: "activity", taskId };
      if (locator === interviewNotesLocator) return { ...job, section: "interview", interviewNotes: true };
      const section = locator?.startsWith("section:") && locator.slice(8);
      return { ...job, section: JOB_SECTIONS.has(section) ? section : "offer" };
    }
    const offset = kind === "source" && FILE_OFFSET.exec(locator || "");
    return { kind, contextId: ids[0], id: ids.at(-1), ...(offset && { offset: Number(offset[1]) }) };
  } catch {
    return null;
  }
}

export const isPrivateJob = (job) => !!(job?.private || job?.archived || job?.status === "archived");
