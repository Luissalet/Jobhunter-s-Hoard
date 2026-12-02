import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { test } from "node:test";
import { scratch } from "./helpers.js";

test("sheet import preserves distinct names with and without accents", async (t) => {
  const data = await scratch();
  t.after(() => fs.rm(data, { recursive: true, force: true }));
  process.env.JOBHUNT_DATA_DIR = data;
  const { importSheet, previewSheet } = await import("../server/applications.js");
  const { listJobs } = await import("../server/store.js");
  const text = [
    "COMPANY,TITLE,STATUS,NOTES",
    "Aster  Labs,Ingeniera de datos,Applied,First application",
    "Áster Labs,Ingeniera de datos,Rejected,Second application",
  ].join("\n");

  assert.deepEqual(previewSheet(text, "default").map((row) => row.duplicate), [false, false]);
  const { added, skipped } = importSheet(text, "default");
  assert.deepEqual({ added, skipped }, { added: 2, skipped: 0 });
  assert.deepEqual(listJobs().map(({ company, status, notes }) => ({ company, status, notes })), [
    { company: "Áster Labs", status: "rejected", notes: "Second application" },
    { company: "Aster  Labs", status: "applied", notes: "First application" },
  ]);
  assert.ok(previewSheet(text, "default").every((row) => row.duplicate));
});
