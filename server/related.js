// «Related across the family» on an application: what the other apps of the family keep about that company (analyses,
// papers, people).
//
// The question is built here, on the server, from the stored job; whatever the page sends besides the job's URI is
// ignored. Only the company name leaves the app: never the position, the description, the notes, the salary, the
// answers, the letters, the fit report, the status or the timeline of the application. The scope spans all spheres
// with the current shared client, whatever `scope` the request carries. A job without a company asks nothing.
import * as famRelated from "./hoard-commons/fam-related.js";
import { getJob } from "./store.js";
import { isPrivateJob, jobUri } from "../client/src/family-address.js";
import { parse as parseFamilyUri } from "./hoard-commons/fam-open.js";

const { related, openTarget, relatedScript, RELATED_PATH, OPEN_SUFFIX, SCRIPT_PATH, DEFAULT_LIMIT, MAX_LIMIT } = famRelated;
export { RELATED_PATH, OPEN_SUFFIX, SCRIPT_PATH };
export const RELATED_SCOPE = famRelated.ALL_SCOPE ?? Object.freeze({ sphere: "personal" });
const PREFIX = "hoard://jobhunter/job/";

const empty = (reason) => ({ ok: true, items: [], apps: [], terms: [], took_ms: 0, reason });
const one = (v) => (Array.isArray(v) ? v[0] : v);

export { jobUri };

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
  return { uri: jobUri(job.id), title: String(job.company || "").replace(/\s+/g, " ").trim(), text: null, scope: RELATED_SCOPE };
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
export function installJobRelated(app, { ask = related, open = openTarget, timeoutS = 4 } = {}) {
  const inflight = new Map();
  app.get(RELATED_PATH, async (req, res, next) => {
    try {
      res.set("Cache-Control", "no-store");
      const job = jobOfRequest(req.query || {});
      if (!job) return res.status(404).json({ ...empty("unknown_job"), ok: false });
      if (isPrivateJob(job)) return res.json({ ...empty("declined"), ok: false });
      const question = relatedQuery(job);
      if (!question.title) return res.json(empty("no_company"));
      const wanted = Number(one(req.query.limit));
      const limit = Number.isFinite(wanted) && wanted > 0 ? Math.min(MAX_LIMIT, Math.trunc(wanted)) : DEFAULT_LIMIT;
      const key = JSON.stringify([question.uri, question.title, limit]);
      let pending = inflight.get(key);
      if (!pending) {
        pending = Promise.resolve(ask({ ...question, excludeApp: "jobhunter", limit, timeoutS })).finally(() => inflight.delete(key));
        inflight.set(key, pending);
      }
      return res.json(await pending);
    } catch (error) { return next(error); }
  });
  app.get(RELATED_PATH + OPEN_SUFFIX, async (req, res) => {
    res.set("Cache-Control", "no-store");
    const uri = one(req.query.uri);
    if (!parseFamilyUri(uri)) return res.json({ ok: false, reason: "invalid_uri" });
    return res.json(await open(uri, one(req.query.locator) || null, { timeoutS }));
  });
  app.get(SCRIPT_PATH, (req, res) => {
    res.set("Cache-Control", "no-cache").type("application/javascript").send(relatedScript());
  });
  return { installed: true, path: RELATED_PATH, script: SCRIPT_PATH };
}
