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

test("read status is idempotent and can be filtered or reversed across HTTP and MCP", async (t) => {
  const app = await startServer({ env: { HOARD_EVENTS: "0" } });
  t.after(() => app.stop());
  const job = (await post(app.base + "/api/jobs", { title: "Test role" })).body;
  const response = (await post(app.base + "/api/jobs/" + job.id + "/responses", {
    kind: "ack", externalId: "read-fixture", receivedAt: "2031-02-02T10:00:00Z", evidence: "Fixture message",
  })).body.response;
  const unread = app.base + "/api/employer-responses?contextId=" + job.contextId + "&unread=true";
  const pathToRead = app.base + "/api/jobs/" + job.id + "/responses/" + response.id + "/read";
  assert.equal((await json(unread)).body.items.length, 1);
  const updated = (await post(pathToRead, { read: true })).body;
  assert.ok(updated.responses[0].readAt);
  assert.equal((await post(pathToRead, { read: true })).body.responses[0].readAt, updated.responses[0].readAt);
  assert.deepEqual((await json(unread)).body.items, []);

  const client = new Client({ name: "response-read-status-test", version: "1" });
  t.after(() => client.close());
  await client.connect(new StdioClientTransport({
    command: process.execPath, args: [path.join(root, "server/mcp.js")],
    env: { ...process.env, JOBHUNT_URL: app.base, JOBHUNT_DATA_DIR: app.data, HOARD_EVENTS: "0" },
  }));
  const again = await client.callTool({ name: "set_employer_response_read",
    arguments: { jobId: job.id, responseId: response.id, read: false } });
  assert.equal(again.isError, undefined);
  const list = await client.callTool({ name: "list_employer_responses", arguments: { contextId: job.contextId, unread: true } });
  assert.equal(list.isError, undefined);
  assert.deepEqual(JSON.parse(list.content[0].text), (await json(unread)).body);
  assert.equal(JSON.parse(list.content[0].text).items[0].readAt, null);
});

test("response search matches the full message and combines with the unread filter", async (t) => {
  const app = await startServer({ env: { HOARD_EVENTS: "0" } });
  t.after(() => app.stop());
  const job = (await post(app.base + "/api/jobs", { title: "Test role", company: "Example North" })).body;
  const added = await post(app.base + "/api/jobs/" + job.id + "/responses", {
    externalId: "example-message", kind: "interview",
    evidence: "First paragraph. ".repeat(20) + "Próximo contacto de selección",
    receivedAt: "2030-07-04T10:00:00Z",
  });
  const replyId = added.body.response.id;
  const args = { query: "north entrevista seleccion", unread: true };
  const pathQuery = app.base + "/api/employer-responses?" + new URLSearchParams(args);
  const found = (await json(pathQuery)).body;
  assert.deepEqual(found.items.map(({ responseId }) => responseId), [replyId]);
  assert.ok(!found.items[0].excerpt.includes("selección"));

  const client = new Client({ name: "response-search-test", version: "1" });
  t.after(() => client.close());
  await client.connect(new StdioClientTransport({
    command: process.execPath, args: [path.join(root, "server/mcp.js")],
    env: { ...process.env, JOBHUNT_URL: app.base, JOBHUNT_DATA_DIR: app.data, HOARD_EVENTS: "0" },
  }));
  const reply = await client.callTool({ name: "list_employer_responses", arguments: args });
  assert.equal(reply.isError, undefined);
  assert.deepEqual(JSON.parse(reply.content[0].text), found);
  await post(app.base + "/api/jobs/" + job.id + "/responses/" + replyId + "/read", { read: true });
  assert.deepEqual((await json(pathQuery)).body.items, []);
});
