import { test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { json, post, root, startServer } from "./helpers.js";
import { startFakeHub } from "./fake-hub.js";

test("search and link a family contact with the address of their original record", async (t) => {
  const hub = await startFakeHub();
  t.after(() => hub.stop());
  hub.state.tools["people.find_people"] = ({ query }) => ({ candidates: query === "Test" ?
    [{ id: "sample", name: "Test Contact", nickname: "Fixture", summary: "Detail only needed in the address book." }] : [] });
  const app = await startServer({ env: { HOARD_HUB_URL: hub.url, HOARD_EVENTS: "0" } });
  t.after(() => app.stop());
  const job = (await post(app.base + "/api/jobs", { title: "Test role" })).body;
  const { body: { items } } = await json(app.base + "/api/family/people?query=Test");
  const expected = { id: "sample", name: "Test Contact", uri: "hoard://people/person/sample" };
  assert.deepEqual(items, [{ ...expected, nickname: "Fixture" }]);

  const client = new Client({ name: "contact-link-test", version: "1" });
  t.after(() => client.close());
  await client.connect(new StdioClientTransport({
    command: process.execPath, args: [path.join(root, "server/mcp.js")],
    env: { ...process.env, JOBHUNT_URL: app.base, JOBHUNT_DATA_DIR: app.data, HOARD_EVENTS: "0" },
  }));
  const linked = await client.callTool({ name: "set_application_contact", arguments: {
    jobId: job.id, action: "link", id: items[0].id, name: items[0].name,
  } });
  assert.equal(linked.isError, undefined);
  const read = async () => (await json(app.base + "/api/state")).body.jobs[0].familyContacts;
  assert.deepEqual(await read(), [expected]);
  await post(app.base + "/api/jobs/" + job.id + "/contacts", { action: "unlink", id: expected.id });
  assert.deepEqual(await read(), []);
});

test("logging a conversation sends its summary and keeps the address returned by the contact app", async (t) => {
  const hub = await startFakeHub();
  t.after(() => hub.stop());
  hub.state.tools["people.log_interaction"] = ({ at }) => ({ interaction: { id: "sample-call", at } });
  const app = await startServer({ env: { HOARD_HUB_URL: hub.url, HOARD_EVENTS: "0" } });
  t.after(() => app.stop());
  const job = (await post(app.base + "/api/jobs", { title: "Test role" })).body;
  const personId = "sample";
  const endpoint = app.base + "/api/jobs/" + job.id + "/contacts/" + personId + "/interactions";
  const draft = { summary: "A sample call.", channel: "call", at: "2030-07-04T10:00:00Z" };
  const expected = { uri: "hoard://people/interaction/sample-call", at: draft.at };
  assert.deepEqual((await post(endpoint, draft)).body, { state: "saved", reference: expected, linked: true });
  assert.deepEqual(hub.state.calls[0].arguments, { person: personId, channel: draft.channel, at: draft.at,
    summary: draft.summary + " · hoard://jobhunter/job/" + job.id + "#section:activity" });
  const { body: { jobs } } = await json(app.base + "/api/state");
  assert.deepEqual(jobs[0].familyContactActivity, { [personId]: expected });

  const client = new Client({ name: "contact-interaction-test", version: "1" });
  t.after(() => client.close());
  await client.connect(new StdioClientTransport({
    command: process.execPath, args: [path.join(root, "server/mcp.js")],
    env: { ...process.env, JOBHUNT_URL: app.base, JOBHUNT_DATA_DIR: app.data, HOARD_EVENTS: "0" },
  }));
  hub.state.tools["people.log_interaction"] = () => ({ __error: { status: 503, error: "fixture offline" } });
  const failed = await client.callTool({ name: "log_application_contact", arguments: { personId, jobId: job.id, ...draft } });
  assert.equal(failed.isError, undefined);
  assert.deepEqual(JSON.parse(failed.content[0].text), { state: "unconfirmed" });
});
