// x-family.open: the Hub's own resolver turns a job's URI into the address that opens its sheet.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { root } from "./helpers.js";
import { agendaAddress, documentLocator, jobAddress, jobDocumentAddress, jobHash, jobResponseAddress, jobTaskAddress, jobUri, targetFromHash } from "../client/src/family-address.js";

const HUB = process.env.HOARD_HUB_DIR || path.resolve(root, "..", "Hoard Hub");
const manifest = JSON.parse(fs.readFileSync(path.join(root, "faustus-plugin.json"), "utf8"));

// [uri, path expected under the app's address]
const CASES = [
  ["hoard://jobhunter/job/j_1a2b", "/#/job/j_1a2b"],
  ["hoard://jobhunter/job/a%20b", "/#/job/a%20b"],
];

const RESOLVER = `
import json, sys
sys.path.insert(0, sys.argv[1])
from hoard_link.hub.open_uri import declared_patterns, resolve
data = json.loads(sys.stdin.read())
family = data["manifest"].get("x-family") or {}
patterns, errors = declared_patterns(family)
apps = [{"id": data["manifest"]["id"], "name": data["manifest"]["name"], "url": "http://app.test", "state": "running",
         "launchable": True, "family": family}]
print(json.dumps({"patterns": len(patterns), "errors": errors, "results": [resolve(c[0], c[1], apps) for c in data["cases"]]}))
`;

function hubResolve(t, cases) {
  const python = [".venv/Scripts/python.exe", ".venv/bin/python", "venv/Scripts/python.exe", "venv/bin/python"]
    .map((rel) => path.join(HUB, rel)).find((p) => fs.existsSync(p));
  if (!python || !fs.existsSync(path.join(HUB, "hoard_link", "hub", "open_uri.py"))) {
    t.skip("the Hub repository (with its venv) is not next to this one; set HOARD_HUB_DIR");
    return null;
  }
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "jobhunt-open-uri-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.writeFileSync(path.join(dir, "resolve_with_hub.py"), RESOLVER);
  const out = spawnSync(python, [path.join(dir, "resolve_with_hub.py"), HUB], { input: JSON.stringify({ manifest, cases }), encoding: "utf8", cwd: dir, timeout: 120000 });
  assert.equal(out.status, 0, out.stderr);
  return JSON.parse(out.stdout);
}

test("the declared pattern is valid for the Hub", (t) => {
  const answer = hubResolve(t, []);
  if (!answer) return;
  assert.deepEqual(answer.errors, []);
  assert.equal(answer.patterns, 11);
});

test("declared addresses open the application, workspace records and supported locators", (t) => {
  const document = { uri: "hoard://kafka/document/sample", locator: "page:8" };
  const cases = [...CASES.map(([uri]) => [uri, null]), ["hoard://jobhunter/context/c1", null],
    [jobAddress("j_1a2b", "activity"), null], [jobAddress("a b", "draft"), null],
    [jobResponseAddress("j_1a2b", "r1"), null], [jobTaskAddress("j_1a2b", "t1"), null], [jobDocumentAddress("j_1a2b", document), null], [agendaAddress("deadlines"), null], ["hoard://jobhunter/source/c1/s1", "offset:30"],
    ["hoard://jobhunter/answer/c1/a1", null], ["hoard://jobhunter/letter/c1/l1", null]];
  const answer = hubResolve(t, cases);
  if (!answer) return;
  CASES.forEach(([uri, expected], i) => {
    assert.ok(answer.results[i].ok && answer.results[i].exact, uri);
    assert.equal(answer.results[i].url, `http://app.test${expected}`, uri);
  });
  assert.ok(answer.results.every((result) => result.exact));
  const targets = answer.results.map((result) => targetFromHash(new URL(result.url).hash)).slice(CASES.length);
  assert.deepEqual(targets, [
    { kind: "context", contextId: "c1", id: "c1" },
    { kind: "job", id: "j_1a2b", section: "activity" },
    { kind: "job", id: "a b", section: "draft" },
    { kind: "job", id: "j_1a2b", section: "activity", responseId: "r1" },
    { kind: "job", id: "j_1a2b", section: "activity", taskId: "t1" },
    { kind: "job", id: "j_1a2b", section: "offer", documentLocator: documentLocator(document) },
    { kind: "agenda", id: "deadlines", agendaView: "deadlines" },
    { kind: "source", contextId: "c1", id: "s1", offset: 30 },
    { kind: "answer", contextId: "c1", id: "a1" },
    { kind: "letter", contextId: "c1", id: "l1" },
  ]);
});

test("the interface reads the job from the address the pattern builds", () => {
  assert.equal(targetFromHash("#/job/j_1a2b").id, "j_1a2b");
  assert.equal(targetFromHash("#/job/a%20b").id, "a b");
  for (const other of ["", "#", "#/job/", "#/job/a/b", "#/jobs/x", "#/job/%E0%A4%A"]) assert.equal(targetFromHash(other), null, other);
  assert.deepEqual(targetFromHash("#/job/j_1a2b?from=deadlines&at=section%3Aoffer"),
    { kind: "job", id: "j_1a2b", section: "offer", agendaView: "deadlines" });
  assert.equal(jobHash("a b"), "#/job/a%20b");
  assert.equal(jobUri("a b/c'd"), "hoard://jobhunter/job/a%20b%2Fc%27d");
  const app = fs.readFileSync(path.join(root, "client", "src", "App.jsx"), "utf8");
  assert.ok(app.includes('window.addEventListener("hashchange", onHash);'));
  assert.ok(app.includes("close={closeDetail}"));
});
