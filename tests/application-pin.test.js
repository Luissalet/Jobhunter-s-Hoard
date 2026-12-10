import { test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { json, post, root, startServer } from "./helpers.js";

test("pinned applications are shared by the saved filter, HTTP and MCP", async (t) => {
  const app = await startServer({ env: { HOARD_EVENTS: "0" } });
  t.after(() => app.stop());
  const first = (await post(app.base + "/api/jobs", { title: "Test role" })).body;
  await post(app.base + "/api/jobs", { title: "Another test role" });
  const result = await post(app.base + "/api/jobs/" + first.id + "/pin", { pinned: true });
  assert.equal(result.body.pinned, true);
  const found = await json(app.base + "/api/jobs?pinned=true");
  assert.deepEqual(found.body.jobs.map(({ id }) => id), [first.id]);
  const view = await post(app.base + "/api/application-views", {
    contextId: first.contextId, action: "save", name: "Priority", filters: { list: "pinned" },
  });
  assert.equal(view.body.views[0].filters.list, "pinned");

  const client = new Client({ name: "application-pin-test", version: "1" });
  t.after(() => client.close());
  await client.connect(new StdioClientTransport({
    command: process.execPath, args: [path.join(root, "server/mcp.js")],
    env: { ...process.env, JOBHUNT_URL: app.base, JOBHUNT_DATA_DIR: app.data, HOARD_EVENTS: "0" },
  }));
  const reply = await client.callTool({ name: "list_jobs", arguments: { pinned: true } });
  assert.deepEqual(JSON.parse(reply.content[0].text), found.body);
  const unpinned = await client.callTool({ name: "set_job_pin", arguments: { jobId: first.id, pinned: false } });
  assert.equal(unpinned.isError, undefined);
  assert.deepEqual((await json(app.base + "/api/jobs?pinned=true")).body.jobs, []);
});
