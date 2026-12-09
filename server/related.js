// «Related across the family» on an application: what the other apps of the family keep about that company (analyses,
// papers, people).
//
// The question is built here, on the server, from the stored job; whatever the page sends besides the job's URI is
// ignored. Only the company name leaves the app: never the position, the description, the notes, the salary, the
// answers, the letters, the fit report, the status or the timeline of the application. The scope is imposed: always the
// personal sphere, whatever `scope` the request carries. A job without a company asks nothing.
import {
  related, openTarget, relatedScript, RELATED_PATH, OPEN_SUFFIX, SCRIPT_PATH, DEFAULT_LIMIT, MAX_LIMIT,
} from "./hoard-commons/fam-related.js";
import { getJob } from "./store.js";

export { RELATED_PATH, OPEN_SUFFIX, SCRIPT_PATH };
export const RELATED_SCOPE = Object.freeze({ sphere: "personal" });
const PREFIX = "hoard://jobhunter/job/";

const empty = (reason) => ({ ok: true, items: [], apps: [], terms: [], took_ms: 0, reason });
const one = (v) => (Array.isArray(v) ? v[0] : v);

/** The URI of a job (an offer and its application) in the family: hoard://jobhunter/job/<id>. */
export const jobUri = (id) => PREFIX + encodeURIComponent(String(id)).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);

/** The job id of a hoard://jobhunter/job/<id> URI, else null. */
export function jobIdOf(uri) {
  const text = String(uri ?? "").trim();
  if (!text.startsWith(PREFIX)) return null;
  const rest = text.slice(PREFIX.length);
  if (!rest || /[/#?]/.test(rest)) return null;
  try { return decodeURIComponent(rest); } catch { return null; }
}

/** The whole question about `job` sent to the family memory: its URI and the company name as title. No text at all. */
export function relatedQuery(job) {
  return { uri: jobUri(job.id), title: String(job.company || "").replace(/\s+/g, " ").trim(), text: null, scope: { ...RELATED_SCOPE } };
}

/** The job a request is about: `uri` (hoard://jobhunter/job/<id>) or `job` (<id>); null when it names none. */
export function jobOfRequest(query = {}) {
  const uri = String(one(query.uri) || "").trim();
  const id = uri ? jobIdOf(uri) : String(one(query.job) || "").trim() || null;
  return id ? getJob(id) : null;
}

/**
 * GET /api/family/related, /api/family/related/open and /api/family/related.js. Call it before installSpa.
 * `ask` / `open` default to the shared package's related() / openTarget() (tests pass fakes only when they must).
 */
export function installJobRelated(app, { ask = related, open = openTarget, timeoutS = 1.5 } = {}) {
  app.get(RELATED_PATH, async (req, res, next) => {
    try {
      res.set("Cache-Control", "no-store");
      const job = jobOfRequest(req.query || {});
      if (!job) return res.status(404).json({ ...empty("unknown_job"), ok: false });
      const question = relatedQuery(job);
      if (!question.title) return res.json(empty("no_company"));
      const wanted = Number(one(req.query.limit));
      const limit = Number.isFinite(wanted) && wanted > 0 ? Math.min(MAX_LIMIT, Math.trunc(wanted)) : DEFAULT_LIMIT;
      return res.json(await ask({ ...question, excludeApp: "jobhunter", limit, timeoutS }));
    } catch (error) { return next(error); }
  });
  app.get(RELATED_PATH + OPEN_SUFFIX, async (req, res) => {
    res.set("Cache-Control", "no-store");
    res.json(await open(one(req.query.uri), one(req.query.locator) || null, { timeoutS }));
  });
  app.get(SCRIPT_PATH, (req, res) => {
    res.set("Cache-Control", "no-cache").type("application/javascript").send(relatedScript());
  });
  return { installed: true, path: RELATED_PATH, script: SCRIPT_PATH };
}
