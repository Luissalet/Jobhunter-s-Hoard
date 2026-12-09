import { test } from "node:test";
import assert from "node:assert/strict";
import { jobSearchTerms, matchesJobSearch } from "../client/src/job-search.js";

test("application search folds accents and matches terms across fields without losing technical punctuation", () => {
  const match = (query) => matchesJobSearch(jobSearchTerms(query), "Ingeniería de C++", "Faro Inventado");
  assert.ok(match("inventado, ingenieria."));
  assert.ok(match("FARO C++"));
  assert.ok(!match("C#"));
  assert.ok(!match("Faro nube"));
});
