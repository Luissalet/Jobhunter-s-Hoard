import { test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { json, post, root, startServer } from "./helpers.js";
import { targetFromHash } from "../client/src/family-address.js";

test("interview preparation and debrief can be edited separately without changing the interview appointment", async (t) => {
  const app = await startServer({ env: { HOARD_EVENTS: "0" } });
  t.after(() => app.stop());
  const job = (await post(app.base + "/api/jobs", { title: "Test role" })).body;
  const endpoint = app.base + "/api/jobs/" + job.id + "/interview";
  const interviewAt = "2030-07-04T10:00:00+02:00";
  await post(endpoint, { interviewAt });
  const first = await post(endpoint + "/notes", { preparation: "Ask about the team." });
  assert.equal(first.body.preparation, "Ask about the team.");
  const client = new Client({ name: "interview-notes-test", version: "1" });
  t.after(() => client.close());
  await client.connect(new StdioClientTransport({
    command: process.execPath, args: [path.join(root, "server/mcp.js")],
    env: { ...process.env, JOBHUNT_URL: app.base, JOBHUNT_DATA_DIR: app.data, HOARD_EVENTS: "0" },
  }));
  const reply = await client.callTool({ name: "application_interview_notes", arguments: { jobId: job.id, debrief: "Send a sample." } });
  assert.equal(reply.isError, undefined);
  const { body: notes } = await json(endpoint + "/notes");
  assert.deepEqual(notes, { preparation: "Ask about the team.", debrief: "Send a sample.",
    uri: "hoard://jobhunter/job/" + job.id + "#section:interview" });
  const today = await json(app.base + "/api/family/agenda?from=2030-07-04&to=2030-07-04");
  assert.equal(today.body.items[0].start, interviewAt);
  assert.deepEqual(targetFromHash(new URL(today.body.items[0].url).hash),
    { id: job.id, kind: "job", section: "interview", interviewNotes: true });
});
