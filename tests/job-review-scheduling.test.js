import { test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { json, post, root, startServer } from "./helpers.js";

test("bulk review scheduling is shared by HTTP and MCP and can be retried", async (t) => {
  const app = await startServer({ env: { HOARD_EVENTS: "0" } });
  t.after(() => app.stop());
  const client = new Client({ name: "review-scheduling-test", version: "1" });
  t.after(() => client.close());
  await client.connect(new StdioClientTransport({
    command: process.execPath,
    args: [path.join(root, "server/mcp.js")],
    env: { ...process.env, JOBHUNT_URL: app.base, JOBHUNT_DATA_DIR: app.data, HOARD_EVENTS: "0" },
  }));
  const first = (await post(app.base + "/api/jobs", { title: "Test role A", company: "Example North" })).body;
  const second = (await post(app.base + "/api/jobs", { title: "Test role B", company: "Example South" })).body;
  const jobIds = [first.id, second.id, first.id, "missing"];
  const date = "2030-07-04";
  const request = { jobIds, date };
  const pathToReviews = app.base + "/api/jobs/reviews";
  const result = await post(pathToReviews, request);
  const nextActionAt = date + "T09:00:00";
  assert.equal(result.status, 200);
  assert.deepEqual(new Set(result.body.updated), new Set([first.id, second.id]));
  assert.deepEqual(result.body.missing, ["missing"]);
  assert.equal(result.body.nextActionAt, nextActionAt);

  const repeated = await client.callTool({ name: "schedule_job_reviews", arguments: request });
  assert.equal(repeated.isError, undefined);
  const reply = JSON.parse(repeated.content[0].text);
  assert.deepEqual(reply.updated, []);
  assert.deepEqual(new Set(reply.unchanged), new Set([first.id, second.id]));
  assert.deepEqual(reply.missing, ["missing"]);

  const { body: { jobs } } = await json(app.base + "/api/state");
  assert.deepEqual(jobs.map(job => job.nextActionAt), [nextActionAt, nextActionAt]);
  assert.ok(jobs.every(job => job.status === "inbox" && job.history.length === 1));
});
