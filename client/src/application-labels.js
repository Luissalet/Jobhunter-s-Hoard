export const cleanLabel = (label) => label.trim().replace(/\s+/g, " ");

export const labelKey = (label) => cleanLabel(label).normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

export function hasJobLabel(job, label) {
  const key = labelKey(label);
  return (job.labels || []).some((value) => labelKey(value) === key);
}

export function labelsInJobs(jobs, included = "") {
  const labels = new Map();
  for (const label of jobs.flatMap((job) => job.labels || []).concat(included || [])) {
    const key = labelKey(label);
    if (!labels.has(key)) labels.set(key, label);
  }
  return [...labels.values()].sort((a, b) => a.localeCompare(b));
}
