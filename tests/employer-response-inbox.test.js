import { test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { json, post, root, startServer } from "./helpers.js";

test("the response inbox orders messages and identifies the original response in HTTP and MCP", async (t) => {
  const app = await startServer({ env: { HOARD_EVENTS: "0" } });
  t.after(() => app.stop());
  const first = (await post(app.base + "/api/jobs", { title: "Test role A" })).body;
  const second = (await post(app.base + "/api/jobs", { title: "Test role B" })).body;
  const add = (job, externalId, receivedAt) => post(app.base + "/api/jobs/" + job.id + "/responses", {
    kind: "ack", externalId, receivedAt, evidence: "Fixture message",
  });
  const latest = (await add(first, "later", "2031-02-02T10:00:00Z")).body.response;
  const earlier = (await add(second, "earlier", "2031-02-01T10:00:00Z")).body.response;
  const url = app.base + "/api/employer-responses?contextId=" + first.contextId;
  const result = await json(url);
  assert.equal(result.status, 200);
  assert.deepEqual(result.body.items.map(({ responseId }) => responseId), [latest.id, earlier.id]);
  assert.equal(result.body.items[0].uri, "hoard://jobhunter/job/" + first.id + "#response:" + latest.id);
  assert.equal(result.body.items[0].excerpt, "Fixture message");

  const client = new Client({ name: "response-inbox-test", version: "1" });
  t.after(() => client.close());
  await client.connect(new StdioClientTransport({
    command: process.execPath, args: [path.join(root, "server/mcp.js")],
    env: { ...process.env, JOBHUNT_URL: app.base, JOBHUNT_DATA_DIR: app.data, HOARD_EVENTS: "0" },
  }));
  const reply = await client.callTool({ name: "list_employer_responses", arguments: { contextId: first.contextId } });
  assert.equal(reply.isError, undefined);
  assert.deepEqual(JSON.parse(reply.content[0].text), result.body);
});
