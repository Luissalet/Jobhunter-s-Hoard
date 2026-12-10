import { test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { json, post, root, startServer } from "./helpers.js";
import { documentLocator } from "../client/src/family-address.js";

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
  assert.equal(receipt.result.locator, documentLocator(document));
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

test("a pasted family address can be unlinked independently of another passage", async (t) => {
  const app = await startServer({ env: { HOARD_EVENTS: "0" } });
  t.after(() => app.stop());
  const job = (await post(app.base + "/api/jobs", { title: "Test role" })).body;
  const endpoint = app.base + "/api/jobs/" + job.id + "/references";
  const uri = "hoard://kafka/document/sample";
  const pasted = { uri: uri + "#page%3A4" };
  const sibling = { uri, locator: "page:8" };
  const linked = await post(endpoint, { document: pasted, purpose: "Work sample" });
  assert.deepEqual(linked.body.document, { uri, locator: "page:4" });
  assert.equal((await post(endpoint, { document: sibling })).status, 200);

  const client = new Client({ name: "unlink-reference-test", version: "1" });
  t.after(() => client.close());
  await client.connect(new StdioClientTransport({
    command: process.execPath, args: [path.join(root, "server/mcp.js")],
    env: { ...process.env, JOBHUNT_URL: app.base, JOBHUNT_DATA_DIR: app.data, HOARD_EVENTS: "0" },
  }));
  const unlinked = await client.callTool({ name: "unlink_application_reference", arguments: { jobId: job.id, document: pasted } });
  assert.equal(unlinked.isError, undefined);
  const replay = await json(endpoint, { method: "DELETE", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ document: pasted }) });
  assert.deepEqual(replay.body, JSON.parse(unlinked.content[0].text));
  const { body: { jobs } } = await json(app.base + "/api/state");
  assert.deepEqual(jobs[0].familyRecords, [{ document: sibling }]);
});

test("an incoming family offer retains its source and reuses an existing application", async (t) => {
  const app = await startServer({ env: { HOARD_EVENTS: "0" } });
  t.after(() => app.stop());
  const offer = { title: "Test role", company: "Example North", url: "https://example.test/offer" };
  const origin = { uri: "hoard://links/link/sample", locator: "section:offer", revision: "r1" };
  const args = { v: 1, request_id: "receive-offer", flow_id: "example",
    origin, scope: { sphere: "personal" }, project: { uri: "hoard://atlas/project/example", revision: "r1" },
    payload: { offer } };
  const endpoint = app.base + "/api/family/application/capture";
  const created = (await post(endpoint, args)).body;
  assert.equal(created.status, "done");
  assert.equal(created.details.existing, false);
  assert.deepEqual(created.details.origin, origin);
  assert.deepEqual((await post(endpoint, args)).body, created);
  assert.deepEqual((await json(app.base + "/api/family/deliveries/" + args.request_id)).body, created);

  const client = new Client({ name: "offer-receipt-test", version: "1" });
  t.after(() => client.close());
  await client.connect(new StdioClientTransport({
    command: process.execPath, args: [path.join(root, "server/mcp.js")],
    env: { ...process.env, JOBHUNT_URL: app.base, JOBHUNT_DATA_DIR: app.data, HOARD_EVENTS: "0" },
  }));
  const secondOrigin = { uri: "hoard://kafka/document/sample", locator: "page:8", revision: "r2" };
  const reply = await client.callTool({ name: "application_capture_offer", arguments: {
    ...args, origin: secondOrigin, request_id: "linked-offer",
    payload: { offer: { ...offer, title: "New title from the sender" } },
  } });
  assert.equal(reply.isError, undefined);
  const related = JSON.parse(reply.content[0].text);
  assert.equal(related.details.existing, true);
  assert.equal(related.result.uri, created.result.uri);
  const { body: { jobs } } = await json(app.base + "/api/state");
  assert.equal(jobs.length, 1);
  assert.equal(jobs[0].title, offer.title);
  assert.deepEqual(jobs[0].familyOfferSources.map(source => source.reference), [origin, secondOrigin]);
});

test("an incoming employer response lands once at its precise address and keeps its source", async (t) => {
  const app = await startServer({ env: { HOARD_EVENTS: "0" } });
  t.after(() => app.stop());
  const job = (await post(app.base + "/api/jobs", { title: "Test role" })).body;
  const application = { uri: "hoard://jobhunter/job/" + job.id, revision: "initial" };
  const doc = { uri: "hoard://kafka/document/sample", locator: "page:8", revision: "r1" };
  const args = { v: 1, request_id: "receive-mail", flow_id: "example",
    origin: doc, scope: { sphere: "personal" }, project: { uri: "hoard://atlas/project/example", revision: "r1" },
    payload: { application, response: { kind: "interview", evidence: "Example invitation",
      receivedAt: "2030-07-04T10:00:00Z", interviewAt: "2030-07-07T10:00:00Z" } } };
  const endpoint = app.base + "/api/family/application/response";
  const { body: first } = await post(endpoint, args);
  assert.equal(first.status, "done");
  assert.deepEqual(first.details.source, doc);
  const client = new Client({ name: "employer-response-delivery-test", version: "1" });
  t.after(() => client.close());
  await client.connect(new StdioClientTransport({
    command: process.execPath, args: [path.join(root, "server/mcp.js")],
    env: { ...process.env, JOBHUNT_URL: app.base, JOBHUNT_DATA_DIR: app.data, HOARD_EVENTS: "0" },
  }));
  const again = await client.callTool({ name: "application_capture_response", arguments: args });
  assert.equal(again.isError, undefined);
  assert.deepEqual(JSON.parse(again.content[0].text), first);
  const duplicate = await post(endpoint, { ...args, request_id: "new-envelope-same-mail" });
  assert.equal(duplicate.body.result.locator, first.result.locator);
  assert.equal(duplicate.body.details.applied, false);
  const state = (await json(app.base + "/api/state")).body.jobs[0];
  assert.equal(state.responses.length, 1);
  assert.equal(state.interviewAt, args.payload.response.interviewAt);
  const inbox = (await json(app.base + "/api/employer-responses?unread=true")).body.items;
  assert.equal(inbox[0].uri, application.uri + "#" + first.result.locator);
  assert.deepEqual(inbox[0].source, doc);
});
