import { test } from "node:test";
import assert from "node:assert/strict";
import { json, post, startServer } from "./helpers.js";
import { startFakeHub } from "./fake-hub.js";

const posting = `<html><head><title>Vacante</title><script type="application/ld+json">${JSON.stringify({
  "@context": "https://schema.org", "@type": "JobPosting", title: "Cartógrafa de faros",
  description: "<p>Dibujar y mantener las cartas de los faros de una costa inventada, con trabajo de campo.</p>",
  hiringOrganization: { name: "Faros Ficticios" }, jobLocationType: "TELECOMMUTE", validThrough: "2031-03-20T23:59:00Z",
  baseSalary: { currency: "eur", value: { minValue: 30000, maxValue: 36000, unitText: "YEAR" } },
})}</script></head><body>Vacante</body></html>`;

async function setup(t) {
  const hub = await startFakeHub({ web: ({ url }) => ({ ok: true, status: 200, final_url: url, text: posting, content_type: "text/html" }) });
  t.after(() => hub.stop());
  hub.state.tools["links.read_link"] = ({ id }) => ({ id, url: "https://example.org/vacantes/7", title: "Vacante guardada", site: "example.org", text: "Texto guardado" });
  const app = await startServer({ env: { HOARD_HUB_URL: hub.url, HOARD_EVENTS: "0" } });
  t.after(() => app.stop());
  return { app, hub };
}

test("a saved link of another app fills in the offer and stays as its source", async (t) => {
  const { app } = await setup(t);
  const address = "hoard://links/link/demo-1";
  const read = (await post(app.base + "/api/offers/read", { address })).body;
  assert.equal(read.state, "read");
  assert.equal(read.read_from, "posting");
  assert.deepEqual([read.offer.title, read.offer.company, read.offer.workMode, read.offer.deadlineAt], ["Cartógrafa de faros", "Faros Ficticios", "remote", "2031-03-20"]);
  assert.deepEqual([read.offer.salaryMin, read.offer.salaryMax, read.offer.salaryCurrency, read.offer.salaryPeriod], [30000, 36000, "EUR", "year"]);
  assert.equal((await json(app.base + "/api/state")).body.jobs.length, 0);

  const saved = (await post(app.base + "/api/offers/capture", { address, offer: { ...read.offer, title: "Cartógrafa jefa" }, reference: read.reference })).body;
  assert.equal(saved.state, "saved");
  assert.equal(saved.job.title, "Cartógrafa jefa");
  const again = (await post(app.base + "/api/offers/capture", { address })).body;
  assert.equal(again.job.id, saved.job.id);
  assert.equal(again.existing, true);
  const { body: { jobs } } = await json(app.base + "/api/state");
  assert.equal(jobs.length, 1);
  assert.equal(jobs[0].familyOfferSources[0].reference.uri, address);
  assert.equal((await post(app.base + "/api/offers/read", { address })).body.existing.id, saved.job.id);
});

test("an unknown record is reported instead of saved", async (t) => {
  const { app } = await setup(t);
  const reply = (await post(app.base + "/api/offers/capture", { address: "hoard://atlas/file/none" })).body;
  assert.equal(reply.state, "unreadable");
  assert.equal((await json(app.base + "/api/state")).body.jobs.length, 0);
});
