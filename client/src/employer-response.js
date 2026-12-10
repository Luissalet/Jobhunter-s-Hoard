import { jobResponseAddress, responseLocator } from "./family-address.js";
import { jobSearchTerms, matchesJobSearch } from "./job-search.js";

export const RESPONSE_KINDS = [
  ['ack', 'Acuse de recibo'], ['info_request', 'Petición de información'],
  ['rejection', 'Rechazo'], ['interview', 'Entrevista'], ['offer', 'Oferta'], ['unknown', 'Sin clasificar'],
];

const englishLabels = {
  ack: "Acknowledgement", info_request: "Information request", rejection: "Rejection",
  interview: "Interview", offer: "Offer", unknown: "Unclassified",
};
const spanishLabels = Object.fromEntries(RESPONSE_KINDS);

export function responseLabel(kind, language) {
  return (language === "en" ? englishLabels : spanishLabels)[kind] || kind;
}

export function applicationResponses(jobs, { query = "", unread = false } = {}) {
  const terms = jobSearchTerms(query);
  return jobs.flatMap((job) => (job.responses || [])
    .filter((response) => (!unread || !response.readAt) && matchesJobSearch(terms, job.company, job.title,
      response.evidence, responseLabel(response.kind, "es"), responseLabel(response.kind, "en")))
    .map((response) => {
      const evidence = String(response.evidence ?? "").replace(/\s+/g, " ").trim();
      return {
        jobId: job.id, responseId: response.id, contextId: job.contextId,
        title: job.title, company: job.company, kind: response.kind, receivedAt: response.receivedAt,
        readAt: response.readAt || null,
        ...(response.source && { source: response.source }),
        excerpt: evidence.length > 160 ? evidence.slice(0, 159) + "…" : evidence,
        locator: responseLocator(response.id), uri: jobResponseAddress(job.id, response.id),
      };
    })).sort((first, second) => Date.parse(second.receivedAt) - Date.parse(first.receivedAt));
}

export function newResponseDraft() {
  return {externalId: `manual:${crypto.randomUUID()}`, kind: 'ack', evidence: '', receivedAt: '', interviewAt: '', notes: ''};
}

/** datetime-local inputs use the computer's displayed time zone; native code owns status changes. */
export function responsePayload(draft, timezone) {
  return {externalId: draft.externalId.trim(), kind: draft.kind, evidence: draft.evidence.trim(),
    receivedAt: new Date(draft.receivedAt).toISOString(), notes: draft.notes,
    ...(draft.kind === 'interview' && draft.interviewAt ? {interviewAt: new Date(draft.interviewAt).toISOString(), timezone} : {})};
}
