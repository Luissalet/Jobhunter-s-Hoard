import { test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { json, post, root, startServer } from "./helpers.js";
import { startFakeHub } from "./fake-hub.js";

test("the saved draft archives once with a link back and the confirmed reference stays on the application", async (t) => {
  const hub = await startFakeHub();
  t.after(() => hub.stop());
  hub.state.tools["kafka.doc_add_text"] = () => ({ created: true, documents: [{ id: "sample-copy" }] });
  const app = await startServer({ env: { HOARD_HUB_URL: hub.url, HOARD_EVENTS: "0" } });
  t.after(() => app.stop());
  const job = (await post(app.base + "/api/jobs", { title: "Test role" })).body;
  const client = new Client({ name: "archive-draft-test", version: "1" });
  t.after(() => client.close());
  await client.connect(new StdioClientTransport({
    command: process.execPath, args: [path.join(root, "server/mcp.js")],
    env: { ...process.env, JOBHUNT_URL: app.base, JOBHUNT_DATA_DIR: app.data, HOARD_EVENTS: "0" },
  }));
  const saved = await client.callTool({ name: "save_application_draft",
    arguments: { jobId: job.id, draft: { letterMarkdown: "Synthetic cover letter for the fixture." } } });
  assert.equal(saved.isError, undefined);
  const endpoint = app.base + "/api/jobs/" + job.id + "/archive-draft";
  const { body: first } = await post(endpoint, { kind: "letter" });
  assert.equal(first.state, "archived");
  assert.equal(first.reference.uri, "hoard://kafka/document/sample-copy");
  const reply = await client.callTool({ name: "archive_application_draft", arguments: { jobId: job.id, kind: "letter" } });
  assert.equal(reply.isError, undefined);
  assert.deepEqual(JSON.parse(reply.content[0].text), first);
  assert.equal(hub.state.calls.length, 1);
  assert.equal(hub.state.calls[0].arguments.text,
    "Carta de presentación\n\nSynthetic cover letter for the fixture.\n\nCandidatura: hoard://jobhunter/job/" + job.id + "#section:draft");
  const { body: { jobs } } = await json(app.base + "/api/state");
  assert.deepEqual(jobs[0].familyRecords.map(({ document }) => document), [first.reference]);
});
