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
