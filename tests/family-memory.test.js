import { test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { OWNERS } from "../server/hoard-commons/fam-services.js";
import { post, root, startServer } from "./helpers.js";
import { startFakeHub } from "./fake-hub.js";

test("central memory search keeps clickable references and reports empty and unavailable replies", async (t) => {
  const hub = await startFakeHub();
  t.after(() => hub.stop());
  const tool = OWNERS.know + ".mopple_recall";
  const uri = "hoard://kafka/document/example";
  hub.state.tools[tool] = ({ query }) => query === "example topic"
    ? { hits: [{ uri, locator: "page:3", title: "Test document", snippet: "Fixture excerpt" }, { uri, locator: "page:3" }, { uri: "unaddressed" }] }
    : { hits: [] };
  const app = await startServer({ env: { HOARD_HUB_URL: hub.url, HOARD_EVENTS: "0" } });
  t.after(() => app.stop());
  const url = app.base + "/api/family/memory/search";
  const args = { query: "example topic" };
  const result = await post(url, args);
  assert.equal(result.status, 200);
  assert.deepEqual(result.body, { state: "ready", cached: false, hubSearch: hub.url + "/#hub/search?q=example+topic",
    items: [{ uri, locator: "page:3", title: "Test document", app: "kafka", snippet: "Fixture excerpt" }] });
  assert.deepEqual(hub.state.calls[0].arguments.scope, { sphere: "personal" });
  assert.equal(hub.state.calls[0].arguments.match, "all");

  const client = new Client({ name: "memory-search-test", version: "1" });
  t.after(() => client.close());
  await client.connect(new StdioClientTransport({
    command: process.execPath, args: [path.join(root, "server/mcp.js")],
    env: { ...process.env, JOBHUNT_URL: app.base, JOBHUNT_DATA_DIR: app.data, HOARD_EVENTS: "0" },
  }));
  const mcp = await client.callTool({ name: "search_family_memory", arguments: args });
  assert.equal(mcp.isError, undefined);
  assert.deepEqual(JSON.parse(mcp.content[0].text), result.body);
  assert.deepEqual((await post(url, { query: "empty + résumé" })).body, {
    state: "ready", cached: false, items: [], hubSearch: hub.url + "/#hub/search?q=empty+%2B+r%C3%A9sum%C3%A9",
  });

  hub.state.tools[tool] = () => ({ __error: { status: 503, error: "memory restarting" } });
  assert.match((await post(url, { query: "offline" })).body.state, /^(unavailable|error)$/);
});

test("publishing an offer keeps its address and repeats the same memory write", async (t) => {
  const hub = await startFakeHub();
  t.after(() => hub.stop());
  const tool = OWNERS.know + ".mopple_remember";
  hub.state.tools[tool] = ({ item }) => ({ uri: item.uri });
  const app = await startServer({ env: { HOARD_HUB_URL: hub.url, HOARD_EVENTS: "0" } });
  t.after(() => app.stop());
  const job = (await post(app.base + "/api/jobs", {
    title: "Test role", company: "Example North", description: "Fixture description", salary: "Fixture amount",
  })).body;
  const uri = "hoard://jobhunter/job/" + job.id;
  const saved = await post(app.base + "/api/jobs/" + job.id + "/publish", {});
  assert.deepEqual(saved.body, { state: "published", uri });

  const client = new Client({ name: "memory-publish-test", version: "1" });
  t.after(() => client.close());
  await client.connect(new StdioClientTransport({
    command: process.execPath, args: [path.join(root, "server/mcp.js")],
    env: { ...process.env, JOBHUNT_URL: app.base, JOBHUNT_DATA_DIR: app.data, HOARD_EVENTS: "0" },
  }));
  const again = await client.callTool({ name: "publish_job_to_memory", arguments: { jobId: job.id } });
  assert.equal(again.isError, undefined);
  assert.deepEqual(JSON.parse(again.content[0].text), saved.body);
  const writes = hub.state.calls.filter(call => call.tool === "mopple_remember").map(call => call.arguments);
  assert.equal(writes.length, 2);
  assert.deepEqual(writes[1], writes[0]);
  assert.deepEqual(writes[0].item, { uri, kind: "job", title: "Test role · Example North", scope: { sphere: "personal" } });
});
