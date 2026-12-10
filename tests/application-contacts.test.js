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
