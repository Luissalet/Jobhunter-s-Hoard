import { test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { json, post, root, startServer } from "./helpers.js";

test("the application stores one linked record and returns its confirmed family delivery", async (t) => {
  const app = await startServer({ env: { HOARD_EVENTS: "0" } });
  t.after(() => app.stop());
  const job = (await post(app.base + "/api/jobs", { title: "Test role", company: "Example North" })).body;
  const application = { uri: "hoard://jobhunter/job/" + job.id, revision: "initial" };
  const document = { uri: "hoard://kafka/document/sample", locator: "page:3", revision: "r1" };
  const args = { v: 1, request_id: "example-attach", flow_id: "example",
    origin: document, scope: { sphere: "personal" }, project: { uri: "hoard://atlas/project/example", revision: "r1" },
    payload: { application, document, purpose: "Work sample" } };
  const endpoint = app.base + "/api/family/application/attach";

  const client = new Client({ name: "application-handoff-test", version: "1" });
  t.after(() => client.close());
  await client.connect(new StdioClientTransport({
    command: process.execPath, args: [path.join(root, "server/mcp.js")],
    env: { ...process.env, JOBHUNT_URL: app.base, JOBHUNT_DATA_DIR: app.data, HOARD_EVENTS: "0" },
  }));
  const mcp = await client.callTool({ name: "application_attach_record", arguments: args });
  assert.equal(mcp.isError, undefined);
  const receipt = JSON.parse(mcp.content[0].text);
  assert.equal(receipt.status, "done");
  assert.equal(receipt.result.uri, application.uri);
  assert.equal(receipt.result.locator, "section:offer");
  assert.deepEqual((await post(endpoint, args)).body, receipt);
  assert.deepEqual((await json(app.base + "/api/family/deliveries/" + args.request_id)).body, receipt);
  assert.equal((await post(endpoint, { ...args, payload: { ...args.payload, purpose: "Changed" } })).body.code, "request_mismatch");
  const { body: { jobs } } = await json(app.base + "/api/state");
  assert.equal(jobs[0].familyRecords.length, 1);
  assert.deepEqual(jobs[0].familyRecords[0].document, document);
  assert.equal(jobs[0].familyRevision, receipt.result.revision);
});

test("agenda corrections move the same milestone and open its original application activity", async (t) => {
  const app = await startServer({ env: { HOARD_EVENTS: "0" } });
  t.after(() => app.stop());
  const job = (await post(app.base + "/api/jobs", { title: "Test interview" })).body;
  const original = { uri: "hoard://jobhunter/job/" + job.id, locator: "section:activity", revision: "initial" };
  const origin = { uri: "hoard://people/reminder/example", revision: "r1" };
  const args = { v: 1, request_id: "example-move", flow_id: "example", origin, scope: { sphere: "personal" },
    project: { uri: "hoard://atlas/project/example", revision: "r1" },
    payload: { key: "interview", start: "2030-07-04T10:00:00+02:00", end: "2030-07-04T11:00:00+02:00", state: "planned", original } };

  const client = new Client({ name: "agenda-handoff-test", version: "1" });
  t.after(() => client.close());
  await client.connect(new StdioClientTransport({
    command: process.execPath, args: [path.join(root, "server/mcp.js")],
    env: { ...process.env, JOBHUNT_URL: app.base, JOBHUNT_DATA_DIR: app.data, HOARD_EVENTS: "0" },
  }));
  const mcp = await client.callTool({ name: "agenda_apply_change", arguments: args });
  assert.equal(mcp.isError, undefined);
  const receipt = JSON.parse(mcp.content[0].text);
  assert.equal(receipt.status, "done");
  assert.equal(receipt.result.uri, original.uri);
  assert.equal(receipt.result.locator, original.locator);
  assert.deepEqual((await post(app.base + "/api/family/agenda/change", args)).body, receipt);
  const { body: { items } } = await json(app.base + "/api/family/agenda?from=2030-07-01&to=2030-07-31");
  assert.equal(items.length, 1);
  assert.equal(items[0].start, args.payload.start);
  assert.equal(items[0].end, args.payload.end);
});

test("a memory result links to the application with its fragment and revision", async (t) => {
  const app = await startServer({ env: { HOARD_EVENTS: "0" } });
  t.after(() => app.stop());
  const job = (await post(app.base + "/api/jobs", { title: "Test role" })).body;
  const document = { uri: "hoard://kafka/document/sample", locator: "page:3", revision: "sample-r2" };
  const args = { jobId: job.id, document, purpose: "Work sample" };
  const linked = await post(app.base + "/api/jobs/" + job.id + "/references", args);
  assert.equal(linked.status, 200);
  assert.deepEqual(linked.body.document, document);

  const client = new Client({ name: "reference-link-test", version: "1" });
  t.after(() => client.close());
  await client.connect(new StdioClientTransport({
    command: process.execPath, args: [path.join(root, "server/mcp.js")],
    env: { ...process.env, JOBHUNT_URL: app.base, JOBHUNT_DATA_DIR: app.data, HOARD_EVENTS: "0" },
  }));
  const again = await client.callTool({ name: "link_application_reference", arguments: args });
  assert.equal(again.isError, undefined);
  assert.deepEqual(JSON.parse(again.content[0].text), linked.body);
  const { body: { jobs } } = await json(app.base + "/api/state");
  assert.deepEqual(jobs[0].familyRecords, [{ document, purpose: args.purpose }]);
});
