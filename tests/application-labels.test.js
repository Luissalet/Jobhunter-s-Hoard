import { test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { json, post, root, startServer } from "./helpers.js";

test("application labels group jobs and stay in saved views across HTTP and MCP", async (t) => {
  const app = await startServer({ env: { HOARD_EVENTS: "0" } });
  t.after(() => app.stop());
  const job = (await post(app.base + "/api/jobs", { title: "Test role" })).body;
  await post(app.base + "/api/jobs", { title: "Another test role" });
  const endpoint = app.base + "/api/jobs/" + job.id + "/labels";
  assert.deepEqual((await post(endpoint, { action: "add", label: " Evaluación  final " })).body.labels, ["Evaluación final"]);
  assert.deepEqual((await post(endpoint, { action: "add", label: "evaluacion final" })).body.labels, ["Evaluación final"]);
  const found = await json(app.base + "/api/jobs?label=evaluacion%20final");
  assert.deepEqual(found.body.jobs.map(({ id }) => id), [job.id]);
  const saved = await post(app.base + "/api/application-views", {
    action: "save", contextId: job.contextId, name: "Test view", filters: { label: "Evaluación final" },
  });
  assert.equal(saved.body.views[0].filters.label, "Evaluación final");
  const client = new Client({ name: "applications-labels-test", version: "1" });
  t.after(() => client.close());
  await client.connect(new StdioClientTransport({
    command: process.execPath, args: [path.join(root, "server/mcp.js")],
    env: { ...process.env, JOBHUNT_URL: app.base, JOBHUNT_DATA_DIR: app.data, HOARD_EVENTS: "0" },
  }));
  const reply = await client.callTool({ name: "list_jobs", arguments: { label: "EVALUACION FINAL" } });
  assert.equal(reply.isError, undefined);
  assert.deepEqual(JSON.parse(reply.content[0].text), found.body);
  const removed = await client.callTool({ name: "set_application_label",
    arguments: { jobId: job.id, action: "remove", label: "evaluacion final" } });
  assert.equal(removed.isError, undefined);
  assert.deepEqual((await json(app.base + "/api/jobs?label=evaluacion%20final")).body.jobs, []);
});
