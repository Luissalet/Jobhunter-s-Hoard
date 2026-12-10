const PARTS = { job: 1, context: 1, source: 2, answer: 2, letter: 2 };
const JOB_SECTIONS = new Set(["offer", "draft", "activity"]);
const FILE_OFFSET = /^offset:(0|[1-9]\d{0,14})$/;
const encode = (value) => encodeURIComponent(value).replace(/[!'()*]/g, (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase());
const validId = (id) => id && !/[\/\\\x00-\x1f]/.test(id) && id !== "." && id !== "..";

export const itemUri = (kind, ...ids) => "hoard://jobhunter/" + [kind, ...ids.map(encode)].join("/");
export const jobUri = (id) => itemUri("job", id);
export const jobAddress = (id, section) => jobUri(id) + (JOB_SECTIONS.has(section) ? "#section:" + section : "");
export const responseLocator = (id) => "response:" + id;
export const jobResponseAddress = (jobId, responseId) => jobUri(jobId) + "#" + responseLocator(responseId);
export const jobHash = (id) => "#/job/" + encode(id);

export function targetFromHash(hash = globalThis.location?.hash || "") {
  const match = /^#\/([^/?#]+)\/([^?#]+)(?:\?([^#]*))?$/.exec(hash);
  if (!match || !Object.hasOwn(PARTS, match[1])) return null;
  const [, kind, path, search] = match;
  const query = new URLSearchParams(search);
  try {
    const ids = path.split("/").map(decodeURIComponent);
    if (ids.length !== PARTS[kind] || !ids.every(validId)) return null;
    const locator = query.get("at");
    if (kind === "job") {
      const responseId = locator?.startsWith("response:") && locator.slice(9);
      if (validId(responseId)) return { kind, id: ids[0], section: "activity", responseId };
      const section = locator?.startsWith("section:") && locator.slice(8);
      return { kind, id: ids[0], section: JOB_SECTIONS.has(section) ? section : "offer" };
    }
    const offset = kind === "source" && FILE_OFFSET.exec(locator || "");
    return { kind, contextId: ids[0], id: ids.at(-1), ...(offset && { offset: Number(offset[1]) }) };
  } catch {
    return null;
  }
}

export const isPrivateJob = (job) => !!(job?.private || job?.archived || job?.status === "archived");
