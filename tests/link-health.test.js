import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import express from "express";

test("link health uses the agent routes without reading application data", async (t) => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "jobhunter-link-"));
  const previous = process.env.JOBHUNT_DATA_DIR;
  process.env.JOBHUNT_DATA_DIR = dir;
  t.after(async () => {
    if (previous === undefined) delete process.env.JOBHUNT_DATA_DIR;
    else process.env.JOBHUNT_DATA_DIR = previous;
    await fs.rm(dir, { recursive: true, force: true });
  });
  const { installWorkspaceRoutes } = await import("../server/workspace-routes.js");
  const app = express();
  app.use(express.json());
  installWorkspaceRoutes(app, 0);
  await fs.writeFile(path.join(dir, "db.json"), "unreadable synthetic profile");
  const token = (await fs.readFile(path.join(dir, "mcp-token"), "utf8")).trim();
  const server = await new Promise(resolve => {
    const listener = app.listen(0, "127.0.0.1", () => resolve(listener));
  });
  t.after(() => { server.closeAllConnections(); server.close(); });
  const base = "http://127.0.0.1:" + server.address().port;
  const catalogue = await (await fetch(base + "/api/agent/tools")).json();
  const probe = catalogue.tools.find(row => row.name === "jobhunter_link_health");
  assert.equal(probe.annotations.readOnlyHint, true);
  assert.deepEqual(probe.inputSchema.required ?? [], []);
  const body = JSON.stringify({ name: probe.name, arguments: {} });
  const headers = { "content-type": "application/json" };
  assert.equal((await fetch(base + "/api/agent/call", { method: "POST", headers, body })).status, 401);
  const result = await fetch(base + "/api/agent/call", {
    method: "POST", headers: { ...headers, authorization: "Bearer " + token }, body,
  });
  assert.equal(result.status, 200);
  assert.deepEqual(await result.json(), { ok: true, app: "jobhunter", status: "ready" });
  assert.equal(await fs.readFile(path.join(dir, "db.json"), "utf8"), "unreadable synthetic profile");
});
