import { test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { json, post, root, startServer } from "./helpers.js";

test("application deadlines update as all-day entries and leave the open agenda after submission", async (t) => {
  const app = await startServer({ env: { HOARD_EVENTS: "0" } });
  t.after(() => app.stop());
  const job = (await post(app.base + "/api/jobs", {
    title: "Test role", company: "Example North", deadlineAt: "2031-02-02",
  })).body;
  assert.equal(job.deadlineAt, "2031-02-02");
  const agenda = app.base + "/api/family/agenda?from=2031-02-01&to=2031-02-28";
  const first = (await json(agenda)).body.items;
  assert.equal(first.length, 1);
  assert.equal(first[0].kind, "deadline");
  assert.equal(first[0].all_day, true);
  assert.match(first[0].url, /at=section%3Aoffer$/);

  const client = new Client({ name: "application-deadline-test", version: "1" });
  t.after(() => client.close());
  await client.connect(new StdioClientTransport({
    command: process.execPath, args: [path.join(root, "server/mcp.js")],
    env: { ...process.env, JOBHUNT_URL: app.base, JOBHUNT_DATA_DIR: app.data, HOARD_EVENTS: "0" },
  }));
  const args = { jobId: job.id, deadlineAt: "2031-02-05" };
  const changed = await client.callTool({ name: "set_job_deadline", arguments: args });
  assert.equal(changed.isError, undefined);
  const updated = (await json(agenda)).body.items;
  assert.equal(updated[0].id, first[0].id);
  assert.equal(updated[0].start, args.deadlineAt);

  await json(app.base + "/api/jobs/" + job.id, {
    method: "PATCH", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status: "applied", nextActionAt: null }),
  });
  assert.deepEqual((await json(agenda)).body.items, []);
  const cleared = await post(app.base + "/api/jobs/" + job.id + "/deadline", { deadlineAt: null });
  assert.equal(cleared.body.deadlineAt, null);
});
