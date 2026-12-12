import { createHash } from 'node:crypto';

const digest = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const normalized = text => text.trim().replace(/\s+/gu, ' ').toLowerCase();

function locate(quote, texts) {
  const phrase = quote.trim();
  if (!phrase) return { status: 'absent' };
  let found;
  for (const { sourceId, content } of texts) {
    const offset = content.indexOf(phrase);
    if (offset === -1) continue;
    if (found || content.indexOf(phrase, offset + 1) !== -1) return { status: 'multiple' };
    const line = content.slice(0, offset).split('\n').length;
    found = { status: 'located', sourceId, line, offset, length: phrase.length };
  }
  return found || { status: 'not_found' };
}

export function annotateFit(fit, job, { profile, references = [] }) {
  const texts = [{ sourceId: null, content: profile || '' }];
  for (const ref of references) {
    if (['cv', 'profile'].includes(ref.role) && ref.content)
      texts.push({ sourceId: ref.sourceId, content: ref.content });
  }
  // Fingerprint only the profile and CV material that was available for this analysis.
  fit.profileDigest = texts.some(t => t.content.trim()) ? digest(texts) : null;
  fit.offerDigest = digest([job.title, job.company, job.location, job.remote, job.description]);
  for (const row of fit.criteria) row.cvLocation = locate(row.cvEvidence, texts);
}

export function fitSnapshot(fit) {
  return {
    score: fit.score, computedAt: fit.computedAt, revision: fit.revision || 1,
    profileDigest: fit.profileDigest, offerDigest: fit.offerDigest,
    criteria: fit.criteria.map(({ requirement, weight, match, jdSignal, cvEvidence, cvLocation, gap }) =>
      ({ requirement, weight, match, jdSignal, cvEvidence, cvLocation, gap })),
  };
}

function changed(first, last) {
  return first && last ? first !== last : null;
}

function evidenceChange(left, right, sameInputs) {
  if (!left) return 'added';
  if (!right) return 'removed';
  const a = left.cvEvidence?.trim(), b = right.cvEvidence?.trim();
  if (!a && b) return 'new_evidence';
  if (a && !b) return 'lost_evidence';
  if (a !== b) return 'changed_evidence';
  if (sameInputs && a && left.cvLocation?.status === 'located' && right.cvLocation?.status === 'located'
      && [left.match, right.match].includes('strong') && [left.match, right.match].includes('missing'))
    return 'conflicting_assessments';
  if (a && ['sourceId', 'line', 'status'].some(k => left.cvLocation?.[k] !== right.cvLocation?.[k]))
    return 'location_changed';
  return 'unchanged';
}

// Pair exact requirement names, using the offer excerpt to disambiguate repeats.
// Never pick the first of several candidates just because it comes first.
function pairCriteria(before, after) {
  const unmatched = new Set(before);
  const pairs = [];
  for (const current of after) {
    const key = normalized(current.requirement);
    const earlier = before.filter(row => normalized(row.requirement) === key);
    const later = after.filter(row => normalized(row.requirement) === key);
    let previous;
    if (before === after) previous = current;
    else if (earlier.length === 1 && later.length === 1) previous = earlier[0];
    else if (current.jdSignal?.trim()) {
      const sameSignal = row => row.jdSignal && normalized(row.jdSignal) === normalized(current.jdSignal);
      if (earlier.filter(sameSignal).length === 1 && later.filter(sameSignal).length === 1)
        previous = earlier.find(sameSignal);
    }
    unmatched.delete(previous);
    pairs.push([previous || null, current, !previous && earlier.length > 0]);
  }
  for (const row of unmatched) {
    const ambiguous = after.some(current => normalized(row.requirement) === normalized(current.requirement));
    pairs.push([row, null, ambiguous]);
  }
  return pairs;
}

export function compareFits(before, after) {
  if (!before || !after) throw new Error('No existe esa revisión del encaje en la oferta.');
  const profileChanged = changed(before.profileDigest, after.profileDigest);
  const offerChanged = changed(before.offerDigest, after.offerDigest);
  const sameInputs = profileChanged === false && offerChanged === false;
  const changes = [];
  for (const [left, right, ambiguous] of pairCriteria(before.criteria, after.criteria)) {
    const evidence = ambiguous ? 'ambiguous' : evidenceChange(left, right, sameInputs);
    if (evidence === 'unchanged' && ['weight', 'match', 'jdSignal', 'gap'].every(key => left[key] === right[key]))
      continue;
    changes.push({ requirement: (right || left).requirement, before: left, after: right, evidence });
  }
  return {
    before: before.revision, after: after.revision, scoreBefore: before.score, scoreAfter: after.score,
    delta: after.score - before.score, profileChanged, offerChanged, changes,
  };
}
