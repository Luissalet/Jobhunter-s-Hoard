import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { test } from "node:test";
import express from "express";
import { installCopilot } from "../server/hoard-commons/copilot.js";
import { json, scratch, serve } from "./helpers.js";

test("copilot info returns local metadata before discovering the panel upstream", async (t) => {
  const calls = [];
  const faustus = await serve((req, res) => {
    calls.push(req.url);
    if (req.url === "/api/hoard-copilot/capabilities")
      return res.end(JSON.stringify({ contract_version: "1" }));
    res.setHeader("Content-Type", "application/javascript");
    res.end("export const panel = true;");
  });
  t.after(() => faustus.close());
  const placement = await serve((req, res) => {
    calls.push(req.url);
    res.end(JSON.stringify({ location: "sparks", urls: { faustus: faustus.base } }));
  });
  t.after(() => placement.close());

  const data = await scratch();
  t.after(() => fs.rm(data, { recursive: true, force: true }));
  const configured = "http://127.0.0.1:9";
  const expressApp = express();
  installCopilot(expressApp, {
    appId: "jobhunter",
    dataDir: data,
    env: { HOARD_HUB_URL: placement.base, HOARD_FAUSTUS_URL: configured },
  });
  const app = await serve(expressApp);
  t.after(() => app.close());

  const info = await json(app.base + "/api/copilot/info");
  assert.deepEqual(calls, []);
  assert.equal(info.status, 200);
  assert.equal(info.body.app_id, "jobhunter");
  assert.ok(info.body.data_space_id);
  assert.equal(info.body.settings_url, "/api/copilot/settings");
  assert.equal(info.body.destination, "unknown");

  const panel = await json(app.base + info.body.panel_url);
  assert.equal(panel.status, 200);
  assert.match(panel.text, /panel = true/);
  const updated = await json(app.base + "/api/copilot/info");
  assert.deepEqual(calls, [
    "/api/placement",
    "/api/hoard-copilot/capabilities",
    "/api/hoard-copilot/panel.js",
  ]);
  assert.equal(updated.body.settings_url, faustus.base + "/studio/settings");
  assert.equal(updated.body.data_space_id, info.body.data_space_id);
});
