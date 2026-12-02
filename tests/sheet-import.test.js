import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { test } from "node:test";
import { scratch } from "./helpers.js";

test("sheet import leaves the first copy of a name-only duplicate intact", async (t) => {
  const data = await scratch();
  t.after(() => fs.rm(data, { recursive: true, force: true }));
  process.env.JOBHUNT_DATA_DIR = data;
  const { importSheet, previewSheet } = await import("../server/applications.js");
  const { listJobs } = await import("../server/store.js");
  const text = [
    "COMPANY,TITLE,STATUS,NOTES",
    "Northwind Labs,Developer,Applied,Original note",
    "Northwind  Labs,Developer,Rejected,Duplicate note",
    "Contoso Research,,Applied,Original company-only note",
    "Contoso Research,Contoso Research,Rejected,Duplicate company-only note",
  ].join("\n");

  const preview = previewSheet(text, "default");
  const imported = importSheet(text, "default");
  const jobs = listJobs();
  assert.equal(jobs.find((job) => job.company === "Northwind Labs").status, "applied");
  assert.deepEqual(preview.map((row) => row.duplicate), [false, true, false, true]);
  assert.equal(imported.added, 2);
  assert.equal(imported.skipped, 2);
  assert.equal(jobs.length, 2);
  assert.equal(jobs.find((job) => job.company === "Northwind Labs").notes, "Original note");
  assert.equal(jobs.find((job) => job.company === "Contoso Research").notes, "Original company-only note");
  assert.ok(previewSheet(text, "default").every((row) => row.duplicate));
});
