import { test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { json, post, root, startServer } from "./helpers.js";
import { startFakeHub } from "./fake-hub.js";

test("today opens the exact due task, which can be completed and reopened across HTTP and MCP", async (t) => {
  const app = await startServer({ env: { HOARD_EVENTS: "0" } });
  t.after(() => app.stop());
  const job = (await post(app.base + "/api/jobs", { title: "Test role" })).body;
  const endpoint = app.base + "/api/jobs/" + job.id + "/tasks";
  const { body: { items: [task] } } = await post(endpoint, { action: "add", text: "Send test material", due: "2030-07-04" });
  await post(endpoint, { action: "add", text: "Later test", due: "2030-07-06" });
  const today = async () => (await json(app.base + "/api/agenda/today?day=2030-07-04")).body.tasks;
  assert.deepEqual((await today()).map(({ uri }) => uri), ["hoard://jobhunter/job/" + job.id + "#task:" + task.id]);

  const client = new Client({ name: "application-tasks-test", version: "1" });
  t.after(() => client.close());
  await client.connect(new StdioClientTransport({
    command: process.execPath, args: [path.join(root, "server/mcp.js")],
    env: { ...process.env, JOBHUNT_URL: app.base, JOBHUNT_DATA_DIR: app.data, HOARD_EVENTS: "0" },
  }));
  const reply = await client.callTool({ name: "application_tasks",
    arguments: { jobId: job.id, taskId: task.id, action: "complete" } });
  assert.equal(reply.isError, undefined);
  assert.deepEqual(await today(), []);
  await post(endpoint, { taskId: task.id, action: "reopen" });
  assert.equal((await today())[0].taskId, task.id);
});

test("a task can be shared once with a contact and preserves the exact link in both directions", async (t) => {
  const hub = await startFakeHub();
  t.after(() => hub.stop());
  hub.state.tools["people.commitment_add"] = () => ({ created: true, commitment: { id: "sample-commitment" } });
  const app = await startServer({ env: { HOARD_HUB_URL: hub.url, HOARD_EVENTS: "0" } });
  t.after(() => app.stop());
  const job = (await post(app.base + "/api/jobs", { title: "Test role" })).body;
  const endpoint = app.base + "/api/jobs/" + job.id + "/tasks";
  const { body: { items: [task] } } = await post(endpoint, { action: "add", text: "Send test material", due: "2030-07-04" });
  const args = { personId: "test-contact", direction: "i_owe" };
  const shared = (await post(endpoint + "/" + task.id + "/commitment", args)).body;
  assert.equal(shared.reference.uri, "hoard://people/commitment/sample-commitment");
  const argsSent = hub.state.calls[0].arguments;
  assert.equal(argsSent.text, "Send test material · " + task.uri);
  assert.equal(argsSent.due, task.due);
  assert.equal(argsSent.person, args.personId);
  assert.equal(argsSent.direction, args.direction);

  const client = new Client({ name: "share-task-test", version: "1" });
  t.after(() => client.close());
  await client.connect(new StdioClientTransport({
    command: process.execPath, args: [path.join(root, "server/mcp.js")],
    env: { ...process.env, JOBHUNT_URL: app.base, JOBHUNT_DATA_DIR: app.data, HOARD_EVENTS: "0" },
  }));
  const again = await client.callTool({ name: "share_application_task", arguments: { ...args, jobId: job.id, taskId: task.id } });
  assert.equal(again.isError, undefined);
  assert.deepEqual(JSON.parse(again.content[0].text), shared);
  assert.equal(hub.state.calls.length, 1);
  assert.deepEqual((await json(endpoint)).body.items[0].commitments, [shared.reference]);
});
