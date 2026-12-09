import { test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { json, post, root, startServer } from "./helpers.js";

test("application views carry their filters and stay scoped to their context", async (t) => {
  const app = await startServer({ env: { HOARD_EVENTS: "0" } });
  t.after(() => app.stop());
  const endpoint = app.base + "/api/application-views";
  const first = { action: "save", contextId: "default", name: "Remote", filters: {
    list: "sent", status: "applied", mode: "remote", order: "applied-desc", query: "Test role",
  } };
  const saved = await post(endpoint, first);
  assert.equal(saved.status, 200);
  assert.deepEqual(saved.body.views[0].filters, first.filters);

  const client = new Client({ name: "application-view-test", version: "1" });
  t.after(() => client.close());
  await client.connect(new StdioClientTransport({
    command: process.execPath, args: [path.join(root, "server/mcp.js")],
    env: { ...process.env, JOBHUNT_URL: app.base, JOBHUNT_DATA_DIR: app.data, HOARD_EVENTS: "0" },
  }));
  const reply = await client.callTool({ name: "application_views", arguments: { contextId: "default", action: "list" } });
  assert.equal(reply.isError, undefined);
  assert.deepEqual(JSON.parse(reply.content[0].text), saved.body);
  assert.deepEqual((await json(endpoint + "?contextId=another")).body, { views: [] });
  assert.deepEqual((await post(endpoint, { contextId: "default", action: "remove", name: "Remote" })).body, { views: [] });
});
