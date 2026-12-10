import { test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { json, post, root, startServer } from "./helpers.js";

test("the family agenda serves one stable link per review and interview through HTTP and MCP", async (t) => {
  const app = await startServer({ env: { HOARD_EVENTS: "0" } });
  t.after(() => app.stop());
  const job = (await post(app.base + "/api/jobs", { title: "Test role", company: "Example North" })).body;
  const change = (patch) => json(app.base + "/api/jobs/" + job.id, {
    method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(patch),
  });
  const first = await change({ status: "interview", interviewAt: "2030-07-04T10:00:00+02:00", nextActionAt: "2030-07-02" });
  assert.equal(first.status, 200);
  const scope = { from: "2030-07-01", to: "2030-07-31", sphere: "personal" };
  const url = app.base + "/api/family/agenda?" + new URLSearchParams(scope);
  const current = (await json(url)).body;
  assert.equal(current.items.length, 2);
  assert.deepEqual(current.items.map(item => item.start), ["2030-07-02", "2030-07-04T10:00:00+02:00"]);
  assert.deepEqual(current.items.map(({ uri }) => uri), ["activity", "interview"].map((section) =>
    "hoard://jobhunter/job/" + job.id + "#section:" + section));
  assert.deepEqual(current.items.map(({ url }) => url), ["activity", "interview"].map((section) =>
    app.base + "/#/job/" + job.id + "?at=section%3A" + section));

  const client = new Client({ name: "shared-agenda-test", version: "1" });
  t.after(() => client.close());
  await client.connect(new StdioClientTransport({
    command: process.execPath, args: [path.join(root, "server/mcp.js")],
    env: { ...process.env, JOBHUNT_URL: app.base, JOBHUNT_DATA_DIR: app.data, HOARD_EVENTS: "0" },
  }));
  const reply = await client.callTool({ name: "list_family_agenda", arguments: scope });
  assert.equal(reply.isError, undefined);
  assert.deepEqual(JSON.parse(reply.content[0].text), { ...current, items: current.items.map(({ uri, ...item }) => ({ ...item, url: uri })) });

  await change({ nextActionAt: "2030-07-03" });
  const moved = (await json(url)).body;
  assert.deepEqual(moved.items.map(item => item.id), current.items.map(item => item.id));
  assert.equal(moved.items[0].start, "2030-07-03");
  await change({ status: "discarded" });
  assert.deepEqual((await json(url)).body.items, []);
});
