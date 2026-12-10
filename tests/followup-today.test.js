import { test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { json, post, root, startServer } from "./helpers.js";

test("today combines the four follow-up priorities with matching HTTP and MCP addresses", async (t) => {
  const app = await startServer({ env: { HOARD_EVENTS: "0" } });
  t.after(() => app.stop());
  const interview = (await post(app.base + "/api/jobs", { title: "Test interview" })).body;
  await json(app.base + "/api/jobs/" + interview.id, { method: "PATCH",
    headers: { "Content-Type": "application/json" }, body: JSON.stringify({
      interviewAt: "2031-02-02T12:00:00", nextActionAt: "2031-02-01T10:00:00",
    }) });
  const reply = (await post(app.base + "/api/jobs/" + interview.id + "/responses", {
    externalId: "example-mail", kind: "ack", evidence: "Thanks for applying.", receivedAt: "2031-02-01T10:00:00Z",
  })).body;
  const deadline = (await post(app.base + "/api/jobs", { title: "Test deadline", deadlineAt: "2031-02-08" })).body;
  await post(app.base + "/api/jobs", { title: "Later deadline", deadlineAt: "2031-02-09" });
  const args = { contextId: interview.contextId, day: "2031-02-02" };
  const expected = (await json(app.base + "/api/agenda/today?" + new URLSearchParams(args))).body;
  assert.deepEqual(expected.interviews.map(({ uri }) => uri), ["hoard://jobhunter/job/" + interview.id + "#section:interview"]);
  assert.deepEqual(expected.reviews.map(({ jobId }) => jobId), [interview.id]);
  assert.deepEqual(expected.deadlines.map(({ uri }) => uri), ["hoard://jobhunter/job/" + deadline.id + "#section:offer"]);
  assert.deepEqual(expected.responses.map(({ uri, excerpt }) => ({ uri, excerpt })), [{
    uri: "hoard://jobhunter/job/" + interview.id + "#response:" + reply.response.id, excerpt: "Thanks for applying.",
  }]);

  const client = new Client({ name: "followup-today-test", version: "1" });
  t.after(() => client.close());
  await client.connect(new StdioClientTransport({
    command: process.execPath, args: [path.join(root, "server/mcp.js")],
    env: { ...process.env, JOBHUNT_URL: app.base, JOBHUNT_DATA_DIR: app.data, HOARD_EVENTS: "0" },
  }));
  const result = await client.callTool({ name: "list_followup_today", arguments: args });
  assert.equal(result.isError, undefined);
  assert.deepEqual(JSON.parse(result.content[0].text), expected);
  await post(app.base + "/api/jobs/" + interview.id + "/responses/" + reply.response.id + "/read", { read: true });
  assert.deepEqual((await json(app.base + "/api/agenda/today?" + new URLSearchParams(args))).body.responses, []);
});
