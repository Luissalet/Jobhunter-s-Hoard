// «Related across the family» on an application and «family links»: the routes, the minimal question (the company name
// and nothing else), the imposed scope, the guard, and the sheet mounting the element. The family memory is a stand-in
// hub; every company, note and figure here is invented.
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { startServer, json, post, root } from "./helpers.js";
import { startFakeHub } from "./fake-hub.js";
import { OWNERS } from "../server/hoard-commons/fam-services.js";
import * as famRelated from "../server/hoard-commons/fam-related.js";
import { FamilyRelated, FamilyLinks, relatedAttributes, jobUri, jobHash } from "../client/src/family.js";

import { targetFromHash } from "../client/src/family-address.js";

const RECALL = `${OWNERS.know}.mopple_recall`;
const allScopes = Object.hasOwn(famRelated, "ALL_SCOPE");
const SECRETS = ["Ingeniera de pruebas inventada", "Descripcion reservada", "Nota reservada", "45.000", "Villaficticia", "ofertas.example"];
const hit = (uri, title, extra = {}) => ({ uri, title, kind: "note", snippet: `${title} sobre Zebraquark`, scope: { sphere: "personal" }, ...extra });
let s, hub, job, bare;
const recalls = () => hub.state.calls.filter((c) => c.tool === "mopple_recall");

before(async () => {
  hub = await startFakeHub();
  s = await startServer({ env: { HOARD_HUB_URL: hub.url, HOARD_EVENTS: "0" } });
  job = (await post(`${s.base}/api/jobs`, { title: "Ingeniera de pruebas inventada", company: "Zebraquark  Industries", location: "Villaficticia",
    salary: "45.000 EUR", url: "https://ofertas.example/1", description: "Descripcion reservada", notes: "Nota reservada" })).body;
  bare = (await post(`${s.base}/api/jobs`, { title: "Puesto sin empresa", description: "Descripcion reservada" })).body;
  assert.ok(job?.id && bare?.id, JSON.stringify([job, bare]));
});
after(async () => { await s.stop(); await hub.stop(); });
beforeEach(() => { hub.state.calls.length = 0; hub.state.tools = {}; });

test("GET /api/family/related asks the memory with the company name only, in the imposed scope, and groups by app", async () => {
  hub.state.tools[RECALL] = () => ({ hits: [
    hit(jobUri(job.id), "Zebraquark Industries", { kind: "job" }),                          // the job itself
    hit("hoard://jobhunter/job/otro", "Otra candidatura de esta app"),                       // this app
    hit("hoard://coase/case/3", "Analisis de Zebraquark Industries"),
    hit("hoard://people/person/p1", "Contacto en Zebraquark"),
    hit("hoard://coase/case/4", "Otro analisis"),
    hit("hoard://kafka/document/5", "Documento de trabajo", { scope: { sphere: "work" } }),  // another scope
  ] });
  // the page tries to send more: a title, an excerpt and another scope; all of it is ignored
  const qs = new URLSearchParams({ uri: jobUri(job.id), title: "Nota reservada", text: "Descripcion reservada 45.000", scope: "work", limit: "6" });
  const r = await json(`${s.base}/api/family/related?${qs}`);
  assert.equal(r.status, 200);
  assert.equal(r.body.ok, true, r.text);
  assert.equal(recalls().length, 1);
  const args = recalls()[0].arguments;
  assert.equal(args.query, "Zebraquark Industries");
  if (allScopes) {
    assert.equal(args.scope_mode, "all");
    assert.equal(args.scope, undefined);
  } else {
    assert.deepEqual(args.scope, { sphere: "personal" });
  }
  const sent = JSON.stringify(hub.state.calls);
  for (const secret of SECRETS) assert.ok(!sent.includes(secret), `sent ${secret}`);
  assert.ok(!/reservad|ingenier|pruebas|https?:|EUR/i.test(sent), "the position, a note, the salary or an address left the app");
  assert.deepEqual(r.body.items.map((i) => i.uri), ["hoard://coase/case/3", "hoard://coase/case/4", "hoard://people/person/p1", ...(allScopes ? ["hoard://kafka/document/5"] : [])]);
  if (allScopes) assert.equal(r.body.items.at(-1).scope.sphere, "work");
  assert.deepEqual(r.body.apps.map((a) => [a.app, a.count]), [["coase", 2], ["people", 1], ...(allScopes ? [["kafka", 1]] : [])]);
});

test("the content of the application never travels, even after it changes (the guard on what leaves the app)", async () => {
  hub.state.tools[RECALL] = () => ({ hits: [] });
  const patched = await json(`${s.base}/api/jobs/${job.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ notes: "Nota reservada con cifra 45.000", description: "Descripcion reservada ampliada" }) });
  assert.ok(patched.status < 300, patched.text);
  const r = await json(`${s.base}/api/family/related?job=${encodeURIComponent(job.id)}&limit=3`);
  assert.equal(r.body.ok, true, r.text);
  for (const call of recalls()) {
    assert.equal(call.arguments.query, "Zebraquark Industries");
    if (allScopes) {
      assert.equal(call.arguments.scope_mode, "all");
      assert.equal(call.arguments.scope, undefined);
    } else {
      assert.deepEqual(Object.keys(call.arguments.scope), ["sphere"]);
    }
  }
  assert.ok(recalls().length >= 1);
  assert.ok(!/reservad|45\.000|ampliada/i.test(JSON.stringify(hub.state.calls)));
});

test("a job without a company, no job, an unknown job or a URI of another app asks nothing", async () => {
  hub.state.tools[RECALL] = () => ({ hits: [hit("hoard://coase/case/3", "No deberia verse")] });
  const none = await json(`${s.base}/api/family/related?uri=${encodeURIComponent(jobUri(bare.id))}`);
  assert.deepEqual([none.status, none.body.ok, none.body.items, none.body.reason], [200, true, [], "no_company"]);
  for (const qs of ["title=Zebraquark", "uri=hoard%3A%2F%2Fjobhunter%2Fjob%2Fnadie", "uri=hoard%3A%2F%2Fcoase%2Fcase%2F3&title=Zebraquark", "uri=hoard%3A%2F%2Fjobhunter%2Fcontext%2F1"]) {
    const r = await json(`${s.base}/api/family/related?${qs}`);
    assert.equal(r.status, 404, qs);
    assert.equal(r.body.reason, "unknown_job");
  }
  assert.equal(recalls().length, 0);
});

test("the memory failing answers ok:false with a reason, quickly", async () => {
  hub.state.tools[RECALL] = () => ({ __error: { status: 503, error: "memory is restarting" } });
  const started = Date.now();
  const r = await json(`${s.base}/api/family/related?job=${encodeURIComponent(job.id)}&limit=5`);
  assert.equal(r.status, 200);
  assert.equal(r.body.ok, false);
  assert.ok(["memory_error", "memory_unavailable", "timeout", "error"].includes(r.body.reason), r.body.reason);
  assert.ok(Date.now() - started < 2500);
});

test("the element and the links script are served; the open and describe routes answer", async () => {
  for (const [url, file, mark] of [["/api/family/related.js", "related.js", /customElements\.define\(TAG, HoardRelated\)/], ["/api/family/uri-links.js", "uri-links.js", /enhance/]]) {
    const js = await fetch(s.base + url);
    assert.equal(js.status, 200, url);
    assert.match(js.headers.get("content-type"), /javascript/);
    const text = await js.text();
    assert.equal(text, fs.readFileSync(new URL(`../server/hoard-commons/${file}`, import.meta.url), "utf8"));
    assert.match(text, mark);
  }
  const open = await json(`${s.base}/api/family/related/open?uri=hoard%3A%2F%2Fcoase%2Fcase%2F3`);
  assert.equal(open.status, 200);
  assert.equal(typeof open.body.ok, "boolean");
  assert.equal((await json(`${s.base}/api/family/open?uri=not-a-uri`)).status, 400);
  const described = await json(`${s.base}/api/family/open/describe?uri=hoard%3A%2F%2Fcoase%2Fcase%2F3`);
  assert.equal(described.status, 200);
  assert.deepEqual([described.body.app, described.body.kind, described.body.id], ["coase", "case", "3"]);
});

test("the routes sit behind the request guard", async () => {
  hub.state.tools[RECALL] = () => ({ hits: [] });
  const status = await new Promise((resolve, reject) => {
    const req = http.request({ host: "127.0.0.1", port: s.port, path: `/api/family/related?job=${encodeURIComponent(job.id)}&limit=4`,
      headers: { host: "evil.example", "sec-fetch-site": "cross-site", "sec-fetch-mode": "cors", "sec-fetch-dest": "empty" } },
    (res) => { res.resume(); res.on("end", () => resolve(res.statusCode)); });
    req.on("error", reject);
    req.end();
  });
  assert.ok(status >= 400, String(status));
  assert.equal(recalls().length, 0);
});

test("the sheet mounts <hoard-related> with the URI only, shows nothing without a company, and links family URIs", () => {
  const html = renderToStaticMarkup(createElement(FamilyRelated, { job: { id: "j 1", company: "Zebraquark Industries", notes: "Nota reservada" } }));
  assert.match(html, /<hoard-related uri="hoard:\/\/jobhunter\/job\/j%201" lang="es" limit="6"[^>]*><\/hoard-related>/);
  for (const word of ["Zebraquark", "reservada"]) assert.ok(!html.includes(word), word);
  assert.deepEqual(Object.keys(relatedAttributes("j 1")), ["uri", "lang", "limit"]);
  assert.equal(renderToStaticMarkup(createElement(FamilyRelated, { job: { id: "j2", company: "  " } })), "");
  const note = renderToStaticMarkup(createElement(FamilyLinks, { as: "p" }, "Ver hoard://coase/case/3"));
  assert.match(note, /<p data-family-links="">.*Ver hoard:\/\/coase\/case\/3.*<\/p>/);
  const sheet = fs.readFileSync(`${root}/client/src/components/ApplicationDetail.jsx`, "utf8");
  assert.match(sheet, /<FamilyRelated job=\{job\} container=\{relatedSection\} \/>/);
  assert.match(sheet, /<FamilyLinks as="p" className="preserve-lines">/);
  assert.equal(targetFromHash(jobHash("j 1")).id, "j 1");
});
