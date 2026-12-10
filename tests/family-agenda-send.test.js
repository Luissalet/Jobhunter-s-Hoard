import { test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import fs from "node:fs/promises";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { json, post, root, scratch, startServer } from "./helpers.js";
import { startFakeHub } from "./fake-hub.js";

test("agenda delivery updates the same reminder and applies its return without sending it back", async (t) => {
  const hub = await startFakeHub();
  t.after(() => hub.stop());
  const destination = "hoard://people/reminder/fake";
  let revision = 0;
  hub.state.tools["people.agenda_put_milestone"] = (args) => ({
    status: "done", request_id: args.request_id, result: { uri: destination, revision: String(++revision) },
  });
  const app = await startServer({ env: { HOARD_HUB_URL: hub.url, HOARD_EVENTS: "0" } });
  t.after(() => app.stop());
  const job = (await post(app.base + "/api/jobs", { title: "Test role", company: "Example North" })).body;
  const jobPath = app.base + "/api/jobs/" + job.id;
  const change = (interviewAt) => json(jobPath, { method: "PATCH", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ interviewAt }) });
  await change("2030-07-04T10:00:00+02:00");
  const project = { uri: "hoard://atlas/project/example", revision: "r1" };
  const args = { key: "interview", project };
  const first = (await post(jobPath + "/agenda", args)).body;
  assert.deepEqual(first, { state: "saved", reference: { uri: destination, revision: "1" } });
  assert.deepEqual((await post(jobPath + "/agenda", args)).body, first);
  await change("2030-07-04T12:00:00+02:00");

  const client = new Client({ name: "agenda-delivery-test", version: "1" });
  t.after(() => client.close());
  await client.connect(new StdioClientTransport({
    command: process.execPath, args: [path.join(root, "server/mcp.js")],
    env: { ...process.env, JOBHUNT_URL: app.base, JOBHUNT_DATA_DIR: app.data, HOARD_EVENTS: "0" },
  }));
  const reply = await client.callTool({ name: "send_agenda_milestone", arguments: { ...args, jobId: job.id } });
  assert.equal(reply.isError, undefined);
  const updated = JSON.parse(reply.content[0].text);
  assert.deepEqual(updated, { state: "saved", reference: { uri: destination, revision: "2" } });
  const calls = hub.state.calls.filter(({ tool }) => tool === "agenda_put_milestone");
  assert.equal(calls.length, 2);
  assert.equal(calls[0].arguments.origin.uri, calls[1].arguments.origin.uri);
  assert.equal(calls[0].arguments.payload.key, calls[1].arguments.payload.key);
  assert.notEqual(calls[0].arguments.request_id, calls[1].arguments.request_id);
  const sent = calls[1].arguments;
  assert.deepEqual(sent.project, project);
  assert.equal(sent.payload.start, "2030-07-04T10:00:00.000Z");

  const origin = { uri: destination, revision: "3" };
  const returned = await post(app.base + "/api/family/agenda/change", {
    ...sent, request_id: "return", origin,
    payload: { key: "interview", start: "2030-07-04T14:00:00+02:00", state: "planned", original: sent.origin },
  });
  assert.equal(returned.body.status, "done");
  assert.deepEqual((await post(jobPath + "/agenda", args)).body, { state: "saved", reference: origin });
  assert.equal(hub.state.calls.length, 2);
  const { body: { jobs } } = await json(app.base + "/api/state");
  assert.equal(jobs[0].interviewAt, "2030-07-04T14:00:00+02:00");
  assert.deepEqual(jobs[0].familyAgendaLinks.interview.reference, origin);
});

test("linked dates propagate after a local change and a failed delivery stays pending", async (t) => {
  const hub = await startFakeHub();
  t.after(() => hub.stop());
  const destination = "hoard://people/reminder/linked";
  let online = true;
  hub.state.tools["people.agenda_put_milestone"] = (args) => online
    ? { status: "done", request_id: args.request_id, result: { uri: destination, revision: args.request_id } }
    : { __error: { status: 503, error: "fixture offline" } };
  const app = await startServer({ env: { HOARD_HUB_URL: hub.url, HOARD_EVENTS: "0" } });
  t.after(() => app.stop());
  const job = (await post(app.base + "/api/jobs", { title: "Test role" })).body;
  const jobPath = app.base + "/api/jobs/" + job.id;
  const args = { key: "interview" };
  const change = (interviewAt) => post(jobPath + "/interview", { interviewAt });
  const current = async () => (await json(app.base + "/api/state")).body.jobs[0];
  const waitFor = async (state) => {
    for (let attempt = 0; attempt < 30; attempt++) {
      const job = await current();
      if (job.agendaSync.interview === state) return job;
      await new Promise(resolve => setTimeout(resolve, 25));
    }
    assert.fail("Agenda did not reach " + state);
  };
  await change("2031-02-02T10:00:00Z");
  assert.equal(hub.state.calls.length, 0);
  assert.equal((await post(jobPath + "/agenda", args)).body.state, "saved");
  const calls = hub.state.calls;
  const expected = "2031-02-02T11:00:00Z";
  assert.equal((await change(expected)).body.interviewAt, expected);
  const synced = await waitFor("saved");
  assert.equal(synced.familyAgendaLinks.interview.reference.uri, destination);
  assert.equal(calls.length, 2);
  assert.equal(calls[1].arguments.payload.start, "2031-02-02T11:00:00.000Z");

  online = false;
  await change("2031-02-02T12:00:00Z");
  const pending = await waitFor("pending");
  assert.equal(pending.interviewAt, "2031-02-02T12:00:00Z");
  assert.equal(pending.familyAgendaLinks.interview.reference.uri, destination);
  online = true;
  assert.equal((await post(jobPath + "/agenda", args)).body.state, "saved");
  assert.equal((await waitFor("saved")).familyAgendaLinks.interview.reference.uri, destination);
});

test("the first pending agenda delivery survives restart and retries with the same request", async (t) => {
  const hub = await startFakeHub();
  t.after(() => hub.stop());
  const destination = "hoard://people/reminder/first";
  const tool = "people.agenda_put_milestone";
  hub.state.tools[tool] = () => ({ __error: { status: 503, error: "fixture offline" } });
  const env = { HOARD_HUB_URL: hub.url, HOARD_EVENTS: "0" };
  const dir = await scratch();
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  const first = await startServer({ data: dir, env });
  t.after(() => first.stop());
  const job = (await post(first.base + "/api/jobs", { title: "Test role" })).body;
  const jobPath = first.base + "/api/jobs/" + job.id;
  await post(jobPath + "/interview", { interviewAt: "2031-02-02T10:00:00Z" });
  assert.equal((await post(jobPath + "/agenda", { key: "interview" })).body.state, "error");
  const old = hub.state.calls[0].arguments.request_id;
  await first.stop();

  const app = await startServer({ data: dir, env });
  t.after(() => app.stop());
  const pending = (await json(app.base + "/api/agenda/pending?contextId=" + job.contextId)).body;
  assert.equal(pending.items.length, 1);
  assert.equal(pending.items[0].jobId, job.id);
  assert.equal(pending.items[0].state, "pending");
  assert.match(pending.items[0].uri, /#section:activity$/);
  hub.state.tools[tool] = () => ({ status: "done", result: { uri: destination, revision: "r1" } });
  const client = new Client({ name: "agenda-retry-test", version: "1" });
  t.after(() => client.close());
  await client.connect(new StdioClientTransport({
    command: process.execPath, args: [path.join(root, "server/mcp.js")],
    env: { ...process.env, JOBHUNT_URL: app.base, JOBHUNT_DATA_DIR: app.data, HOARD_EVENTS: "0" },
  }));
  const retry = await client.callTool({ name: "retry_pending_agenda", arguments: { contextId: job.contextId } });
  assert.equal(retry.isError, undefined);
  assert.deepEqual(JSON.parse(retry.content[0].text), { sent: 1, items: [] });
  assert.equal(hub.state.calls[1].arguments.request_id, old);
  assert.equal((await json(app.base + "/api/state")).body.jobs[0].familyAgendaLinks.interview.reference.uri, destination);
});

test("selected milestones share as a batch and a retry does not duplicate confirmed entries", async (t) => {
  const hub = await startFakeHub();
  t.after(() => hub.stop());
  const tool = "people.agenda_put_milestone";
  hub.state.tools[tool] = ({ origin, payload }) => payload.caption.includes("Unavailable")
    ? { __error: { status: 503, error: "fixture offline" } }
    : { status: "done", result: { uri: "hoard://people/reminder/" + origin.uri.split("/").at(-1), revision: "saved" } };
  const app = await startServer({ env: { HOARD_HUB_URL: hub.url, HOARD_EVENTS: "0" } });
  t.after(() => app.stop());
  const job = async (title) => (await post(app.base + "/api/jobs", { title })).body;
  const first = await job("Test interview");
  const second = await job("Unavailable interview");
  const noDate = await job("Unscheduled interview");
  for (const { id } of [first, second]) {
    await post(app.base + "/api/jobs/" + id + "/interview", { interviewAt: "2031-02-02T10:00:00Z" });
  }
  const args = { jobIds: [first.id, second.id, first.id, noDate.id], key: "interview" };
  const result = await post(app.base + "/api/agenda/share", args);
  assert.equal(result.status, 200);
  assert.deepEqual([result.body.sent, result.body.pending, result.body.omitted], [1, 1, 1]);
  assert.equal(hub.state.calls.length, 2);

  const client = new Client({ name: "agenda-batch-test", version: "1" });
  t.after(() => client.close());
  await client.connect(new StdioClientTransport({
    command: process.execPath, args: [path.join(root, "server/mcp.js")],
    env: { ...process.env, JOBHUNT_URL: app.base, JOBHUNT_DATA_DIR: app.data, HOARD_EVENTS: "0" },
  }));
  const again = await client.callTool({ name: "share_agenda_dates", arguments: args });
  assert.equal(again.isError, undefined);
  assert.deepEqual(JSON.parse(again.content[0].text), result.body);
  assert.equal(hub.state.calls.length, 3);
  assert.equal(hub.state.calls.filter(({ arguments: { origin } }) => origin.uri.endsWith(first.id)).length, 1);
});

test("completing a review closes its existing agenda milestone", async (t) => {
  const hub = await startFakeHub();
  t.after(() => hub.stop());
  const destination = "hoard://people/reminder/review";
  hub.state.tools["people.agenda_put_milestone"] = (args) => ({
    status: "done", result: { uri: destination, revision: args.request_id },
  });
  const app = await startServer({ env: { HOARD_HUB_URL: hub.url, HOARD_EVENTS: "0" } });
  t.after(() => app.stop());
  const job = (await post(app.base + "/api/jobs", { title: "Test role" })).body;
  const endpoint = app.base + "/api/jobs/" + job.id;
  await json(endpoint, { method: "PATCH", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ nextActionAt: "2030-07-04T10:00:00+02:00" }) });
  await post(endpoint + "/agenda", { key: "review" });

  const client = new Client({ name: "complete-review-test", version: "1" });
  t.after(() => client.close());
  await client.connect(new StdioClientTransport({
    command: process.execPath, args: [path.join(root, "server/mcp.js")],
    env: { ...process.env, JOBHUNT_URL: app.base, JOBHUNT_DATA_DIR: app.data, HOARD_EVENTS: "0" },
  }));
  const completed = await client.callTool({ name: "complete_job_review", arguments: { jobId: job.id } });
  assert.equal(completed.isError, undefined);
  assert.equal(JSON.parse(completed.content[0].text).nextActionAt, null);
  assert.equal((await post(endpoint + "/review/complete", {})).body.nextActionAt, null);
  await post(endpoint + "/agenda", { key: "review" });
  const calls = hub.state.calls.filter(({ tool }) => tool === "agenda_put_milestone");
  assert.deepEqual(calls.map(({ arguments: args }) => args.payload.state), ["planned", "done"]);
  assert.equal(calls[0].arguments.origin.uri, calls[1].arguments.origin.uri);
});
