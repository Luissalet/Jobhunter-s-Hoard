import { test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { json, post, root, startServer } from "./helpers.js";

test("rescheduling an interview from tracking updates its single shared date", async (t) => {
  const app = await startServer({ env: { HOARD_EVENTS: "0" } });
  t.after(() => app.stop());
  const job = (await post(app.base + "/api/jobs", { title: "Test role" })).body;
  const endpoint = app.base + "/api/jobs/" + job.id + "/interview";
  const first = await post(endpoint, { interviewAt: "2030-07-04T10:00" });
  assert.equal(first.status, 200);
  assert.equal(first.body.interviewAt, "2030-07-04T10:00");

  const client = new Client({ name: "interview-schedule-test", version: "1" });
  t.after(() => client.close());
  await client.connect(new StdioClientTransport({
    command: process.execPath, args: [path.join(root, "server/mcp.js")],
    env: { ...process.env, JOBHUNT_URL: app.base, JOBHUNT_DATA_DIR: app.data, HOARD_EVENTS: "0" },
  }));
  const reply = await client.callTool({ name: "reschedule_job_interview", arguments: { jobId: job.id, interviewAt: "2030-07-05T11:30" } });
  assert.equal(reply.isError, undefined);
  const updated = JSON.parse(reply.content[0].text);
  assert.equal(updated.interviewAt, "2030-07-05T11:30");
  const { body: { items } } = await json(app.base + "/api/family/agenda?from=2030-07-01&to=2030-07-31");
  assert.equal(items.length, 1);
  assert.equal(items[0].start, "2030-07-05T11:30:00");
  assert.match(items[0].url, /at=section%3Ainterview$/);
});
