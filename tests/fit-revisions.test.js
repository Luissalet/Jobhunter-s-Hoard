import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { scratch, startServer } from './helpers.js';

const directory = await scratch('fit-revisions-');
process.env.JOBHUNT_DATA_DIR = directory;
process.env.HOARD_HUB_URL = 'http://127.0.0.1:9';
process.env.HOARD_EVENTS = '0';
const store = await import('../server/store.js');
const { callTool } = await import('../server/agent-tools.js');
const { addSource } = await import('../server/context.js');
const { computeFit } = await import('../server/fit-score.js');
after(() => fs.rm(directory, { recursive: true, force: true }));

const job = title => store.addJob({ title, company: 'Invented', description: 'SQL and Python' });
const save = (jobId, criteria, options) => callTool('score_job_fit', { jobId, analysis: { criteria }, ...options });
const read = (jobId, options) => callTool('get_job_fit', { jobId, ...options });
const sql = { requirement: 'SQL', match: 'strong', cvEvidence: 'SQL reports' };
const python = { requirement: 'Python', match: 'missing' };

test('one changed requirement, different CV, evidence lines and read-only HTTP comparison after restart', async () => {
  const { id } = job('Reporting');
  store.setProfile('Unrelated private paragraph\nSQL reports');
  await save(id, [sql, python]);
  assert.equal((await read(id)).comparison, null);
  store.setProfile('New header\nSQL reports\nPython pipelines');
  await save(id, [{ ...python, match: 'strong', cvEvidence: 'Python pipelines' }, sql]);
  const result = await read(id);
  assert.equal(result.fit.score, 100);
  assert.deepEqual(result.revisions.map(item => item.score), [50, 100]);
  assert.equal(result.comparison.delta, 50);
  assert.equal(result.comparison.profileChanged, true);
  assert.equal(result.comparison.offerChanged, false);
  assert.equal(result.comparison.changes.length, 1);
  const row = result.comparison.changes[0];
  assert.equal(row.evidence, 'new_evidence');
  assert.equal(row.after.cvLocation.line, 3);
  assert.equal(row.after.cvLocation.status, 'located');
  assert.equal((await read(id, { beforeRevision: 2, afterRevision: 1 })).comparison.changes[0].evidence, 'lost_evidence');
  assert.deepEqual((await read(id, { beforeRevision: 1, afterRevision: 1 })).comparison.changes, []);
  await assert.rejects(read(id, { beforeRevision: 88 }), /revisión/);
  assert.ok(!(await fs.readFile(store.DB_PATH, 'utf8')).includes('Unrelated private paragraph'));
  const server = await startServer({ data: directory });
  try {
    const response = await fetch(server.base + '/api/jobs/' + id + '/fit?beforeRevision=2&afterRevision=1');
    assert.equal(response.status, 200);
    assert.equal((await response.json()).comparison.delta, -50);
  } finally { await server.stop(); }
});

test('only opposite assessments with the same located quotation and inputs conflict', async () => {
  const { id } = job('Checks');
  store.setProfile('SQL reports');
  await save(id, [sql]);
  await save(id, [{ ...sql, match: 'missing' }]);
  assert.equal((await read(id)).comparison.changes[0].evidence, 'conflicting_assessments');
  store.updateJob(id, { description: 'Different role' });
  await save(id, [sql]);
  const { comparison } = await read(id);
  assert.equal(comparison.offerChanged, true);
  assert.notEqual(comparison.changes[0].evidence, 'conflicting_assessments');
  store.setProfile('SQL reports\nSQL reports');
  await save(id, [sql]);
  assert.equal((await read(id)).fit.criteria[0].cvLocation.status, 'multiple');
  store.setProfile('Something else');
  await save(id, [sql]);
  assert.equal((await read(id)).fit.criteria[0].cvLocation.status, 'not_found');
});

test('attached CV, weight change, new and removed criteria; backup and cleanup stay local to the job', async () => {
  const { id } = job('Archive');
  store.setProfile('');
  const cv = await addSource('default', { kind: 'note', label: 'Sample', role: 'cv', content: 'Header\nSQL reports' });
  const args = { cvSourceId: cv.id };
  await save(id, [sql, python], args);
  await save(id, [{ ...sql, importance: 'preferred' }, { requirement: 'Design', match: 'partial' }], args);
  const { comparison } = await read(id);
  assert.deepEqual(comparison.changes.map(c => c.evidence), ['unchanged', 'added', 'removed']);
  assert.equal(comparison.changes[0].after.cvLocation.sourceId, cv.id);
  assert.equal(comparison.changes[0].after.cvLocation.line, 2);
  assert.equal(comparison.changes[0].after.weight, 2);
  const backup = structuredClone(store.exportAll());
  store.deleteJob(id);
  assert.deepEqual(store.fitHistory(id), []);
  store.importAll(backup);
  assert.deepEqual((await read(id)).comparison, comparison);
  assert.ok(!('fitHistory' in store.getJob(id)));
});

test('a legacy analysis keeps the original scores and does not invent a profile match', async () => {
  const { id } = job('History');
  store.updateJob(id, { fit: computeFit({ criteria: [sql] }) });
  store.setProfile('SQL reports');
  await save(id, [{ ...sql, match: 'missing' }]);
  const { comparison } = await read(id);
  assert.equal(comparison.profileChanged, null);
  assert.equal(comparison.offerChanged, null);
  assert.equal(comparison.delta, -100);
  assert.notEqual(comparison.changes[0].evidence, 'conflicting_assessments');
});

test('repeated requirements are matched by distinct posting excerpts and not by order', async () => {
  const { id } = job('Multiple');
  const first = { ...sql, jdSignal: 'Reports' };
  const second = { ...sql, jdSignal: 'Queries' };
  await save(id, [first, second]);
  await save(id, [{ ...second, match: 'partial' }, first]);
  const { comparison } = await read(id);
  assert.equal(comparison.changes.length, 1);
  assert.equal(comparison.changes[0].before.jdSignal, 'Queries');
});

test('duplicate requirements without distinguishing text stay unpaired', async () => {
  const { id } = job('Duplicate');
  await save(id, [sql, sql]);
  await save(id, [sql]);
  const { comparison } = await read(id);
  assert.ok(comparison.changes.every(row => row.evidence === 'ambiguous'));
  assert.deepEqual((await read(id, { beforeRevision: 1, afterRevision: 1 })).comparison.changes, []);
});

test('moving an excerpt reveals its actual new line without changing the score', async () => {
  const { id } = job('New line');
  store.setProfile('SQL reports');
  await save(id, [sql]);
  store.setProfile('Summary\nSQL reports');
  await save(id, [sql]);
  const { comparison } = await read(id);
  assert.equal(comparison.delta, 0);
  assert.equal(comparison.changes[0].evidence, 'location_changed');
  assert.equal(comparison.changes[0].after.cvLocation.line, 2);
});
